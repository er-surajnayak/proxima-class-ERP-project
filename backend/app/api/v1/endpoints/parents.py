from __future__ import annotations

import base64
import json
from typing import Optional

from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.core.config import settings
from app.db.supabase import get_supabase_client

router = APIRouter(prefix="/parents", tags=["parents"])


class ParentLoginRequest(BaseModel):
    email: str = Field(..., min_length=3, description="Parent email address")
    password: str = Field(..., min_length=1, description="Parent account password")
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
    email="parent@proximaclass.edu",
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


def _encode_dev_token(email: str) -> str:
    payload = json.dumps({"sub": DEMO_PARENT.id, "email": email, "role": "parent"})
    return base64.urlsafe_b64encode(payload.encode("utf-8")).decode("utf-8")


def _decode_dev_token(token: str) -> dict[str, str] | None:
    try:
        raw = base64.urlsafe_b64decode(token.encode("utf-8")).decode("utf-8")
        data = json.loads(raw)
        if isinstance(data, dict) and data.get("role") == "parent":
            return data
    except Exception:
        return None
    return None


@router.get("/")
async def get_parents_overview() -> dict[str, str]:
    """Overview endpoint for parent portal."""
    return {"role": "parent", "status": "ready"}


@router.post("/login", response_model=ParentLoginResponse)
async def login_parent(payload: ParentLoginRequest) -> ParentLoginResponse:
    """Authenticate a parent user via Supabase Auth or development credentials."""
    email = payload.email.strip().lower()
    password = payload.password

    if settings.supabase_url and settings.supabase_key:
        try:
            client = get_supabase_client()
            auth_res = client.auth.sign_in_with_password(
                {"email": email, "password": password}
            )
            if auth_res.session and auth_res.user:
                user_meta = auth_res.user.user_metadata or {}
                profile = ParentProfile(
                    id=str(auth_res.user.id),
                    name=user_meta.get("full_name", "Parent User"),
                    email=auth_res.user.email or email,
                    phone=user_meta.get("phone", ""),
                    students=DEMO_PARENT.students,
                )
                return ParentLoginResponse(
                    access_token=auth_res.session.access_token,
                    parent=profile,
                )
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid parent email or password.",
            ) from exc

    if settings.environment == "development" and (
        email == DEMO_PARENT.email and password == "Parent@123"
    ):
        return ParentLoginResponse(
            access_token=_encode_dev_token(email),
            parent=DEMO_PARENT,
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid parent email or password.",
    )


@router.get("/me", response_model=ParentProfile)
async def get_current_parent(
    authorization: Optional[str] = Header(default=None),
) -> ParentProfile:
    """Return the authenticated parent's profile and linked students."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authorization header.",
        )

    token = authorization.split(" ", 1)[1].strip()
    if settings.supabase_url and settings.supabase_key:
        try:
            client = get_supabase_client()
            user_res = client.auth.get_user(token)
            if user_res and user_res.user:
                user_meta = user_res.user.user_metadata or {}
                return ParentProfile(
                    id=str(user_res.user.id),
                    name=user_meta.get("full_name", "Parent User"),
                    email=user_res.user.email or "",
                    phone=user_meta.get("phone", ""),
                    students=DEMO_PARENT.students,
                )
        except Exception:
            pass

    decoded = _decode_dev_token(token)
    if decoded:
        return DEMO_PARENT

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired session token.",
    )


@router.post("/logout")
async def logout_parent() -> dict[str, str]:
    """Log out the current parent session."""
    return {"status": "logged_out"}
