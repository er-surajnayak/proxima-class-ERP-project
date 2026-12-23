from __future__ import annotations

import json
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from fastapi import HTTPException, status

from .auth import assert_ward_access, hash_password, verify_password
from .calculations import (
    compute_internal_comparison,
    compute_ward_progress,
    evaluate_subject_mark,
    format_mark,
    round_one_decimal,
    summarize_semester_result,
)
from .models import (
    AnnouncementItem,
    FacultyMarkActionRequest,
    InstitutionConfig,
    InternalAssessmentEntry,
    NotificationItem,
    SemesterResult,
    SessionUser,
    SubjectExamMark,
    Ward,
    WardProgressSummary,
)

DEFAULT_CONFIG = InstitutionConfig(
    institutionName="Proxima Institute of Technology",
    portalName="Proxima Class ERP • Parents Portal",
    lowScoreThresholdPercent=60.0,
    passPercentageRule=40.0,
    internalPassMinPercent=40.0,
    externalPassMinPercent=35.0,
)


def _get_db_path() -> Path:
    custom = os.environ.get("PORTAL_DB_PATH")
    if custom:
        path = Path(custom)
    else:
        path = Path(__file__).resolve().parent.parent / "data" / "proxima_portal.db"
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(str(_get_db_path()), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def _init_schema(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS config (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            data TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL,
            ward_ids TEXT NOT NULL,
            phone TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS wards (
            id TEXT PRIMARY KEY,
            usn TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            program TEXT NOT NULL,
            department TEXT NOT NULL,
            current_semester INTEGER NOT NULL,
            section TEXT NOT NULL,
            academic_year TEXT NOT NULL,
            mentor_name TEXT NOT NULL,
            guardian_relation TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS internal_assessments (
            id TEXT PRIMARY KEY,
            ward_id TEXT NOT NULL,
            semester INTEGER NOT NULL,
            term_label TEXT NOT NULL,
            assessment_code TEXT NOT NULL,
            assessment_name TEXT NOT NULL,
            exam_date TEXT NOT NULL,
            subject_code TEXT NOT NULL,
            subject_name TEXT NOT NULL,
            max_marks REAL NOT NULL,
            marks_obtained REAL NOT NULL,
            published_at TEXT NOT NULL,
            updated_at TEXT,
            previous_marks REAL
        );
        CREATE TABLE IF NOT EXISTS semester_results (
            id TEXT PRIMARY KEY,
            ward_id TEXT NOT NULL,
            semester INTEGER NOT NULL,
            term_label TEXT NOT NULL,
            published_at TEXT NOT NULL,
            updated_at TEXT,
            subjects_json TEXT NOT NULL,
            total_marks REAL NOT NULL,
            max_total REAL NOT NULL,
            percentage REAL NOT NULL,
            sgpa REAL NOT NULL,
            result_status TEXT NOT NULL,
            remarks TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS notifications (
            id TEXT PRIMARY KEY,
            ward_id TEXT NOT NULL,
            type TEXT NOT NULL,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            semester INTEGER,
            subject_code TEXT,
            created_at TEXT NOT NULL,
            read_by_user_ids TEXT NOT NULL,
            severity TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS announcements (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            body TEXT NOT NULL,
            category TEXT NOT NULL,
            published_at TEXT NOT NULL
        );
        """
    )
    conn.commit()


def _build_seed_result(
    res_id: str,
    ward_id: str,
    semester: int,
    term_label: str,
    published_at: str,
    remarks: str,
    raw_subjects: list[tuple[str, str, float, float, float, float]],
    config: InstitutionConfig,
) -> SemesterResult:
    subjects = [
        evaluate_subject_mark(code, name, internal, max_int, external, max_ext, config)
        for (code, name, internal, max_int, external, max_ext) in raw_subjects
    ]
    summary = summarize_semester_result(subjects)
    return SemesterResult(
        id=res_id,
        wardId=ward_id,
        semester=semester,
        termLabel=term_label,
        publishedAt=published_at,
        subjects=subjects,
        totalMarks=summary["totalMarks"],  # type: ignore[arg-type]
        maxTotal=summary["maxTotal"],  # type: ignore[arg-type]
        percentage=summary["percentage"],  # type: ignore[arg-type]
        sgpa=summary["sgpa"],  # type: ignore[arg-type]
        resultStatus=summary["resultStatus"],  # type: ignore[arg-type]
        remarks=remarks,
    )


def _seed_database(conn: sqlite3.Connection) -> None:
    cfg = DEFAULT_CONFIG
    conn.execute(
        "INSERT INTO config (id, data) VALUES (1, ?)",
        (cfg.model_dump_json(),),
    )

    users = [
        (
            "user-parent-sharma",
            "Rajesh Sharma",
            "parent.sharma",
            "sharma.parent@proxima.edu",
            hash_password("Parent@123"),
            "parent",
            json.dumps(["ward-aarav", "ward-ananya"]),
            "+91 98450 22190",
        ),
        (
            "user-parent-verma",
            "Sunita Verma",
            "parent.verma",
            "verma.parent@proxima.edu",
            hash_password("Parent@123"),
            "parent",
            json.dumps(["ward-rohan"]),
            "+91 98451 87410",
        ),
        (
            "user-faculty-admin",
            "Dr. Meera Nair (Exam Controller)",
            "faculty.admin",
            "controller@proxima.edu",
            hash_password("Faculty@123"),
            "faculty",
            json.dumps([]),
            "+91 80 2345 6700",
        ),
    ]
    conn.executemany(
        "INSERT INTO users VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        users,
    )

    wards = [
        (
            "ward-aarav",
            "1PX23CS042",
            "Aarav Sharma",
            "B.E. Computer Science & Engineering",
            "Computer Science",
            5,
            "A",
            "2026–27",
            "Dr. Meera Nair",
            "Son",
        ),
        (
            "ward-ananya",
            "1PX25EC018",
            "Ananya Sharma",
            "B.E. Electronics & Communication",
            "Electronics & Comm.",
            2,
            "B",
            "2026–27",
            "Prof. Karthik Rao",
            "Daughter",
        ),
        (
            "ward-rohan",
            "1PX24CS089",
            "Rohan Verma",
            "B.E. Computer Science & Engineering",
            "Computer Science",
            3,
            "C",
            "2026–27",
            "Prof. Deepak Kulkarni",
            "Son",
        ),
    ]
    conn.executemany("INSERT INTO wards VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", wards)

    internals = [
        # Aarav Sem 5 IA-1
        ("ia-aarav-s5-1-mat", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-1", "Internal Assessment 1", "2026-08-18", "21CS51", "Mathematics", 30, 22, "2026-08-22T10:00:00Z", None, None),
        ("ia-aarav-s5-1-phy", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-1", "Internal Assessment 1", "2026-08-19", "21CS52", "Physics", 30, 24, "2026-08-22T10:00:00Z", None, None),
        ("ia-aarav-s5-1-che", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-1", "Internal Assessment 1", "2026-08-20", "21CS53", "Chemistry", 30, 25, "2026-08-22T10:00:00Z", None, None),
        ("ia-aarav-s5-1-pyt", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-1", "Internal Assessment 1", "2026-08-21", "21CS54", "Python", 30, 26, "2026-08-22T10:00:00Z", None, None),
        ("ia-aarav-s5-1-eng", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-1", "Internal Assessment 1", "2026-08-22", "21CS55", "English", 30, 23, "2026-08-22T10:00:00Z", None, None),
        # Aarav Sem 5 IA-2
        ("ia-aarav-s5-2-mat", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-2", "Internal Assessment 2", "2026-09-25", "21CS51", "Mathematics", 30, 24, "2026-09-29T11:30:00Z", None, None),
        ("ia-aarav-s5-2-phy", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-2", "Internal Assessment 2", "2026-09-26", "21CS52", "Physics", 30, 21, "2026-09-29T11:30:00Z", None, None),
        ("ia-aarav-s5-2-che", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-2", "Internal Assessment 2", "2026-09-27", "21CS53", "Chemistry", 30, 26, "2026-09-29T11:30:00Z", None, None),
        ("ia-aarav-s5-2-pyt", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-2", "Internal Assessment 2", "2026-09-28", "21CS54", "Python", 30, 27, "2026-09-29T11:30:00Z", None, None),
        ("ia-aarav-s5-2-eng", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-2", "Internal Assessment 2", "2026-09-29", "21CS55", "English", 30, 24, "2026-09-29T11:30:00Z", None, None),
        # Aarav Sem 5 IA-3
        ("ia-aarav-s5-3-mat", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-3", "Internal Assessment 3", "2026-11-04", "21CS51", "Mathematics", 30, 25, "2026-11-08T09:15:00Z", None, None),
        ("ia-aarav-s5-3-phy", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-3", "Internal Assessment 3", "2026-11-05", "21CS52", "Physics", 30, 22, "2026-11-08T09:15:00Z", None, None),
        ("ia-aarav-s5-3-che", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-3", "Internal Assessment 3", "2026-11-06", "21CS53", "Chemistry", 30, 27, "2026-11-08T09:15:00Z", None, None),
        ("ia-aarav-s5-3-pyt", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-3", "Internal Assessment 3", "2026-11-07", "21CS54", "Python", 30, 28, "2026-11-08T09:15:00Z", None, None),
        ("ia-aarav-s5-3-eng", "ward-aarav", 5, "Semester 5 (Odd 2026)", "IA-3", "Internal Assessment 3", "2026-11-08", "21CS55", "English", 30, 24, "2026-11-08T09:15:00Z", None, None),
        # Aarav Sem 4 historical
        ("ia-aarav-s4-1-algo", "ward-aarav", 4, "Semester 4 (Even 2026)", "IA-1", "Internal Assessment 1", "2026-03-10", "21CS41", "Algorithms", 30, 23, "2026-03-14T10:00:00Z", None, None),
        ("ia-aarav-s4-2-algo", "ward-aarav", 4, "Semester 4 (Even 2026)", "IA-2", "Internal Assessment 2", "2026-04-18", "21CS41", "Algorithms", 30, 25, "2026-04-22T10:00:00Z", None, None),
        # Ananya Sem 2
        ("ia-ananya-s2-1-sig", "ward-ananya", 2, "Semester 2 (Even 2026)", "IA-1", "Internal Assessment 1", "2026-08-20", "21EC21", "Signals & Systems", 30, 19, "2026-08-25T10:00:00Z", None, None),
        ("ia-ananya-s2-1-edc", "ward-ananya", 2, "Semester 2 (Even 2026)", "IA-1", "Internal Assessment 1", "2026-08-21", "21EC22", "Electronic Devices", 30, 24, "2026-08-25T10:00:00Z", None, None),
        ("ia-ananya-s2-1-mat", "ward-ananya", 2, "Semester 2 (Even 2026)", "IA-1", "Internal Assessment 1", "2026-08-22", "21EC23", "Engineering Mathematics II", 30, 25, "2026-08-25T10:00:00Z", None, None),
        ("ia-ananya-s2-1-dld", "ward-ananya", 2, "Semester 2 (Even 2026)", "IA-1", "Internal Assessment 1", "2026-08-23", "21EC24", "Digital Logic Design", 30, 22, "2026-08-25T10:00:00Z", None, None),
        ("ia-ananya-s2-2-sig", "ward-ananya", 2, "Semester 2 (Even 2026)", "IA-2", "Internal Assessment 2", "2026-10-04", "21EC21", "Signals & Systems", 30, 15, "2026-10-09T14:00:00Z", None, None),
        ("ia-ananya-s2-2-edc", "ward-ananya", 2, "Semester 2 (Even 2026)", "IA-2", "Internal Assessment 2", "2026-10-05", "21EC22", "Electronic Devices", 30, 26, "2026-10-09T14:00:00Z", None, None),
        ("ia-ananya-s2-2-mat", "ward-ananya", 2, "Semester 2 (Even 2026)", "IA-2", "Internal Assessment 2", "2026-10-06", "21EC23", "Engineering Mathematics II", 30, 27, "2026-10-09T14:00:00Z", None, None),
        ("ia-ananya-s2-2-dld", "ward-ananya", 2, "Semester 2 (Even 2026)", "IA-2", "Internal Assessment 2", "2026-10-07", "21EC24", "Digital Logic Design", 30, 24, "2026-10-09T14:00:00Z", None, None),
        # Rohan Sem 3
        ("ia-rohan-s3-1-dsa", "ward-rohan", 3, "Semester 3 (Odd 2026)", "IA-1", "Internal Assessment 1", "2026-08-18", "21CS31", "Data Structures", 30, 24, "2026-08-22T10:00:00Z", None, None),
        ("ia-rohan-s3-2-dsa", "ward-rohan", 3, "Semester 3 (Odd 2026)", "IA-2", "Internal Assessment 2", "2026-09-25", "21CS31", "Data Structures", 30, 26, "2026-09-29T10:00:00Z", None, None),
    ]
    conn.executemany(
        "INSERT INTO internal_assessments VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        internals,
    )

    seeded_results = [
        _build_seed_result(
            "res-aarav-s3",
            "ward-aarav",
            3,
            "Semester 3 (Odd 2025)",
            "2026-01-20T12:00:00Z",
            "First Class with Distinction",
            [
                ("21CS31", "Data Structures", 24, 30, 52, 70),
                ("21CS32", "Computer Organization", 21, 30, 49, 70),
                ("21CS33", "Discrete Mathematics", 23, 30, 54, 70),
                ("21CS34", "Object Oriented Java", 26, 30, 58, 70),
                ("21CS35", "Software Engineering", 22, 30, 51, 70),
            ],
            cfg,
        ),
        _build_seed_result(
            "res-aarav-s4",
            "ward-aarav",
            4,
            "Semester 4 (Even 2026)",
            "2026-06-18T12:00:00Z",
            "First Class with Distinction",
            [
                ("21CS41", "Algorithms", 25, 30, 57, 70),
                ("21CS42", "Operating Systems", 23, 30, 53, 70),
                ("21CS43", "Database Systems", 26, 30, 60, 70),
                ("21CS44", "Microcontrollers", 22, 30, 50, 70),
                ("21CS45", "Computer Networks", 24, 30, 58, 70),
            ],
            cfg,
        ),
        _build_seed_result(
            "res-aarav-s5",
            "ward-aarav",
            5,
            "Semester 5 (Odd 2026)",
            "2026-12-10T10:30:00Z",
            "First Class with Distinction (426/500 — 85.2%)",
            [
                ("21CS51", "Mathematics", 25, 30, 60, 70),
                ("21CS52", "Physics", 22, 30, 55, 70),
                ("21CS53", "Chemistry", 27, 30, 62, 70),
                ("21CS54", "Python", 28, 30, 65, 70),
                ("21CS55", "English", 24, 30, 58, 70),
            ],
            cfg,
        ),
        _build_seed_result(
            "res-ananya-s1",
            "ward-ananya",
            1,
            "Semester 1 (Odd 2025)",
            "2026-01-22T12:00:00Z",
            "First Class",
            [
                ("21EC11", "Engineering Mathematics I", 24, 30, 56, 70),
                ("21EC12", "Basic Electronics", 23, 30, 52, 70),
                ("21EC13", "C Programming", 26, 30, 59, 70),
                ("21EC14", "Engineering Physics", 18, 30, 40, 70),
                ("21EC15", "Technical Communication", 25, 30, 55, 70),
            ],
            cfg,
        ),
        _build_seed_result(
            "res-rohan-s2",
            "ward-rohan",
            2,
            "Semester 2 (Even 2026)",
            "2026-06-18T12:00:00Z",
            "First Class",
            [
                ("21CS21", "Engineering Mathematics II", 22, 30, 51, 70),
                ("21CS22", "Python Programming", 25, 30, 57, 70),
                ("21CS23", "Digital Systems", 20, 30, 47, 70),
                ("21CS24", "Applied Chemistry", 21, 30, 49, 70),
                ("21CS25", "Professional Ethics", 24, 30, 54, 70),
            ],
            cfg,
        ),
    ]
    conn.executemany(
        "INSERT INTO semester_results VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (
                r.id,
                r.wardId,
                r.semester,
                r.termLabel,
                r.publishedAt,
                r.updatedAt,
                json.dumps([s.model_dump() for s in r.subjects]),
                r.totalMarks,
                r.maxTotal,
                r.percentage,
                r.sgpa,
                r.resultStatus,
                r.remarks,
            )
            for r in seeded_results
        ],
    )

    notifications = [
        (
            "notif-1",
            "ward-aarav",
            "result_published",
            "Semester 5 Examination Results Published",
            "Aarav Sharma's Semester 5 results are now live: Total 426/500 (85.2%) — Result: Pass.",
            5,
            None,
            "2026-12-10T10:30:00Z",
            json.dumps([]),
            "success",
        ),
        (
            "notif-2",
            "ward-aarav",
            "internal_published",
            "Semester 5 IA-3 Marks Published",
            "Internal Assessment 3 marks for all 5 subjects have been published for Aarav Sharma.",
            5,
            None,
            "2026-11-08T09:15:00Z",
            json.dumps(["user-parent-sharma"]),
            "info",
        ),
        (
            "notif-3",
            "ward-ananya",
            "low_score_alert",
            "Attention Needed: Signals & Systems (21EC21)",
            "Ananya Sharma scored 15/30 (50.0%) in Signals & Systems (IA-2), below the 60% threshold and down from 19/30 in IA-1.",
            2,
            "21EC21",
            "2026-10-09T14:05:00Z",
            json.dumps([]),
            "alert",
        ),
        (
            "notif-4",
            "ward-ananya",
            "internal_published",
            "Semester 2 IA-2 Marks Published",
            "Internal Assessment 2 marks for Semester 2 have been published for Ananya Sharma.",
            2,
            None,
            "2026-10-09T14:00:00Z",
            json.dumps([]),
            "info",
        ),
        (
            "notif-5",
            "ward-rohan",
            "internal_published",
            "Semester 3 IA-2 Marks Published",
            "Rohan Verma scored 26/30 in Data Structures (IA-2).",
            3,
            "21CS31",
            "2026-09-29T10:00:00Z",
            json.dumps([]),
            "success",
        ),
    ]
    conn.executemany(
        "INSERT INTO notifications VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        notifications,
    )

    announcements = [
        (
            "ann-1",
            "Semester 5 Revaluation & Photocopy Window Open",
            "Parents and students wishing to apply for answer-script photocopy or revaluation for Odd 2026 exams may submit requests through the Examination Cell by December 24, 2026.",
            "Results",
            "2026-12-11T09:00:00Z",
        ),
        (
            "ann-2",
            "Semester 2 & 4 Remedial Mentoring Schedule",
            "Faculty mentors are conducting additional subject clinics for students scoring below 60% in Internal Assessments every Wednesday and Friday from 3:30 PM to 5:00 PM.",
            "Academic Notice",
            "2026-11-20T11:00:00Z",
        ),
        (
            "ann-3",
            "Even Semester 2027 Academic Calendar Released",
            "Classes for the upcoming Even Semester commence on January 18, 2027. IA-1 is tentatively scheduled for the third week of February 2027.",
            "Exam Schedule",
            "2026-12-05T15:00:00Z",
        ),
    ]
    conn.executemany("INSERT INTO announcements VALUES (?, ?, ?, ?, ?)", announcements)
    conn.commit()


def _get_conn() -> sqlite3.Connection:
    conn = _connect()
    _init_schema(conn)
    count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    if count == 0:
        _seed_database(conn)
    return conn


def reset_portal_state() -> None:
    conn = _connect()
    _init_schema(conn)
    for table in (
        "config",
        "users",
        "wards",
        "internal_assessments",
        "semester_results",
        "notifications",
        "announcements",
    ):
        conn.execute(f"DELETE FROM {table}")
    _seed_database(conn)
    conn.close()


def get_institution_config() -> InstitutionConfig:
    conn = _get_conn()
    try:
        row = conn.execute("SELECT data FROM config WHERE id = 1").fetchone()
        return InstitutionConfig.model_validate_json(row["data"]) if row else DEFAULT_CONFIG
    finally:
        conn.close()


def authenticate_user(identifier: str, password: str) -> SessionUser | None:
    conn = _get_conn()
    try:
        normalized = identifier.strip().lower()
        row = conn.execute(
            "SELECT * FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?",
            (normalized, normalized),
        ).fetchone()
        if row is None:
            return None
        if not verify_password(password, row["password_hash"]):
            return None
        return SessionUser(
            userId=row["id"],
            name=row["name"],
            username=row["username"],
            email=row["email"],
            role=row["role"],
            wardIds=json.loads(row["ward_ids"]),
        )
    finally:
        conn.close()


def _row_to_ward(row: sqlite3.Row) -> Ward:
    return Ward(
        id=row["id"],
        usn=row["usn"],
        name=row["name"],
        program=row["program"],
        department=row["department"],
        currentSemester=row["current_semester"],
        section=row["section"],
        academicYear=row["academic_year"],
        mentorName=row["mentor_name"],
        guardianRelation=row["guardian_relation"],
    )


def _row_to_internal(row: sqlite3.Row) -> InternalAssessmentEntry:
    return InternalAssessmentEntry(
        id=row["id"],
        wardId=row["ward_id"],
        semester=row["semester"],
        termLabel=row["term_label"],
        assessmentCode=row["assessment_code"],
        assessmentName=row["assessment_name"],
        examDate=row["exam_date"],
        subjectCode=row["subject_code"],
        subjectName=row["subject_name"],
        maxMarks=format_mark(row["max_marks"]),
        marksObtained=format_mark(row["marks_obtained"]),
        publishedAt=row["published_at"],
        updatedAt=row["updated_at"],
        previousMarks=format_mark(row["previous_marks"]) if row["previous_marks"] is not None else None,
    )


def _row_to_result(row: sqlite3.Row) -> SemesterResult:
    subjects = [SubjectExamMark(**s) for s in json.loads(row["subjects_json"])]
    return SemesterResult(
        id=row["id"],
        wardId=row["ward_id"],
        semester=row["semester"],
        termLabel=row["term_label"],
        publishedAt=row["published_at"],
        updatedAt=row["updated_at"],
        subjects=subjects,
        totalMarks=format_mark(row["total_marks"]),
        maxTotal=format_mark(row["max_total"]),
        percentage=row["percentage"],
        sgpa=row["sgpa"],
        resultStatus=row["result_status"],
        remarks=row["remarks"],
    )


def get_authorized_wards(session: SessionUser) -> list[Ward]:
    conn = _get_conn()
    try:
        rows = conn.execute("SELECT * FROM wards ORDER BY id").fetchall()
        all_wards = [_row_to_ward(r) for r in rows]
        if session.role == "faculty":
            return all_wards
        return [w for w in all_wards if w.id in session.wardIds]
    finally:
        conn.close()


def get_ward_by_id(session: SessionUser, ward_id: str) -> Ward:
    assert_ward_access(session, ward_id)
    conn = _get_conn()
    try:
        row = conn.execute("SELECT * FROM wards WHERE id = ?", (ward_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ward not found.")
        return _row_to_ward(row)
    finally:
        conn.close()


def get_ward_internal_marks(
    session: SessionUser,
    ward_id: str,
    semester: int | None = None,
) -> dict[str, object]:
    assert_ward_access(session, ward_id)
    conn = _get_conn()
    try:
        rows = conn.execute(
            "SELECT * FROM internal_assessments WHERE ward_id = ?",
            (ward_id,),
        ).fetchall()
        all_entries = [_row_to_internal(r) for r in rows]
        available_semesters = sorted({e.semester for e in all_entries}, reverse=True)
        filtered = (
            [e for e in all_entries if e.semester == semester]
            if semester is not None
            else all_entries
        )
        filtered.sort(key=lambda e: (e.examDate, e.subjectCode), reverse=True)
        comp_rows, assessment_order = compute_internal_comparison(filtered)
        return {
            "entries": filtered,
            "availableSemesters": available_semesters,
            "comparison": {
                "rows": comp_rows,
                "assessmentOrder": assessment_order,
            },
        }
    finally:
        conn.close()


def get_ward_semester_results(
    session: SessionUser,
    ward_id: str,
    semester: int | None = None,
) -> dict[str, object]:
    assert_ward_access(session, ward_id)
    conn = _get_conn()
    try:
        rows = conn.execute(
            "SELECT * FROM semester_results WHERE ward_id = ? ORDER BY semester DESC",
            (ward_id,),
        ).fetchall()
        all_results = [_row_to_result(r) for r in rows]
        available_semesters = [r.semester for r in all_results]
        results = (
            [r for r in all_results if r.semester == semester]
            if semester is not None
            else all_results
        )
        return {"results": results, "availableSemesters": available_semesters}
    finally:
        conn.close()


def get_ward_progress(session: SessionUser, ward_id: str) -> WardProgressSummary:
    ward = get_ward_by_id(session, ward_id)
    cfg = get_institution_config()
    results = get_ward_semester_results(session, ward_id)["results"]
    internals = get_ward_internal_marks(session, ward_id)["entries"]
    return compute_ward_progress(
        ward,
        results,  # type: ignore[arg-type]
        internals,  # type: ignore[arg-type]
        cfg.lowScoreThresholdPercent,
    )


def get_notifications_for_session(
    session: SessionUser,
    ward_id: str | None = None,
) -> dict[str, object]:
    if ward_id:
        assert_ward_access(session, ward_id)
    conn = _get_conn()
    try:
        allowed_wards = (
            {r["id"] for r in conn.execute("SELECT id FROM wards").fetchall()}
            if session.role == "faculty"
            else set(session.wardIds)
        )
        rows = conn.execute(
            "SELECT * FROM notifications ORDER BY created_at DESC, rowid DESC"
        ).fetchall()
        visible: list[NotificationItem] = []
        for r in rows:
            n_ward = r["ward_id"]
            if ward_id:
                if n_ward != ward_id and n_ward != "all":
                    continue
            elif n_ward != "all" and n_ward not in allowed_wards:
                continue
            read_by = json.loads(r["read_by_user_ids"])
            visible.append(
                NotificationItem(
                    id=r["id"],
                    wardId=n_ward,
                    type=r["type"],
                    title=r["title"],
                    message=r["message"],
                    semester=r["semester"],
                    subjectCode=r["subject_code"],
                    createdAt=r["created_at"],
                    readByUserIds=read_by,
                    severity=r["severity"],
                    isRead=session.userId in read_by,
                )
            )

        unread_count = sum(1 for n in visible if not n.isRead)
        ann_rows = conn.execute(
            "SELECT * FROM announcements ORDER BY published_at DESC"
        ).fetchall()
        announcements = [
            AnnouncementItem(
                id=a["id"],
                title=a["title"],
                body=a["body"],
                category=a["category"],
                publishedAt=a["published_at"],
            )
            for a in ann_rows
        ]
        return {
            "notifications": visible,
            "unreadCount": unread_count,
            "announcements": announcements,
        }
    finally:
        conn.close()


def mark_notification_read(session: SessionUser, notification_id: str) -> None:
    conn = _get_conn()
    try:
        row = conn.execute(
            "SELECT * FROM notifications WHERE id = ?",
            (notification_id,),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Notification not found.")
        if row["ward_id"] != "all":
            assert_ward_access(session, row["ward_id"])
        read_by = json.loads(row["read_by_user_ids"])
        if session.userId not in read_by:
            read_by.append(session.userId)
            conn.execute(
                "UPDATE notifications SET read_by_user_ids = ? WHERE id = ?",
                (json.dumps(read_by), notification_id),
            )
            conn.commit()
    finally:
        conn.close()


def mark_all_notifications_read(session: SessionUser, ward_id: str | None = None) -> None:
    if ward_id:
        assert_ward_access(session, ward_id)
    conn = _get_conn()
    try:
        allowed = (
            {r["id"] for r in conn.execute("SELECT id FROM wards").fetchall()}
            if session.role == "faculty"
            else set(session.wardIds)
        )
        rows = conn.execute("SELECT * FROM notifications").fetchall()
        for r in rows:
            n_ward = r["ward_id"]
            matches = (
                (n_ward == ward_id or n_ward == "all")
                if ward_id
                else (n_ward == "all" or n_ward in allowed)
            )
            if matches:
                read_by = json.loads(r["read_by_user_ids"])
                if session.userId not in read_by:
                    read_by.append(session.userId)
                    conn.execute(
                        "UPDATE notifications SET read_by_user_ids = ? WHERE id = ?",
                        (json.dumps(read_by), r["id"]),
                    )
        conn.commit()
    finally:
        conn.close()


def _insert_notification(
    conn: sqlite3.Connection,
    ward_id: str,
    notif_type: str,
    title: str,
    message: str,
    semester: int | None,
    subject_code: str | None,
    created_at: str,
    severity: str,
) -> NotificationItem:
    notif_id = f"notif-{uuid.uuid4().hex[:10]}"
    conn.execute(
        "INSERT INTO notifications VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (
            notif_id,
            ward_id,
            notif_type,
            title,
            message,
            semester,
            subject_code,
            created_at,
            json.dumps([]),
            severity,
        ),
    )
    return NotificationItem(
        id=notif_id,
        wardId=ward_id,
        type=notif_type,  # type: ignore[arg-type]
        title=title,
        message=message,
        semester=semester,
        subjectCode=subject_code,
        createdAt=created_at,
        readByUserIds=[],
        severity=severity,  # type: ignore[arg-type]
        isRead=False,
    )


def publish_or_update_internal_mark(
    session: SessionUser,
    payload: FacultyMarkActionRequest,
) -> dict[str, object]:
    if session.role != "faculty":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only authorized teachers or administrators can publish marks.",
        )
    if (
        not payload.wardId
        or payload.semester is None
        or not payload.assessmentCode
        or not payload.assessmentName
        or not payload.examDate
        or not payload.subjectCode
        or not payload.subjectName
        or payload.marksObtained is None
    ):
        raise HTTPException(status_code=400, detail="Missing required internal mark fields.")

    cfg = get_institution_config()
    conn = _get_conn()
    try:
        ward_row = conn.execute("SELECT * FROM wards WHERE id = ?", (payload.wardId,)).fetchone()
        if ward_row is None:
            raise HTTPException(status_code=404, detail="Ward not found.")
        ward = _row_to_ward(ward_row)

        max_marks = max(1.0, float(payload.maxMarks or 30))
        marks_obtained = max(0.0, min(float(payload.marksObtained), max_marks))
        now_iso = datetime.now(timezone.utc).isoformat()
        created_notifs: list[NotificationItem] = []

        existing = conn.execute(
            """
            SELECT * FROM internal_assessments
            WHERE ward_id = ? AND semester = ? AND assessment_code = ? AND subject_code = ?
            """,
            (payload.wardId, payload.semester, payload.assessmentCode, payload.subjectCode),
        ).fetchone()

        if existing:
            prev_marks = format_mark(existing["marks_obtained"])
            conn.execute(
                """
                UPDATE internal_assessments
                SET previous_marks = ?, marks_obtained = ?, max_marks = ?, exam_date = ?,
                    subject_name = ?, assessment_name = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    prev_marks,
                    marks_obtained,
                    max_marks,
                    payload.examDate,
                    payload.subjectName,
                    payload.assessmentName,
                    now_iso,
                    existing["id"],
                ),
            )
            updated_row = conn.execute(
                "SELECT * FROM internal_assessments WHERE id = ?",
                (existing["id"],),
            ).fetchone()
            entry = _row_to_internal(updated_row)
            created_notifs.append(
                _insert_notification(
                    conn,
                    ward.id,
                    "mark_updated",
                    f"Updated {payload.assessmentCode} Marks: {payload.subjectName} ({payload.subjectCode})",
                    f"{ward.name}'s {payload.assessmentName} marks in {payload.subjectName} were updated from {prev_marks}/{format_mark(max_marks)} to {format_mark(marks_obtained)}/{format_mark(max_marks)}.",
                    payload.semester,
                    payload.subjectCode,
                    now_iso,
                    "warning",
                )
            )
        else:
            entry_id = f"ia-{uuid.uuid4().hex[:10]}"
            term_label = payload.termLabel or f"Semester {payload.semester}"
            conn.execute(
                "INSERT INTO internal_assessments VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    entry_id,
                    ward.id,
                    payload.semester,
                    term_label,
                    payload.assessmentCode,
                    payload.assessmentName,
                    payload.examDate,
                    payload.subjectCode,
                    payload.subjectName,
                    max_marks,
                    marks_obtained,
                    now_iso,
                    None,
                    None,
                ),
            )
            inserted_row = conn.execute(
                "SELECT * FROM internal_assessments WHERE id = ?",
                (entry_id,),
            ).fetchone()
            entry = _row_to_internal(inserted_row)
            created_notifs.append(
                _insert_notification(
                    conn,
                    ward.id,
                    "internal_published",
                    f"New {payload.assessmentCode} Marks Published: {payload.subjectName}",
                    f"{ward.name} scored {format_mark(marks_obtained)}/{format_mark(max_marks)} in {payload.subjectName} ({payload.assessmentName}, Semester {payload.semester}).",
                    payload.semester,
                    payload.subjectCode,
                    now_iso,
                    "info",
                )
            )

        pct = round_one_decimal((marks_obtained / max_marks) * 100)
        if pct < cfg.lowScoreThresholdPercent:
            created_notifs.append(
                _insert_notification(
                    conn,
                    ward.id,
                    "low_score_alert",
                    f"Attention Needed: {payload.subjectName} ({payload.subjectCode})",
                    f"{ward.name} scored {format_mark(marks_obtained)}/{format_mark(max_marks)} ({pct}%) in {payload.assessmentName}, below the {format_mark(cfg.lowScoreThresholdPercent)}% threshold.",
                    payload.semester,
                    payload.subjectCode,
                    now_iso,
                    "alert",
                )
            )

        conn.commit()
        return {"entry": entry, "notificationsCreated": created_notifs}
    finally:
        conn.close()


def publish_or_update_semester_result(
    session: SessionUser,
    payload: FacultyMarkActionRequest,
) -> dict[str, object]:
    if session.role != "faculty":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only authorized teachers or administrators can publish results.",
        )
    if not payload.wardId or payload.semester is None or not payload.subjects:
        raise HTTPException(status_code=400, detail="Missing required semester result fields.")

    cfg = get_institution_config()
    conn = _get_conn()
    try:
        ward_row = conn.execute("SELECT * FROM wards WHERE id = ?", (payload.wardId,)).fetchone()
        if ward_row is None:
            raise HTTPException(status_code=404, detail="Ward not found.")
        ward = _row_to_ward(ward_row)

        evaluated = [
            evaluate_subject_mark(
                s.subjectCode,
                s.subjectName,
                s.internalMarks,
                s.maxInternal,
                s.externalMarks,
                s.maxExternal,
                cfg,
            )
            for s in payload.subjects
        ]
        summary = summarize_semester_result(evaluated)
        now_iso = datetime.now(timezone.utc).isoformat()
        created_notifs: list[NotificationItem] = []

        existing = conn.execute(
            "SELECT * FROM semester_results WHERE ward_id = ? AND semester = ?",
            (ward.id, payload.semester),
        ).fetchone()

        if existing:
            old_total = format_mark(existing["total_marks"])
            old_max = format_mark(existing["max_total"])
            term_label = payload.termLabel or existing["term_label"]
            remarks = payload.remarks or existing["remarks"]
            conn.execute(
                """
                UPDATE semester_results
                SET term_label = ?, updated_at = ?, subjects_json = ?, total_marks = ?,
                    max_total = ?, percentage = ?, sgpa = ?, result_status = ?, remarks = ?
                WHERE id = ?
                """,
                (
                    term_label,
                    now_iso,
                    json.dumps([s.model_dump() for s in evaluated]),
                    summary["totalMarks"],
                    summary["maxTotal"],
                    summary["percentage"],
                    summary["sgpa"],
                    summary["resultStatus"],
                    remarks,
                    existing["id"],
                ),
            )
            saved_row = conn.execute(
                "SELECT * FROM semester_results WHERE id = ?",
                (existing["id"],),
            ).fetchone()
            saved = _row_to_result(saved_row)
            created_notifs.append(
                _insert_notification(
                    conn,
                    ward.id,
                    "mark_updated",
                    f"Semester {payload.semester} Results Updated",
                    f"{ward.name}'s Semester {payload.semester} result was updated from {old_total}/{old_max} to {saved.totalMarks}/{saved.maxTotal} ({saved.percentage}% — {saved.resultStatus}).",
                    payload.semester,
                    None,
                    now_iso,
                    "warning",
                )
            )
        else:
            res_id = f"res-{uuid.uuid4().hex[:10]}"
            term_label = payload.termLabel or f"Semester {payload.semester}"
            remarks = payload.remarks or (
                "Promoted" if summary["resultStatus"] == "Pass" else "Supplementary Required"
            )
            conn.execute(
                "INSERT INTO semester_results VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    res_id,
                    ward.id,
                    payload.semester,
                    term_label,
                    now_iso,
                    None,
                    json.dumps([s.model_dump() for s in evaluated]),
                    summary["totalMarks"],
                    summary["maxTotal"],
                    summary["percentage"],
                    summary["sgpa"],
                    summary["resultStatus"],
                    remarks,
                ),
            )
            saved_row = conn.execute(
                "SELECT * FROM semester_results WHERE id = ?",
                (res_id,),
            ).fetchone()
            saved = _row_to_result(saved_row)
            created_notifs.append(
                _insert_notification(
                    conn,
                    ward.id,
                    "result_published",
                    f"Semester {payload.semester} Examination Results Published",
                    f"{ward.name}'s Semester {payload.semester} results are now available: {saved.totalMarks}/{saved.maxTotal} ({saved.percentage}%) — Result: {saved.resultStatus}.",
                    payload.semester,
                    None,
                    now_iso,
                    "success" if saved.resultStatus == "Pass" else "alert",
                )
            )

        for subj in evaluated:
            if subj.percentage < cfg.lowScoreThresholdPercent or subj.status == "Fail":
                created_notifs.append(
                    _insert_notification(
                        conn,
                        ward.id,
                        "low_score_alert",
                        f"Subject Alert: {subj.subjectName} ({subj.subjectCode})",
                        f"{ward.name} scored {subj.totalMarks}/{subj.maxTotal} ({subj.percentage}%, Status: {subj.status}) in Semester {payload.semester}.",
                        payload.semester,
                        subj.subjectCode,
                        now_iso,
                        "alert",
                    )
                )

        conn.commit()
        return {"result": saved, "notificationsCreated": created_notifs}
    finally:
        conn.close()

