from __future__ import annotations

import secrets

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from app.api.v1.endpoints.parents import (
    DEMO_PARENT_EMAIL,
    DEMO_PARENT_PASSWORD,
    issue_parent_token,
)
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
    teacher = _TEACHERS_DB.get(identifier) if settings.demo_auth_enabled else None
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
        if not settings.demo_auth_enabled:
            raise HTTPException(status_code=401, detail="demo auth disabled")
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

    # 4. Local/demo fallback for parents (password always checked)
    if (
        settings.demo_auth_enabled
        and identifier == DEMO_PARENT_EMAIL
        and secrets.compare_digest(password, DEMO_PARENT_PASSWORD)
    ):
        token = issue_parent_token(identifier, payload.remember_me)
        return UnifiedLoginResponse(
            access_token=token,
            role="parent",
            redirect_to="/parent",
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email/ID or password",
    )


class SignupRequest(BaseModel):
    full_name: str = Field(..., min_length=2, description="User full name")
    email: str = Field(..., min_length=3, description="User email address")
    password: str = Field(..., min_length=6, description="Account password")
    role: str = Field(..., description="One of: teacher, student, parent")


class SignupResponse(BaseModel):
    access_token: str | None = None
    token_type: str = "bearer"
    role: str
    redirect_to: str
    message: str


@router.post("/signup", response_model=SignupResponse)
async def unified_signup(payload: SignupRequest) -> SignupResponse:
    """Create a new teacher, student, or parent account in Supabase Auth."""
    role = payload.role.strip().lower()
    if role not in _ROLE_REDIRECTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Role must be one of: teacher, student, parent",
        )

    if not settings.supabase_url or not settings.supabase_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured on the server",
        )

    try:
        supabase = get_supabase_client()
        auth_res = supabase.auth.sign_up(
            {
                "email": payload.email.strip().lower(),
                "password": payload.password,
                "options": {
                    "data": {
                        "full_name": payload.full_name.strip(),
                        "role": role,
                    }
                },
            }
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc) or "Could not create account",
        ) from exc

    if not auth_res.user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not create account. Please try again.",
        )

    access_token = auth_res.session.access_token if auth_res.session else None
    message = (
        "Account created successfully."
        if access_token
        else "Account created! Please check your email to confirm your account, then sign in."
    )
    return SignupResponse(
        access_token=access_token,
        role=role,
        redirect_to=_ROLE_REDIRECTS[role],
        message=message,
    )


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, description="Registered email address")


class ForgotPasswordResponse(BaseModel):
    message: str


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
async def forgot_password(payload: ForgotPasswordRequest) -> ForgotPasswordResponse:
    """Send a password reset email via Supabase Auth."""
    if not settings.supabase_url or not settings.supabase_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured on the server",
        )

    redirect_url = settings.frontend_url or "https://proxima-erp.vercel.app"
    try:
        supabase = get_supabase_client()
        supabase.auth.reset_password_for_email(
            payload.email.strip().lower(),
            {"redirect_to": redirect_url},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc) or "Could not send password reset email",
        ) from exc

    return ForgotPasswordResponse(
        message="If an account exists for that email, a password reset link has been sent."
    )
