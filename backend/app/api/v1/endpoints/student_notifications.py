import asyncio
import json
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from app.core.config import settings
from app.core.security import create_access_token, decode_access_token
from app.schemas.notifications import (
    ArchiveRequest,
    AttendanceCheckRequest,
    DemoAccountInfo,
    LoginResponse,
    LogoutResponse,
    MarkAllReadRequest,
    MarkAllReadResponse,
    MarkReadRequest,
    NotificationCategory,
    NotificationItem,
    NotificationListResponse,
    NotificationPriority,
    NotificationStatusFilter,
    NotificationViewFilter,
    SimulateNotificationRequest,
    StudentLoginRequest,
    StudentProfile,
)
from app.services.notification_store import (
    CATEGORIES,
    _iso,
    _utc_now,
    broadcaster,
    notification_store,
)

router = APIRouter(prefix="/student-notifications", tags=["student-notifications"])

SIMULATED_PRESETS: dict[NotificationCategory, tuple[str, str, NotificationPriority]] = {
    "Assignment": (
        "New Assignment Deadline Reminder",
        "Submit your assignment by Monday before 11:59 PM on the ERP portal.",
        "high",
    ),
    "Attendance": (
        "Attendance Alert: Below 75% Threshold",
        "Your recent lecture absence lowered your attendance below 75%. Check your attendance status.",
        "high",
    ),
    "Examination": (
        "Examination Cell Update",
        "Your exam timetable has been released. Download your admit card from the Examination tab.",
        "high",
    ),
    "Event": (
        "Campus Event Announcement",
        "College fest will be held tomorrow. Report to the main quadrangle at 9:00 AM.",
        "medium",
    ),
}


def _extract_bearer_token(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in with your Student ID.",
        )
    return authorization.split(" ", 1)[1].strip()


def _validate_token_claims(token: str) -> tuple[StudentProfile, str]:
    try:
        claims = decode_access_token(token)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc

    jti = str(claims["jti"])
    if notification_store.is_token_revoked(jti):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been logged out. Please sign in again.",
        )

    student = notification_store.get_student(str(claims["sub"]))
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Student account not found.",
        )
    return student, jti


def get_current_student(
    authorization: Annotated[str | None, Header()] = None,
) -> tuple[StudentProfile, str]:
    token = _extract_bearer_token(authorization)
    return _validate_token_claims(token)


@router.get("/demo-accounts", response_model=list[DemoAccountInfo])
async def get_demo_accounts() -> list[DemoAccountInfo]:
    """Return non-sensitive demo student accounts for local testing."""
    return notification_store.list_demo_accounts()


@router.post("/auth/login", response_model=LoginResponse)
async def student_login(payload: StudentLoginRequest) -> LoginResponse:
    """Authenticate a student using Student ID and password."""
    student = notification_store.authenticate_student(payload.student_id, payload.password)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Student ID or password.",
        )

    token, _ = create_access_token(student.student_id)
    return LoginResponse(
        access_token=token,
        expires_in=settings.token_ttl_seconds,
        student=student,
    )


@router.post("/auth/logout", response_model=LogoutResponse)
async def student_logout(
    session: Annotated[tuple[StudentProfile, str], Depends(get_current_student)],
) -> LogoutResponse:
    """Securely invalidate the active student session token."""
    _, jti = session
    notification_store.revoke_token(jti)
    return LogoutResponse(message="Logged out successfully.")


@router.get("/auth/me", response_model=StudentProfile)
async def get_authenticated_student(
    session: Annotated[tuple[StudentProfile, str], Depends(get_current_student)],
) -> StudentProfile:
    """Return the currently authenticated student's profile."""
    student, _ = session
    return student


@router.get("/", response_model=NotificationListResponse)
async def list_student_notifications(
    session: Annotated[tuple[StudentProfile, str], Depends(get_current_student)],
    category: str = Query(default="all"),
    status_filter: NotificationStatusFilter = Query(default="all", alias="status"),
    view: NotificationViewFilter = Query(default="active"),
    search: str | None = Query(default=None),
) -> NotificationListResponse:
    """Fetch student notifications filtered by category, read status, history view, or search."""
    student, _ = session
    if category != "all" and category not in CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported category '{category}'.",
        )
    return notification_store.list_notifications(
        student_id=student.student_id,
        category=category,
        status=status_filter,
        view=view,
        search=search,
    )


@router.patch("/{notification_id}/read", response_model=NotificationItem)
async def update_notification_read_status(
    notification_id: str,
    payload: MarkReadRequest,
    session: Annotated[tuple[StudentProfile, str], Depends(get_current_student)],
) -> NotificationItem:
    """Mark a notification as read or unread."""
    student, _ = session
    updated = notification_store.set_read_status(student.student_id, notification_id, payload.is_read)
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    return updated


@router.post("/mark-all-read", response_model=MarkAllReadResponse)
async def mark_all_notifications_read(
    payload: MarkAllReadRequest,
    session: Annotated[tuple[StudentProfile, str], Depends(get_current_student)],
) -> MarkAllReadResponse:
    """Mark all active notifications (or a specific category) as read."""
    student, _ = session
    updated_count = notification_store.mark_all_read(student.student_id, payload.category)
    return MarkAllReadResponse(updated_count=updated_count)


@router.patch("/{notification_id}/archive", response_model=NotificationItem)
async def update_notification_archive_status(
    notification_id: str,
    payload: ArchiveRequest,
    session: Annotated[tuple[StudentProfile, str], Depends(get_current_student)],
) -> NotificationItem:
    """Move a notification into or out of notification history."""
    student, _ = session
    updated = notification_store.set_archived_status(
        student.student_id, notification_id, payload.is_archived
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    return updated


@router.post("/simulate", response_model=NotificationItem, status_code=status.HTTP_201_CREATED)
async def simulate_new_notification(
    payload: SimulateNotificationRequest,
    session: Annotated[tuple[StudentProfile, str], Depends(get_current_student)],
) -> NotificationItem:
    """Create and broadcast a live notification alert to verify real-time alerts."""
    student, _ = session
    category: NotificationCategory = payload.category or "Assignment"
    preset_title, preset_message, preset_priority = SIMULATED_PRESETS[category]

    created = notification_store.create_notification(
        student_id=student.student_id,
        category=category,
        title=payload.title or preset_title,
        message=payload.message or preset_message,
        priority=payload.priority or preset_priority,
        due_or_event_date=payload.due_or_event_date or _iso(_utc_now() + timedelta(days=2)),
    )
    await broadcaster.publish(
        student.student_id,
        "new_notification",
        created.model_dump(),
    )
    return created


@router.post("/attendance-check")
async def update_attendance_and_alert(
    payload: AttendanceCheckRequest,
    session: Annotated[tuple[StudentProfile, str], Depends(get_current_student)],
) -> dict[str, object]:
    """Update attendance percentage and emit an automatic alert if below 75%."""
    student, _ = session
    updated_student, alert = notification_store.update_attendance_and_check_alert(
        student.student_id,
        payload.attendance_percentage,
        payload.course_name,
    )
    if alert is not None:
        await broadcaster.publish(
            student.student_id,
            "new_notification",
            alert.model_dump(),
        )
    return {
        "student": updated_student.model_dump(),
        "alert_triggered": alert is not None,
        "notification": alert.model_dump() if alert else None,
    }


@router.get("/stream")
async def stream_student_notifications(token: str = Query(...)) -> StreamingResponse:
    """Server-Sent Events stream for instant New Notification Alerts."""
    student, _ = _validate_token_claims(token)
    queue = broadcaster.subscribe(student.student_id)

    async def event_generator():
        try:
            yield f"event: connected\ndata: {json.dumps({'student_id': student.student_id})}\n\n"
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield f"event: {event['event']}\ndata: {json.dumps(event['data'])}\n\n"
                except TimeoutError:
                    yield ": heartbeat\n\n"
        finally:
            broadcaster.unsubscribe(student.student_id, queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
