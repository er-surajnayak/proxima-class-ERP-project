from __future__ import annotations

import hashlib
import secrets
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

router = APIRouter(prefix="/teachers", tags=["teachers"])


def _hash_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


# In-memory teacher store for local/demo execution (isolated per teacher for FR-04)
_TEACHERS_DB: dict[str, dict[str, Any]] = {
    "zayed@proximaclass.edu": {
        "id": "TCH-101",
        "name": "Zayed Mansoor",
        "email": "zayed@proximaclass.edu",
        "password_hash": _hash_password("Teacher@123"),
        "department": "Computer Science & Mathematics",
        "phone": "+91 98765 43210",
        "office_room": "Block B - 204",
        "bio": "Senior faculty focusing on Data Structures, Algorithms, and Applied Math.",
        "assigned_classes": [
            {"id": "CLS-10A", "name": "Grade 10 - Section A", "subject": "Mathematics", "schedule": "Mon, Wed, Fri · 09:00 AM"},
            {"id": "CLS-12B", "name": "Grade 12 - Section B", "subject": "Computer Science", "schedule": "Tue, Thu · 11:00 AM"},
        ],
    },
    "ananya@proximaclass.edu": {
        "id": "TCH-102",
        "name": "Ananya Rao",
        "email": "ananya@proximaclass.edu",
        "password_hash": _hash_password("Teacher@123"),
        "department": "Physics",
        "phone": "+91 91234 56789",
        "office_room": "Block A - 108",
        "bio": "Physics instructor specializing in Mechanics and Electromagnetism.",
        "assigned_classes": [
            {"id": "CLS-11A", "name": "Grade 11 - Section A", "subject": "Physics", "schedule": "Mon, Wed · 10:30 AM"},
        ],
    },
}

_STUDENTS_DB: list[dict[str, str]] = [
    {"id": "STU-001", "name": "Aarav Sharma", "class_id": "CLS-10A", "class_name": "Grade 10 - Section A", "subject": "Mathematics", "attendance": "96%"},
    {"id": "STU-002", "name": "Diya Patel", "class_id": "CLS-10A", "class_name": "Grade 10 - Section A", "subject": "Mathematics", "attendance": "92%"},
    {"id": "STU-003", "name": "Kabir Verma", "class_id": "CLS-12B", "class_name": "Grade 12 - Section B", "subject": "Computer Science", "attendance": "89%"},
    {"id": "STU-004", "name": "Meera Nair", "class_id": "CLS-12B", "class_name": "Grade 12 - Section B", "subject": "Computer Science", "attendance": "98%"},
    {"id": "STU-005", "name": "Rohan Iyer", "class_id": "CLS-11A", "class_name": "Grade 11 - Section A", "subject": "Physics", "attendance": "94%"},
    {"id": "STU-006", "name": "Sana Khan", "class_id": "CLS-11A", "class_name": "Grade 11 - Section A", "subject": "Physics", "attendance": "91%"},
]

_ANNOUNCEMENTS: list[dict[str, str]] = [
    {"id": "ANN-1", "title": "Mid-Term Exam Schedule Published", "date": "2026-12-18", "category": "Academics"},
    {"id": "ANN-2", "title": "Faculty Review Meeting at 3:30 PM", "date": "2026-12-17", "category": "Administration"},
    {"id": "ANN-3", "title": "Winter Break Notice (Dec 24 - Jan 2)", "date": "2026-12-15", "category": "General"},
]

_UPCOMING_EVENTS: list[dict[str, str]] = [
    {"id": "EVT-1", "title": "Parent-Teacher Conference", "date": "2026-12-20", "time": "10:00 AM - 01:00 PM", "location": "Main Auditorium"},
    {"id": "EVT-2", "title": "Science & Coding Expo", "date": "2026-12-22", "time": "09:30 AM - 03:00 PM", "location": "Innovation Hall"},
]

_QUICK_LINKS: list[dict[str, str]] = [
    {"label": "Mark Attendance", "href": "#attendance", "description": "Record daily class attendance"},
    {"label": "Enter Marks & Results", "href": "#marks", "description": "Update assessment scores"},
    {"label": "Upload Class Notes", "href": "#notes", "description": "Share study materials"},
    {"label": "Academic Calendar", "href": "#calendar", "description": "View term dates and holidays"},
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
    _, teacher = session
    assigned_class_ids = {cls["id"] for cls in teacher["assigned_classes"]}
    assigned_students = [s for s in _STUDENTS_DB if s["class_id"] in assigned_class_ids]

    return {
        "teacher": {
            "id": teacher["id"],
            "name": teacher["name"],
            "email": teacher["email"],
            "department": teacher["department"],
        },
        "assigned_classes": teacher["assigned_classes"],
        "assigned_students_count": len(assigned_students),
        "recent_announcements": _ANNOUNCEMENTS,
        "upcoming_events": _UPCOMING_EVENTS,
        "quick_links": _QUICK_LINKS,
    }


@router.get("/students")
async def get_assigned_students(
    class_id: str | None = None,
    session: tuple[str, dict[str, Any]] = Depends(_get_current_teacher),
) -> dict[str, Any]:
    """FR-04: Return only students in classes assigned to the authenticated teacher."""
    _, teacher = session
    assigned_class_ids = {cls["id"] for cls in teacher["assigned_classes"]}

    if class_id and class_id not in assigned_class_ids:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not assigned to this class.",
        )

    students = [
        s
        for s in _STUDENTS_DB
        if s["class_id"] in assigned_class_ids and (class_id is None or s["class_id"] == class_id)
    ]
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
