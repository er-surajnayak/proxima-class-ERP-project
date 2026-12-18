from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4

from app.schemas.academic_calendar import (
    CalendarEventCreate,
    CalendarEventOut,
    CalendarEventUpdate,
    EventCategory,
    EventScope,
    ReminderOut,
    TimetableSlotOut,
    UserRole,
)

AUTHORIZED_INSTITUTION_ROLES = {UserRole.ADMIN, UserRole.PRINCIPAL}

_EVENTS: list[CalendarEventOut] = [
    CalendarEventOut(
        id="inst-term-1",
        title="Spring Term 2026–27",
        description="Official Spring academic term.",
        category=EventCategory.TERM,
        scope=EventScope.INSTITUTION,
        start_date="2026-12-01",
        end_date="2027-03-31",
        created_by_role=UserRole.ADMIN,
        visible_to_students_parents=True,
        remind_before_hours=48,
        updated_at=datetime.now(timezone.utc),
    ),
    CalendarEventOut(
        id="inst-holiday-1",
        title="Winter Break",
        description="Institution-wide winter holiday.",
        category=EventCategory.HOLIDAY,
        scope=EventScope.INSTITUTION,
        start_date="2026-12-24",
        end_date="2027-01-02",
        created_by_role=UserRole.ADMIN,
        visible_to_students_parents=True,
        remind_before_hours=72,
        updated_at=datetime.now(timezone.utc),
    ),
    CalendarEventOut(
        id="inst-exam-1",
        title="Mid-Term Examinations",
        description="Institution-wide mid-term exam week.",
        category=EventCategory.EXAM,
        scope=EventScope.INSTITUTION,
        start_date="2027-01-18",
        end_date="2027-01-23",
        start_time="09:00",
        created_by_role=UserRole.PRINCIPAL,
        visible_to_students_parents=True,
        remind_before_hours=48,
        updated_at=datetime.now(timezone.utc),
    ),
    CalendarEventOut(
        id="inst-event-1",
        title="Annual Science & Tech Fair",
        description="All-school exhibition in the main auditorium.",
        category=EventCategory.EVENT,
        scope=EventScope.INSTITUTION,
        start_date="2026-12-21",
        start_time="10:00",
        created_by_role=UserRole.ADMIN,
        visible_to_students_parents=True,
        remind_before_hours=24,
        updated_at=datetime.now(timezone.utc),
    ),
    CalendarEventOut(
        id="cls-test-1",
        title="Quadratic Equations Unit Test",
        description="Chapters 4 & 5 closed-book test.",
        category=EventCategory.TEST,
        scope=EventScope.CLASS,
        start_date="2026-12-19",
        start_time="10:30",
        class_id="10A",
        class_name="Grade 10 - Section A",
        created_by_role=UserRole.TEACHER,
        visible_to_students_parents=True,
        remind_before_hours=24,
        updated_at=datetime.now(timezone.utc),
    ),
    CalendarEventOut(
        id="cls-due-1",
        title="Physics Lab Report Due",
        description="Submit Optics lab report via student portal.",
        category=EventCategory.DUE_DATE,
        scope=EventScope.CLASS,
        start_date="2026-12-18",
        start_time="17:00",
        class_id="10B",
        class_name="Grade 10 - Section B",
        created_by_role=UserRole.TEACHER,
        visible_to_students_parents=True,
        remind_before_hours=24,
        updated_at=datetime.now(timezone.utc),
    ),
]

_TIMETABLE: list[TimetableSlotOut] = [
    TimetableSlotOut(
        id="tt-1",
        class_id="10A",
        class_name="Grade 10 - Section A",
        subject="Mathematics",
        teacher_id="teacher-1",
        day_of_week="Monday",
        start_time="09:00",
        end_time="09:50",
        room="Room 204",
    ),
    TimetableSlotOut(
        id="tt-2",
        class_id="10B",
        class_name="Grade 10 - Section B",
        subject="Physics",
        teacher_id="teacher-1",
        day_of_week="Monday",
        start_time="11:00",
        end_time="11:50",
        room="Lab 102",
    ),
    TimetableSlotOut(
        id="tt-3",
        class_id="10A",
        class_name="Grade 10 - Section A",
        subject="Mathematics",
        teacher_id="teacher-1",
        day_of_week="Wednesday",
        start_time="10:00",
        end_time="10:50",
        room="Room 204",
    ),
    TimetableSlotOut(
        id="tt-4",
        class_id="11A",
        class_name="Grade 11 - Section A",
        subject="Applied Calculus",
        teacher_id="teacher-1",
        day_of_week="Thursday",
        start_time="13:30",
        end_time="14:20",
        room="Room 301",
    ),
    TimetableSlotOut(
        id="tt-5",
        class_id="10B",
        class_name="Grade 10 - Section B",
        subject="Physics",
        teacher_id="teacher-1",
        day_of_week="Friday",
        start_time="09:00",
        end_time="09:50",
        room="Lab 102",
    ),
]

_ACKNOWLEDGED_REMINDERS: set[str] = set()


def list_events(
    scope: Optional[EventScope] = None,
    category: Optional[EventCategory] = None,
    class_id: Optional[str] = None,
) -> list[CalendarEventOut]:
    results = _EVENTS
    if scope:
        results = [e for e in results if e.scope == scope]
    if category:
        results = [e for e in results if e.category == category]
    if class_id:
        results = [
            e for e in results if e.scope == EventScope.INSTITUTION or e.class_id == class_id
        ]
    return sorted(results, key=lambda e: e.start_date)


def create_event(payload: CalendarEventCreate, role: UserRole) -> CalendarEventOut:
    event = CalendarEventOut(
        id=f"{payload.scope.value}-{uuid4().hex[:8]}",
        **payload.model_dump(),
        created_by_role=role,
        visible_to_students_parents=True,
        updated_at=datetime.now(timezone.utc),
    )
    _EVENTS.append(event)
    return event


def get_event(event_id: str) -> Optional[CalendarEventOut]:
    return next((e for e in _EVENTS if e.id == event_id), None)


def update_event(event_id: str, payload: CalendarEventUpdate) -> Optional[CalendarEventOut]:
    for idx, existing in enumerate(_EVENTS):
        if existing.id == event_id:
            updated_data = existing.model_dump()
            for k, v in payload.model_dump(exclude_unset=True).items():
                updated_data[k] = v
            updated_data["updated_at"] = datetime.now(timezone.utc)
            updated = CalendarEventOut(**updated_data)
            _EVENTS[idx] = updated
            return updated
    return None


def delete_event(event_id: str) -> bool:
    for idx, existing in enumerate(_EVENTS):
        if existing.id == event_id:
            _EVENTS.pop(idx)
            return True
    return False


def list_timetable(teacher_id: str = "teacher-1", day_of_week: Optional[str] = None) -> list[TimetableSlotOut]:
    slots = [s for s in _TIMETABLE if s.teacher_id == teacher_id]
    if day_of_week:
        slots = [s for s in slots if s.day_of_week.lower() == day_of_week.lower()]
    return slots


def list_reminders() -> list[ReminderOut]:
    reminders: list[ReminderOut] = []
    for ev in sorted(_EVENTS, key=lambda e: e.start_date):
        rem_id = f"rem-{ev.id}"
        target = ev.class_name or "All Classes"
        time_part = f" at {ev.start_time}" if ev.start_time else ""
        reminders.append(
            ReminderOut(
                id=rem_id,
                event_id=ev.id,
                title=ev.title,
                category=ev.category,
                scope=ev.scope,
                class_name=ev.class_name,
                event_date=ev.start_date,
                start_time=ev.start_time,
                remind_before_hours=ev.remind_before_hours,
                message=f"Reminder ({ev.remind_before_hours}h before): {ev.title} for {target} on {ev.start_date}{time_part}.",
                acknowledged=rem_id in _ACKNOWLEDGED_REMINDERS,
            )
        )
    return reminders


def acknowledge_reminder(reminder_id: str) -> bool:
    _ACKNOWLEDGED_REMINDERS.add(reminder_id)
    return True
