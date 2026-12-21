from __future__ import annotations

from datetime import datetime, timedelta, timezone
from threading import Lock
from typing import Optional
from uuid import uuid4

from app.schemas.chatbox import (
    AttachmentMeta,
    ChatboxStats,
    ChatMessage,
    ConversationDetail,
    ConversationStatus,
    ConversationSummary,
    CreateConversationRequest,
    DirectoryResponse,
    MessagePriority,
    SendMessageRequest,
    SendMessageResponse,
    SenderRole,
    StudentInfo,
    TeacherInfo,
    TopicCategory,
    UpdateConversationRequest,
    UpdateMessageRequest,
)

PARENT_ID = "par_001"
PARENT_NAME = "Chandana Srinivas"

STUDENTS: list[StudentInfo] = [
    StudentInfo(
        id="stu_101",
        name="Aarav Srinivas",
        grade="Grade 8",
        section="A",
        roll_number="8A-14",
    ),
    StudentInfo(
        id="stu_102",
        name="Ananya Srinivas",
        grade="Grade 5",
        section="B",
        roll_number="5B-07",
    ),
]

TEACHERS: list[TeacherInfo] = [
    TeacherInfo(
        id="tch_201",
        name="Dr. Meera Nair",
        subject="Mathematics",
        role_title="Class Teacher (8-A) & Math Lead",
        department="STEM",
        email="meera.nair@proximaclass.edu",
        availability="Mon–Fri · 08:30 AM – 04:00 PM",
        is_online=True,
        avg_response_time="~15 mins",
        assigned_grades=["Grade 8"],
    ),
    TeacherInfo(
        id="tch_202",
        name="Prof. Arjun Kulkarni",
        subject="Science",
        role_title="Senior Physics & Lab Coordinator",
        department="Natural Sciences",
        email="arjun.kulkarni@proximaclass.edu",
        availability="Mon–Fri · 09:00 AM – 03:30 PM",
        is_online=True,
        avg_response_time="~30 mins",
        assigned_grades=["Grade 8", "Grade 5"],
    ),
    TeacherInfo(
        id="tch_203",
        name="Ms. Kavita Rao",
        subject="English Literature",
        role_title="Class Teacher (5-B) & Humanities",
        department="Languages",
        email="kavita.rao@proximaclass.edu",
        availability="Mon–Sat · 08:30 AM – 02:30 PM",
        is_online=True,
        avg_response_time="~20 mins",
        assigned_grades=["Grade 5"],
    ),
    TeacherInfo(
        id="tch_204",
        name="Mr. Rohan Deshmukh",
        subject="Computer Science",
        role_title="STEM & Robotics Mentor",
        department="Technology",
        email="rohan.deshmukh@proximaclass.edu",
        availability="Tue–Fri · 10:00 AM – 04:30 PM",
        is_online=False,
        avg_response_time="~2 hrs",
        assigned_grades=["Grade 8"],
    ),
    TeacherInfo(
        id="tch_205",
        name="Mrs. Sunita Iyer",
        subject="Student Welfare & Academics",
        role_title="Academic Counselor & PTM Coordinator",
        department="Administration",
        email="sunita.iyer@proximaclass.edu",
        availability="Mon–Fri · 09:00 AM – 05:00 PM",
        is_online=True,
        avg_response_time="~45 mins",
        assigned_grades=["Grade 8", "Grade 5"],
    ),
]


def _ts(hours_ago: float) -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=hours_ago)


class _ConversationRecord:
    """Internal mutable container for a conversation and its messages."""

    def __init__(
        self,
        id: str,
        student: StudentInfo,
        teacher: TeacherInfo,
        topic: TopicCategory,
        subject_line: str,
        status: ConversationStatus,
        is_pinned: bool,
        unread_count: int,
        messages: list[ChatMessage],
    ) -> None:
        self.id = id
        self.student = student
        self.teacher = teacher
        self.topic = topic
        self.subject_line = subject_line
        self.status = status
        self.is_pinned = is_pinned
        self.unread_count = unread_count
        self.messages = messages

    def to_summary(self) -> ConversationSummary:
        active_msgs = [m for m in self.messages if not m.is_deleted]
        last_msg = active_msgs[-1] if active_msgs else self.messages[-1]
        preview = (
            "Message removed"
            if last_msg.is_deleted
            else (
                last_msg.content[:92] + "…"
                if len(last_msg.content) > 92
                else last_msg.content
            )
        )
        return ConversationSummary(
            id=self.id,
            parent_id=PARENT_ID,
            parent_name=PARENT_NAME,
            student=self.student,
            teacher=self.teacher,
            topic=self.topic,
            subject_line=self.subject_line,
            status=self.status,
            is_pinned=self.is_pinned,
            unread_count=self.unread_count,
            last_message_preview=preview,
            last_message_sender=last_msg.sender_role,
            last_message_at=last_msg.created_at,
            message_count=len(active_msgs),
        )

    def to_detail(self) -> ConversationDetail:
        summary = self.to_summary()
        return ConversationDetail(
            **summary.model_dump(),
            messages=list(self.messages),
        )


class ChatboxStore:
    """Thread-safe in-memory store for parent-teacher chat threads and messages."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._students = {s.id: s for s in STUDENTS}
        self._teachers = {t.id: t for t in TEACHERS}
        self._conversations: dict[str, _ConversationRecord] = {}
        self._seed()

    def _seed(self) -> None:
        aarav = self._students["stu_101"]
        ananya = self._students["stu_102"]
        meera = self._teachers["tch_201"]
        arjun = self._teachers["tch_202"]
        kavita = self._teachers["tch_203"]
        rohan = self._teachers["tch_204"]

        seeds = [
            _ConversationRecord(
                id="conv_001",
                student=aarav,
                teacher=meera,
                topic=TopicCategory.ACADEMICS,
                subject_line="Quadratic Equations Worksheet & Mid-Term Prep",
                status=ConversationStatus.OPEN,
                is_pinned=True,
                unread_count=1,
                messages=[
                    ChatMessage(
                        id="msg_1001",
                        conversation_id="conv_001",
                        sender_role=SenderRole.PARENT,
                        sender_id=PARENT_ID,
                        sender_name=PARENT_NAME,
                        content=(
                            "Good morning Dr. Nair! Aarav mentioned he needed extra practice "
                            "on word problems from Chapter 4 before Friday's quiz. Could you share "
                            "the revision worksheet?"
                        ),
                        created_at=_ts(5.5),
                        is_read=True,
                    ),
                    ChatMessage(
                        id="msg_1002",
                        conversation_id="conv_001",
                        sender_role=SenderRole.TEACHER,
                        sender_id=meera.id,
                        sender_name=meera.name,
                        content=(
                            "Hello Mrs. Srinivas! Aarav has been participating very actively in class. "
                            "I've attached the Grade 8-A Practice Set B along with step-by-step solved "
                            "examples. Focus on questions 6–12 for Friday's assessment."
                        ),
                        attachments=[
                            AttachmentMeta(
                                id="att_01",
                                name="Grade8A_Quadratics_Revision_SetB.pdf",
                                file_type="pdf",
                                size_label="412 KB",
                            )
                        ],
                        created_at=_ts(4.2),
                        is_read=True,
                    ),
                    ChatMessage(
                        id="msg_1003",
                        conversation_id="conv_001",
                        sender_role=SenderRole.TEACHER,
                        sender_id=meera.id,
                        sender_name=meera.name,
                        content=(
                            "Also, I'm hosting a 20-minute doubt-clearing clinic tomorrow at 3:15 PM "
                            "in Room 204 if Aarav would like to attend."
                        ),
                        created_at=_ts(0.45),
                        is_read=False,
                    ),
                ],
            ),
            _ConversationRecord(
                id="conv_002",
                student=ananya,
                teacher=kavita,
                topic=TopicCategory.ATTENDANCE,
                subject_line="Planned Leave Notice – Dec 22 Family Event",
                status=ConversationStatus.OPEN,
                is_pinned=True,
                unread_count=1,
                messages=[
                    ChatMessage(
                        id="msg_2001",
                        conversation_id="conv_002",
                        sender_role=SenderRole.PARENT,
                        sender_id=PARENT_ID,
                        sender_name=PARENT_NAME,
                        content=(
                            "Dear Ms. Rao, Ananya will be away on Tuesday, Dec 22 due to an "
                            "out-of-town family ceremony. Kindly approve her leave and let us know "
                            "what reading chapters she should cover."
                        ),
                        priority=MessagePriority.NORMAL,
                        created_at=_ts(22.0),
                        is_read=True,
                    ),
                    ChatMessage(
                        id="msg_2002",
                        conversation_id="conv_002",
                        sender_role=SenderRole.TEACHER,
                        sender_id=kavita.id,
                        sender_name=kavita.name,
                        content=(
                            "Noted, Mrs. Srinivas! I've marked the planned absence note on Ananya's "
                            "attendance log. Please ask her to complete the comprehension exercises for "
                            "Unit 6 ('The Banyan Tree') and submit her notebook on Thursday."
                        ),
                        created_at=_ts(2.1),
                        is_read=False,
                    ),
                ],
            ),
            _ConversationRecord(
                id="conv_003",
                student=aarav,
                teacher=arjun,
                topic=TopicCategory.HOMEWORK,
                subject_line="Physics Optics Lab Report Guidelines",
                status=ConversationStatus.OPEN,
                is_pinned=False,
                unread_count=0,
                messages=[
                    ChatMessage(
                        id="msg_3001",
                        conversation_id="conv_003",
                        sender_role=SenderRole.TEACHER,
                        sender_id=arjun.id,
                        sender_name=arjun.name,
                        content=(
                            "Dear Parent, Aarav's team completed the refraction experiment neatly today. "
                            "The written lab observation sheet is due Monday morning."
                        ),
                        created_at=_ts(30.0),
                        is_read=True,
                    ),
                    ChatMessage(
                        id="msg_3002",
                        conversation_id="conv_003",
                        sender_role=SenderRole.PARENT,
                        sender_id=PARENT_ID,
                        sender_name=PARENT_NAME,
                        content=(
                            "Thank you Prof. Kulkarni! We will make sure he diagrams the ray paths "
                            "and submits it on Monday."
                        ),
                        created_at=_ts(27.5),
                        is_read=True,
                        reaction="Acknowledged",
                    ),
                ],
            ),
            _ConversationRecord(
                id="conv_004",
                student=aarav,
                teacher=rohan,
                topic=TopicCategory.PTM,
                subject_line="Robotics Exhibition & Python Lab Feedback",
                status=ConversationStatus.RESOLVED,
                is_pinned=False,
                unread_count=0,
                messages=[
                    ChatMessage(
                        id="msg_4001",
                        conversation_id="conv_004",
                        sender_role=SenderRole.PARENT,
                        sender_id=PARENT_ID,
                        sender_name=PARENT_NAME,
                        content=(
                            "Hi Mr. Deshmukh, is Aarav shortlisted for the inter-school robotics showcase?"
                        ),
                        created_at=_ts(72.0),
                        is_read=True,
                    ),
                    ChatMessage(
                        id="msg_4002",
                        conversation_id="conv_004",
                        sender_role=SenderRole.TEACHER,
                        sender_id=rohan.id,
                        sender_name=rohan.name,
                        content=(
                            "Yes! His sensor-calibration prototype scored 19/20 in trials. "
                            "Parental consent forms will be shared via the Parent Portal next week."
                        ),
                        created_at=_ts(68.0),
                        is_read=True,
                    ),
                ],
            ),
        ]

        for conv in seeds:
            self._conversations[conv.id] = conv

    def get_directory(self) -> DirectoryResponse:
        return DirectoryResponse(
            parent_id=PARENT_ID,
            parent_name=PARENT_NAME,
            students=STUDENTS,
            teachers=TEACHERS,
            topics=[t.value for t in TopicCategory],
        )

    def get_stats(self) -> ChatboxStats:
        with self._lock:
            convs = list(self._conversations.values())
            return ChatboxStats(
                total_conversations=len(convs),
                open_conversations=sum(
                    1 for c in convs if c.status == ConversationStatus.OPEN
                ),
                unread_messages=sum(c.unread_count for c in convs),
                pinned_conversations=sum(1 for c in convs if c.is_pinned),
                online_teachers=sum(1 for t in TEACHERS if t.is_online),
            )

    def list_conversations(
        self,
        student_id: Optional[str] = None,
        status_filter: Optional[ConversationStatus] = None,
        unread_only: bool = False,
        pinned_only: bool = False,
        search: Optional[str] = None,
    ) -> list[ConversationSummary]:
        with self._lock:
            items: list[ConversationSummary] = []
            query = (search or "").strip().lower()

            for conv in self._conversations.values():
                if student_id and conv.student.id != student_id:
                    continue
                if status_filter and conv.status != status_filter:
                    continue
                if unread_only and conv.unread_count == 0:
                    continue
                if pinned_only and not conv.is_pinned:
                    continue

                if query:
                    haystack = " ".join(
                        [
                            conv.teacher.name,
                            conv.teacher.subject,
                            conv.student.name,
                            conv.subject_line,
                            conv.topic.value,
                            *(m.content for m in conv.messages if not m.is_deleted),
                        ]
                    ).lower()
                    if query not in haystack:
                        continue

                items.append(conv.to_summary())

            items.sort(
                key=lambda c: (c.is_pinned, c.last_message_at),
                reverse=True,
            )
            return items

    def get_conversation(
        self, conversation_id: str, mark_read: bool = False
    ) -> Optional[ConversationDetail]:
        with self._lock:
            conv = self._conversations.get(conversation_id)
            if not conv:
                return None
            if mark_read:
                conv.unread_count = 0
                for msg in conv.messages:
                    msg.is_read = True
            return conv.to_detail()

    def create_conversation(
        self, payload: CreateConversationRequest
    ) -> ConversationDetail:
        with self._lock:
            student = self._students.get(payload.student_id)
            if not student:
                raise ValueError(f"Unknown student_id: {payload.student_id}")
            teacher = self._teachers.get(payload.teacher_id)
            if not teacher:
                raise ValueError(f"Unknown teacher_id: {payload.teacher_id}")

            conv_id = f"conv_{uuid4().hex[:8]}"
            now = datetime.now(timezone.utc)
            initial_msg = ChatMessage(
                id=f"msg_{uuid4().hex[:8]}",
                conversation_id=conv_id,
                sender_role=SenderRole.PARENT,
                sender_id=PARENT_ID,
                sender_name=PARENT_NAME,
                content=payload.initial_message.strip(),
                priority=payload.priority,
                attachments=payload.attachments,
                created_at=now,
                is_read=True,
            )
            messages = [initial_msg]
            unread = 0

            if payload.simulate_teacher_reply:
                reply_msg = self._build_teacher_reply(
                    conv_id=conv_id,
                    teacher=teacher,
                    student=student,
                    topic=payload.topic,
                    parent_text=payload.initial_message,
                    created_at=now + timedelta(seconds=1),
                )
                messages.append(reply_msg)
                unread = 1

            conv = _ConversationRecord(
                id=conv_id,
                student=student,
                teacher=teacher,
                topic=payload.topic,
                subject_line=payload.subject_line.strip(),
                status=ConversationStatus.OPEN,
                is_pinned=False,
                unread_count=unread,
                messages=messages,
            )
            self._conversations[conv_id] = conv
            return conv.to_detail()

    def update_conversation(
        self, conversation_id: str, payload: UpdateConversationRequest
    ) -> Optional[ConversationSummary]:
        with self._lock:
            conv = self._conversations.get(conversation_id)
            if not conv:
                return None
            if payload.status is not None:
                conv.status = payload.status
            if payload.is_pinned is not None:
                conv.is_pinned = payload.is_pinned
            if payload.mark_read is True:
                conv.unread_count = 0
                for msg in conv.messages:
                    msg.is_read = True
            elif payload.mark_read is False:
                conv.unread_count = max(1, conv.unread_count)
            return conv.to_summary()

    def send_message(
        self, conversation_id: str, payload: SendMessageRequest
    ) -> Optional[SendMessageResponse]:
        with self._lock:
            conv = self._conversations.get(conversation_id)
            if not conv:
                return None

            now = datetime.now(timezone.utc)
            is_parent = payload.sender_role == SenderRole.PARENT
            sender_id = PARENT_ID if is_parent else conv.teacher.id
            sender_name = PARENT_NAME if is_parent else conv.teacher.name

            msg = ChatMessage(
                id=f"msg_{uuid4().hex[:8]}",
                conversation_id=conversation_id,
                sender_role=payload.sender_role,
                sender_id=sender_id,
                sender_name=sender_name,
                content=payload.content.strip(),
                priority=payload.priority,
                attachments=payload.attachments,
                created_at=now,
                is_read=is_parent,
            )
            conv.messages.append(msg)

            # Re-open resolved thread if a participant posts a follow-up
            if conv.status == ConversationStatus.RESOLVED:
                conv.status = ConversationStatus.OPEN

            if not is_parent:
                conv.unread_count += 1

            auto_reply: Optional[ChatMessage] = None
            if is_parent and payload.simulate_teacher_reply:
                auto_reply = self._build_teacher_reply(
                    conv_id=conversation_id,
                    teacher=conv.teacher,
                    student=conv.student,
                    topic=conv.topic,
                    parent_text=payload.content,
                    created_at=now + timedelta(seconds=1),
                )
                conv.messages.append(auto_reply)

            return SendMessageResponse(
                message=msg,
                auto_reply=auto_reply,
                conversation=conv.to_summary(),
            )

    def update_message(
        self,
        conversation_id: str,
        message_id: str,
        payload: UpdateMessageRequest,
    ) -> Optional[ChatMessage]:
        with self._lock:
            conv = self._conversations.get(conversation_id)
            if not conv:
                return None
            for msg in conv.messages:
                if msg.id == message_id:
                    if payload.content is not None and not msg.is_deleted:
                        msg.content = payload.content.strip()
                        msg.edited_at = datetime.now(timezone.utc)
                    if payload.reaction is not None:
                        msg.reaction = payload.reaction or None
                    if payload.is_read is not None:
                        msg.is_read = payload.is_read
                    return msg
            return None

    def delete_message(
        self, conversation_id: str, message_id: str
    ) -> Optional[ChatMessage]:
        with self._lock:
            conv = self._conversations.get(conversation_id)
            if not conv:
                return None
            for msg in conv.messages:
                if msg.id == message_id:
                    msg.is_deleted = True
                    msg.content = "This message was removed."
                    msg.attachments = []
                    msg.edited_at = datetime.now(timezone.utc)
                    return msg
            return None

    @staticmethod
    def _build_teacher_reply(
        conv_id: str,
        teacher: TeacherInfo,
        student: StudentInfo,
        topic: TopicCategory,
        parent_text: str,
        created_at: datetime,
    ) -> ChatMessage:
        lower = parent_text.lower()
        first_name = student.name.split()[0]

        if "ptm" in lower or "meeting" in lower or "slot" in lower or "call" in lower:
            reply = (
                f"Thank you for reaching out, Mrs. Srinivas. I have available parent-teacher "
                f"meeting slots for {first_name} ({student.grade}-{student.section}) on "
                f"Thursday at 3:30 PM or Friday at 4:00 PM. Please let me know which works best."
            )
        elif "absent" in lower or "leave" in lower or "sick" in lower or "attendance" in lower:
            reply = (
                f"Received with thanks! I have updated the attendance note for {first_name}. "
                f"Any classwork covered in {teacher.subject} will be shared in the Notes section."
            )
        elif "homework" in lower or "assignment" in lower or "worksheet" in lower or "notes" in lower:
            reply = (
                f"Of course! I will make sure {first_name} receives the {teacher.subject} "
                f"practice sheet and rubric today. Feel free to reach out if any question needs clarification."
            )
        elif "mark" in lower or "grade" in lower or "exam" in lower or "test" in lower or "score" in lower:
            reply = (
                f"Thanks for checking in on {first_name}'s {teacher.subject} progress. "
                f"His/her recent classwork is on track, and we will review the upcoming assessment topics in class."
            )
        elif "thank" in lower:
            reply = (
                f"You're very welcome, Mrs. Srinivas! Always happy to support {first_name}'s learning."
            )
        else:
            reply = (
                f"Thank you for your message regarding {first_name} ({topic.value}). "
                f"I've noted this and will follow up with detailed {teacher.subject} updates shortly."
            )

        return ChatMessage(
            id=f"msg_{uuid4().hex[:8]}",
            conversation_id=conv_id,
            sender_role=SenderRole.TEACHER,
            sender_id=teacher.id,
            sender_name=teacher.name,
            content=reply,
            created_at=created_at,
            is_read=True,
        )


chatbox_store = ChatboxStore()
