"""Parent-teacher chatbox (PR #9).

Authenticated on every route; the sender role/name is derived from the
token, never from the request body. Parents can only message about a
student linked to their account, and only the two participants of a
conversation can read or post in it. Teachers get the matching inbox.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.api.deps import require_parent_or_teacher
from app.core.config import settings
from app.db.supabase import get_supabase_client
from app.services.chat_service import chat_service

router = APIRouter(prefix="/chatbox", tags=["chatbox"])


class StartConversationRequest(BaseModel):
    teacher_email: str = Field(..., min_length=3)
    teacher_name: str = Field(default="", max_length=120)
    student_id: str = Field(..., min_length=1)
    message: str = Field(default="", max_length=2000)


class PostMessageRequest(BaseModel):
    body: str = Field(..., min_length=1, max_length=2000)


class ResolveRequest(BaseModel):
    resolved: bool = True


def _teacher_directory() -> list[dict[str, str]]:
    from app.api.v1.endpoints.teachers import _TEACHERS_DB

    teachers = [
        {
            "email": t["email"],
            "name": t.get("name", t["email"]),
            "department": t.get("department", "Faculty"),
        }
        for t in _TEACHERS_DB.values()
    ]
    if teachers:
        return teachers
    if settings.supabase_url and settings.supabase_key:
        try:
            rows = (
                get_supabase_client()
                .table("teachers")
                .select("email, full_name, department")
                .execute()
            )
            return [
                {
                    "email": str(r.get("email", "")),
                    "name": str(r.get("full_name") or r.get("email", "")),
                    "department": str(r.get("department") or "Faculty"),
                }
                for r in (rows.data or [])
                if r.get("email")
            ]
        except Exception:
            return []
    return []


@router.get("/directory")
async def get_directory(
    identity: tuple[str, Any] = Depends(require_parent_or_teacher),
) -> dict[str, Any]:
    role, who = identity
    if role == "parent":
        return {
            "teachers": _teacher_directory(),
            "students": [s.model_dump() for s in who.students],
        }
    return {"teachers": [], "students": []}


@router.get("/conversations")
async def list_conversations(
    identity: tuple[str, Any] = Depends(require_parent_or_teacher),
) -> dict[str, Any]:
    role, who = identity
    if role == "parent":
        conversations = chat_service.list_for_parent(who.id)
    else:
        conversations = chat_service.list_for_teacher(who["email"])
    return {"conversations": conversations}


@router.post("/conversations", status_code=status.HTTP_201_CREATED)
async def start_conversation(
    payload: StartConversationRequest,
    identity: tuple[str, Any] = Depends(require_parent_or_teacher),
) -> dict[str, Any]:
    role, who = identity
    if role != "parent":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only parents can start a conversation.",
        )
    ward = next((s for s in who.students if s.id == payload.student_id), None)
    if ward is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student is not linked to this parent account.",
        )
    teacher_email = payload.teacher_email.strip().lower()
    directory = {t["email"].lower(): t for t in _teacher_directory()}
    teacher = directory.get(teacher_email)
    if teacher is None and directory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Teacher not found in the directory.",
        )
    conv = chat_service.get_or_create(
        parent_id=who.id,
        parent_name=who.name,
        parent_email=who.email,
        teacher_email=teacher_email,
        teacher_name=(teacher or {}).get("name") or payload.teacher_name or teacher_email,
        student_id=ward.id,
        student_name=ward.name,
    )
    if payload.message.strip():
        chat_service.post_message(
            conv["id"],
            sender_role="parent",
            sender_name=who.name,
            sender_email=who.email,
            body=payload.message,
        )
    return {
        "conversation": chat_service.public(conv),
        "messages": chat_service.list_messages(conv["id"]),
    }


def _participant_conversation(
    conversation_id: str, identity: tuple[str, Any]
) -> dict[str, Any]:
    role, who = identity
    conv = chat_service.get(conversation_id)
    if conv is None or not chat_service.is_participant(
        conv,
        role=role,
        parent_id=who.id if role == "parent" else "",
        teacher_email=who["email"] if role == "teacher" else "",
    ):
        # Indistinguishable from missing: don't leak other people's chats.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    return conv


@router.get("/conversations/{conversation_id}")
async def get_conversation(
    conversation_id: str,
    identity: tuple[str, Any] = Depends(require_parent_or_teacher),
) -> dict[str, Any]:
    conv = _participant_conversation(conversation_id, identity)
    chat_service.mark_read(conversation_id, role=identity[0])
    return {
        "conversation": chat_service.public(conv),
        "messages": chat_service.list_messages(conversation_id),
    }


@router.post("/conversations/{conversation_id}/messages", status_code=status.HTTP_201_CREATED)
async def post_message(
    conversation_id: str,
    payload: PostMessageRequest,
    identity: tuple[str, Any] = Depends(require_parent_or_teacher),
) -> dict[str, Any]:
    _participant_conversation(conversation_id, identity)
    role, who = identity
    if role == "parent":
        sender_name, sender_email = who.name, who.email
    else:
        sender_name, sender_email = who.get("name", who["email"]), who["email"]
    message = chat_service.post_message(
        conversation_id,
        sender_role=role,
        sender_name=sender_name,
        sender_email=sender_email,
        body=payload.body,
    )
    return {"message": message}


@router.patch("/conversations/{conversation_id}/resolve")
async def resolve_conversation(
    conversation_id: str,
    payload: ResolveRequest,
    identity: tuple[str, Any] = Depends(require_parent_or_teacher),
) -> dict[str, Any]:
    _participant_conversation(conversation_id, identity)
    return {
        "conversation": chat_service.set_resolved(conversation_id, payload.resolved)
    }
