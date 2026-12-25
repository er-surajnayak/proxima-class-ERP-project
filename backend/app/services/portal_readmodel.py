"""Shared read-models for the student and parent portals.

Teacher modules (attendance, marks, teacher-hub, calendar) are the write
side of the ERP. Student/parent features from PRs #9-#17 are read views
over that same data instead of each PR's private seeded store, so a mark
a teacher publishes is the mark a student and their parent see.

Identity matching: teacher rosters, student profiles and parent wards were
built by different contributors with different id schemes, so records are
matched on any of id / student_code / roll number / full name
(case-insensitive). When no teacher-entered data exists yet for a student,
the student dashboard's own course summary is used and labelled via
``source`` so the UI can be honest about it.
"""

from __future__ import annotations

import hashlib
from collections import defaultdict
from datetime import date, datetime, timezone
from io import BytesIO
from typing import Any, Iterable

from app.schemas.student import StudentProfile
from app.services import calendar_store
from app.services.attendance_service import attendance_service
from app.services.marks_service import marks_service
from app.services.student_service import student_service


def _keys(*values: Any) -> set[str]:
    return {str(v).strip().lower() for v in values if v not in (None, "")}


def _matches(record_ids: Iterable[Any], wanted: set[str]) -> bool:
    return bool(_keys(*record_ids) & wanted)


# ---------------------------------------------------------------------------
# Attendance (PR #11 student view, PR #10 parent view)
# ---------------------------------------------------------------------------

def attendance_view(
    *,
    student_ids: Iterable[Any],
    student_name: str = "",
    dashboard_student_id: str | None = None,
) -> dict[str, Any]:
    wanted = _keys(*student_ids, student_name)
    records = [
        r
        for r in attendance_service.records.values()
        if _matches([r.student_id, r.roll_no, r.student_name], wanted)
    ]
    records.sort(key=lambda r: (r.date, r.session), reverse=True)

    if records:
        present = sum(1 for r in records if r.status.value == "Present")
        late = sum(1 for r in records if r.status.value == "Late")
        absent = sum(1 for r in records if r.status.value == "Absent")
        total = len(records)
        attended = present + late
        monthly: dict[str, dict[str, int]] = defaultdict(
            lambda: {"present": 0, "late": 0, "absent": 0, "total": 0}
        )
        for r in records:
            bucket = monthly[r.date.strftime("%Y-%m")]
            bucket[r.status.value.lower()] += 1
            bucket["total"] += 1
        return {
            "source": "teacher_records",
            "threshold_percent": attendance_service.settings.threshold_percent,
            "summary": {
                "present": present,
                "late": late,
                "absent": absent,
                "total_sessions": total,
                "attended_sessions": attended,
                "percentage": round(attended / total * 100, 1) if total else 0.0,
            },
            "monthly": [
                {"month": month, **counts}
                for month, counts in sorted(monthly.items(), reverse=True)
            ],
            "subjects": [],
            "records": [
                {
                    "id": r.id,
                    "date": r.date.isoformat(),
                    "session": r.session,
                    "status": r.status.value,
                    "class_id": r.class_id,
                    "marked_by": r.marked_by,
                }
                for r in records
            ],
        }

    # No teacher-entered records yet: fall back to the student's own
    # dashboard course summary (existing main behaviour), clearly labelled.
    if dashboard_student_id:
        try:
            dashboard = student_service.get_dashboard(dashboard_student_id)
        except Exception:
            dashboard = None
        if dashboard is not None and dashboard.attendance:
            attended = sum(a.attended_classes for a in dashboard.attendance)
            total = sum(a.total_classes for a in dashboard.attendance)
            return {
                "source": "student_dashboard",
                "threshold_percent": attendance_service.settings.threshold_percent,
                "summary": {
                    "present": attended,
                    "late": 0,
                    "absent": max(total - attended, 0),
                    "total_sessions": total,
                    "attended_sessions": attended,
                    "percentage": round(attended / total * 100, 1) if total else 0.0,
                },
                "monthly": [],
                "subjects": [
                    {
                        "course_code": a.course_code,
                        "course_name": a.course_name,
                        "faculty": a.faculty,
                        "attended_classes": a.attended_classes,
                        "total_classes": a.total_classes,
                        "percentage": a.percentage,
                        "status": a.status,
                    }
                    for a in dashboard.attendance
                ],
                "records": [],
            }

    return {
        "source": "none",
        "threshold_percent": attendance_service.settings.threshold_percent,
        "summary": {
            "present": 0,
            "late": 0,
            "absent": 0,
            "total_sessions": 0,
            "attended_sessions": 0,
            "percentage": 0.0,
        },
        "monthly": [],
        "subjects": [],
        "records": [],
    }


# ---------------------------------------------------------------------------
# Marks (PR #13 student view, PR #15 parent view)
# ---------------------------------------------------------------------------

def marks_view(
    *,
    student_ids: Iterable[Any],
    student_name: str = "",
    dashboard_student_id: str | None = None,
) -> dict[str, Any]:
    wanted = _keys(*student_ids, student_name)
    results: list[dict[str, Any]] = []

    for assessment in marks_service.assessments.values():
        if assessment.status != "published":
            continue  # students/parents only ever see published marks
        subject = marks_service.subjects.get(assessment.subject_id)
        for (asm_id, stu_id), entry in marks_service.marks.items():
            if asm_id != assessment.id:
                continue
            roster_student = marks_service.students.get(stu_id)
            if not _matches(
                [stu_id, getattr(roster_student, "roll_no", None),
                 getattr(roster_student, "name", None)],
                wanted,
            ):
                continue
            pct = round(entry["marks_obtained"] / assessment.max_marks * 100, 1)
            results.append(
                {
                    "assessment_id": assessment.id,
                    "assessment_title": assessment.title,
                    "subject_code": subject.code if subject else "",
                    "subject_name": subject.name if subject else "",
                    "marks_obtained": entry["marks_obtained"],
                    "max_marks": assessment.max_marks,
                    "percentage": pct,
                    "grade": marks_service.calculate_grade(pct),
                    "published_at": (
                        assessment.published_at.isoformat()
                        if assessment.published_at
                        else None
                    ),
                }
            )

    if results:
        results.sort(key=lambda r: r["published_at"] or "", reverse=True)
        total_obtained = sum(r["marks_obtained"] for r in results)
        total_max = sum(r["max_marks"] for r in results)
        overall = round(total_obtained / total_max * 100, 1) if total_max else 0.0
        by_subject: dict[str, dict[str, Any]] = {}
        for r in results:
            key = r["subject_code"] or r["subject_name"]
            bucket = by_subject.setdefault(
                key,
                {
                    "subject_code": r["subject_code"],
                    "subject_name": r["subject_name"],
                    "obtained": 0.0,
                    "max": 0.0,
                    "assessments": 0,
                },
            )
            bucket["obtained"] += r["marks_obtained"]
            bucket["max"] += r["max_marks"]
            bucket["assessments"] += 1
        subjects = [
            {
                **b,
                "percentage": round(b["obtained"] / b["max"] * 100, 1) if b["max"] else 0.0,
                "grade": marks_service.calculate_grade(
                    b["obtained"] / b["max"] * 100 if b["max"] else 0.0
                ),
            }
            for b in by_subject.values()
        ]
        subjects.sort(key=lambda s: s["percentage"], reverse=True)
        return {
            "source": "published_assessments",
            "overall_percentage": overall,
            "overall_grade": marks_service.calculate_grade(overall),
            "total_obtained": round(total_obtained, 1),
            "total_max": round(total_max, 1),
            "subjects": subjects,
            "results": results,
            "strongest_subject": subjects[0]["subject_name"] if subjects else None,
            "weakest_subject": subjects[-1]["subject_name"] if subjects else None,
        }

    if dashboard_student_id:
        try:
            dashboard = student_service.get_dashboard(dashboard_student_id)
        except Exception:
            dashboard = None
        if dashboard is not None and dashboard.grades:
            subjects = [
                {
                    "subject_code": g.course_code,
                    "subject_name": g.course_name,
                    "obtained": float(g.total_marks),
                    "max": 100.0,
                    "assessments": 1,
                    "percentage": float(g.total_marks),
                    "grade": g.grade,
                    "credits": g.credits,
                    "internal_marks": g.internal_marks,
                    "exam_marks": g.exam_marks,
                    "grade_points": g.grade_points,
                }
                for g in dashboard.grades
            ]
            subjects.sort(key=lambda s: s["percentage"], reverse=True)
            overall = round(
                sum(s["percentage"] for s in subjects) / len(subjects), 1
            )
            return {
                "source": "student_dashboard",
                "overall_percentage": overall,
                "overall_grade": marks_service.calculate_grade(overall),
                "total_obtained": round(sum(s["obtained"] for s in subjects), 1),
                "total_max": round(sum(s["max"] for s in subjects), 1),
                "subjects": subjects,
                "results": [],
                "strongest_subject": subjects[0]["subject_name"],
                "weakest_subject": subjects[-1]["subject_name"],
            }

    return {
        "source": "none",
        "overall_percentage": 0.0,
        "overall_grade": "N/A",
        "total_obtained": 0.0,
        "total_max": 0.0,
        "subjects": [],
        "results": [],
        "strongest_subject": None,
        "weakest_subject": None,
    }


def marks_report_pdf(*, student_name: str, student_code: str, view: dict[str, Any]) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, title=f"Report Card - {student_name}")
    styles = getSampleStyleSheet()
    elements = [
        Paragraph("Proxima Class ERP — Report Card", styles["Title"]),
        Spacer(1, 12),
        Paragraph(f"<b>Student:</b> {student_name}", styles["Normal"]),
        Paragraph(f"<b>Student ID:</b> {student_code}", styles["Normal"]),
        Spacer(1, 16),
    ]
    rows = [["Subject", "Marks", "Max", "Percentage", "Grade"]]
    for s in view.get("subjects", []):
        rows.append(
            [
                f"{s.get('subject_code', '')} {s.get('subject_name', '')}".strip(),
                f"{s.get('obtained', 0):.1f}",
                f"{s.get('max', 0):.1f}",
                f"{s.get('percentage', 0):.1f}%",
                str(s.get("grade", "")),
            ]
        )
    if len(rows) == 1:
        rows.append(["No published results yet", "-", "-", "-", "-"])
    table = Table(rows, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f62fe")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(table)
    elements.append(Spacer(1, 16))
    elements.append(
        Paragraph(
            f"<b>Overall:</b> {view.get('overall_percentage', 0):.1f}% "
            f"&nbsp;&nbsp; <b>Grade:</b> {view.get('overall_grade', 'N/A')}",
            styles["Heading3"],
        )
    )
    doc.build(elements)
    return buffer.getvalue()


# ---------------------------------------------------------------------------
# Timetable (PR #17)
# ---------------------------------------------------------------------------

def timetable_view(student: StudentProfile) -> dict[str, Any]:
    slots = calendar_store.list_timetable()
    wanted = _keys(student.section, f"semester {student.semester}", student.program)
    matched = [
        s
        for s in slots
        if _matches([s.class_id, s.class_name], wanted)
        or student.section.lower() in s.class_name.lower()
    ]
    if matched:
        return {
            "source": "calendar",
            "slots": [
                {
                    "id": s.id,
                    "day": s.day_of_week,
                    "start_time": s.start_time,
                    "end_time": s.end_time,
                    "course_code": "",
                    "course_name": s.subject,
                    "faculty": s.teacher_id,
                    "room": s.room,
                    "session_type": "Lecture",
                    "status": "Upcoming",
                }
                for s in matched
            ],
        }
    try:
        dashboard = student_service.get_dashboard(student.id)
        return {
            "source": "student_dashboard",
            "slots": [slot.model_dump() for slot in dashboard.timetable],
        }
    except Exception:
        return {"source": "none", "slots": []}


# ---------------------------------------------------------------------------
# Notifications (PR #14) — derived from real ERP events, per-student state
# ---------------------------------------------------------------------------

# (student_id, notification_id) -> {"read": bool, "archived": bool}
_NOTIFICATION_STATE: dict[tuple[str, str], dict[str, bool]] = {}


def _notif_id(kind: str, source_id: str) -> str:
    digest = hashlib.sha1(f"{kind}:{source_id}".encode()).hexdigest()[:12]
    return f"{kind}-{digest}"


def notifications_view(student: StudentProfile) -> list[dict[str, Any]]:
    from app.api.v1.endpoints import teacher_hub

    items: list[dict[str, Any]] = []

    for ann in teacher_hub.ANNOUNCEMENTS:
        if ann.status != "published":
            continue
        items.append(
            {
                "id": _notif_id("announcement", ann.id),
                "category": "Announcement",
                "title": ann.title,
                "message": ann.content,
                "created_at": ann.published_at or ann.created_at,
                "priority": "normal",
            }
        )
    for asg in teacher_hub.ASSIGNMENTS:
        items.append(
            {
                "id": _notif_id("assignment", asg.id),
                "category": "Assignment",
                "title": f"Assignment: {asg.title}",
                "message": f"{asg.subject} · {asg.class_name} · due {asg.due_date}",
                "created_at": asg.created_at,
                "priority": "normal",
            }
        )
    for event in calendar_store.list_events():
        if not event.visible_to_students_parents:
            continue
        items.append(
            {
                "id": _notif_id("event", event.id),
                "category": "Event",
                "title": event.title,
                "message": (
                    f"{event.category.value.title()} on {event.start_date}"
                    + (f" at {event.start_time}" if event.start_time else "")
                ),
                "created_at": event.updated_at.isoformat(),
                "priority": "normal",
            }
        )
    for assessment in marks_service.assessments.values():
        if assessment.status == "published":
            items.append(
                {
                    "id": _notif_id("marks", assessment.id),
                    "category": "Examination",
                    "title": f"Results published: {assessment.title}",
                    "message": "Your published marks are available in Marks & Results.",
                    "created_at": (
                        assessment.published_at.isoformat()
                        if assessment.published_at
                        else datetime.now(timezone.utc).isoformat()
                    ),
                    "priority": "normal",
                }
            )

    attendance = attendance_view(
        student_ids=[student.id, student.student_code],
        student_name=student.full_name,
        dashboard_student_id=student.id,
    )
    summary = attendance["summary"]
    if (
        summary["total_sessions"] > 0
        and summary["percentage"] < attendance["threshold_percent"]
    ):
        items.append(
            {
                "id": _notif_id("attendance", student.id),
                "category": "Attendance",
                "title": "Attendance below threshold",
                "message": (
                    f"Your attendance is {summary['percentage']:.1f}%, below the "
                    f"{attendance['threshold_percent']:.0f}% requirement."
                ),
                "created_at": datetime.now(timezone.utc).isoformat(),
                "priority": "high",
            }
        )

    if not items:
        # Keep the student's existing dashboard announcements visible.
        try:
            dashboard = student_service.get_dashboard(student.id)
            for ann in dashboard.announcements:
                items.append(
                    {
                        "id": _notif_id("dashboard", ann.id),
                        "category": ann.category,
                        "title": ann.title,
                        "message": ann.summary,
                        "created_at": ann.posted_at,
                        "priority": "normal",
                    }
                )
        except Exception:
            pass

    for item in items:
        state = _NOTIFICATION_STATE.get((student.id, item["id"]), {})
        item["read"] = bool(state.get("read"))
        item["archived"] = bool(state.get("archived"))
    items.sort(key=lambda i: i["created_at"], reverse=True)
    return items


def set_notification_state(
    student_id: str, notification_id: str, *, read: bool | None = None,
    archived: bool | None = None,
) -> None:
    state = _NOTIFICATION_STATE.setdefault(
        (student_id, notification_id), {"read": False, "archived": False}
    )
    if read is not None:
        state["read"] = read
    if archived is not None:
        state["archived"] = archived


def mark_all_notifications_read(student: StudentProfile) -> int:
    items = notifications_view(student)
    for item in items:
        set_notification_state(student.id, item["id"], read=True)
    return len(items)
