"""Shared authentication dependencies.

One place decides who a bearer token belongs to, so teacher modules,
student/parent read views and the chatbox all enforce the same rules
instead of each PR inventing its own login.
"""

from __future__ import annotations

from typing import Any, Optional

from fastapi import Header, HTTPException, status

from app.schemas.student import StudentProfile
from app.services.student_service import student_service


def _bearer(authorization: Optional[str]) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authorization token.",
        )
    return authorization.split(" ", 1)[1].strip()


def require_teacher(
    authorization: Optional[str] = Header(default=None),
) -> dict[str, Any]:
    """Authenticated teacher (local session or Supabase JWT)."""
    from app.api.v1.endpoints.teachers import _get_current_teacher

    _token, teacher = _get_current_teacher(authorization)
    return teacher


def require_student(
    authorization: Optional[str] = Header(default=None),
) -> StudentProfile:
    return student_service.verify_token(_bearer(authorization))


def require_parent(authorization: Optional[str] = Header(default=None)):
    from app.api.v1.endpoints.parents import ParentProfile, resolve_parent_token

    profile: ParentProfile | None = resolve_parent_token(_bearer(authorization))
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired parent session token.",
        )
    return profile


def require_teacher_or_student(
    authorization: Optional[str] = Header(default=None),
) -> tuple[str, Any]:
    """Return (role, identity) for shared read surfaces like materials."""
    token = _bearer(authorization)
    try:
        return "student", student_service.verify_token(token)
    except HTTPException:
        pass
    from app.api.v1.endpoints.teachers import _get_current_teacher

    _token, teacher = _get_current_teacher(authorization)
    return "teacher", teacher


def require_parent_or_teacher(
    authorization: Optional[str] = Header(default=None),
) -> tuple[str, Any]:
    """Return (role, identity) for the parent-teacher chatbox."""
    token = _bearer(authorization)
    from app.api.v1.endpoints.parents import resolve_parent_token

    parent = resolve_parent_token(token)
    if parent is not None:
        return "parent", parent
    from app.api.v1.endpoints.teachers import _get_current_teacher

    _token, teacher = _get_current_teacher(authorization)
    return "teacher", teacher
