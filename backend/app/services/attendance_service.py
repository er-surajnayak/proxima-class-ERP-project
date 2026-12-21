from __future__ import annotations

import calendar
import math
from datetime import date, datetime, timezone
from typing import Optional

from app.schemas.attendance import (
    AttendanceOverviewResponse,
    AttendanceSettings,
    AttendanceSettingsUpdate,
    AttendanceStatus,
    AttendanceSummary,
    CalendarDay,
    DayDetailResponse,
    PeriodDetail,
    SubjectAttendance,
    SubjectInfo,
)

# Configurable settings (in-memory store; can be backed by Supabase settings table)
_SETTINGS = AttendanceSettings(minimum_percentage=75.0, leave_counts_as_attended=False)

# Subjects catalog
_SUBJECTS: dict[str, SubjectInfo] = {
    "SUB-CS301": SubjectInfo(subject_id="SUB-CS301", subject_code="CS301", subject_name="Data Structures & Algorithms"),
    "SUB-CS302": SubjectInfo(subject_id="SUB-CS302", subject_code="CS302", subject_name="Database Management Systems"),
    "SUB-CS303": SubjectInfo(subject_id="SUB-CS303", subject_code="CS303", subject_name="Operating Systems"),
    "SUB-CS304": SubjectInfo(subject_id="SUB-CS304", subject_code="CS304", subject_name="Computer Networks"),
    "SUB-MA301": SubjectInfo(subject_id="SUB-MA301", subject_code="MA301", subject_name="Discrete Mathematics"),
}

# Academic calendar holidays (not counted as held)
_HOLIDAYS: dict[date, str] = {
    date(2026, 11, 14): "Children's Day Holiday",
    date(2026, 12, 25): "Christmas Day",
}


def _build_seed_records() -> list[dict]:
    """Generate realistic attendance records for STU-101 across Nov-Dec 2026."""
    records: list[dict] = []
    base_updated = datetime(2026, 12, 18, 9, 30, 0, tzinfo=timezone.utc)

    schedule = [
        (1, "SUB-CS301"),
        (2, "SUB-CS302"),
        (3, "SUB-CS303"),
        (4, "SUB-CS304"),
        (5, "SUB-MA301"),
    ]

    # Nov 2026 (weekdays 2..30, skipping Sundays and Nov 14 holiday)
    for day_num in range(2, 31):
        d = date(2026, 11, day_num)
        if d.weekday() == 6 or d in _HOLIDAYS:
            continue
        for period, sub_id in schedule:
            status = AttendanceStatus.PRESENT
            if sub_id == "SUB-CS303" and day_num in (3, 6, 10, 13, 17, 20, 24, 27):
                status = AttendanceStatus.ABSENT
            elif sub_id == "SUB-CS304" and day_num in (5, 19):
                status = AttendanceStatus.LEAVE
            elif day_num == 12 and period in (1, 2):
                status = AttendanceStatus.ABSENT
            records.append(
                {
                    "student_id": "STU-101",
                    "date": d,
                    "period": period,
                    "subject_id": sub_id,
                    "status": status,
                    "updated_at": base_updated,
                }
            )

    # Dec 2026 (weekdays 1..18, skipping Sundays)
    for day_num in range(1, 19):
        d = date(2026, 12, day_num)
        if d.weekday() == 6 or d in _HOLIDAYS:
            continue
        for period, sub_id in schedule:
            status = AttendanceStatus.PRESENT
            if sub_id == "SUB-CS303" and day_num in (2, 4, 8, 10, 14, 16):
                status = AttendanceStatus.ABSENT
            elif day_num == 9:
                status = AttendanceStatus.ABSENT
            elif day_num == 15 and period == 4:
                status = AttendanceStatus.LEAVE
            records.append(
                {
                    "student_id": "STU-101",
                    "date": d,
                    "period": period,
                    "subject_id": sub_id,
                    "status": status,
                    "updated_at": base_updated,
                }
            )

    return records


_RECORDS: list[dict] = _build_seed_records()


def get_settings() -> AttendanceSettings:
    return _SETTINGS


def update_settings(payload: AttendanceSettingsUpdate) -> AttendanceSettings:
    global _SETTINGS
    data = _SETTINGS.model_dump()
    if payload.minimum_percentage is not None:
        data["minimum_percentage"] = payload.minimum_percentage
    if payload.leave_counts_as_attended is not None:
        data["leave_counts_as_attended"] = payload.leave_counts_as_attended
    _SETTINGS = AttendanceSettings(**data)
    return _SETTINGS


def _is_attended(status: AttendanceStatus, settings: AttendanceSettings) -> bool:
    if status == AttendanceStatus.PRESENT:
        return True
    if status == AttendanceStatus.LEAVE and settings.leave_counts_as_attended:
        return True
    return False


def _calculate_classes_needed(attended: int, held: int, minimum_percentage: float) -> int:
    if held == 0:
        return 0
    current_pct = (attended / held) * 100.0
    if current_pct >= minimum_percentage:
        return 0
    if minimum_percentage >= 100.0:
        return 0
    needed = math.ceil((minimum_percentage * held - 100.0 * attended) / (100.0 - minimum_percentage))
    return max(0, needed)


def _filter_records(
    student_id: str,
    month: Optional[int] = None,
    year: Optional[int] = None,
    subject_id: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> list[dict]:
    filtered = [r for r in _RECORDS if r["student_id"] == student_id]
    if subject_id:
        filtered = [r for r in filtered if r["subject_id"] == subject_id]
    if start_date:
        filtered = [r for r in filtered if r["date"] >= start_date]
    if end_date:
        filtered = [r for r in filtered if r["date"] <= end_date]
    if month is not None and year is not None and not start_date and not end_date:
        filtered = [r for r in filtered if r["date"].month == month and r["date"].year == year]
    return filtered


def get_student_summary(
    student_id: str,
    month: Optional[int] = None,
    year: Optional[int] = None,
    subject_id: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> AttendanceSummary:
    settings = get_settings()
    records = _filter_records(student_id, month, year, subject_id, start_date, end_date)
    if not records:
        return AttendanceSummary(
            student_id=student_id,
            overall_percentage=None,
            total_attended=0,
            total_held=0,
            minimum_percentage=settings.minimum_percentage,
            below_minimum=False,
            classes_needed=0,
            last_updated=None,
            has_records=False,
        )

    held = len(records)
    attended = sum(1 for r in records if _is_attended(r["status"], settings))
    pct = round((attended / held) * 100.0, 1)
    below = pct < settings.minimum_percentage
    needed = _calculate_classes_needed(attended, held, settings.minimum_percentage)
    last_updated = max(r["updated_at"] for r in records)

    return AttendanceSummary(
        student_id=student_id,
        overall_percentage=pct,
        total_attended=attended,
        total_held=held,
        minimum_percentage=settings.minimum_percentage,
        below_minimum=below,
        classes_needed=needed,
        last_updated=last_updated,
        has_records=True,
    )


def get_attendance_overview(
    student_id: str,
    month: int,
    year: int,
    subject_id: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> AttendanceOverviewResponse:
    settings = get_settings()
    records = _filter_records(student_id, month, year, subject_id, start_date, end_date)
    summary = get_student_summary(student_id, month, year, subject_id, start_date, end_date)

    # Subject-wise breakdown
    by_subject: dict[str, list[dict]] = {}
    for r in records:
        by_subject.setdefault(r["subject_id"], []).append(r)

    subjects_out: list[SubjectAttendance] = []
    for sub_id, sub_info in _SUBJECTS.items():
        if subject_id and sub_id != subject_id:
            continue
        sub_records = by_subject.get(sub_id, [])
        if not sub_records:
            continue
        held = len(sub_records)
        attended = sum(1 for r in sub_records if _is_attended(r["status"], settings))
        pct = round((attended / held) * 100.0, 1)
        below = pct < settings.minimum_percentage
        needed = _calculate_classes_needed(attended, held, settings.minimum_percentage)
        subjects_out.append(
            SubjectAttendance(
                subject_id=sub_info.subject_id,
                subject_code=sub_info.subject_code,
                subject_name=sub_info.subject_name,
                attended=attended,
                held=held,
                percentage=pct,
                below_minimum=below,
                classes_needed=needed,
            )
        )

    # Monthly calendar
    _, num_days = calendar.monthrange(year, month)
    records_by_day: dict[date, list[dict]] = {}
    for r in records:
        records_by_day.setdefault(r["date"], []).append(r)

    cal_days: list[CalendarDay] = []
    for day_num in range(1, num_days + 1):
        d = date(year, month, day_num)
        if d in _HOLIDAYS:
            cal_days.append(
                CalendarDay(
                    date=d,
                    status=AttendanceStatus.HOLIDAY,
                    label="Holiday",
                    holiday_name=_HOLIDAYS[d],
                )
            )
            continue

        day_records = records_by_day.get(d, [])
        if not day_records:
            cal_days.append(
                CalendarDay(
                    date=d,
                    status=AttendanceStatus.NEUTRAL,
                    label="No record",
                )
            )
            continue

        statuses = {r["status"] for r in day_records}
        attended_count = sum(1 for r in day_records if _is_attended(r["status"], settings))
        if AttendanceStatus.ABSENT in statuses:
            day_status = AttendanceStatus.ABSENT
            label = "Absent"
        elif AttendanceStatus.LEAVE in statuses and AttendanceStatus.PRESENT not in statuses:
            day_status = AttendanceStatus.LEAVE
            label = "Leave"
        else:
            day_status = AttendanceStatus.PRESENT
            label = "Present"

        cal_days.append(
            CalendarDay(
                date=d,
                status=day_status,
                label=label,
                periods_count=len(day_records),
                attended_count=attended_count,
            )
        )

    return AttendanceOverviewResponse(
        summary=summary,
        subjects=subjects_out,
        calendar=cal_days,
        month=month,
        year=year,
        available_subjects=list(_SUBJECTS.values()),
    )


def get_day_detail(student_id: str, target_date: date) -> DayDetailResponse:
    if target_date in _HOLIDAYS:
        return DayDetailResponse(
            student_id=student_id,
            date=target_date,
            status=AttendanceStatus.HOLIDAY,
            holiday_name=_HOLIDAYS[target_date],
            periods=[],
        )

    day_records = sorted(
        [r for r in _RECORDS if r["student_id"] == student_id and r["date"] == target_date],
        key=lambda x: x["period"],
    )
    if not day_records:
        return DayDetailResponse(
            student_id=student_id,
            date=target_date,
            status=AttendanceStatus.NEUTRAL,
            periods=[],
        )

    periods = [
        PeriodDetail(
            period=r["period"],
            subject_id=r["subject_id"],
            subject_code=_SUBJECTS[r["subject_id"]].subject_code,
            subject_name=_SUBJECTS[r["subject_id"]].subject_name,
            status=r["status"],
            updated_at=r["updated_at"],
        )
        for r in day_records
    ]

    statuses = {r["status"] for r in day_records}
    if AttendanceStatus.ABSENT in statuses:
        day_status = AttendanceStatus.ABSENT
    elif AttendanceStatus.LEAVE in statuses and AttendanceStatus.PRESENT not in statuses:
        day_status = AttendanceStatus.LEAVE
    else:
        day_status = AttendanceStatus.PRESENT

    return DayDetailResponse(
        student_id=student_id,
        date=target_date,
        status=day_status,
        periods=periods,
    )
