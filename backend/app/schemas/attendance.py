from datetime import date, datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class AttendanceStatus(str, Enum):
    PRESENT = "Present"
    ABSENT = "Absent"
    LATE = "Late"


class StudentInfo(BaseModel):
    id: str
    roll_no: str
    name: str
    class_id: str
    parent_name: str
    parent_contact: str


class ClassInfo(BaseModel):
    id: str
    name: str
    grade: str
    section: str


class AttendanceRecord(BaseModel):
    id: str
    student_id: str
    student_name: str
    roll_no: str
    class_id: str
    date: date
    session: str = "Morning"
    status: AttendanceStatus
    marked_by: str
    marked_at: datetime


class MarkAttendanceItem(BaseModel):
    student_id: str
    status: AttendanceStatus


class MarkAttendanceRequest(BaseModel):
    class_id: str
    date: date
    session: str = "Morning"
    teacher_id: str = "T-101"
    teacher_name: str = "Prof. Ananya Sharma"
    records: list[MarkAttendanceItem]


class CorrectAttendanceRequest(BaseModel):
    student_id: str
    class_id: str
    date: date
    session: str = "Morning"
    new_status: AttendanceStatus
    reason: str = Field(..., min_length=3, max_length=300)
    teacher_id: str = "T-101"
    teacher_name: str = "Prof. Ananya Sharma"


class AuditLogEntry(BaseModel):
    id: str
    timestamp: datetime
    student_id: str
    student_name: str
    class_id: str
    date: date
    session: str
    old_status: Optional[AttendanceStatus]
    new_status: AttendanceStatus
    changed_by: str
    reason: str


class StudentAttendanceSummary(BaseModel):
    student_id: str
    roll_no: str
    student_name: str
    present_count: int
    absent_count: int
    late_count: int
    total_sessions: int
    attendance_percentage: float
    flagged: bool


class ClassAttendanceSummary(BaseModel):
    class_id: str
    class_name: str
    period: str
    start_date: date
    end_date: date
    total_students: int
    average_attendance_percentage: float
    flagged_count: int
    threshold_percent: float
    students: list[StudentAttendanceSummary]


class AttendanceSettings(BaseModel):
    threshold_percent: float = Field(default=75.0, ge=0.0, le=100.0)
    notify_parents_on_absent: bool = True


class ParentNotification(BaseModel):
    id: str
    timestamp: datetime
    student_id: str
    student_name: str
    parent_name: str
    parent_contact: str
    date: date
    session: str
    message: str
    status: str = "Sent"
