from datetime import date, datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field


class AttendanceStatus(str, Enum):
    PRESENT = "present"
    ABSENT = "absent"
    LEAVE = "leave"
    HOLIDAY = "holiday"
    NEUTRAL = "neutral"


class AttendanceSettings(BaseModel):
    minimum_percentage: float = Field(default=75.0, ge=0.0, le=100.0)
    leave_counts_as_attended: bool = Field(default=False)


class AttendanceSettingsUpdate(BaseModel):
    minimum_percentage: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    leave_counts_as_attended: Optional[bool] = None


class SubjectInfo(BaseModel):
    subject_id: str
    subject_code: str
    subject_name: str


class PeriodDetail(BaseModel):
    period: int
    subject_id: str
    subject_code: str
    subject_name: str
    status: AttendanceStatus
    updated_at: datetime


class CalendarDay(BaseModel):
    date: date
    status: AttendanceStatus
    label: str
    periods_count: int = 0
    attended_count: int = 0
    holiday_name: Optional[str] = None


class SubjectAttendance(BaseModel):
    subject_id: str
    subject_code: str
    subject_name: str
    attended: int
    held: int
    percentage: Optional[float] = None
    below_minimum: bool = False
    classes_needed: int = 0


class AttendanceSummary(BaseModel):
    student_id: str
    overall_percentage: Optional[float] = None
    total_attended: int
    total_held: int
    minimum_percentage: float
    below_minimum: bool = False
    classes_needed: int = 0
    last_updated: Optional[datetime] = None
    has_records: bool = False


class DayDetailResponse(BaseModel):
    student_id: str
    date: date
    status: AttendanceStatus
    holiday_name: Optional[str] = None
    periods: list[PeriodDetail] = Field(default_factory=list)


class AttendanceOverviewResponse(BaseModel):
    summary: AttendanceSummary
    subjects: list[SubjectAttendance]
    calendar: list[CalendarDay]
    month: int
    year: int
    available_subjects: list[SubjectInfo]
