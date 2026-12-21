from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field


class SenderRole(str, Enum):
    """Participant role for a chat message."""

    PARENT = "parent"
    TEACHER = "teacher"
    SYSTEM = "system"


class ConversationStatus(str, Enum):
    """Lifecycle status of a parent-teacher thread."""

    OPEN = "open"
    RESOLVED = "resolved"


class TopicCategory(str, Enum):
    """Structured academic/ERP topic categories for parent-teacher threads."""

    ATTENDANCE = "Attendance"
    ACADEMICS = "Academics & Marks"
    HOMEWORK = "Homework & Notes"
    PTM = "PTM Request"
    TRANSPORT_FEES = "Fees & Transport"
    GENERAL = "General"


class MessagePriority(str, Enum):
    """Message urgency level."""

    NORMAL = "normal"
    URGENT = "urgent"


class AttachmentMeta(BaseModel):
    """Metadata for an attached circular, report, or note reference."""

    id: str
    name: str
    file_type: str = "pdf"
    size_label: str = "124 KB"


class StudentInfo(BaseModel):
    """Student profile summary scoped to the logged-in parent."""

    id: str
    name: str
    grade: str
    section: str
    roll_number: str


class TeacherInfo(BaseModel):
    """Teacher directory entry available for parent communication."""

    id: str
    name: str
    subject: str
    role_title: str
    department: str
    email: str
    availability: str
    is_online: bool
    avg_response_time: str
    assigned_grades: list[str]


class ChatMessage(BaseModel):
    """Individual message inside a parent-teacher conversation."""

    id: str
    conversation_id: str
    sender_role: SenderRole
    sender_id: str
    sender_name: str
    content: str
    priority: MessagePriority = MessagePriority.NORMAL
    attachments: list[AttachmentMeta] = Field(default_factory=list)
    created_at: datetime
    edited_at: Optional[datetime] = None
    is_read: bool = True
    is_deleted: bool = False
    reaction: Optional[str] = None


class ConversationSummary(BaseModel):
    """Conversation metadata rendered in the sidebar thread list."""

    id: str
    parent_id: str
    parent_name: str
    student: StudentInfo
    teacher: TeacherInfo
    topic: TopicCategory
    subject_line: str
    status: ConversationStatus
    is_pinned: bool
    unread_count: int
    last_message_preview: str
    last_message_sender: SenderRole
    last_message_at: datetime
    message_count: int


class ConversationDetail(ConversationSummary):
    """Full conversation payload including ordered messages."""

    messages: list[ChatMessage] = Field(default_factory=list)


class DirectoryResponse(BaseModel):
    """Directory payload containing parent info, students, teachers, and topics."""

    parent_id: str
    parent_name: str
    students: list[StudentInfo]
    teachers: list[TeacherInfo]
    topics: list[str]


class CreateConversationRequest(BaseModel):
    """Payload to start a new parent-teacher chat thread."""

    student_id: str
    teacher_id: str
    topic: TopicCategory = TopicCategory.GENERAL
    subject_line: str = Field(..., min_length=2, max_length=140)
    initial_message: str = Field(..., min_length=1, max_length=2000)
    priority: MessagePriority = MessagePriority.NORMAL
    attachments: list[AttachmentMeta] = Field(default_factory=list)
    simulate_teacher_reply: bool = True


class UpdateConversationRequest(BaseModel):
    """Payload to update conversation flags or status."""

    status: Optional[ConversationStatus] = None
    is_pinned: Optional[bool] = None
    mark_read: Optional[bool] = None


class SendMessageRequest(BaseModel):
    """Payload to post a new message into an existing conversation."""

    content: str = Field(..., min_length=1, max_length=2000)
    sender_role: SenderRole = SenderRole.PARENT
    priority: MessagePriority = MessagePriority.NORMAL
    attachments: list[AttachmentMeta] = Field(default_factory=list)
    simulate_teacher_reply: bool = True


class UpdateMessageRequest(BaseModel):
    """Payload to edit message content, add a reaction, or update read state."""

    content: Optional[str] = Field(None, min_length=1, max_length=2000)
    reaction: Optional[str] = Field(None, max_length=32)
    is_read: Optional[bool] = None


class SendMessageResponse(BaseModel):
    """Response returned when posting a message, including any auto-reply."""

    message: ChatMessage
    auto_reply: Optional[ChatMessage] = None
    conversation: ConversationSummary


class ChatboxStats(BaseModel):
    """Aggregate summary counters for the chatbox header KPIs."""

    total_conversations: int
    open_conversations: int
    unread_messages: int
    pinned_conversations: int
    online_teachers: int
