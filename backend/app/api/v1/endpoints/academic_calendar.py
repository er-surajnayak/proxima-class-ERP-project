from typing import Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status

from app.api.deps import require_teacher
from app.core.config import settings
from app.db.supabase import get_supabase_client
from app.schemas.academic_calendar import (
    CalendarEventCreate,
    CalendarEventOut,
    CalendarEventUpdate,
    EventCategory,
    EventScope,
    EventVisibility,
    ReminderOut,
    TimetableSlotOut,
    UserRole,
)
from app.services import calendar_store

router = APIRouter(prefix="/calendar", tags=["Academic Calendar"])


def _ensure_can_modify(role: UserRole) -> None:
    if role not in {UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only teachers or authorized staff can modify calendar events.",
        )


def _resolve_email_from_auth(authorization: Optional[str]) -> Optional[str]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.removeprefix("Bearer ").strip()
    if settings.supabase_url and settings.supabase_key:
        try:
            user_res = get_supabase_client().auth.get_user(token)
            if user_res and user_res.user and user_res.user.email:
                return user_res.user.email.lower()
        except Exception:
            pass
    return None


@router.get("/events", response_model=list[CalendarEventOut])
async def get_calendar_events(
    scope: Optional[EventScope] = Query(None),
    category: Optional[EventCategory] = Query(None),
    class_id: Optional[str] = Query(None),
    teacher_email: Optional[str] = Query(None),
    authorization: Optional[str] = Header(default=None),
) -> list[CalendarEventOut]:
    """List academic calendar events filtered by scope, category, class, or teacher visibility."""
    resolved_email = teacher_email or _resolve_email_from_auth(authorization)
    return calendar_store.list_events(
        scope=scope,
        category=category,
        class_id=class_id,
        teacher_email=resolved_email,
    )


@router.post("/events", response_model=CalendarEventOut, status_code=status.HTTP_201_CREATED)
async def create_calendar_event(
    payload: CalendarEventCreate,
    teacher: dict = Depends(require_teacher),
    authorization: Optional[str] = Header(default=None),
) -> CalendarEventOut:
    """Create a calendar event with visibility targeting (all, specific teacher, or self)."""
    _ensure_can_modify(UserRole.TEACHER)
    if payload.scope == EventScope.CLASS and not payload.class_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="class_id is required for class-level events.",
        )
    if payload.visibility == EventVisibility.SPECIFIC and not payload.target_teacher_email:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="target_teacher_email is required when visibility is set to specific.",
        )
    creator_email = payload.created_by_email or teacher.get("email") or _resolve_email_from_auth(authorization)
    if creator_email:
        payload = payload.model_copy(update={"created_by_email": creator_email.strip().lower()})
    if payload.target_teacher_email:
        payload = payload.model_copy(
            update={"target_teacher_email": payload.target_teacher_email.strip().lower()}
        )
    return calendar_store.create_event(payload, UserRole.TEACHER)


@router.patch("/events/{event_id}", response_model=CalendarEventOut)
async def update_calendar_event(
    event_id: str,
    payload: CalendarEventUpdate,
    teacher: dict = Depends(require_teacher),
) -> CalendarEventOut:
    """Edit an existing calendar event."""
    _ensure_can_modify(UserRole.TEACHER)
    existing = calendar_store.get_event(event_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    updated = calendar_store.update_event(event_id, payload)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    return updated


@router.delete("/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_calendar_event(
    event_id: str,
    teacher: dict = Depends(require_teacher),
) -> None:
    """Delete a calendar event."""
    _ensure_can_modify(UserRole.TEACHER)
    existing = calendar_store.get_event(event_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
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
