from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from pydantic import BaseModel, Field

router = APIRouter(prefix="/students/timetable", tags=["student-timetable"])

# ---------------------------------------------------------------------------
# In-memory demo store (works out-of-the-box on localhost without external DB)
# ---------------------------------------------------------------------------

DEMO_STUDENTS: dict[str, dict] = {
    "STU2026001": {
        "student_id": "STU2026001",
        "password": "password123",
        "name": "Shreeya C.",
        "program": "B.Tech Computer Science & Engineering",
        "semester": "Semester 5",
        "section": "CSE-A",
    },
    "STU2026002": {
        "student_id": "STU2026002",
        "password": "password123",
        "name": "Aarav Sharma",
        "program": "B.Tech Computer Science & Engineering",
        "semester": "Semester 5",
        "section": "CSE-B",
    },
}

# Active bearer tokens -> student_id
ACTIVE_TOKENS: dict[str, str] = {}

DAYS_OF_WEEK = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
]

# Base weekly schedule for CSE-A (Monday..Saturday)
# Each entry has: id, day, start_time, end_time, subject_code, subject_name,
# faculty_name, location, session_type, status ("scheduled" | "cancelled" | "rescheduled"), note
BASE_TIMETABLE: list[dict] = [
    {
        "id": "cls-mon-1",
        "day": "Monday",
        "start_time": "09:00",
        "end_time": "10:00",
        "subject_code": "CS501",
        "subject_name": "Operating Systems",
        "faculty_name": "Dr. Ananya Rao",
        "location": "Room LH-204",
        "session_type": "Lecture",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-mon-2",
        "day": "Monday",
        "start_time": "10:15",
        "end_time": "11:15",
        "subject_code": "CS502",
        "subject_name": "Database Management Systems",
        "faculty_name": "Prof. Vikram Mehta",
        "location": "Room LH-204",
        "session_type": "Lecture",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-mon-3",
        "day": "Monday",
        "start_time": "11:30",
        "end_time": "13:30",
        "subject_code": "CS502L",
        "subject_name": "DBMS Laboratory",
        "faculty_name": "Prof. Vikram Mehta",
        "location": "DB Lab - Block B (B-102)",
        "session_type": "Lab",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-tue-1",
        "day": "Tuesday",
        "start_time": "09:00",
        "end_time": "10:00",
        "subject_code": "CS503",
        "subject_name": "Computer Networks",
        "faculty_name": "Dr. Karthik Nair",
        "location": "Room LH-301",
        "session_type": "Lecture",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-tue-2",
        "day": "Tuesday",
        "start_time": "10:15",
        "end_time": "11:15",
        "subject_code": "CS504",
        "subject_name": "Software Engineering",
        "faculty_name": "Prof. Meera Iyer",
        "location": "Room LH-301",
        "session_type": "Lecture",
        "status": "rescheduled",
        "note": "Moved from 14:00 to 10:15 due to faculty seminar",
    },
    {
        "id": "cls-tue-3",
        "day": "Tuesday",
        "start_time": "14:00",
        "end_time": "16:00",
        "subject_code": "CS501L",
        "subject_name": "Operating Systems Lab",
        "faculty_name": "Dr. Ananya Rao",
        "location": "Systems Lab - Block A (A-205)",
        "session_type": "Lab",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-wed-1",
        "day": "Wednesday",
        "start_time": "09:00",
        "end_time": "10:00",
        "subject_code": "CS505",
        "subject_name": "Machine Learning Foundations",
        "faculty_name": "Dr. Siddharth Kulkarni",
        "location": "Room LH-108",
        "session_type": "Lecture",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-wed-2",
        "day": "Wednesday",
        "start_time": "10:15",
        "end_time": "11:15",
        "subject_code": "CS501",
        "subject_name": "Operating Systems",
        "faculty_name": "Dr. Ananya Rao",
        "location": "Room LH-204",
        "session_type": "Lecture",
        "status": "cancelled",
        "note": "Class cancelled today; extra tutorial on Friday",
    },
    {
        "id": "cls-wed-3",
        "day": "Wednesday",
        "start_time": "11:30",
        "end_time": "12:30",
        "subject_code": "HS501",
        "subject_name": "Engineering Economics",
        "faculty_name": "Prof. Ritu Verma",
        "location": "Room LH-105",
        "session_type": "Lecture",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-thu-1",
        "day": "Thursday",
        "start_time": "09:00",
        "end_time": "10:00",
        "subject_code": "CS502",
        "subject_name": "Database Management Systems",
        "faculty_name": "Prof. Vikram Mehta",
        "location": "Room LH-204",
        "session_type": "Lecture",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-thu-2",
        "day": "Thursday",
        "start_time": "10:15",
        "end_time": "12:15",
        "subject_code": "CS503L",
        "subject_name": "Computer Networks Lab",
        "faculty_name": "Dr. Karthik Nair",
        "location": "Networks Lab - Block C (C-301)",
        "session_type": "Lab",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-fri-1",
        "day": "Friday",
        "start_time": "09:00",
        "end_time": "10:00",
        "subject_code": "CS505",
        "subject_name": "Machine Learning Foundations",
        "faculty_name": "Dr. Siddharth Kulkarni",
        "location": "Room LH-108",
        "session_type": "Lecture",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-fri-2",
        "day": "Friday",
        "start_time": "10:15",
        "end_time": "11:15",
        "subject_code": "CS504",
        "subject_name": "Software Engineering",
        "faculty_name": "Prof. Meera Iyer",
        "location": "Room LH-301",
        "session_type": "Lecture",
        "status": "scheduled",
        "note": None,
    },
    {
        "id": "cls-fri-3",
        "day": "Friday",
        "start_time": "11:30",
        "end_time": "12:30",
        "subject_code": "CS501",
        "subject_name": "Operating Systems (Tutorial)",
        "faculty_name": "Dr. Ananya Rao",
        "location": "Room LH-204",
        "session_type": "Tutorial",
        "status": "rescheduled",
        "note": "Extra tutorial added for Wednesday's cancelled lecture",
    },
    {
        "id": "cls-sat-1",
        "day": "Saturday",
        "start_time": "09:30",
        "end_time": "11:00",
        "subject_code": "CS599",
        "subject_name": "Project & Seminar Mentoring",
        "faculty_name": "Dr. Siddharth Kulkarni",
        "location": "Innovation Studio - Block D",
        "session_type": "Seminar",
        "status": "scheduled",
        "note": None,
    },
]

NOTIFICATIONS: list[dict] = [
    {
        "id": "notif-1",
        "title": "Operating Systems (CS501) Cancelled",
        "message": "Wednesday 10:15–11:15 lecture by Dr. Ananya Rao is cancelled. Extra tutorial scheduled on Friday 11:30–12:30.",
        "kind": "warning",
        "created_at": datetime.now().isoformat(timespec="seconds"),
        "read": False,
    },
    {
        "id": "notif-2",
        "title": "Software Engineering (CS504) Rescheduled",
        "message": "Tuesday lecture moved from 14:00 to 10:15–11:15 in Room LH-301.",
        "kind": "info",
        "created_at": datetime.now().isoformat(timespec="seconds"),
        "read": False,
    },
]

TIMETABLE_VERSION = 1


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------

class LoginRequest(BaseModel):
    student_id: str = Field(..., examples=["STU2026001"])
    password: str = Field(..., examples=["password123"])


class StudentProfile(BaseModel):
    student_id: str
    name: str
    program: str
    semester: str
    section: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    student: StudentProfile


class ClassSession(BaseModel):
    id: str
    day: str
    start_time: str
    end_time: str
    subject_code: str
    subject_name: str
    faculty_name: str
    location: str
    session_type: str
    status: Literal["scheduled", "cancelled", "rescheduled"]
    note: Optional[str] = None


class TimetableResponse(BaseModel):
    version: int
    student: StudentProfile
    selected_date: str
    selected_day: str
    daily_classes: list[ClassSession]
    weekly_classes: list[ClassSession]


class TimetableUpdateRequest(BaseModel):
    class_id: str
    status: Optional[Literal["scheduled", "cancelled", "rescheduled"]] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    location: Optional[str] = None
    note: Optional[str] = None


class NotificationItem(BaseModel):
    id: str
    title: str
    message: str
    kind: Literal["info", "warning", "error", "success"]
    created_at: str
    read: bool


# ---------------------------------------------------------------------------
# Auth dependency
# ---------------------------------------------------------------------------

def get_current_student(authorization: Optional[str] = Header(default=None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header",
        )
    token = authorization.removeprefix("Bearer ").strip()
    student_id = ACTIVE_TOKENS.get(token)
    if not student_id or student_id not in DEMO_STUDENTS:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token",
        )
    return DEMO_STUDENTS[student_id]


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.post("/login", response_model=LoginResponse)
async def student_login(payload: LoginRequest) -> LoginResponse:
    """Authenticate a student using their Student ID and password."""
    student = DEMO_STUDENTS.get(payload.student_id.strip().upper())
    if not student or student["password"] != payload.password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Student ID or password",
        )

    token = f"demo-token-{student['student_id']}"
    ACTIVE_TOKENS[token] = student["student_id"]
    return LoginResponse(
        access_token=token,
        student=StudentProfile(
            student_id=student["student_id"],
            name=student["name"],
            program=student["program"],
            semester=student["semester"],
            section=student["section"],
        ),
    )


@router.get("/schedule", response_model=TimetableResponse)
async def get_timetable(
    target_date: Optional[str] = Query(
        default=None,
        description="ISO date (YYYY-MM-DD) to view daily timetable for",
    ),
    student: dict = Depends(get_current_student),
) -> TimetableResponse:
    """Return daily (for selected date) and weekly timetable for the logged-in student."""
    if target_date:
        try:
            parsed_date = date.fromisoformat(target_date)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="target_date must be YYYY-MM-DD",
            ) from exc
    else:
        parsed_date = date.today()

    day_name = parsed_date.strftime("%A")
    daily_classes = [c for c in BASE_TIMETABLE if c["day"] == day_name]

    return TimetableResponse(
        version=TIMETABLE_VERSION,
        student=StudentProfile(
            student_id=student["student_id"],
            name=student["name"],
            program=student["program"],
            semester=student["semester"],
            section=student["section"],
        ),
        selected_date=parsed_date.isoformat(),
        selected_day=day_name,
        daily_classes=[ClassSession(**c) for c in daily_classes],
        weekly_classes=[ClassSession(**c) for c in BASE_TIMETABLE],
    )


@router.get("/notifications", response_model=list[NotificationItem])
async def get_notifications(
    student: dict = Depends(get_current_student),
) -> list[NotificationItem]:
    """Return timetable change, cancellation, and reschedule notifications."""
    return [NotificationItem(**n) for n in NOTIFICATIONS]


@router.post("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: str,
    student: dict = Depends(get_current_student),
) -> dict[str, str]:
    """Mark a timetable notification as read."""
    for n in NOTIFICATIONS:
        if n["id"] == notification_id:
            n["read"] = True
            return {"status": "ok"}
    raise HTTPException(status_code=404, detail="Notification not found")


@router.patch("/admin/update", response_model=ClassSession)
async def simulate_college_schedule_update(
    payload: TimetableUpdateRequest,
) -> ClassSession:
    """Simulate a college-side timetable update (auto-updates students & creates notification)."""
    global TIMETABLE_VERSION
    for cls in BASE_TIMETABLE:
        if cls["id"] == payload.class_id:
            if payload.status is not None:
                cls["status"] = payload.status
            if payload.start_time is not None:
                cls["start_time"] = payload.start_time
            if payload.end_time is not None:
                cls["end_time"] = payload.end_time
            if payload.location is not None:
                cls["location"] = payload.location
            if payload.note is not None:
                cls["note"] = payload.note

            TIMETABLE_VERSION += 1
            NOTIFICATIONS.insert(
                0,
                {
                    "id": f"notif-{len(NOTIFICATIONS) + 1}",
                    "title": f"{cls['subject_name']} ({cls['subject_code']}) {cls['status'].title()}",
                    "message": (
                        f"{cls['day']} {cls['start_time']}–{cls['end_time']} at {cls['location']}. "
                        f"{cls['note'] or ''}"
                    ).strip(),
                    "kind": "warning" if cls["status"] == "cancelled" else "info",
                    "created_at": datetime.now().isoformat(timespec="seconds"),
                    "read": False,
                },
            )
            return ClassSession(**cls)

    raise HTTPException(status_code=404, detail="Class session not found")
