from __future__ import annotations

from collections import defaultdict
from typing import Optional

from fastapi import APIRouter, HTTPException, Query, WebSocket, WebSocketDisconnect, status

from app.schemas.chatbox import (
    ChatboxStats,
    ChatMessage,
    ConversationDetail,
    ConversationStatus,
    ConversationSummary,
    CreateConversationRequest,
    DirectoryResponse,
    SendMessageRequest,
    SendMessageResponse,
    UpdateConversationRequest,
    UpdateMessageRequest,
)
from app.services.chatbox_store import chatbox_store

router = APIRouter(prefix="/chatbox", tags=["chatbox"])


class _ConnectionManager:
    """Manages active WebSocket subscribers per conversation room."""

    def __init__(self) -> None:
        self._rooms: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, conversation_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self._rooms[conversation_id].add(websocket)

    def disconnect(self, conversation_id: str, websocket: WebSocket) -> None:
        room = self._rooms.get(conversation_id)
        if room:
            room.discard(websocket)
            if not room:
                self._rooms.pop(conversation_id, None)

    async def broadcast(self, conversation_id: str, payload: dict) -> None:
        room = list(self._rooms.get(conversation_id, set()))
        for ws in room:
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(conversation_id, ws)


ws_manager = _ConnectionManager()


@router.get("/directory", response_model=DirectoryResponse)
async def get_chatbox_directory() -> DirectoryResponse:
    """Return parent profile, linked students, teacher directory, and topic tags."""
    return chatbox_store.get_directory()


@router.get("/stats", response_model=ChatboxStats)
async def get_chatbox_stats() -> ChatboxStats:
    """Return summary counts for conversations, unread messages, and online teachers."""
    return chatbox_store.get_stats()


@router.get("/conversations", response_model=list[ConversationSummary])
async def list_conversations(
    student_id: Optional[str] = Query(None, description="Filter by student ID"),
    status_filter: Optional[ConversationStatus] = Query(
        None, alias="status", description="Filter by open or resolved"
    ),
    unread_only: bool = Query(False, description="Only threads with unread messages"),
    pinned_only: bool = Query(False, description="Only pinned threads"),
    search: Optional[str] = Query(None, description="Search teacher, topic, or messages"),
) -> list[ConversationSummary]:
    """List parent-teacher conversations ordered by pin state and recent activity."""
    return chatbox_store.list_conversations(
        student_id=student_id,
        status_filter=status_filter,
        unread_only=unread_only,
        pinned_only=pinned_only,
        search=search,
    )


@router.post(
    "/conversations",
    response_model=ConversationDetail,
    status_code=status.HTTP_201_CREATED,
)
async def create_conversation(payload: CreateConversationRequest) -> ConversationDetail:
    """Start a new parent-teacher conversation thread."""
    try:
        return chatbox_store.create_conversation(payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        ) from exc


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
async def get_conversation(
    conversation_id: str,
    mark_read: bool = Query(True, description="Mark unread messages as read when opened"),
) -> ConversationDetail:
    """Fetch full conversation details and message history."""
    detail = chatbox_store.get_conversation(conversation_id, mark_read=mark_read)
    if not detail:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    return detail


@router.patch("/conversations/{conversation_id}", response_model=ConversationSummary)
async def update_conversation(
    conversation_id: str, payload: UpdateConversationRequest
) -> ConversationSummary:
    """Update conversation status (open/resolved), pin state, or read state."""
    summary = chatbox_store.update_conversation(conversation_id, payload)
    if not summary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    await ws_manager.broadcast(
        conversation_id,
        {"event": "conversation_updated", "conversation": summary.model_dump(mode="json")},
    )
    return summary


@router.post(
    "/conversations/{conversation_id}/messages",
    response_model=SendMessageResponse,
    status_code=status.HTTP_201_CREATED,
)
async def send_message(
    conversation_id: str, payload: SendMessageRequest
) -> SendMessageResponse:
    """Send a new message in a conversation and broadcast via WebSocket."""
    result = chatbox_store.send_message(conversation_id, payload)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    await ws_manager.broadcast(
        conversation_id,
        {
            "event": "message_created",
            "message": result.message.model_dump(mode="json"),
            "auto_reply": (
                result.auto_reply.model_dump(mode="json") if result.auto_reply else None
            ),
            "conversation": result.conversation.model_dump(mode="json"),
        },
    )
    return result


@router.patch(
    "/conversations/{conversation_id}/messages/{message_id}",
    response_model=ChatMessage,
)
async def update_message(
    conversation_id: str, message_id: str, payload: UpdateMessageRequest
) -> ChatMessage:
    """Edit message text, toggle a reaction, or mark read."""
    updated = chatbox_store.update_message(conversation_id, message_id, payload)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message or conversation not found.",
        )
    await ws_manager.broadcast(
        conversation_id,
        {"event": "message_updated", "message": updated.model_dump(mode="json")},
    )
    return updated


@router.delete(
    "/conversations/{conversation_id}/messages/{message_id}",
    response_model=ChatMessage,
)
async def delete_message(conversation_id: str, message_id: str) -> ChatMessage:
    """Soft-delete a message inside a conversation."""
    deleted = chatbox_store.delete_message(conversation_id, message_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message or conversation not found.",
        )
    await ws_manager.broadcast(
        conversation_id,
        {"event": "message_deleted", "message": deleted.model_dump(mode="json")},
    )
    return deleted


@router.websocket("/ws/{conversation_id}")
async def chatbox_websocket(websocket: WebSocket, conversation_id: str) -> None:
    """Real-time WebSocket stream for a specific conversation thread."""
    await ws_manager.connect(conversation_id, websocket)
    try:
        while True:
            data = await websocket.receive_json()
            event_type = data.get("event")
            if event_type == "typing":
                await ws_manager.broadcast(
                    conversation_id,
                    {
                        "event": "typing",
                        "sender_role": data.get("sender_role", "parent"),
                        "is_typing": bool(data.get("is_typing", False)),
                    },
                )
    except WebSocketDisconnect:
        ws_manager.disconnect(conversation_id, websocket)
    except Exception:
        ws_manager.disconnect(conversation_id, websocket)
