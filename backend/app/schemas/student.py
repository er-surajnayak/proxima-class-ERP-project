from typing import Literal

from pydantic import BaseModel, Field


class StudentLoginRequest(BaseModel):
    """Credentials submitted from the student login portal."""

    identifier: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=4, max_length=128)
    remember_me: bool = False


class StudentRegisterRequest(BaseModel):
    """New student account registration payload."""

    full_name: str = Field(..., min_length=2, max_length=100)
    student_code: str = Field(..., min_length=3, max_length=40)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)
    program: str = Field(default="B.Tech Computer Science & Engineering", min_length=2, max_length=120)
    semester: int = Field(default=1, ge=1, le=12)
    section: str = Field(default="A", min_length=1, max_length=24)
    batch: str = Field(default="2026-2030", min_length=4, max_length=24)
    guardian_name: str = Field(default="Parent / Guardian", min_length=2, max_length=100)
    guardian_email: str = Field(..., min_length=5, max_length=120)
    guardian_phone: str = Field(..., min_length=7, max_length=24)
    photo_data_url: str | None = Field(default=None, max_length=2_000_000)


class StudentOnboardingRequest(BaseModel):
    """Initial credentials & profile setup submitted right after sign-up."""

    phone: str = Field(..., min_length=7, max_length=24)
    guardian_name: str = Field(..., min_length=2, max_length=100)
    guardian_email: str | None = Field(default=None, min_length=5, max_length=120)
    guardian_phone: str = Field(..., min_length=7, max_length=24)
    mentor_name: str = Field(..., min_length=2, max_length=100)
    photo_data_url: str | None = Field(default=None, max_length=2_000_000)


class StudentProfile(BaseModel):
    """Authenticated student profile metadata."""

    id: str
    student_code: str
    full_name: str
    email: str
    program: str
    semester: int
    section: str
    batch: str
    mentor_name: str
    cgpa: float
    credits_completed: int
    total_credits: int
    academic_standing: str
    avatar_initials: str
    phone: str
    guardian_name: str
    guardian_email: str
    guardian_phone: str
    photo_data_url: str | None = None
    last_login: str


class StudentProfileUpdateRequest(BaseModel):
    """Editable student profile fields (locked academic fields cannot be altered)."""

    phone: str | None = Field(default=None, min_length=7, max_length=24)
    photo_data_url: str | None = Field(default=None, max_length=2_000_000)


class ChangePasswordRequest(BaseModel):
    """Password change request for an authenticated student."""

    current_password: str = Field(..., min_length=4, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class StudentLoginResponse(BaseModel):
    """Bearer session payload returned upon successful student login."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    auth_source: Literal["supabase", "local_dev"]
    student: StudentProfile


class StudentKPIs(BaseModel):
    """Top-level metrics shown on the student Carbon dashboard."""

    overall_attendance_pct: float
    classes_attended: int
    total_classes: int
    pending_assignments_count: int
    current_cgpa: float
    credits_completed: int
    total_credits: int
    next_class_summary: str


class TimetableSlot(BaseModel):
    """Single scheduled class session."""

    id: str
    day: str
    start_time: str
    end_time: str
    course_code: str
    course_name: str
    faculty: str
    room: str
    session_type: Literal["Lecture", "Lab", "Tutorial"]
    status: Literal["Completed", "In Progress", "Upcoming"]


class AttendanceRecord(BaseModel):
    """Course-wise attendance summary."""

    course_code: str
    course_name: str
    faculty: str
    attended_classes: int
    total_classes: int
    percentage: float
    status: Literal["Healthy", "Attention Needed"]


class AssignmentItem(BaseModel):
    """Course assignment entry with submission state."""

    id: str
    course_code: str
    course_name: str
    title: str
    due_date: str
    status: Literal["Pending", "Submitted", "Graded"]
    priority: Literal["High", "Medium", "Low"]
    score: int | None = None
    max_score: int = 100
    submitted_at: str | None = None
    submission_note: str | None = None


class AssignmentSubmissionRequest(BaseModel):
    """Payload to submit or update a student assignment."""

    submission_note: str | None = Field(default=None, max_length=500)


class GradeRecord(BaseModel):
    """Semester course assessment and grade summary."""

    course_code: str
    course_name: str
    credits: int
    internal_marks: int
    exam_marks: int
    total_marks: int
    grade: str
    grade_points: float


class AnnouncementItem(BaseModel):
    """Academic or campus announcement relevant to the student."""

    id: str
    title: str
    category: Literal["Academic", "Examination", "Campus", "Placement"]
    posted_by: str
    posted_at: str
    summary: str


class StudentDashboardResponse(BaseModel):
    """Full dashboard payload for an authenticated student."""

    student: StudentProfile
    kpis: StudentKPIs
    timetable: list[TimetableSlot]
    attendance: list[AttendanceRecord]
    assignments: list[AssignmentItem]
    grades: list[GradeRecord]
    announcements: list[AnnouncementItem]
