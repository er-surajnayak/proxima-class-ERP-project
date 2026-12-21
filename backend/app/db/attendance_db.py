from __future__ import annotations

import sqlite3
from datetime import date, timedelta
from pathlib import Path

from app.core.config import settings
from app.core.security import hash_password

BACKEND_ROOT = Path(__file__).resolve().parents[2]


def get_db_path() -> Path:
    """Resolve the SQLite database file path relative to the backend directory."""
    configured = Path(settings.attendance_db_path)
    return configured if configured.is_absolute() else BACKEND_ROOT / configured


def get_connection() -> sqlite3.Connection:
    """Open a SQLite connection with row dictionary access and foreign keys enabled."""
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_attendance_db() -> None:
    """Create parent-side attendance tables and seed realistic academic data if empty."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS parents (
                parent_id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                username TEXT NOT NULL UNIQUE,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS students (
                student_id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                usn TEXT NOT NULL UNIQUE,
                class_name TEXT NOT NULL,
                section TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS parent_student (
                parent_id INTEGER NOT NULL UNIQUE,
                student_id INTEGER NOT NULL UNIQUE,
                PRIMARY KEY (parent_id, student_id),
                FOREIGN KEY (parent_id) REFERENCES parents(parent_id) ON DELETE CASCADE,
                FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS subjects (
                subject_id INTEGER PRIMARY KEY AUTOINCREMENT,
                subject_code TEXT NOT NULL UNIQUE,
                subject_name TEXT NOT NULL,
                faculty_name TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS attendance (
                attendance_id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER NOT NULL,
                subject_id INTEGER NOT NULL,
                date TEXT NOT NULL,
                session_label TEXT NOT NULL,
                status TEXT NOT NULL CHECK (status IN ('Present', 'Absent')),
                FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
                FOREIGN KEY (subject_id) REFERENCES subjects(subject_id) ON DELETE CASCADE
            );
            """
        )

        existing = conn.execute("SELECT COUNT(*) FROM parents").fetchone()[0]
        if existing > 0:
            return

        _seed_demo_data(conn)
        conn.commit()


def _build_session_dates(total_classes: int, start_date: date, day_step: int = 1) -> list[str]:
    """Generate weekday session dates ending in the current academic term."""
    dates: list[str] = []
    cursor = start_date
    while len(dates) < total_classes:
        if cursor.weekday() < 5:  # Monday to Friday
            dates.append(cursor.isoformat())
        cursor += timedelta(days=day_step)
    return dates


def _spread_absent_indices(total_classes: int, absent_count: int) -> set[int]:
    """Distribute absent sessions deterministically across a subject's timeline."""
    if absent_count <= 0:
        return set()
    step = max(1, total_classes // absent_count)
    indices: set[int] = set()
    idx = total_classes - 1
    while len(indices) < absent_count and idx >= 0:
        indices.add(idx)
        idx -= step
    fill = total_classes - 1
    while len(indices) < absent_count and fill >= 0:
        indices.add(fill)
        fill -= 1
    return indices


def _seed_subject_attendance(
    conn: sqlite3.Connection,
    student_id: int,
    subject_id: int,
    total_classes: int,
    attended_classes: int,
    start_date: date,
    session_label: str,
) -> None:
    absent_count = total_classes - attended_classes
    absent_indices = _spread_absent_indices(total_classes, absent_count)
    session_dates = _build_session_dates(total_classes, start_date)

    rows = [
        (
            student_id,
            subject_id,
            session_dates[i],
            session_label,
            "Absent" if i in absent_indices else "Present",
        )
        for i in range(total_classes)
    ]
    conn.executemany(
        """
        INSERT INTO attendance (student_id, subject_id, date, session_label, status)
        VALUES (?, ?, ?, ?, ?)
        """,
        rows,
    )


def _seed_demo_data(conn: sqlite3.Connection) -> None:
    """Populate two independent parent-ward accounts and subject-wise daily records."""
    # Parents
    conn.execute(
        """
        INSERT INTO parents (parent_id, name, username, email, password_hash)
        VALUES (?, ?, ?, ?, ?)
        """,
        (
            1,
            "Ananya Sharma",
            "ananya.parent",
            "ananya.sharma@parent.proxima.edu",
            hash_password("Parent@123"),
        ),
    )
    conn.execute(
        """
        INSERT INTO parents (parent_id, name, username, email, password_hash)
        VALUES (?, ?, ?, ?, ?)
        """,
        (
            2,
            "Rajesh Kulkarni",
            "rajesh.parent",
            "rajesh.k@parent.proxima.edu",
            hash_password("Parent@456"),
        ),
    )

    # Students (wards)
    conn.execute(
        """
        INSERT INTO students (student_id, name, usn, class_name, section)
        VALUES (?, ?, ?, ?, ?)
        """,
        (101, "Aarav Sharma", "1PX24CS014", "B.E. Computer Science - Sem 4", "A"),
    )
    conn.execute(
        """
        INSERT INTO students (student_id, name, usn, class_name, section)
        VALUES (?, ?, ?, ?, ?)
        """,
        (102, "Diya Kulkarni", "1PX24CS029", "B.E. Computer Science - Sem 4", "B"),
    )

    # Parent -> Student strict links
    conn.execute("INSERT INTO parent_student (parent_id, student_id) VALUES (?, ?)", (1, 101))
    conn.execute("INSERT INTO parent_student (parent_id, student_id) VALUES (?, ?)", (2, 102))

    # Subjects
    subjects = [
        (1, "CS401", "Python", "Dr. Priya Nair"),
        (2, "MA402", "Mathematics", "Prof. Karthik Rao"),
        (3, "PH403", "Physics", "Dr. Meera Iyer"),
        (4, "HS404", "English", "Prof. Rohan Verma"),
        (5, "CH405", "Chemistry", "Dr. Kavita Menon"),
    ]
    conn.executemany(
        """
        INSERT INTO subjects (subject_id, subject_code, subject_name, faculty_name)
        VALUES (?, ?, ?, ?)
        """,
        subjects,
    )

    # Ward 101 (Aarav Sharma): matches exact counts from the specification guide
    # Python 36/40 (90%), Mathematics 40/50 (80%), Physics 27/30 (90%),
    # English 38/40 (95%), Chemistry 14/20 (70% - below 75% threshold)
    ward_1_specs = [
        (1, 40, 36, date(2026, 9, 7), "09:00 AM Lecture"),
        (2, 50, 40, date(2026, 8, 24), "10:15 AM Lecture"),
        (3, 30, 27, date(2026, 9, 21), "11:30 AM Lab / Lecture"),
        (4, 40, 38, date(2026, 9, 7), "01:45 PM Seminar"),
        (5, 20, 14, date(2026, 10, 5), "03:00 PM Lecture"),
    ]
    for subject_id, total, attended, start_dt, label in ward_1_specs:
        _seed_subject_attendance(conn, 101, subject_id, total, attended, start_dt, label)

    # Ward 102 (Diya Kulkarni): distinct ward data for access-isolation testing
    ward_2_specs = [
        (1, 40, 34, date(2026, 9, 7), "09:00 AM Lecture"),
        (2, 50, 36, date(2026, 8, 24), "10:15 AM Lecture"),  # 72% (low)
        (3, 30, 20, date(2026, 9, 21), "11:30 AM Lab / Lecture"),  # 66.7% (low)
        (4, 40, 37, date(2026, 9, 7), "01:45 PM Seminar"),
        (5, 20, 17, date(2026, 10, 5), "03:00 PM Lecture"),
    ]
    for subject_id, total, attended, start_dt, label in ward_2_specs:
        _seed_subject_attendance(conn, 102, subject_id, total, attended, start_dt, label)
