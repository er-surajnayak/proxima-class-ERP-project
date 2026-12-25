from __future__ import annotations

import hashlib
import secrets
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

router = APIRouter(prefix="/teachers", tags=["teachers"])


def _hash_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


# Dynamic teacher store populated from authenticated Supabase users (no hardcoded dummy data)
_TEACHERS_DB: dict[str, dict[str, Any]] = {}

_STUDENTS_DB: list[dict[str, str]] = []

_ANNOUNCEMENTS: list[dict[str, str]] = []

_UPCOMING_EVENTS: list[dict[str, str]] = []

_QUICK_LINKS: list[dict[str, str]] = [
    {"label": "Mark Attendance", "href": "/attendance", "description": "Record daily class attendance"},
    {"label": "Enter Marks & Results", "href": "/marks", "description": "Update assessment scores"},
    {"label": "Upload Class Notes", "href": "/materials", "description": "Share study materials"},
    {"label": "Announcements & Hub", "href": "/teacher-hub", "description": "Post announcements and review submissions"},
    {"label": "Academic Calendar", "href": "/academic-calendar", "description": "View term dates, holidays, and class events"},
    {"label": "Parent Chatbox", "href": "/teacher/chatbox", "description": "Reply to parent messages"},
]

# Active bearer tokens -> teacher email
_ACTIVE_SESSIONS: dict[str, str] = {}


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    phone: str = Field(..., min_length=5, max_length=30)
    office_room: str = Field(..., min_length=2, max_length=50)
    bio: str = Field(..., max_length=300)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6, max_length=100)


def _get_current_teacher(authorization: str | None = Header(default=None)) -> tuple[str, dict[str, Any]]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authorization token.",
        )
    token = authorization.removeprefix("Bearer ").strip()
    email = _ACTIVE_SESSIONS.get(token)
    if email and email in _TEACHERS_DB:
        return token, _TEACHERS_DB[email]

    # Verify Supabase JWT for real signed-up/logged-in teachers
    from app.core.config import settings
    from app.db.supabase import get_supabase_client

    if settings.supabase_url and settings.supabase_key:
        try:
            supabase = get_supabase_client()
            user_res = supabase.auth.get_user(token)
            user = user_res.user if user_res else None
            if user and user.email:
                user_email = user.email.lower()
                if user_email not in _TEACHERS_DB:
                    user_meta = user.user_metadata or {}
                    full_name = str(
                        user_meta.get("full_name")
                        or user_email.split("@")[0].replace(".", " ").title()
                    )
                    _TEACHERS_DB[user_email] = {
                        "id": f"TCH-{user.id[:8].upper()}",
                        "name": full_name,
                        "email": user_email,
                        "password_hash": "",
                        "department": "Faculty",
                        "phone": "",
                        "office_room": "Main Block",
                        "bio": "Faculty member at Proxima Class ERP.",
                        "assigned_classes": [],
                    }
                return token, _TEACHERS_DB[user_email]
        except Exception:
            pass

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Session expired or logged out. Please log in again.",
    )


@router.get("/")
async def get_teachers_overview() -> dict[str, str]:
    """Health/overview endpoint for teacher portal."""
    return {"role": "teacher", "status": "ready"}


@router.post("/login")
async def login_teacher(payload: LoginRequest) -> dict[str, Any]:
    """FR-01: Authenticate teacher with valid credentials and issue a session token."""
    teacher = _TEACHERS_DB.get(payload.email.strip().lower())
    if not teacher or teacher["password_hash"] != _hash_password(payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = secrets.token_urlsafe(32)
    _ACTIVE_SESSIONS[token] = teacher["email"]
    return {
        "access_token": token,
        "token_type": "bearer",
        "teacher": {
            "id": teacher["id"],
            "name": teacher["name"],
            "email": teacher["email"],
            "department": teacher["department"],
        },
    }


@router.post("/logout")
async def logout_teacher(session: tuple[str, dict[str, Any]] = Depends(_get_current_teacher)) -> dict[str, str]:
    """FR-01: Securely log out by invalidating the active session token."""
    token, _ = session
    _ACTIVE_SESSIONS.pop(token, None)
    return {"message": "Logged out successfully."}


@router.get("/dashboard")
async def get_teacher_dashboard(session: tuple[str, dict[str, Any]] = Depends(_get_current_teacher)) -> dict[str, Any]:
    """FR-02 & FR-04: Return dashboard data scoped to the authenticated teacher."""
    from app.api.v1.endpoints import teacher_hub
    from app.services import calendar_store

    _, teacher = session
    assigned_class_ids = {cls["id"] for cls in teacher["assigned_classes"]}
    assigned_students = [s for s in _STUDENTS_DB if s["class_id"] in assigned_class_ids]

    calendar_events = calendar_store.list_events(teacher_email=teacher["email"])
    upcoming_events = [
        {
            "id": ev.id,
            "title": ev.title,
            "date": ev.start_date,
            "time": ev.start_time or "All day",
            "location": ev.class_name or ev.scope.value.title(),
        }
        for ev in calendar_events
    ]

    recent_announcements = [
        {
            "id": ann.id,
            "title": ann.title,
            "date": (ann.published_at or ann.created_at)[:10],
            "category": ", ".join(ann.target_groups) if ann.target_groups else "General",
        }
        for ann in teacher_hub.ANNOUNCEMENTS
        if ann.status == "published"
    ]

    return {
        "teacher": {
            "id": teacher["id"],
            "name": teacher["name"],
            "email": teacher["email"],
            "department": teacher["department"],
        },
        "assigned_classes": _list_teacher_classes(teacher["email"]),
        "assigned_students_count": len(_list_teacher_students(teacher["email"])),
        "recent_announcements": recent_announcements,
        "upcoming_events": upcoming_events,
        "quick_links": _QUICK_LINKS,
    }


class CreateClassRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    subject: str = Field(..., min_length=2, max_length=100)
    schedule: str = Field("", max_length=120)


class AddStudentRequest(BaseModel):
    class_id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=2, max_length=100)
    roll_number: str = Field("", max_length=40)
    email: str | None = None


def _list_teacher_classes(teacher_email: str) -> list[dict[str, str]]:
    from app.core.config import settings
    from app.db.supabase import get_supabase_client

    if settings.supabase_url and settings.supabase_key:
        try:
            res = (
                get_supabase_client()
                .table("classes")
                .select("id, name, subject, schedule")
                .eq("teacher_email", teacher_email.lower())
                .order("created_at", desc=False)
                .execute()
            )
            return list(res.data or [])
        except Exception:
            pass
    return []


def _list_teacher_students(teacher_email: str, class_id: str | None = None) -> list[dict[str, str]]:
    from app.core.config import settings
    from app.db.supabase import get_supabase_client

    classes = _list_teacher_classes(teacher_email)
    class_map = {c["id"]: c for c in classes}
    if not class_map:
        return []
    target_ids = [class_id] if class_id and class_id in class_map else list(class_map.keys())
    if settings.supabase_url and settings.supabase_key:
        try:
            res = (
                get_supabase_client()
                .table("class_students")
                .select("id, class_id, name, roll_number, email, attendance")
                .in_("class_id", target_ids)
                .order("created_at", desc=False)
                .execute()
            )
            rows = []
            for r in res.data or []:
                cls = class_map.get(r["class_id"], {})
                rows.append(
                    {
                        "id": r["id"],
                        "name": r["name"],
                        "class_id": r["class_id"],
                        "class_name": cls.get("name", r["class_id"]),
                        "subject": cls.get("subject", ""),
                        "roll_number": r.get("roll_number") or "",
                        "email": r.get("email") or "",
                        "attendance": r.get("attendance") or "0%",
                    }
                )
            return rows
        except Exception:
            pass
    return []


@router.get("/classes")
async def get_teacher_classes(
    session: tuple[str, dict[str, Any]] = Depends(_get_current_teacher),
) -> dict[str, Any]:
    """List classes created by the authenticated teacher."""
    _, teacher = session
    return {"classes": _list_teacher_classes(teacher["email"])}


@router.post("/classes", status_code=status.HTTP_201_CREATED)
async def create_teacher_class(
    payload: CreateClassRequest,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_teacher),
) -> dict[str, str]:
    """Create a new class owned by the authenticated teacher."""
    from app.core.config import settings
    from app.db.supabase import get_supabase_client

    _, teacher = session
    class_id = f"CLS-{secrets.token_hex(3).upper()}"
    row = {
        "id": class_id,
        "name": payload.name.strip(),
        "subject": payload.subject.strip(),
        "schedule": payload.schedule.strip(),
        "teacher_email": teacher["email"].lower(),
    }
    if settings.supabase_url and settings.supabase_key:
        get_supabase_client().table("classes").insert(row).execute()
    return {
        "id": row["id"],
        "name": row["name"],
        "subject": row["subject"],
        "schedule": row["schedule"],
    }


@router.post("/students", status_code=status.HTTP_201_CREATED)
async def add_student_to_class(
    payload: AddStudentRequest,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_teacher),
) -> dict[str, str]:
    """Add a student to one of the authenticated teacher's classes."""
    from app.core.config import settings
    from app.db.supabase import get_supabase_client

    _, teacher = session
    classes = _list_teacher_classes(teacher["email"])
    cls = next((c for c in classes if c["id"] == payload.class_id), None)
    if not cls:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Class not found or not assigned to you.",
        )

    student_id = f"STU-{secrets.token_hex(3).upper()}"
    row = {
        "id": student_id,
        "class_id": cls["id"],
        "name": payload.name.strip(),
        "roll_number": payload.roll_number.strip(),
        "email": (payload.email or "").strip() or None,
        "attendance": "0%",
    }
    if settings.supabase_url and settings.supabase_key:
        get_supabase_client().table("class_students").insert(row).execute()
    return {
        "id": row["id"],
        "name": row["name"],
        "class_id": cls["id"],
        "class_name": cls["name"],
        "subject": cls["subject"],
        "roll_number": row["roll_number"],
        "email": row["email"] or "",
        "attendance": row["attendance"],
    }


@router.get("/students")
async def get_assigned_students(
    class_id: str | None = None,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_teacher),
) -> dict[str, Any]:
    """FR-04: Return only students in classes assigned to the authenticated teacher."""
    _, teacher = session
    classes = _list_teacher_classes(teacher["email"])
    assigned_class_ids = {cls["id"] for cls in classes}

    if class_id and class_id not in assigned_class_ids:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not assigned to this class.",
        )

    students = _list_teacher_students(teacher["email"], class_id=class_id)
    return {"students": students}


@router.get("/profile")
async def get_teacher_profile(session: tuple[str, dict[str, Any]] = Depends(_get_current_teacher)) -> dict[str, Any]:
    """FR-03: View teacher profile details."""
    _, teacher = session
    return {
        "id": teacher["id"],
        "name": teacher["name"],
        "email": teacher["email"],
        "department": teacher["department"],
        "phone": teacher["phone"],
        "office_room": teacher["office_room"],
        "bio": teacher["bio"],
    }


@router.put("/profile")
async def update_teacher_profile(
    payload: ProfileUpdateRequest,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_teacher),
) -> dict[str, Any]:
    """FR-03: Update permitted profile details (phone, office_room, bio)."""
    _, teacher = session
    teacher["phone"] = payload.phone.strip()
    teacher["office_room"] = payload.office_room.strip()
    teacher["bio"] = payload.bio.strip()
    return {
        "message": "Profile updated successfully.",
        "profile": {
            "id": teacher["id"],
            "name": teacher["name"],
            "email": teacher["email"],
            "department": teacher["department"],
            "phone": teacher["phone"],
            "office_room": teacher["office_room"],
            "bio": teacher["bio"],
        },
    }


@router.post("/change-password")
async def change_teacher_password(
    payload: ChangePasswordRequest,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_teacher),
) -> dict[str, str]:
    """FR-03: Change teacher password after verifying current password."""
    _, teacher = session
    if teacher["password_hash"] != _hash_password(payload.current_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    teacher["password_hash"] = _hash_password(payload.new_password)
    return {"message": "Password changed successfully."}
