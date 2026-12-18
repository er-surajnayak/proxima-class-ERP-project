from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/teacher-hub", tags=["Teacher Hub"])


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------

class AnnouncementCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1)
    target_groups: list[str] = Field(..., min_length=1)
    publish_now: bool = True


class Announcement(BaseModel):
    id: str
    title: str
    content: str
    target_groups: list[str]
    status: Literal["published", "draft"]
    created_at: str
    published_at: str | None = None


class AssignmentCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    instructions: str = Field(..., min_length=1)
    subject: str = Field(..., min_length=1, max_length=100)
    class_name: str = Field(..., min_length=1, max_length=100)
    due_date: str = Field(..., min_length=1)


class Assignment(BaseModel):
    id: str
    title: str
    instructions: str
    subject: str
    class_name: str
    due_date: str
    created_at: str


class SubmissionReview(BaseModel):
    completion_status: Literal["pending", "submitted", "completed", "needs_revision"]
    feedback: str = ""


class Submission(BaseModel):
    id: str
    assignment_id: str
    assignment_title: str
    student_name: str
    student_id: str
    class_name: str
    submitted_at: str
    artifact_note: str
    completion_status: Literal["pending", "submitted", "completed", "needs_revision"]
    feedback: str = ""


class Notification(BaseModel):
    id: str
    category: Literal["submission", "timetable", "admin_notice"]
    title: str
    message: str
    created_at: str
    read: bool = False


# ---------------------------------------------------------------------------
# In-memory store (seeded with realistic sample data for immediate localhost use)
# ---------------------------------------------------------------------------

def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


ANNOUNCEMENTS: list[Announcement] = [
    Announcement(
        id="ann-1",
        title="Mid-Term Science Lab Schedule",
        content="All Grade 10-A and 10-B students must bring their lab coats and safety goggles for Friday's practical assessment.",
        target_groups=["Grade 10-A", "Grade 10-B"],
        status="published",
        created_at="2026-12-16T09:00:00Z",
        published_at="2026-12-16T09:00:00Z",
    ),
    Announcement(
        id="ann-2",
        title="Winter Break Reading List",
        content="Drafting the recommended reading list for Literature Honors.",
        target_groups=["Literature Honors"],
        status="draft",
        created_at="2026-12-16T11:30:00Z",
        published_at=None,
    ),
]

ASSIGNMENTS: list[Assignment] = [
    Assignment(
        id="asg-1",
        title="Quadratic Equations Problem Set",
        instructions="Solve problems 1-15 from Chapter 4. Show all intermediate factoring steps.",
        subject="Mathematics",
        class_name="Grade 10-A",
        due_date="2026-12-20",
        created_at="2026-12-15T08:00:00Z",
    ),
    Assignment(
        id="asg-2",
        title="Cell Mitosis Lab Report",
        instructions="Submit a 2-page lab report with labeled microscope observations.",
        subject="Biology",
        class_name="Grade 10-B",
        due_date="2026-12-22",
        created_at="2026-12-16T10:00:00Z",
    ),
]

SUBMISSIONS: list[Submission] = [
    Submission(
        id="sub-1",
        assignment_id="asg-1",
        assignment_title="Quadratic Equations Problem Set",
        student_name="Aarav Sharma",
        student_id="STU-1042",
        class_name="Grade 10-A",
        submitted_at="2026-12-16T14:20:00Z",
        artifact_note="Uploaded PDF: quadratic_ch4_aarav.pdf",
        completion_status="submitted",
        feedback="",
    ),
    Submission(
        id="sub-2",
        assignment_id="asg-1",
        assignment_title="Quadratic Equations Problem Set",
        student_name="Maya Patel",
        student_id="STU-1048",
        class_name="Grade 10-A",
        submitted_at="2026-12-16T15:05:00Z",
        artifact_note="Uploaded PDF: math_set4_maya.pdf",
        completion_status="completed",
        feedback="Clean factoring on all 15 problems.",
    ),
    Submission(
        id="sub-3",
        assignment_id="asg-2",
        assignment_title="Cell Mitosis Lab Report",
        student_name="Rohan Verma",
        student_id="STU-1061",
        class_name="Grade 10-B",
        submitted_at="2026-12-17T08:15:00Z",
        artifact_note="Uploaded DOCX: mitosis_lab_rohan.docx",
        completion_status="submitted",
        feedback="",
    ),
]

NOTIFICATIONS: list[Notification] = [
    Notification(
        id="not-1",
        category="submission",
        title="New Assignment Submission",
        message="Rohan Verma submitted 'Cell Mitosis Lab Report' for Grade 10-B.",
        created_at="2026-12-17T08:15:00Z",
        read=False,
    ),
    Notification(
        id="not-2",
        category="timetable",
        title="Timetable Change",
        message="Grade 10-A Mathematics moved from Room 204 to Room 301 on Thursday.",
        created_at="2026-12-17T07:30:00Z",
        read=False,
    ),
    Notification(
        id="not-3",
        category="admin_notice",
        title="Administrative Notice",
        message="Faculty meeting scheduled for Friday at 3:30 PM in the Main Auditorium.",
        created_at="2026-12-16T16:00:00Z",
        read=True,
    ),
]


# ---------------------------------------------------------------------------
# FR-25: Announcements
# ---------------------------------------------------------------------------

@router.get("/announcements", response_model=list[Announcement])
async def list_announcements() -> list[Announcement]:
    return ANNOUNCEMENTS


@router.post("/announcements", response_model=Announcement, status_code=201)
async def create_announcement(payload: AnnouncementCreate) -> Announcement:
    now = _now_iso()
    item = Announcement(
        id=f"ann-{uuid4().hex[:8]}",
        title=payload.title,
        content=payload.content,
        target_groups=payload.target_groups,
        status="published" if payload.publish_now else "draft",
        created_at=now,
        published_at=now if payload.publish_now else None,
    )
    ANNOUNCEMENTS.insert(0, item)
    return item


@router.post("/announcements/{announcement_id}/publish", response_model=Announcement)
async def publish_announcement(announcement_id: str) -> Announcement:
    for item in ANNOUNCEMENTS:
        if item.id == announcement_id:
            item.status = "published"
            item.published_at = _now_iso()
            return item
    raise HTTPException(status_code=404, detail="Announcement not found")


# ---------------------------------------------------------------------------
# FR-26: Assignments
# ---------------------------------------------------------------------------

@router.get("/assignments", response_model=list[Assignment])
async def list_assignments() -> list[Assignment]:
    return ASSIGNMENTS


@router.post("/assignments", response_model=Assignment, status_code=201)
async def create_assignment(payload: AssignmentCreate) -> Assignment:
    item = Assignment(
        id=f"asg-{uuid4().hex[:8]}",
        title=payload.title,
        instructions=payload.instructions,
        subject=payload.subject,
        class_name=payload.class_name,
        due_date=payload.due_date,
        created_at=_now_iso(),
    )
    ASSIGNMENTS.insert(0, item)
    return item


# ---------------------------------------------------------------------------
# FR-27: Student Submissions & Feedback
# ---------------------------------------------------------------------------

@router.get("/submissions", response_model=list[Submission])
async def list_submissions(assignment_id: str | None = None) -> list[Submission]:
    if assignment_id:
        return [s for s in SUBMISSIONS if s.assignment_id == assignment_id]
    return SUBMISSIONS


@router.patch("/submissions/{submission_id}", response_model=Submission)
async def review_submission(submission_id: str, payload: SubmissionReview) -> Submission:
    for sub in SUBMISSIONS:
        if sub.id == submission_id:
            sub.completion_status = payload.completion_status
            sub.feedback = payload.feedback
            return sub
    raise HTTPException(status_code=404, detail="Submission not found")


# ---------------------------------------------------------------------------
# FR-28: Teacher Notifications
# ---------------------------------------------------------------------------

@router.get("/notifications", response_model=list[Notification])
async def list_notifications(category: str | None = None) -> list[Notification]:
    if category and category != "all":
        return [n for n in NOTIFICATIONS if n.category == category]
    return NOTIFICATIONS


@router.patch("/notifications/{notification_id}/read", response_model=Notification)
async def mark_notification_read(notification_id: str) -> Notification:
    for notif in NOTIFICATIONS:
        if notif.id == notification_id:
            notif.read = True
            return notif
    raise HTTPException(status_code=404, detail="Notification not found")
