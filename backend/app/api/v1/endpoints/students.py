from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.schemas.student import (
    AssignmentItem,
    AssignmentSubmissionRequest,
    StudentDashboardResponse,
    StudentLoginRequest,
    StudentLoginResponse,
    StudentProfile,
)
from app.services import portal_readmodel
from app.services.student_service import student_service

router = APIRouter(prefix="/students", tags=["students"])
bearer_scheme = HTTPBearer(auto_error=False)


def _get_current_student(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> StudentProfile:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Bearer token.",
        )
    return student_service.verify_token(credentials.credentials)


@router.get("/")
async def get_students_overview() -> dict[str, object]:
    """Overview endpoint for student portal status and available API capabilities."""
    return {
        "role": "student",
        "status": "ready",
        "endpoints": [
            "POST /api/v1/students/login",
            "POST /api/v1/students/logout",
            "GET /api/v1/students/me",
            "GET /api/v1/students/dashboard",
            "PATCH /api/v1/students/assignments/{assignment_id}",
            "GET /api/v1/students/attendance",
            "GET /api/v1/students/marks",
            "GET /api/v1/students/timetable",
            "GET /api/v1/students/notifications",
        ],
    }


@router.post("/login", response_model=StudentLoginResponse)
async def student_login(payload: StudentLoginRequest) -> StudentLoginResponse:
    """Authenticate a student and issue a scoped bearer token."""
    return student_service.login(
        identifier=payload.identifier,
        password=payload.password,
        remember_me=payload.remember_me,
    )


@router.post("/logout")
async def student_logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, str]:
    """Invalidate the active student bearer token."""
    if credentials is not None and credentials.scheme.lower() == "bearer":
        student_service.logout(credentials.credentials)
    return {"status": "logged_out"}


@router.get("/me", response_model=StudentProfile)
async def get_current_student_profile(
    student: StudentProfile = Depends(_get_current_student),
) -> StudentProfile:
    """Return the authenticated student's profile."""
    return student


@router.get("/dashboard", response_model=StudentDashboardResponse)
async def get_student_dashboard(
    student: StudentProfile = Depends(_get_current_student),
) -> StudentDashboardResponse:
    """Return full ERP dashboard data for the authenticated student."""
    return student_service.get_dashboard(student.id)


@router.patch("/assignments/{assignment_id}", response_model=AssignmentItem)
async def submit_student_assignment(
    assignment_id: str,
    payload: AssignmentSubmissionRequest,
    student: StudentProfile = Depends(_get_current_student),
) -> AssignmentItem:
    """Submit an assignment from the student dashboard."""
    return student_service.submit_assignment(
        student_id=student.id,
        assignment_id=assignment_id,
        submission_note=payload.submission_note,
    )


# ---------------------------------------------------------------------------
# Module read views (PRs #11 attendance, #13 marks, #14 notifications,
# #17 timetable) — always scoped to the authenticated student.
# ---------------------------------------------------------------------------

@router.get("/attendance")
async def get_student_attendance(
    student: StudentProfile = Depends(_get_current_student),
) -> dict:
    return portal_readmodel.attendance_view(
        student_ids=[student.id, student.student_code],
        student_name=student.full_name,
        dashboard_student_id=student.id,
    )


@router.get("/marks")
async def get_student_marks(
    student: StudentProfile = Depends(_get_current_student),
) -> dict:
    return portal_readmodel.marks_view(
        student_ids=[student.id, student.student_code],
        student_name=student.full_name,
        dashboard_student_id=student.id,
    )


@router.get("/marks/report.pdf")
async def download_student_report_pdf(
    student: StudentProfile = Depends(_get_current_student),
) -> Response:
    view = portal_readmodel.marks_view(
        student_ids=[student.id, student.student_code],
        student_name=student.full_name,
        dashboard_student_id=student.id,
    )
    pdf = portal_readmodel.marks_report_pdf(
        student_name=student.full_name,
        student_code=student.student_code,
        view=view,
    )
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": (
                f'attachment; filename="report-card-{student.student_code}.pdf"'
            )
        },
    )


@router.get("/timetable")
async def get_student_timetable(
    student: StudentProfile = Depends(_get_current_student),
) -> dict:
    return portal_readmodel.timetable_view(student)


@router.get("/notifications")
async def get_student_notifications(
    student: StudentProfile = Depends(_get_current_student),
) -> dict:
    items = portal_readmodel.notifications_view(student)
    return {
        "notifications": items,
        "unread_count": sum(1 for i in items if not i["read"] and not i["archived"]),
    }


@router.post("/notifications/mark-all-read")
async def mark_all_student_notifications_read(
    student: StudentProfile = Depends(_get_current_student),
) -> dict:
    count = portal_readmodel.mark_all_notifications_read(student)
    return {"status": "ok", "marked_read": count}


@router.patch("/notifications/{notification_id}/read")
async def mark_student_notification_read(
    notification_id: str,
    student: StudentProfile = Depends(_get_current_student),
) -> dict:
    portal_readmodel.set_notification_state(student.id, notification_id, read=True)
    return {"status": "ok", "id": notification_id, "read": True}


@router.patch("/notifications/{notification_id}/archive")
async def archive_student_notification(
    notification_id: str,
    student: StudentProfile = Depends(_get_current_student),
) -> dict:
    portal_readmodel.set_notification_state(
        student.id, notification_id, read=True, archived=True
    )
    return {"status": "ok", "id": notification_id, "archived": True}
