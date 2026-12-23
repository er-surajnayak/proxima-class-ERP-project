from typing import Optional
from fastapi import APIRouter, Header, HTTPException, Query, status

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
from app.services import calendar_store

router = APIRouter(prefix="/calendar", tags=["Academic Calendar"])


def _ensure_can_modify(scope: EventScope, role: UserRole) -> None:
    if scope == EventScope.INSTITUTION and role not in calendar_store.AUTHORIZED_INSTITUTION_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only authorized roles (admin, principal) can modify institution-wide calendar entries.",
        )
    if scope == EventScope.CLASS and role not in {
        UserRole.TEACHER,
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only teachers or authorized staff can modify class-level events.",
        )


@router.get("/events", response_model=list[CalendarEventOut])
async def get_calendar_events(
    scope: Optional[EventScope] = Query(None),
    category: Optional[EventCategory] = Query(None),
    class_id: Optional[str] = Query(None),
) -> list[CalendarEventOut]:
    """List academic calendar events (terms, holidays, exams, events, tests, due dates)."""
    return calendar_store.list_events(scope=scope, category=category, class_id=class_id)


@router.post("/events", response_model=CalendarEventOut, status_code=status.HTTP_201_CREATED)
async def create_calendar_event(
    payload: CalendarEventCreate,
    x_user_role: UserRole = Header(UserRole.TEACHER, alias="X-User-Role"),
) -> CalendarEventOut:
    """Create a class-level or institution-wide calendar event."""
    _ensure_can_modify(payload.scope, x_user_role)
    if payload.scope == EventScope.CLASS and not payload.class_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="class_id is required for class-level events.",
        )
    return calendar_store.create_event(payload, x_user_role)


@router.patch("/events/{event_id}", response_model=CalendarEventOut)
async def update_calendar_event(
    event_id: str,
    payload: CalendarEventUpdate,
    x_user_role: UserRole = Header(UserRole.TEACHER, alias="X-User-Role"),
) -> CalendarEventOut:
    """Edit an existing calendar event."""
    existing = calendar_store.get_event(event_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    _ensure_can_modify(existing.scope, x_user_role)
    updated = calendar_store.update_event(event_id, payload)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    return updated


@router.delete("/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_calendar_event(
    event_id: str,
    x_user_role: UserRole = Header(UserRole.TEACHER, alias="X-User-Role"),
) -> None:
    """Delete a calendar event."""
    existing = calendar_store.get_event(event_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    _ensure_can_modify(existing.scope, x_user_role)
    calendar_store.delete_event(event_id)


@router.get("/timetable", response_model=list[TimetableSlotOut])
async def get_teacher_timetable(
    teacher_id: str = Query("teacher-1"),
    day_of_week: Optional[str] = Query(None),
) -> list[TimetableSlotOut]:
    """View the teacher's assigned timetable and scheduled classes."""
    return calendar_store.list_timetable(teacher_id=teacher_id, day_of_week=day_of_week)


@router.get("/reminders", response_model=list[ReminderOut])
async def get_reminders() -> list[ReminderOut]:
    """Get upcoming reminders before scheduled events and deadlines."""
    return calendar_store.list_reminders()


@router.post("/reminders/{reminder_id}/acknowledge")
async def acknowledge_reminder(reminder_id: str) -> dict[str, bool]:
    """Acknowledge a reminder."""
    calendar_store.acknowledge_reminder(reminder_id)
    return {"acknowledged": True}
