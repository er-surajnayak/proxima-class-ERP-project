from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4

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

AUTHORIZED_INSTITUTION_ROLES = {UserRole.ADMIN, UserRole.PRINCIPAL}

_TABLE = "academic_calendar_events"

# In-memory fallback stores (empty by default — no hardcoded dummy data)
_EVENTS: list[CalendarEventOut] = []
_TIMETABLE: list[TimetableSlotOut] = []
_ACKNOWLEDGED_REMINDERS: set[str] = set()


def _supabase_enabled() -> bool:
    return bool(settings.supabase_url and settings.supabase_key)


def _row_to_event(row: dict) -> CalendarEventOut:
    return CalendarEventOut(
        id=row["id"],
        title=row["title"],
        description=row.get("description") or "",
        category=EventCategory(row["category"]),
        scope=EventScope(row["scope"]),
        start_date=row["start_date"],
        end_date=row.get("end_date"),
        start_time=row.get("start_time"),
        class_id=row.get("class_id"),
        class_name=row.get("class_name"),
        remind_before_hours=row.get("remind_before_hours", 24),
        visibility=EventVisibility(row.get("visibility") or "all"),
        target_teacher_email=row.get("target_teacher_email"),
        created_by_email=row.get("created_by_email"),
        created_by_role=UserRole(row.get("created_by_role", "teacher")),
        visible_to_students_parents=row.get("visible_to_students_parents", True),
        updated_at=row.get("updated_at") or datetime.now(timezone.utc),
    )


def _visible_to_teacher(event: CalendarEventOut, teacher_email: str) -> bool:
    email = teacher_email.strip().lower()
    if event.visibility == EventVisibility.ALL:
        return True
    if event.visibility == EventVisibility.SELF:
        return (event.created_by_email or "").lower() == email
    if event.visibility == EventVisibility.SPECIFIC:
        return (
            (event.target_teacher_email or "").lower() == email
            or (event.created_by_email or "").lower() == email
        )
    return True


def list_events(
    scope: Optional[EventScope] = None,
    category: Optional[EventCategory] = None,
    class_id: Optional[str] = None,
    teacher_email: Optional[str] = None,
) -> list[CalendarEventOut]:
    if _supabase_enabled():
        try:
            res = get_supabase_client().table(_TABLE).select("*").execute()
            results = [_row_to_event(r) for r in (res.data or [])]
        except Exception:
            results = list(_EVENTS)
    else:
        results = list(_EVENTS)

    if scope:
        results = [e for e in results if e.scope == scope]
    if category:
        results = [e for e in results if e.category == category]
    if class_id:
        results = [
            e
            for e in results
            if e.scope == EventScope.INSTITUTION or e.class_id == class_id
        ]
    if teacher_email:
        results = [e for e in results if _visible_to_teacher(e, teacher_email)]
    return sorted(results, key=lambda e: e.start_date)


def create_event(payload: CalendarEventCreate, role: UserRole) -> CalendarEventOut:
    now = datetime.now(timezone.utc)
    event = CalendarEventOut(
        id=f"{payload.scope.value}-{uuid4().hex[:8]}",
        **payload.model_dump(),
        created_by_role=role,
        visible_to_students_parents=payload.visibility == EventVisibility.ALL,
        updated_at=now,
    )
    if _supabase_enabled():
        try:
            row = {
                "id": event.id,
                "title": event.title,
                "description": event.description,
                "category": event.category.value,
                "scope": event.scope.value,
                "start_date": event.start_date,
                "end_date": event.end_date,
                "start_time": event.start_time,
                "class_id": event.class_id,
                "class_name": event.class_name,
                "remind_before_hours": event.remind_before_hours,
                "visibility": event.visibility.value,
                "target_teacher_email": event.target_teacher_email,
                "created_by_email": event.created_by_email,
                "created_by_role": event.created_by_role.value,
                "visible_to_students_parents": event.visible_to_students_parents,
                "updated_at": now.isoformat(),
            }
            get_supabase_client().table(_TABLE).insert(row).execute()
            return event
        except Exception:
            pass
    _EVENTS.append(event)
    return event


def get_event(event_id: str) -> Optional[CalendarEventOut]:
    if _supabase_enabled():
        try:
            res = (
                get_supabase_client()
                .table(_TABLE)
                .select("*")
                .eq("id", event_id)
                .limit(1)
                .execute()
            )
            if res.data:
                return _row_to_event(res.data[0])
            return None
        except Exception:
            pass
    return next((e for e in _EVENTS if e.id == event_id), None)


def update_event(
    event_id: str, payload: CalendarEventUpdate
) -> Optional[CalendarEventOut]:
    updates = payload.model_dump(exclude_unset=True)
    if _supabase_enabled():
        try:
            existing = get_event(event_id)
            if not existing:
                return None
            db_updates = {
                k: (v.value if hasattr(v, "value") else v)
                for k, v in updates.items()
            }
            db_updates["updated_at"] = datetime.now(timezone.utc).isoformat()
            res = (
                get_supabase_client()
                .table(_TABLE)
                .update(db_updates)
                .eq("id", event_id)
                .execute()
            )
            if res.data:
                return _row_to_event(res.data[0])
        except Exception:
            pass

    for idx, existing in enumerate(_EVENTS):
        if existing.id == event_id:
            updated_data = existing.model_dump()
            for k, v in updates.items():
                updated_data[k] = v
            updated_data["updated_at"] = datetime.now(timezone.utc)
            updated = CalendarEventOut(**updated_data)
            _EVENTS[idx] = updated
            return updated
    return None


def delete_event(event_id: str) -> bool:
    if _supabase_enabled():
        try:
            res = (
                get_supabase_client()
                .table(_TABLE)
                .delete()
                .eq("id", event_id)
                .execute()
            )
            if res.data:
                return True
            return False
        except Exception:
            pass
    for idx, existing in enumerate(_EVENTS):
        if existing.id == event_id:
            _EVENTS.pop(idx)
            return True
    return False


def list_timetable(
    teacher_id: str = "teacher-1", day_of_week: Optional[str] = None
) -> list[TimetableSlotOut]:
    slots = [s for s in _TIMETABLE if s.teacher_id == teacher_id]
    if day_of_week:
        slots = [s for s in slots if s.day_of_week.lower() == day_of_week.lower()]
    return slots


def list_reminders() -> list[ReminderOut]:
    reminders: list[ReminderOut] = []
    for ev in list_events():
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
