from datetime import date
from typing import Optional

from fastapi import APIRouter, Header, HTTPException, Query, status

from app.schemas.attendance import (
    AttendanceOverviewResponse,
    AttendanceSettings,
    AttendanceSettingsUpdate,
    AttendanceSummary,
    DayDetailResponse,
)
from app.services import attendance_service

router = APIRouter(prefix="/attendance", tags=["attendance"])


def _resolve_authorized_student(
    requested_student_id: Optional[str],
    x_student_id: Optional[str],
) -> str:
    """Enforce ATT-01 / ATT-02 / ATT-NF1: student can only access their own records."""
    logged_in_student = x_student_id or "STU-101"
    if requested_student_id and requested_student_id != logged_in_student:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: you can only view your own attendance records.",
        )
    return logged_in_student


@router.get("/summary", response_model=AttendanceSummary)
async def get_attendance_summary(
    student_id: Optional[str] = Query(default=None),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    year: Optional[int] = Query(default=None, ge=2000, le=2100),
    subject_id: Optional[str] = Query(default=None),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    x_student_id: Optional[str] = Header(default=None, alias="X-Student-Id"),
) -> AttendanceSummary:
    authorized_id = _resolve_authorized_student(student_id, x_student_id)
    return attendance_service.get_student_summary(
        student_id=authorized_id,
        month=month,
        year=year,
        subject_id=subject_id,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/overview", response_model=AttendanceOverviewResponse)
async def get_attendance_overview(
    month: int = Query(default=12, ge=1, le=12),
    year: int = Query(default=2026, ge=2000, le=2100),
    student_id: Optional[str] = Query(default=None),
    subject_id: Optional[str] = Query(default=None),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    x_student_id: Optional[str] = Header(default=None, alias="X-Student-Id"),
) -> AttendanceOverviewResponse:
    authorized_id = _resolve_authorized_student(student_id, x_student_id)
    return attendance_service.get_attendance_overview(
        student_id=authorized_id,
        month=month,
        year=year,
        subject_id=subject_id,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/day/{target_date}", response_model=DayDetailResponse)
async def get_day_detail(
    target_date: date,
    student_id: Optional[str] = Query(default=None),
    x_student_id: Optional[str] = Header(default=None, alias="X-Student-Id"),
) -> DayDetailResponse:
    authorized_id = _resolve_authorized_student(student_id, x_student_id)
    return attendance_service.get_day_detail(student_id=authorized_id, target_date=target_date)


@router.get("/settings", response_model=AttendanceSettings)
async def get_attendance_settings() -> AttendanceSettings:
    return attendance_service.get_settings()


@router.patch("/settings", response_model=AttendanceSettings)
async def update_attendance_settings(payload: AttendanceSettingsUpdate) -> AttendanceSettings:
    return attendance_service.update_settings(payload)
