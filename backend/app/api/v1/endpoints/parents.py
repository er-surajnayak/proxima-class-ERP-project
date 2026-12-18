from __future__ import annotations

import secrets
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel

from app.services.parent_view_only import (
    ACCESS_POLICY,
    ACTIVE_PARENT_SESSIONS,
    authenticate_parent,
    get_announcements,
    get_blocked_write_attempts,
    get_child_attendance,
    get_child_fees,
    get_child_marks,
    get_child_timetable,
    get_linked_child,
    get_linked_children,
    get_parent_by_email,
    record_blocked_write_attempt,
)

router = APIRouter(prefix="/parents", tags=["parents"])


class ParentLoginRequest(BaseModel):
    """Credentials payload for parent portal authentication."""

    email: str
    password: str


def _get_current_parent(
    authorization: str | None = Header(default=None),
) -> tuple[str, dict[str, Any]]:
    """Validate bearer token and return the authenticated parent record."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authorization token.",
        )
    token = authorization.removeprefix("Bearer ").strip()
    email = ACTIVE_PARENT_SESSIONS.get(token)
    parent = get_parent_by_email(email) if email else None
    if not parent:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or logged out. Please sign in again.",
        )
    return token, parent


def _require_linked_child(parent: dict[str, Any], student_id: str) -> dict[str, Any]:
    """Ensure the requested student is linked to the authenticated parent."""
    child = get_linked_child(parent, student_id)
    if not child:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: You can only view records for your linked children.",
        )
    return child


def _enforce_read_only_block(
    request: Request,
    resource_label: str,
    parent: dict[str, Any],
) -> None:
    """Reject any mutation attempt by a parent account with HTTP 403 Forbidden."""
    reason = (
        f"View-only access enforced: Parent role cannot perform "
        f"{request.method} on '{resource_label}'."
    )
    record_blocked_write_attempt(
        parent_id=parent["id"],
        method=request.method,
        path=request.url.path,
        reason=reason,
    )
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=reason,
    )


@router.get("/")
async def get_parents_overview() -> dict[str, Any]:
    """Health and capability overview for the view-only parent portal."""
    return {
        "role": "parent",
        "status": "ready",
        "access_mode": "VIEW_ONLY",
        "read_only": True,
    }


@router.post("/login")
async def login_parent(payload: ParentLoginRequest) -> dict[str, Any]:
    """Authenticate a parent account and issue a read-only session token."""
    parent = authenticate_parent(payload.email, payload.password)
    if not parent:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid parent email or password.",
        )

    token = secrets.token_urlsafe(32)
    ACTIVE_PARENT_SESSIONS[token] = parent["email"]
    children = get_linked_children(parent)

    return {
        "access_token": token,
        "token_type": "bearer",
        "access_mode": "VIEW_ONLY",
        "read_only": True,
        "parent": {
            "id": parent["id"],
            "name": parent["name"],
            "email": parent["email"],
            "phone": parent["phone"],
            "relationship": parent["relationship"],
        },
        "children": children,
    }


@router.post("/logout")
async def logout_parent(
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> dict[str, str]:
    """Invalidate the current parent session token."""
    token, _ = session
    ACTIVE_PARENT_SESSIONS.pop(token, None)
    return {"message": "Signed out from Parent Portal."}


@router.get("/access-policy")
async def get_parent_access_policy(
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> dict[str, Any]:
    """Return the active view-only permission matrix for the authenticated parent."""
    _, parent = session
    return {
        "parent_id": parent["id"],
        "parent_name": parent["name"],
        **ACCESS_POLICY,
    }


@router.get("/audit-log")
async def get_parent_audit_log(
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> dict[str, Any]:
    """Return recent blocked write attempts recorded for the current parent."""
    _, parent = session
    return {
        "access_mode": "VIEW_ONLY",
        "blocked_attempts": get_blocked_write_attempts(parent["id"]),
    }


@router.get("/children")
async def list_linked_children(
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> dict[str, Any]:
    """Return read-only profiles for all students linked to the parent."""
    _, parent = session
    return {
        "access_mode": "VIEW_ONLY",
        "read_only": True,
        "children": get_linked_children(parent),
    }


@router.get("/children/{student_id}/overview")
async def get_child_overview(
    student_id: str,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> dict[str, Any]:
    """Return a read-only overview of a linked child's academics, attendance, and fees."""
    _, parent = session
    child = _require_linked_child(parent, student_id)
    attendance = get_child_attendance(student_id)
    marks = get_child_marks(student_id)
    fees = get_child_fees(student_id)
    announcements = get_announcements()

    return {
        "access_mode": "VIEW_ONLY",
        "read_only": True,
        "parent": {
            "id": parent["id"],
            "name": parent["name"],
            "email": parent["email"],
            "phone": parent["phone"],
            "relationship": parent["relationship"],
        },
        "student": child,
        "kpis": {
            "attendance_percentage": attendance["summary"]["attendance_percentage"],
            "average_marks_percentage": marks["summary"]["average_percentage"],
            "pending_fee_balance": fees["summary"]["pending_balance"],
            "announcements_count": len(announcements),
        },
        "recent_announcements": announcements[:3],
    }


@router.get("/children/{student_id}/attendance")
async def view_child_attendance(
    student_id: str,
    month: str | None = None,
    subject: str | None = None,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> dict[str, Any]:
    """Read-only attendance records for a linked child."""
    _, parent = session
    child = _require_linked_child(parent, student_id)
    return {
        "access_mode": "VIEW_ONLY",
        "read_only": True,
        "student": {"id": child["id"], "name": child["name"], "class_name": child["class_name"]},
        **get_child_attendance(student_id, month=month, subject=subject),
    }


@router.get("/children/{student_id}/marks")
async def view_child_marks(
    student_id: str,
    term: str | None = None,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> dict[str, Any]:
    """Read-only assessment marks and grades for a linked child."""
    _, parent = session
    child = _require_linked_child(parent, student_id)
    return {
        "access_mode": "VIEW_ONLY",
        "read_only": True,
        "student": {"id": child["id"], "name": child["name"], "class_name": child["class_name"]},
        **get_child_marks(student_id, term=term),
    }


@router.get("/children/{student_id}/timetable")
async def view_child_timetable(
    student_id: str,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> dict[str, Any]:
    """Read-only weekly class timetable for a linked child."""
    _, parent = session
    child = _require_linked_child(parent, student_id)
    return {
        "access_mode": "VIEW_ONLY",
        "read_only": True,
        "student": {"id": child["id"], "name": child["name"], "class_name": child["class_name"]},
        "schedule": get_child_timetable(child["class_id"]),
    }


@router.get("/children/{student_id}/fees")
async def view_child_fees(
    student_id: str,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> dict[str, Any]:
    """Read-only fee ledger and invoice status for a linked child."""
    _, parent = session
    child = _require_linked_child(parent, student_id)
    return {
        "access_mode": "VIEW_ONLY",
        "read_only": True,
        "student": {"id": child["id"], "name": child["name"], "class_name": child["class_name"]},
        **get_child_fees(student_id),
    }


@router.get("/announcements")
async def view_parent_announcements(
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> dict[str, Any]:
    """Read-only school announcements visible to parents."""
    _ = session
    return {
        "access_mode": "VIEW_ONLY",
        "read_only": True,
        "announcements": get_announcements(),
    }


@router.api_route(
    "/children/{student_id}",
    methods=["POST", "PUT", "PATCH", "DELETE"],
)
async def block_child_profile_mutation(
    student_id: str,
    request: Request,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> None:
    """Explicitly block any write attempt on a student's profile."""
    _, parent = session
    _require_linked_child(parent, student_id)
    _enforce_read_only_block(request, f"student:{student_id}:profile", parent)


@router.api_route(
    "/children/{student_id}/{resource}",
    methods=["POST", "PUT", "PATCH", "DELETE"],
)
async def block_child_resource_mutation(
    student_id: str,
    resource: str,
    request: Request,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> None:
    """Explicitly block any write attempt on child academic, attendance, or fee resources."""
    _, parent = session
    _require_linked_child(parent, student_id)
    _enforce_read_only_block(request, f"student:{student_id}:{resource}", parent)


@router.api_route(
    "/announcements",
    methods=["POST", "PUT", "PATCH", "DELETE"],
)
@router.api_route(
    "/access-policy",
    methods=["POST", "PUT", "PATCH", "DELETE"],
)
async def block_portal_resource_mutation(
    request: Request,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_parent),
) -> None:
    """Explicitly block any write attempt on announcements or access policy."""
    _, parent = session
    resource_name = request.url.path.rsplit("/", 1)[-1]
    _enforce_read_only_block(request, resource_name, parent)
