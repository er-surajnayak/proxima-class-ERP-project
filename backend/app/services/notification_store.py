import asyncio
import secrets
import sqlite3
from collections import defaultdict
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from app.core.config import settings
from app.core.security import hash_password, verify_password
from app.schemas.notifications import (
    AttendanceSummary,
    DemoAccountInfo,
    NotificationCategory,
    NotificationItem,
    NotificationListResponse,
    NotificationPriority,
    NotificationStatusFilter,
    NotificationViewFilter,
    StudentProfile,
)

ATTENDANCE_THRESHOLD = 75.0
CATEGORIES: tuple[NotificationCategory, ...] = (
    "Assignment",
    "Attendance",
    "Examination",
    "Event",
)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).isoformat()


class NotificationBroadcaster:
    """In-process pub/sub broadcaster for real-time SSE notification alerts."""

    def __init__(self) -> None:
        self._subscribers: dict[str, set[asyncio.Queue[dict[str, Any]]]] = defaultdict(set)

    def subscribe(self, student_id: str) -> asyncio.Queue[dict[str, Any]]:
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=32)
        self._subscribers[student_id].add(queue)
        return queue

    def unsubscribe(self, student_id: str, queue: asyncio.Queue[dict[str, Any]]) -> None:
        self._subscribers[student_id].discard(queue)
        if not self._subscribers[student_id]:
            self._subscribers.pop(student_id, None)

    async def publish(self, student_id: str, event_type: str, data: dict[str, Any]) -> None:
        queues = list(self._subscribers.get(student_id, ()))
        for queue in queues:
            if queue.full():
                try:
                    queue.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            await queue.put({"event": event_type, "data": data})


broadcaster = NotificationBroadcaster()


class StudentNotificationStore:
    """SQLite-backed store for student auth, notification feeds, and history."""

    def __init__(self, db_path: str | Path | None = None) -> None:
        base_dir = Path(__file__).resolve().parents[2]
        raw_path = Path(db_path or settings.notifications_db_path)
        self.db_path = raw_path if raw_path.is_absolute() else base_dir / raw_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()
        self._seed_demo_data()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with closing(self._connect()) as conn, conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS students (
                    student_id TEXT PRIMARY KEY,
                    full_name TEXT NOT NULL,
                    email TEXT NOT NULL,
                    department TEXT NOT NULL,
                    semester INTEGER NOT NULL,
                    section TEXT NOT NULL,
                    attendance_percentage REAL NOT NULL,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS notifications (
                    id TEXT PRIMARY KEY,
                    student_id TEXT NOT NULL,
                    category TEXT NOT NULL CHECK(category IN ('Assignment', 'Attendance', 'Examination', 'Event')),
                    title TEXT NOT NULL,
                    message TEXT NOT NULL,
                    priority TEXT NOT NULL CHECK(priority IN ('high', 'medium', 'low')),
                    source_module TEXT NOT NULL,
                    action_label TEXT NOT NULL,
                    due_or_event_date TEXT,
                    is_read INTEGER NOT NULL DEFAULT 0,
                    read_at TEXT,
                    is_archived INTEGER NOT NULL DEFAULT 0,
                    archived_at TEXT,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (student_id) REFERENCES students(student_id)
                );

                CREATE INDEX IF NOT EXISTS idx_notifications_student_created
                ON notifications(student_id, created_at DESC);

                CREATE TABLE IF NOT EXISTS revoked_tokens (
                    jti TEXT PRIMARY KEY,
                    revoked_at TEXT NOT NULL
                );
                """
            )

    def _seed_demo_data(self) -> None:
        with closing(self._connect()) as conn, conn:
            existing = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
            if existing > 0:
                return

            now = _utc_now()
            demo_password_hash = hash_password("Student@123")
            students = [
                (
                    "STU2026001",
                    "Gaurav Sharma",
                    "gaurav.sharma@proximaclass.edu",
                    "Computer Science & Engineering",
                    5,
                    "CSE-A",
                    71.4,
                    demo_password_hash,
                    _iso(now - timedelta(days=120)),
                ),
                (
                    "STU2026002",
                    "Ananya Rao",
                    "ananya.rao@proximaclass.edu",
                    "Electronics & Communication",
                    5,
                    "ECE-B",
                    86.5,
                    demo_password_hash,
                    _iso(now - timedelta(days=120)),
                ),
                (
                    "STU2026003",
                    "Rohan Verma",
                    "rohan.verma@proximaclass.edu",
                    "Information Technology",
                    3,
                    "IT-A",
                    68.5,
                    demo_password_hash,
                    _iso(now - timedelta(days=120)),
                ),
            ]
            conn.executemany(
                """
                INSERT INTO students (
                    student_id, full_name, email, department, semester, section,
                    attendance_percentage, password_hash, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                students,
            )

            notifications: list[tuple[Any, ...]] = []
            for student_id, _, _, _, _, _, attendance_pct, _, _ in students:
                notifications.extend(self._build_seed_notifications(student_id, attendance_pct, now))

            conn.executemany(
                """
                INSERT INTO notifications (
                    id, student_id, category, title, message, priority,
                    source_module, action_label, due_or_event_date,
                    is_read, read_at, is_archived, archived_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                notifications,
            )

    def _build_seed_notifications(
        self, student_id: str, attendance_pct: float, now: datetime
    ) -> list[tuple[Any, ...]]:
        is_low = attendance_pct < ATTENDANCE_THRESHOLD
        attendance_msg = (
            f"Attendance dropped to {attendance_pct:.1f}% (below the 75% minimum requirement). "
            "Check your attendance status and attend upcoming lectures to avoid exam detention."
            if is_low
            else f"Your overall attendance is {attendance_pct:.1f}%. Check your attendance status for subject-wise logs."
        )
        attendance_priority: NotificationPriority = "high" if is_low else "low"

        seed_rows = [
            # Active unread & read notifications across all 4 categories
            (
                f"ntf_{student_id}_01",
                student_id,
                "Attendance",
                "Low Attendance Alert: Below 75%" if is_low else "Weekly Attendance Summary",
                attendance_msg,
                attendance_priority,
                "Attendance Tracker",
                "Check Attendance",
                _iso(now + timedelta(days=3)),
                0,
                None,
                0,
                None,
                _iso(now - timedelta(minutes=18)),
            ),
            (
                f"ntf_{student_id}_02",
                student_id,
                "Assignment",
                "DBMS Normalization & SQL Lab Due",
                "Submit your assignment by Monday. Late submissions incur a 10% grade penalty.",
                "high",
                "Assignments & Coursework",
                "Open Assignment",
                _iso(now + timedelta(days=3)),
                0,
                None,
                0,
                None,
                _iso(now - timedelta(hours=2)),
            ),
            (
                f"ntf_{student_id}_03",
                student_id,
                "Examination",
                "Mid-Semester Exam Timetable Released",
                "Your exam timetable has been released. Verify subject codes, reporting times, and room allocations.",
                "high",
                "Examination Cell",
                "View Timetable",
                _iso(now + timedelta(days=9)),
                0,
                None,
                0,
                None,
                _iso(now - timedelta(hours=5)),
            ),
            (
                f"ntf_{student_id}_04",
                student_id,
                "Event",
                "Annual College Tech & Cultural Fest",
                "College fest will be held tomorrow at the Main Auditorium starting 9:30 AM.",
                "medium",
                "Campus Events & Circulars",
                "View Schedule",
                _iso(now + timedelta(days=1)),
                0,
                None,
                0,
                None,
                _iso(now - timedelta(hours=8)),
            ),
            (
                f"ntf_{student_id}_05",
                student_id,
                "Assignment",
                "New Assignment Posted: Operating Systems Scheduler",
                "Lab 4 process scheduling simulation uploaded by Prof. Manith. Submission deadline is next Friday.",
                "medium",
                "Assignments & Coursework",
                "View Brief",
                _iso(now + timedelta(days=7)),
                1,
                _iso(now - timedelta(hours=6)),
                0,
                None,
                _iso(now - timedelta(days=1)),
            ),
            (
                f"ntf_{student_id}_06",
                student_id,
                "Examination",
                "Internal Assessment II Dates Confirmed",
                "Internal Assessment II begins on the 28th of this month. Syllabus covers Modules 1 to 3.",
                "medium",
                "Examination Cell",
                "Check Dates",
                _iso(now + timedelta(days=10)),
                1,
                _iso(now - timedelta(days=1)),
                0,
                None,
                _iso(now - timedelta(days=2)),
            ),
            (
                f"ntf_{student_id}_07",
                student_id,
                "Event",
                "Cloud Architecture & AI Systems Seminar",
                "Industry workshop by IBM Cloud engineers this Thursday in Seminar Hall B. Register for participation certificate.",
                "low",
                "Campus Events & Circulars",
                "Register Seat",
                _iso(now + timedelta(days=4)),
                1,
                _iso(now - timedelta(days=1, hours=4)),
                0,
                None,
                _iso(now - timedelta(days=2, hours=5)),
            ),
            # Previous / archived notification history
            (
                f"ntf_{student_id}_08",
                student_id,
                "Examination",
                "Previous Semester Revaluation Results Published",
                "Semester IV revaluation and supplementary results have been published on the Student Marks portal.",
                "medium",
                "Examination Cell",
                "View Results",
                _iso(now - timedelta(days=12)),
                1,
                _iso(now - timedelta(days=11)),
                1,
                _iso(now - timedelta(days=10)),
                _iso(now - timedelta(days=12)),
            ),
            (
                f"ntf_{student_id}_09",
                student_id,
                "Event",
                "National Holiday Notice: Campus Closed",
                "Classes and administrative offices remained closed on account of the regional public holiday.",
                "low",
                "Campus Events & Circulars",
                "View Circular",
                _iso(now - timedelta(days=16)),
                1,
                _iso(now - timedelta(days=16)),
                1,
                _iso(now - timedelta(days=15)),
                _iso(now - timedelta(days=18)),
            ),
            (
                f"ntf_{student_id}_10",
                student_id,
                "Assignment",
                "Computer Networks Packet Analysis Graded",
                "Assignment 2 submission window closed and grades have been synced to your academic record.",
                "low",
                "Assignments & Coursework",
                "Review Feedback",
                _iso(now - timedelta(days=20)),
                1,
                _iso(now - timedelta(days=19)),
                1,
                _iso(now - timedelta(days=18)),
                _iso(now - timedelta(days=21)),
            ),
        ]
        return seed_rows

    def _row_to_student(self, row: sqlite3.Row) -> StudentProfile:
        pct = float(row["attendance_percentage"])
        return StudentProfile(
            student_id=row["student_id"],
            full_name=row["full_name"],
            email=row["email"],
            department=row["department"],
            semester=int(row["semester"]),
            section=row["section"],
            attendance_percentage=pct,
            attendance_threshold=ATTENDANCE_THRESHOLD,
            is_attendance_low=pct < ATTENDANCE_THRESHOLD,
        )

    def _row_to_notification(self, row: sqlite3.Row) -> NotificationItem:
        return NotificationItem(
            id=row["id"],
            student_id=row["student_id"],
            category=row["category"],
            title=row["title"],
            message=row["message"],
            priority=row["priority"],
            source_module=row["source_module"],
            action_label=row["action_label"],
            due_or_event_date=row["due_or_event_date"],
            is_read=bool(row["is_read"]),
            read_at=row["read_at"],
            is_archived=bool(row["is_archived"]),
            archived_at=row["archived_at"],
            created_at=row["created_at"],
        )

    def authenticate_student(self, student_id: str, password: str) -> StudentProfile | None:
        normalized_id = student_id.strip().upper()
        with closing(self._connect()) as conn:
            row = conn.execute(
                "SELECT * FROM students WHERE UPPER(student_id) = ?",
                (normalized_id,),
            ).fetchone()
            if row is None or not verify_password(password, row["password_hash"]):
                return None
            return self._row_to_student(row)

    def get_student(self, student_id: str) -> StudentProfile | None:
        with closing(self._connect()) as conn:
            row = conn.execute(
                "SELECT * FROM students WHERE student_id = ?",
                (student_id,),
            ).fetchone()
            return self._row_to_student(row) if row else None

    def list_demo_accounts(self) -> list[DemoAccountInfo]:
        with closing(self._connect()) as conn:
            rows = conn.execute(
                "SELECT student_id, full_name, department, attendance_percentage FROM students ORDER BY student_id"
            ).fetchall()
            return [
                DemoAccountInfo(
                    student_id=row["student_id"],
                    full_name=row["full_name"],
                    department=row["department"],
                    attendance_percentage=float(row["attendance_percentage"]),
                    password_hint="Student@123",
                )
                for row in rows
            ]

    def revoke_token(self, jti: str) -> None:
        with closing(self._connect()) as conn, conn:
            conn.execute(
                "INSERT OR IGNORE INTO revoked_tokens (jti, revoked_at) VALUES (?, ?)",
                (jti, _iso(_utc_now())),
            )

    def is_token_revoked(self, jti: str) -> bool:
        with closing(self._connect()) as conn:
            row = conn.execute(
                "SELECT 1 FROM revoked_tokens WHERE jti = ?",
                (jti,),
            ).fetchone()
            return row is not None

    def list_notifications(
        self,
        student_id: str,
        category: str | None = None,
        status: NotificationStatusFilter = "all",
        view: NotificationViewFilter = "active",
        search: str | None = None,
    ) -> NotificationListResponse:
        student = self.get_student(student_id)
        if not student:
            raise ValueError("Student not found.")

        with closing(self._connect()) as conn:
            all_rows = conn.execute(
                "SELECT * FROM notifications WHERE student_id = ? ORDER BY created_at DESC",
                (student_id,),
            ).fetchall()

        all_items = [self._row_to_notification(row) for row in all_rows]

        active_items = [item for item in all_items if not item.is_archived]
        history_items = [item for item in all_items if item.is_archived or item.is_read]

        unread_count = sum(1 for item in active_items if not item.is_read)
        category_counts = {cat: 0 for cat in CATEGORIES}
        unread_by_category = {cat: 0 for cat in CATEGORIES}
        for item in active_items:
            category_counts[item.category] = category_counts.get(item.category, 0) + 1
            if not item.is_read:
                unread_by_category[item.category] = unread_by_category.get(item.category, 0) + 1

        if view == "active":
            filtered = active_items
        elif view == "history":
            filtered = history_items
        else:
            filtered = all_items

        if category and category != "all":
            filtered = [item for item in filtered if item.category == category]

        if status == "unread":
            filtered = [item for item in filtered if not item.is_read]
        elif status == "read":
            filtered = [item for item in filtered if item.is_read]

        if search and search.strip():
            term = search.strip().lower()
            filtered = [
                item
                for item in filtered
                if term in item.title.lower()
                or term in item.message.lower()
                or term in item.category.lower()
                or term in item.source_module.lower()
            ]

        is_low = student.attendance_percentage < ATTENDANCE_THRESHOLD
        attendance_summary = AttendanceSummary(
            percentage=student.attendance_percentage,
            threshold=ATTENDANCE_THRESHOLD,
            is_below_threshold=is_low,
            status_label="Below 75% Threshold" if is_low else "Good Standing",
        )

        return NotificationListResponse(
            items=filtered,
            total=len(filtered),
            unread_count=unread_count,
            history_count=len(history_items),
            category_counts=category_counts,
            unread_by_category=unread_by_category,
            attendance_summary=attendance_summary,
        )

    def set_read_status(self, student_id: str, notification_id: str, is_read: bool) -> NotificationItem | None:
        read_at = _iso(_utc_now()) if is_read else None
        with closing(self._connect()) as conn, conn:
            cursor = conn.execute(
                """
                UPDATE notifications
                SET is_read = ?, read_at = ?
                WHERE id = ? AND student_id = ?
                """,
                (1 if is_read else 0, read_at, notification_id, student_id),
            )
            if cursor.rowcount == 0:
                return None
            row = conn.execute(
                "SELECT * FROM notifications WHERE id = ? AND student_id = ?",
                (notification_id, student_id),
            ).fetchone()
            return self._row_to_notification(row) if row else None

    def mark_all_read(self, student_id: str, category: NotificationCategory | None = None) -> int:
        now_iso = _iso(_utc_now())
        with closing(self._connect()) as conn, conn:
            if category:
                cursor = conn.execute(
                    """
                    UPDATE notifications
                    SET is_read = 1, read_at = ?
                    WHERE student_id = ? AND is_read = 0 AND is_archived = 0 AND category = ?
                    """,
                    (now_iso, student_id, category),
                )
            else:
                cursor = conn.execute(
                    """
                    UPDATE notifications
                    SET is_read = 1, read_at = ?
                    WHERE student_id = ? AND is_read = 0 AND is_archived = 0
                    """,
                    (now_iso, student_id),
                )
            return cursor.rowcount

    def set_archived_status(
        self, student_id: str, notification_id: str, is_archived: bool
    ) -> NotificationItem | None:
        now_iso = _iso(_utc_now())
        archived_at = now_iso if is_archived else None
        with closing(self._connect()) as conn, conn:
            if is_archived:
                cursor = conn.execute(
                    """
                    UPDATE notifications
                    SET is_archived = 1, archived_at = ?, is_read = 1, read_at = COALESCE(read_at, ?)
                    WHERE id = ? AND student_id = ?
                    """,
                    (archived_at, now_iso, notification_id, student_id),
                )
            else:
                cursor = conn.execute(
                    """
                    UPDATE notifications
                    SET is_archived = 0, archived_at = NULL
                    WHERE id = ? AND student_id = ?
                    """,
                    (notification_id, student_id),
                )
            if cursor.rowcount == 0:
                return None
            row = conn.execute(
                "SELECT * FROM notifications WHERE id = ? AND student_id = ?",
                (notification_id, student_id),
            ).fetchone()
            return self._row_to_notification(row) if row else None

    def create_notification(
        self,
        student_id: str,
        category: NotificationCategory,
        title: str,
        message: str,
        priority: NotificationPriority = "medium",
        source_module: str | None = None,
        action_label: str | None = None,
        due_or_event_date: str | None = None,
    ) -> NotificationItem:
        module_defaults: dict[NotificationCategory, tuple[str, str]] = {
            "Assignment": ("Assignments & Coursework", "Open Assignment"),
            "Attendance": ("Attendance Tracker", "Check Attendance"),
            "Examination": ("Examination Cell", "View Timetable"),
            "Event": ("Campus Events & Circulars", "View Event"),
        }
        default_module, default_action = module_defaults[category]
        now_iso = _iso(_utc_now())
        notif_id = f"ntf_{secrets.token_hex(6)}"

        with closing(self._connect()) as conn, conn:
            conn.execute(
                """
                INSERT INTO notifications (
                    id, student_id, category, title, message, priority,
                    source_module, action_label, due_or_event_date,
                    is_read, read_at, is_archived, archived_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, 0, NULL, ?)
                """,
                (
                    notif_id,
                    student_id,
                    category,
                    title,
                    message,
                    priority,
                    source_module or default_module,
                    action_label or default_action,
                    due_or_event_date,
                    now_iso,
                ),
            )
            row = conn.execute(
                "SELECT * FROM notifications WHERE id = ?",
                (notif_id,),
            ).fetchone()
        return self._row_to_notification(row)

    def update_attendance_and_check_alert(
        self, student_id: str, attendance_percentage: float, course_name: str
    ) -> tuple[StudentProfile, NotificationItem | None]:
        with closing(self._connect()) as conn, conn:
            conn.execute(
                "UPDATE students SET attendance_percentage = ? WHERE student_id = ?",
                (round(attendance_percentage, 1), student_id),
            )
        student = self.get_student(student_id)
        if not student:
            raise ValueError("Student not found.")

        created_alert: NotificationItem | None = None
        if attendance_percentage < ATTENDANCE_THRESHOLD:
            created_alert = self.create_notification(
                student_id=student_id,
                category="Attendance",
                title=f"Low Attendance Warning: {course_name} ({attendance_percentage:.1f}%)",
                message=(
                    f"Your attendance in {course_name} is now {attendance_percentage:.1f}%, "
                    "which is below the mandatory 75.0% requirement. Check your attendance status immediately."
                ),
                priority="high",
                source_module="Attendance Tracker",
                action_label="Check Attendance",
                due_or_event_date=_iso(_utc_now() + timedelta(days=2)),
            )
        return student, created_alert


notification_store = StudentNotificationStore()
