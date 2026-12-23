from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class UserRole(str, Enum):
    TEACHER = "teacher"
    ADMIN = "admin"
    PRINCIPAL = "principal"
    STUDENT = "student"
    PARENT = "parent"


class EventScope(str, Enum):
    INSTITUTION = "institution"
    CLASS = "class"


class EventCategory(str, Enum):
    TERM = "term"
    HOLIDAY = "holiday"
    EXAM = "exam"
    EVENT = "event"
    TEST = "test"
    DUE_DATE = "due_date"


class EventVisibility(str, Enum):
    ALL = "all"
    SPECIFIC = "specific"
    SELF = "self"


class CalendarEventBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=120)
    description: str = ""
    category: EventCategory
    scope: EventScope = EventScope.CLASS
    start_date: str = Field(..., description="ISO date YYYY-MM-DD")
    end_date: Optional[str] = Field(None, description="ISO date YYYY-MM-DD")
    start_time: Optional[str] = Field(None, description="HH:MM")
    class_id: Optional[str] = Field(None, description="Required for class-level events")
    class_name: Optional[str] = None
    remind_before_hours: int = Field(24, ge=1, le=168)
    visibility: EventVisibility = EventVisibility.ALL
    target_teacher_email: Optional[str] = None
    created_by_email: Optional[str] = None


class CalendarEventCreate(CalendarEventBase):
    pass


class CalendarEventUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=120)
    description: Optional[str] = None
    category: Optional[EventCategory] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    start_time: Optional[str] = None
    class_id: Optional[str] = None
    class_name: Optional[str] = None
    remind_before_hours: Optional[int] = Field(None, ge=1, le=168)
    visibility: Optional[EventVisibility] = None
    target_teacher_email: Optional[str] = None


class CalendarEventOut(CalendarEventBase):
    id: str
    created_by_role: UserRole
    visible_to_students_parents: bool = True
    updated_at: datetime


class TimetableSlotOut(BaseModel):
    id: str
    class_id: str
    class_name: str
    subject: str
    teacher_id: str
    day_of_week: str
    start_time: str
    end_time: str
    room: str


class ReminderOut(BaseModel):
    id: str
    event_id: str
    title: str
    category: EventCategory
    scope: EventScope
    class_name: Optional[str] = None
    event_date: str
    start_time: Optional[str] = None
    remind_before_hours: int
    message: str
    acknowledged: bool = False
