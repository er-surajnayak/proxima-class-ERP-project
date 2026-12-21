from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.security import decode_parent_token
from app.schemas.parent_attendance import (
    AttendanceHistoryResponse,
    ParentAttendanceDashboardResponse,
    ParentLoginRequest,
    ParentLoginResponse,
    ParentProfile,
    StudentProfile,
    SubjectDetailResponse,
)
from app.services.parent_attendance import (
    authenticate_parent,
    get_attendance_history,
    get_parent_context,
    get_parent_dashboard,
    get_subject_detail,
)

router = APIRouter(prefix="/parents", tags=["parents"])
bearer_scheme = HTTPBearer(auto_error=False)


def get_authenticated_parent_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> int:
    """Validate bearer token and extract authenticated parent_id."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in as a parent.",
        )

    payload = decode_parent_token(credentials.credentials)
    if payload is None or "parent_id" not in payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired parent session. Please sign in again.",
        )
    return int(payload["parent_id"])


@router.get("/")
async def get_parents_overview() -> dict[str, str]:
    """Status endpoint for parent portal."""
    return {"role": "parent", "status": "ready"}


@router.post("/login", response_model=ParentLoginResponse)
async def login_parent(payload: ParentLoginRequest) -> ParentLoginResponse:
    """Authenticate a parent account and return bearer token plus linked ward."""
    return authenticate_parent(payload.username, payload.password)


@router.get("/me")
async def get_current_parent(
    parent_id: int = Depends(get_authenticated_parent_id),
) -> dict[str, ParentProfile | StudentProfile | bool]:
    """Return the authenticated parent and their strictly linked ward."""
    parent, ward = get_parent_context(parent_id)
    return {"parent": parent, "ward": ward, "read_only": True}


@router.get("/attendance/dashboard", response_model=ParentAttendanceDashboardResponse)
async def get_parent_attendance_dashboard(
    parent_id: int = Depends(get_authenticated_parent_id),
) -> ParentAttendanceDashboardResponse:
    """Return read-only overall and subject-wise attendance for the parent's linked ward."""
    return get_parent_dashboard(parent_id)


@router.get("/attendance/subjects/{subject_id}", response_model=SubjectDetailResponse)
async def get_parent_subject_attendance(
    subject_id: int,
    status_filter: Literal["All", "Present", "Absent"] = Query(default="All"),
    parent_id: int = Depends(get_authenticated_parent_id),
) -> SubjectDetailResponse:
    """Return daily attendance history for a subject restricted to the parent's ward."""
    return get_subject_detail(parent_id, subject_id, status_filter=status_filter)


@router.get("/attendance/history", response_model=AttendanceHistoryResponse)
async def get_parent_attendance_history(
    subject_id: int | None = Query(default=None),
    status_filter: Literal["All", "Present", "Absent"] = Query(default="All"),
    parent_id: int = Depends(get_authenticated_parent_id),
) -> AttendanceHistoryResponse:
    """Return daily attendance history across subjects restricted to the parent's ward."""
    return get_attendance_history(
        parent_id,
        subject_id=subject_id,
        status_filter=status_filter,
    )
