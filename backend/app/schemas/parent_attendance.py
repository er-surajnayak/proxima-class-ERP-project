from typing import Literal

from pydantic import BaseModel, Field


class ParentLoginRequest(BaseModel):
    """Credentials submitted by a parent on login."""

    username: str = Field(..., min_length=1, description="Registered parent username or email")
    password: str = Field(..., min_length=1, description="Parent account password")


class ParentProfile(BaseModel):
    """Authenticated parent account details."""

    parent_id: int
    name: str
    username: str
    email: str


class StudentProfile(BaseModel):
    """Student (ward) linked to the authenticated parent."""

    student_id: int
    name: str
    usn: str
    class_name: str
    section: str


class ParentLoginResponse(BaseModel):
    """Authentication response with bearer token and linked ward."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    parent: ParentProfile
    ward: StudentProfile
    read_only: bool = True


class SubjectAttendanceSummary(BaseModel):
    """Aggregated attendance counts and percentage for a single subject."""

    subject_id: int
    subject_code: str
    subject_name: str
    faculty_name: str
    total_classes: int
    attended_classes: int
    absent_classes: int
    attendance_percentage: float
    threshold: float
    is_low_attendance: bool


class OverallAttendanceSummary(BaseModel):
    """Overall attendance summary across all subjects for the linked ward."""

    total_classes: int
    attended_classes: int
    absent_classes: int
    attendance_percentage: float
    threshold: float
    is_low_attendance: bool
    low_attendance_subjects_count: int


class ParentAttendanceDashboardResponse(BaseModel):
    """Complete parent dashboard payload for the authenticated parent's ward."""

    parent: ParentProfile
    ward: StudentProfile
    overall: OverallAttendanceSummary
    subjects: list[SubjectAttendanceSummary]
    low_attendance_warnings: list[SubjectAttendanceSummary]
    read_only: bool = True


class AttendanceHistoryRecord(BaseModel):
    """Single daily attendance record for the linked ward."""

    attendance_id: int
    subject_id: int
    subject_code: str
    subject_name: str
    date: str
    session_label: str
    status: Literal["Present", "Absent"]


class SubjectDetailResponse(BaseModel):
    """Detailed daily attendance history for a selected subject."""

    ward: StudentProfile
    subject: SubjectAttendanceSummary
    records: list[AttendanceHistoryRecord]
    read_only: bool = True


class AttendanceHistoryResponse(BaseModel):
    """Filterable daily attendance history across subjects for the linked ward."""

    ward: StudentProfile
    total_records: int
    records: list[AttendanceHistoryRecord]
    read_only: bool = True
