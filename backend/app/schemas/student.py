from typing import Literal

from pydantic import BaseModel, Field


class StudentLoginRequest(BaseModel):
    """Credentials submitted from the student login portal."""

    identifier: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=4, max_length=128)
    remember_me: bool = False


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
