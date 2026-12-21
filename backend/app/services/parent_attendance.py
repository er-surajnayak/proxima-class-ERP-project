from __future__ import annotations

import sqlite3
from typing import Literal

from fastapi import HTTPException, status

from app.core.config import settings
from app.core.security import create_parent_token, verify_password
from app.db.attendance_db import get_connection
from app.schemas.parent_attendance import (
    AttendanceHistoryRecord,
    AttendanceHistoryResponse,
    OverallAttendanceSummary,
    ParentAttendanceDashboardResponse,
    ParentLoginResponse,
    ParentProfile,
    StudentProfile,
    SubjectAttendanceSummary,
    SubjectDetailResponse,
)


def _calculate_percentage(attended: int, total: int) -> float:
    if total <= 0:
        return 0.0
    return round((attended / total) * 100, 1)


def _fetch_parent_and_ward(
    conn: sqlite3.Connection, parent_id: int
) -> tuple[ParentProfile, StudentProfile]:
    row = conn.execute(
        """
        SELECT
            p.parent_id,
            p.name AS parent_name,
            p.username,
            p.email,
            s.student_id,
            s.name AS student_name,
            s.usn,
            s.class_name,
            s.section
        FROM parents p
        JOIN parent_student ps ON ps.parent_id = p.parent_id
        JOIN students s ON s.student_id = ps.student_id
        WHERE p.parent_id = ?
        """,
        (parent_id,),
    ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No linked ward found for this parent account.",
        )

    parent = ParentProfile(
        parent_id=row["parent_id"],
        name=row["parent_name"],
        username=row["username"],
        email=row["email"],
    )
    ward = StudentProfile(
        student_id=row["student_id"],
        name=row["student_name"],
        usn=row["usn"],
        class_name=row["class_name"],
        section=row["section"],
    )
    return parent, ward


def authenticate_parent(username_or_email: str, password: str) -> ParentLoginResponse:
    """Verify parent credentials and return signed token with linked ward profile."""
    normalized = username_or_email.strip().lower()
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT parent_id, password_hash
            FROM parents
            WHERE LOWER(username) = ? OR LOWER(email) = ?
            """,
            (normalized, normalized),
        ).fetchone()

        if row is None or not verify_password(password, row["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid parent username/email or password.",
            )

        parent, ward = _fetch_parent_and_ward(conn, row["parent_id"])

    token = create_parent_token(parent.parent_id, parent.username)
    return ParentLoginResponse(
        access_token=token,
        parent=parent,
        ward=ward,
        read_only=True,
    )


def get_parent_context(parent_id: int) -> tuple[ParentProfile, StudentProfile]:
    """Resolve authenticated parent and strictly linked ward."""
    with get_connection() as conn:
        return _fetch_parent_and_ward(conn, parent_id)


def _fetch_subject_summaries(
    conn: sqlite3.Connection, student_id: int, subject_id: int | None = None
) -> list[SubjectAttendanceSummary]:
    threshold = settings.attendance_threshold
    query = """
        SELECT
            sub.subject_id,
            sub.subject_code,
            sub.subject_name,
            sub.faculty_name,
            COUNT(att.attendance_id) AS total_classes,
            COALESCE(SUM(CASE WHEN att.status = 'Present' THEN 1 ELSE 0 END), 0) AS attended_classes,
            COALESCE(SUM(CASE WHEN att.status = 'Absent' THEN 1 ELSE 0 END), 0) AS absent_classes
        FROM subjects sub
        LEFT JOIN attendance att
            ON att.subject_id = sub.subject_id
            AND att.student_id = ?
    """
    params: list[int] = [student_id]
    if subject_id is not None:
        query += " WHERE sub.subject_id = ?"
        params.append(subject_id)

    query += """
        GROUP BY sub.subject_id, sub.subject_code, sub.subject_name, sub.faculty_name
        ORDER BY sub.subject_id ASC
    """
    rows = conn.execute(query, params).fetchall()

    summaries: list[SubjectAttendanceSummary] = []
    for row in rows:
        total = int(row["total_classes"])
        attended = int(row["attended_classes"])
        absent = int(row["absent_classes"])
        percentage = _calculate_percentage(attended, total)
        summaries.append(
            SubjectAttendanceSummary(
                subject_id=row["subject_id"],
                subject_code=row["subject_code"],
                subject_name=row["subject_name"],
                faculty_name=row["faculty_name"],
                total_classes=total,
                attended_classes=attended,
                absent_classes=absent,
                attendance_percentage=percentage,
                threshold=threshold,
                is_low_attendance=total > 0 and percentage < threshold,
            )
        )
    return summaries


def get_parent_dashboard(parent_id: int) -> ParentAttendanceDashboardResponse:
    """Build overall and subject-wise attendance dashboard for the parent's linked ward."""
    threshold = settings.attendance_threshold
    with get_connection() as conn:
        parent, ward = _fetch_parent_and_ward(conn, parent_id)
        subjects = _fetch_subject_summaries(conn, ward.student_id)

    total_classes = sum(s.total_classes for s in subjects)
    attended_classes = sum(s.attended_classes for s in subjects)
    absent_classes = sum(s.absent_classes for s in subjects)
    overall_percentage = _calculate_percentage(attended_classes, total_classes)
    warnings = [s for s in subjects if s.is_low_attendance]

    overall = OverallAttendanceSummary(
        total_classes=total_classes,
        attended_classes=attended_classes,
        absent_classes=absent_classes,
        attendance_percentage=overall_percentage,
        threshold=threshold,
        is_low_attendance=total_classes > 0 and overall_percentage < threshold,
        low_attendance_subjects_count=len(warnings),
    )

    return ParentAttendanceDashboardResponse(
        parent=parent,
        ward=ward,
        overall=overall,
        subjects=subjects,
        low_attendance_warnings=warnings,
        read_only=True,
    )


def get_subject_detail(
    parent_id: int,
    subject_id: int,
    status_filter: Literal["All", "Present", "Absent"] = "All",
) -> SubjectDetailResponse:
    """Return daily attendance records for one subject belonging strictly to the parent's ward."""
    with get_connection() as conn:
        _, ward = _fetch_parent_and_ward(conn, parent_id)
        summaries = _fetch_subject_summaries(conn, ward.student_id, subject_id=subject_id)
        if not summaries:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Subject not found.",
            )

        query = """
            SELECT
                att.attendance_id,
                att.subject_id,
                sub.subject_code,
                sub.subject_name,
                att.date,
                att.session_label,
                att.status
            FROM attendance att
            JOIN subjects sub ON sub.subject_id = att.subject_id
            WHERE att.student_id = ? AND att.subject_id = ?
        """
        params: list[object] = [ward.student_id, subject_id]
        if status_filter in ("Present", "Absent"):
            query += " AND att.status = ?"
            params.append(status_filter)

        query += " ORDER BY att.date DESC, att.attendance_id DESC"
        rows = conn.execute(query, params).fetchall()

    records = [
        AttendanceHistoryRecord(
            attendance_id=row["attendance_id"],
            subject_id=row["subject_id"],
            subject_code=row["subject_code"],
            subject_name=row["subject_name"],
            date=row["date"],
            session_label=row["session_label"],
            status=row["status"],
        )
        for row in rows
    ]

    return SubjectDetailResponse(
        ward=ward,
        subject=summaries[0],
        records=records,
        read_only=True,
    )


def get_attendance_history(
    parent_id: int,
    subject_id: int | None = None,
    status_filter: Literal["All", "Present", "Absent"] = "All",
) -> AttendanceHistoryResponse:
    """Return filterable daily attendance history strictly for the parent's linked ward."""
    with get_connection() as conn:
        _, ward = _fetch_parent_and_ward(conn, parent_id)
        query = """
            SELECT
                att.attendance_id,
                att.subject_id,
                sub.subject_code,
                sub.subject_name,
                att.date,
                att.session_label,
                att.status
            FROM attendance att
            JOIN subjects sub ON sub.subject_id = att.subject_id
            WHERE att.student_id = ?
        """
        params: list[object] = [ward.student_id]
        if subject_id is not None:
            query += " AND att.subject_id = ?"
            params.append(subject_id)
        if status_filter in ("Present", "Absent"):
            query += " AND att.status = ?"
            params.append(status_filter)

        query += " ORDER BY att.date DESC, att.attendance_id DESC"
        rows = conn.execute(query, params).fetchall()

    records = [
        AttendanceHistoryRecord(
            attendance_id=row["attendance_id"],
            subject_id=row["subject_id"],
            subject_code=row["subject_code"],
            subject_name=row["subject_name"],
            date=row["date"],
            session_label=row["session_label"],
            status=row["status"],
        )
        for row in rows
    ]

    return AttendanceHistoryResponse(
        ward=ward,
        total_records=len(records),
        records=records,
        read_only=True,
    )
