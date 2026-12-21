from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.schemas.student import (
    AssignmentItem,
    AssignmentSubmissionRequest,
    StudentDashboardResponse,
    StudentLoginRequest,
    StudentLoginResponse,
    StudentProfile,
)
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
