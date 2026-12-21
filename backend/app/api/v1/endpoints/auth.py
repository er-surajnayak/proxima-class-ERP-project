from __future__ import annotations

import secrets

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from app.api.v1.endpoints.parents import DEMO_PARENT, _encode_dev_token
from app.api.v1.endpoints.teachers import (
    _ACTIVE_SESSIONS,
    _TEACHERS_DB,
    _hash_password,
)
from app.core.config import settings
from app.db.supabase import get_supabase_client
from app.services.student_service import student_service

router = APIRouter(prefix="/auth", tags=["auth"])

_ROLE_REDIRECTS = {
    "teacher": "/teacher",
    "student": "/student",
    "parent": "/parent",
}


class UnifiedLoginRequest(BaseModel):
    email: str = Field(..., min_length=3, description="User email or student ID")
    password: str = Field(..., min_length=1, description="User password")
    remember_me: bool = False


class UnifiedLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    redirect_to: str


@router.post("/login", response_model=UnifiedLoginResponse)
async def unified_login(payload: UnifiedLoginRequest) -> UnifiedLoginResponse:
    """Single login endpoint for teachers, students, and parents, backed by Supabase."""
    identifier = payload.email.strip().lower()
    password = payload.password

    # 1. Authenticate with Supabase when configured
    if settings.supabase_url and settings.supabase_key:
        try:
            supabase = get_supabase_client()
            auth_res = supabase.auth.sign_in_with_password(
                {"email": identifier, "password": password}
            )
            if auth_res.session and auth_res.user:
                user_meta = auth_res.user.user_metadata or {}
                role = str(user_meta.get("role", "")).lower()

                if role not in _ROLE_REDIRECTS:
                    for table, candidate in (
                        ("teachers", "teacher"),
                        ("students", "student"),
                        ("parents", "parent"),
                    ):
                        row = (
                            supabase.table(table)
                            .select("id")
                            .eq("email", identifier)
                            .limit(1)
                            .execute()
                        )
                        if row.data:
                            role = candidate
                            break

                if role in _ROLE_REDIRECTS:
                    return UnifiedLoginResponse(
                        access_token=auth_res.session.access_token,
                        role=role,
                        redirect_to=_ROLE_REDIRECTS[role],
                    )
        except Exception:
            # Fall through to local/demo stores if Supabase auth fails or is unseeded
            pass

    # 2. Local/demo fallback for teachers
    teacher = _TEACHERS_DB.get(identifier)
    if teacher and teacher["password_hash"] == _hash_password(password):
        token = secrets.token_urlsafe(32)
        _ACTIVE_SESSIONS[token] = identifier
        return UnifiedLoginResponse(
            access_token=token,
            role="teacher",
            redirect_to="/teacher",
        )

    # 3. Local/demo fallback for students
    try:
        student_res = student_service.login(
            identifier=identifier,
            password=password,
            remember_me=payload.remember_me,
        )
        return UnifiedLoginResponse(
            access_token=student_res.access_token,
            role="student",
            redirect_to="/student",
        )
    except HTTPException:
        pass

    # 4. Local/demo fallback for parents
    if identifier == DEMO_PARENT.email or (
        identifier.endswith("@proximaclass.edu") and "parent" in identifier
    ):
        token = _encode_dev_token(identifier)
        return UnifiedLoginResponse(
            access_token=token,
            role="parent",
            redirect_to="/parent",
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email/ID or password",
    )
