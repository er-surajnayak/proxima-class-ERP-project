from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.schemas.student import (
    AssignmentItem,
    AssignmentSubmissionRequest,
    ChangePasswordRequest,
    StudentDashboardResponse,
    StudentLoginRequest,
    StudentLoginResponse,
    StudentOnboardingRequest,
    StudentProfile,
    StudentProfileUpdateRequest,
    StudentRegisterRequest,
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
            "POST /api/v1/students/register",
            "POST /api/v1/students/onboarding",
            "POST /api/v1/students/logout",
            "GET /api/v1/students/me",
            "PATCH /api/v1/students/profile",
            "POST /api/v1/students/change-password",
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


@router.post(
    "/register",
    response_model=StudentLoginResponse,
    status_code=status.HTTP_201_CREATED,
)
async def student_register(payload: StudentRegisterRequest) -> StudentLoginResponse:
    """Register a new student account and return an authenticated session."""
    return student_service.register_student(payload)


@router.post("/onboarding", response_model=StudentProfile)
async def complete_student_onboarding(
    payload: StudentOnboardingRequest,
    student: StudentProfile = Depends(_get_current_student),
) -> StudentProfile:
    """Save initial credentials/details right after sign-up before entering dashboard."""
    return student_service.complete_onboarding(student_id=student.id, payload=payload)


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


@router.patch("/profile", response_model=StudentProfile)
async def update_student_profile(
    payload: StudentProfileUpdateRequest,
    student: StudentProfile = Depends(_get_current_student),
) -> StudentProfile:
    """Update student-editable profile fields (phone and profile photo)."""
    return student_service.update_profile(
        student_id=student.id,
        phone=payload.phone,
        photo_data_url=payload.photo_data_url,
        clear_photo=payload.photo_data_url == "",
    )


@router.post("/change-password")
async def change_student_password(
    payload: ChangePasswordRequest,
    student: StudentProfile = Depends(_get_current_student),
) -> dict[str, str]:
    """Change password for the authenticated student."""
    student_service.change_password(
        student_id=student.id,
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    return {"status": "password_updated"}
