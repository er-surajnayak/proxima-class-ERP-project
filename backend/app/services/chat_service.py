"""Parent-teacher chatbox store (PR #9, rewritten trust model).

The original PR had no authentication and let the client pick its own
sender role. Here a conversation is keyed by (parent, teacher, student),
the sender is always derived from the authenticated token by the endpoint
layer, and only the two participants can read or post.

Storage is in-process for now (same as marks/attendance/teacher-hub);
``supabase/migrations`` contains the tables to move this to Postgres.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class ChatService:
    def __init__(self) -> None:
        self.conversations: dict[str, dict[str, Any]] = {}
        self.messages: dict[str, list[dict[str, Any]]] = {}

    def _key(self, parent_id: str, teacher_email: str, student_id: str) -> str:
        return f"{parent_id}|{teacher_email.lower()}|{student_id}"

    def get_or_create(
        self,
        *,
        parent_id: str,
        parent_name: str,
        parent_email: str,
        teacher_email: str,
        teacher_name: str,
        student_id: str,
        student_name: str,
    ) -> dict[str, Any]:
        key = self._key(parent_id, teacher_email, student_id)
        for conv in self.conversations.values():
            if conv["_key"] == key:
                return conv
        conv = {
            "_key": key,
            "id": f"conv-{uuid4().hex[:10]}",
            "parent_id": parent_id,
            "parent_name": parent_name,
            "parent_email": parent_email,
            "teacher_email": teacher_email.lower(),
            "teacher_name": teacher_name,
            "student_id": student_id,
            "student_name": student_name,
            "created_at": _now(),
            "updated_at": _now(),
            "resolved": False,
        }
        self.conversations[conv["id"]] = conv
        self.messages[conv["id"]] = []
        return conv

    def list_for_parent(self, parent_id: str) -> list[dict[str, Any]]:
        return self._list(lambda c: c["parent_id"] == parent_id)

    def list_for_teacher(self, teacher_email: str) -> list[dict[str, Any]]:
        return self._list(lambda c: c["teacher_email"] == teacher_email.lower())

    def _list(self, predicate) -> list[dict[str, Any]]:
        convs = [c for c in self.conversations.values() if predicate(c)]
        convs.sort(key=lambda c: c["updated_at"], reverse=True)
        return [self.public(c) for c in convs]

    def public(self, conv: dict[str, Any]) -> dict[str, Any]:
        messages = self.messages.get(conv["id"], [])
        last = messages[-1] if messages else None
        return {
            **{k: v for k, v in conv.items() if not k.startswith("_")},
            "message_count": len(messages),
            "last_message": last["body"] if last else None,
            "last_message_at": last["created_at"] if last else None,
        }

    def get(self, conversation_id: str) -> dict[str, Any] | None:
        return self.conversations.get(conversation_id)

    def is_participant(
        self, conv: dict[str, Any], *, role: str, parent_id: str = "",
        teacher_email: str = "",
    ) -> bool:
        if role == "parent":
            return conv["parent_id"] == parent_id
        if role == "teacher":
            return conv["teacher_email"] == teacher_email.lower()
        return False

    def list_messages(self, conversation_id: str) -> list[dict[str, Any]]:
        return list(self.messages.get(conversation_id, []))

    def post_message(
        self, conversation_id: str, *, sender_role: str, sender_name: str,
        sender_email: str, body: str,
    ) -> dict[str, Any]:
        message = {
            "id": f"msg-{uuid4().hex[:10]}",
            "conversation_id": conversation_id,
            "sender_role": sender_role,
            "sender_name": sender_name,
            "sender_email": sender_email,
            "body": body.strip(),
            "created_at": _now(),
            "read_by_parent": sender_role == "parent",
            "read_by_teacher": sender_role == "teacher",
        }
        self.messages.setdefault(conversation_id, []).append(message)
        conv = self.conversations[conversation_id]
        conv["updated_at"] = message["created_at"]
        conv["resolved"] = False
        return message

    def mark_read(self, conversation_id: str, *, role: str) -> None:
        field = "read_by_parent" if role == "parent" else "read_by_teacher"
        for message in self.messages.get(conversation_id, []):
            message[field] = True

    def set_resolved(self, conversation_id: str, resolved: bool) -> dict[str, Any]:
        conv = self.conversations[conversation_id]
        conv["resolved"] = resolved
        conv["updated_at"] = _now()
        return self.public(conv)


chat_service = ChatService()
