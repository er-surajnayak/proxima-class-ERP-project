from typing import Literal

from pydantic import BaseModel, Field

NotificationCategory = Literal["Assignment", "Attendance", "Examination", "Event"]
NotificationPriority = Literal["high", "medium", "low"]
NotificationStatusFilter = Literal["all", "unread", "read"]
NotificationViewFilter = Literal["active", "history", "all"]


class StudentLoginRequest(BaseModel):
    """Credentials submitted by a student to log into the notification portal."""

    student_id: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=4, max_length=128)


class StudentProfile(BaseModel):
    """Authenticated student profile and attendance threshold status."""

    student_id: str
    full_name: str
    email: str
    department: str
    semester: int
    section: str
    attendance_percentage: float
    attendance_threshold: float = 75.0
    is_attendance_low: bool


class LoginResponse(BaseModel):
    """Session token and student profile returned after login."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int
    student: StudentProfile


class LogoutResponse(BaseModel):
    """Confirmation returned after invalidating the active session."""

    message: str


class DemoAccountInfo(BaseModel):
    """Non-sensitive demo student metadata for local evaluation."""

    student_id: str
    full_name: str
    department: str
    attendance_percentage: float
    password_hint: str


class NotificationItem(BaseModel):
    """Single student notification record."""

    id: str
    student_id: str
    category: NotificationCategory
    title: str
    message: str
    priority: NotificationPriority
    source_module: str
    action_label: str
    due_or_event_date: str | None = None
    is_read: bool
    read_at: str | None = None
    is_archived: bool
    archived_at: str | None = None
    created_at: str


class AttendanceSummary(BaseModel):
    """Current student attendance status relative to the 75% minimum policy."""

    percentage: float
    threshold: float = 75.0
    is_below_threshold: bool
    status_label: str


class NotificationListResponse(BaseModel):
    """Paginated/filtered notification payload with aggregate counters."""

    items: list[NotificationItem]
    total: int
    unread_count: int
    history_count: int
    category_counts: dict[str, int]
    unread_by_category: dict[str, int]
    attendance_summary: AttendanceSummary


class MarkReadRequest(BaseModel):
    """Toggle read or unread state of a notification."""

    is_read: bool = True


class ArchiveRequest(BaseModel):
    """Move a notification into or out of notification history."""

    is_archived: bool = True


class MarkAllReadRequest(BaseModel):
    """Optional category filter when marking notifications as read."""

    category: NotificationCategory | None = None


class MarkAllReadResponse(BaseModel):
    """Count of notifications updated by mark-all-read."""

    updated_count: int


class SimulateNotificationRequest(BaseModel):
    """Payload to dispatch a live notification alert for testing."""

    category: NotificationCategory | None = None
    title: str | None = Field(default=None, max_length=160)
    message: str | None = Field(default=None, max_length=500)
    priority: NotificationPriority | None = None
    due_or_event_date: str | None = Field(default=None, max_length=64)


class AttendanceCheckRequest(BaseModel):
    """Update student attendance percentage and trigger <75% alert if applicable."""

    attendance_percentage: float = Field(..., ge=0.0, le=100.0)
    course_name: str = Field(default="Overall Semester Attendance", min_length=2, max_length=120)
