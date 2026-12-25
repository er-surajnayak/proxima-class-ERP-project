from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.core.config import settings
from app.db.supabase import get_supabase_client
from app.services import portal_readmodel

router = APIRouter(prefix="/parents", tags=["parents"])

# Demo parent credentials live in the public repo for the class showcase.
# They are only honoured while DEMO_AUTH_ENABLED is on, the password is
# always checked, and issued tokens are HMAC-signed (the previous unsigned
# base64 token could be forged by anyone).
DEMO_PARENT_EMAIL = "parent@proximaclass.edu"
DEMO_PARENT_PASSWORD = "Parent@123"

_EPHEMERAL_SECRET = secrets.token_hex(32)


def _auth_secret() -> str:
    if settings.auth_secret:
        return settings.auth_secret
    if settings.supabase_key and not settings.supabase_key.startswith("your-"):
        return hashlib.sha256(settings.supabase_key.encode()).hexdigest()
    return _EPHEMERAL_SECRET


class ParentLoginRequest(BaseModel):
    email: str = Field(..., min_length=3, description="Parent email address")
    password: str = Field(..., min_length=1, description="Parent password")
    remember_me: bool = False


class StudentSummary(BaseModel):
    id: str
    name: str
    grade: str
    section: str
    roll_number: str


class ParentProfile(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    students: list[StudentSummary]


class ParentLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    parent: ParentProfile


DEMO_PARENT = ParentProfile(
    id="par_001",
    name="Chandana Srinivas",
    email=DEMO_PARENT_EMAIL,
    phone="+91 98765 43210",
    students=[
        StudentSummary(
            id="stu_101",
            name="Aarav Srinivas",
            grade="Grade 8",
            section="A",
            roll_number="8A-14",
        ),
        StudentSummary(
            id="stu_102",
            name="Ananya Srinivas",
            grade="Grade 5",
            section="B",
            roll_number="5B-07",
        ),
    ],
)


def issue_parent_token(email: str, remember_me: bool = False) -> str:
    ttl = 60 * 60 * 24 * 7 if remember_me else 60 * 60 * 8
    payload = {
        "sub": DEMO_PARENT.id,
        "email": email,
        "role": "parent",
        "exp": int(time.time()) + ttl,
    }
    body = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode()
    ).decode().rstrip("=")
    signature = hmac.new(
        _auth_secret().encode(), body.encode(), hashlib.sha256
    ).hexdigest()
    return f"{body}.{signature}"


# Backwards-compatible alias (auth.py imported this name).
_encode_dev_token = issue_parent_token


def _verify_parent_token(token: str) -> dict[str, Any] | None:
    body, _, signature = token.partition(".")
    if not body or not signature:
        return None
    expected = hmac.new(
        _auth_secret().encode(), body.encode(), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(signature, expected):
        return None
    try:
        padded = body + "=" * (-len(body) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode()).decode())
    except Exception:
        return None
    if not isinstance(data, dict) or data.get("role") != "parent":
        return None
    if int(data.get("exp", 0)) < int(time.time()):
        return None
    return data


def _linked_students_from_supabase(parent_user_id: str) -> list[StudentSummary]:
    """Real parent->ward linkage (parent_students table), if present."""
    try:
        rows = (
            get_supabase_client()
            .table("parent_students")
            .select("student_id, student_name, grade, section, roll_number")
            .eq("parent_id", parent_user_id)
            .execute()
        )
        return [
            StudentSummary(
                id=str(row.get("student_id", "")),
                name=str(row.get("student_name", "")),
                grade=str(row.get("grade", "")),
                section=str(row.get("section", "")),
                roll_number=str(row.get("roll_number", "")),
            )
            for row in (rows.data or [])
            if row.get("student_id")
        ]
    except Exception:
        return []


def resolve_parent_token(token: str) -> ParentProfile | None:
    """Resolve a bearer token to a parent profile, or None."""
    if settings.supabase_url and settings.supabase_key:
        try:
            user_res = get_supabase_client().auth.get_user(token)
            user = user_res.user if user_res else None
            if user and user.email:
                user_meta = user.user_metadata or {}
                role = str(user_meta.get("role", "parent")).lower()
                if role != "parent":
                    return None
                return ParentProfile(
                    id=str(user.id),
                    name=user_meta.get("full_name", "Parent User"),
                    email=user.email,
                    phone=user_meta.get("phone", ""),
                    students=_linked_students_from_supabase(str(user.id)),
                )
        except Exception:
            pass

    if settings.demo_auth_enabled and _verify_parent_token(token):
        return DEMO_PARENT
    return None


def get_current_parent(
    authorization: Optional[str] = Header(default=None),
) -> ParentProfile:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authorization header.",
        )
    profile = resolve_parent_token(authorization.split(" ", 1)[1].strip())
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token.",
        )
    return profile


def _ward_or_404(parent: ParentProfile, student_id: str) -> StudentSummary:
    for student in parent.students:
        if student.id == student_id:
            return student
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Student is not linked to this parent account.",
    )


@router.get("/")
async def get_parents_overview() -> dict[str, str]:
    """Overview endpoint for parent portal."""
    return {"role": "parent", "status": "ready"}


@router.post("/login", response_model=ParentLoginResponse)
async def login_parent(payload: ParentLoginRequest) -> ParentLoginResponse:
    """Authenticate a parent via Supabase Auth or the demo account."""
    email = payload.email.strip().lower()
    password = payload.password

    if settings.supabase_url and settings.supabase_key:
        try:
            auth_res = get_supabase_client().auth.sign_in_with_password(
                {"email": email, "password": password}
            )
            if auth_res.session and auth_res.user:
                user_meta = auth_res.user.user_metadata or {}
                if str(user_meta.get("role", "parent")).lower() != "parent":
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Account is not authorized for the Parent Portal.",
                    )
                profile = ParentProfile(
                    id=str(auth_res.user.id),
                    name=user_meta.get("full_name", "Parent User"),
                    email=auth_res.user.email or email,
                    phone=user_meta.get("phone", ""),
                    students=_linked_students_from_supabase(str(auth_res.user.id)),
                )
                return ParentLoginResponse(
                    access_token=auth_res.session.access_token,
                    parent=profile,
                )
        except HTTPException:
            raise
        except Exception:
            pass  # fall through to demo check below

    if (
        settings.demo_auth_enabled
        and email == DEMO_PARENT_EMAIL
        and hmac.compare_digest(password, DEMO_PARENT_PASSWORD)
    ):
        return ParentLoginResponse(
            access_token=issue_parent_token(email, payload.remember_me),
            parent=DEMO_PARENT,
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid parent email or password.",
    )


@router.get("/me", response_model=ParentProfile)
async def get_current_parent_profile(
    parent: ParentProfile = Depends(get_current_parent),
) -> ParentProfile:
    """Return the authenticated parent's profile and linked students."""
    return parent


@router.post("/logout")
async def logout_parent() -> dict[str, str]:
    """Log out the current parent session (token is discarded client-side)."""
    return {"status": "logged_out"}


# ---------------------------------------------------------------------------
# Ward read views: PR #10 attendance + PR #15 marks, over teacher data
# ---------------------------------------------------------------------------

@router.get("/wards/{student_id}/attendance")
async def get_ward_attendance(
    student_id: str,
    parent: ParentProfile = Depends(get_current_parent),
) -> dict[str, Any]:
    ward = _ward_or_404(parent, student_id)
    view = portal_readmodel.attendance_view(
        student_ids=[ward.id, ward.roll_number],
        student_name=ward.name,
    )
    return {"student": ward.model_dump(), **view}


@router.get("/wards/{student_id}/marks")
async def get_ward_marks(
    student_id: str,
    parent: ParentProfile = Depends(get_current_parent),
) -> dict[str, Any]:
    ward = _ward_or_404(parent, student_id)
    view = portal_readmodel.marks_view(
        student_ids=[ward.id, ward.roll_number],
        student_name=ward.name,
    )
    return {"student": ward.model_dump(), **view}
