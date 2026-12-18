from __future__ import annotations

import copy
import hashlib
from datetime import datetime, timezone
from typing import Any


def hash_password(password: str) -> str:
    """Return a SHA-256 hex digest for demo credential verification."""
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


ACCESS_POLICY: dict[str, Any] = {
    "role": "PARENT",
    "access_mode": "VIEW_ONLY",
    "read_only": True,
    "allowed_methods": ["GET", "HEAD", "OPTIONS"],
    "blocked_methods": ["POST", "PUT", "PATCH", "DELETE"],
    "permissions": [
        {
            "module": "Student Profile",
            "view": True,
            "create": False,
            "update": False,
            "delete": False,
            "scope": "Linked children only",
        },
        {
            "module": "Attendance Records",
            "view": True,
            "create": False,
            "update": False,
            "delete": False,
            "scope": "Linked children only",
        },
        {
            "module": "Marks & Report Cards",
            "view": True,
            "create": False,
            "update": False,
            "delete": False,
            "scope": "Linked children only",
        },
        {
            "module": "Class Timetable",
            "view": True,
            "create": False,
            "update": False,
            "delete": False,
            "scope": "Enrolled class schedule",
        },
        {
            "module": "Announcements & Circulars",
            "view": True,
            "create": False,
            "update": False,
            "delete": False,
            "scope": "School & class notices",
        },
        {
            "module": "Fee Ledger",
            "view": True,
            "create": False,
            "update": False,
            "delete": False,
            "scope": "Linked children invoices",
        },
    ],
}

_PARENTS_DB: dict[str, dict[str, Any]] = {
    "meera.sharma@parent.proximaclass.edu": {
        "id": "PAR-201",
        "name": "Meera Sharma",
        "email": "meera.sharma@parent.proximaclass.edu",
        "phone": "+91 98201 44510",
        "relationship": "Mother / Primary Guardian",
        "password_hash": hash_password("Parent@123"),
        "child_ids": ["STU-001", "STU-007"],
    },
    "rajesh.patel@parent.proximaclass.edu": {
        "id": "PAR-202",
        "name": "Rajesh Patel",
        "email": "rajesh.patel@parent.proximaclass.edu",
        "phone": "+91 98112 77320",
        "relationship": "Father / Primary Guardian",
        "password_hash": hash_password("Parent@123"),
        "child_ids": ["STU-002"],
    },
}

_STUDENTS_DB: dict[str, dict[str, Any]] = {
    "STU-001": {
        "id": "STU-001",
        "name": "Aarav Sharma",
        "roll_number": "10A-01",
        "class_id": "CLS-10A",
        "class_name": "Grade 10 - Section A",
        "class_teacher": "Zayed Mansoor",
        "academic_year": "2026-2027",
        "house": "Sapphire",
        "blood_group": "O+",
        "guardian_contact": "+91 98201 44510",
    },
    "STU-007": {
        "id": "STU-007",
        "name": "Ananya Sharma",
        "roll_number": "07B-14",
        "class_id": "CLS-07B",
        "class_name": "Grade 7 - Section B",
        "class_teacher": "Kavya Nair",
        "academic_year": "2026-2027",
        "house": "Emerald",
        "blood_group": "A+",
        "guardian_contact": "+91 98201 44510",
    },
    "STU-002": {
        "id": "STU-002",
        "name": "Diya Patel",
        "roll_number": "10A-04",
        "class_id": "CLS-10A",
        "class_name": "Grade 10 - Section A",
        "class_teacher": "Zayed Mansoor",
        "academic_year": "2026-2027",
        "house": "Ruby",
        "blood_group": "B+",
        "guardian_contact": "+91 98112 77320",
    },
}

_ATTENDANCE_RECORDS: dict[str, list[dict[str, str]]] = {
    "STU-001": [
        {"id": "ATT-101", "date": "2026-12-17", "month": "December", "subject": "Mathematics", "status": "Present", "remarks": "On time"},
        {"id": "ATT-102", "date": "2026-12-16", "month": "December", "subject": "Physics", "status": "Present", "remarks": "Lab session completed"},
        {"id": "ATT-103", "date": "2026-12-15", "month": "December", "subject": "Computer Science", "status": "Present", "remarks": "On time"},
        {"id": "ATT-104", "date": "2026-12-12", "month": "December", "subject": "English", "status": "Late", "remarks": "Arrived 10 mins late"},
        {"id": "ATT-105", "date": "2026-12-10", "month": "December", "subject": "Chemistry", "status": "Present", "remarks": "On time"},
        {"id": "ATT-106", "date": "2026-11-28", "month": "November", "subject": "Mathematics", "status": "Present", "remarks": "On time"},
        {"id": "ATT-107", "date": "2026-11-25", "month": "November", "subject": "Physics", "status": "Absent", "remarks": "Medical leave note submitted"},
        {"id": "ATT-108", "date": "2026-11-21", "month": "November", "subject": "Computer Science", "status": "Present", "remarks": "On time"},
    ],
    "STU-007": [
        {"id": "ATT-201", "date": "2026-12-17", "month": "December", "subject": "Mathematics", "status": "Present", "remarks": "On time"},
        {"id": "ATT-202", "date": "2026-12-16", "month": "December", "subject": "Science", "status": "Present", "remarks": "On time"},
        {"id": "ATT-203", "date": "2026-12-14", "month": "December", "subject": "Social Studies", "status": "Present", "remarks": "On time"},
        {"id": "ATT-204", "date": "2026-12-11", "month": "December", "subject": "English", "status": "Present", "remarks": "On time"},
        {"id": "ATT-205", "date": "2026-11-27", "month": "November", "subject": "Science", "status": "Late", "remarks": "Morning assembly delay"},
    ],
    "STU-002": [
        {"id": "ATT-301", "date": "2026-12-17", "month": "December", "subject": "Mathematics", "status": "Present", "remarks": "On time"},
        {"id": "ATT-302", "date": "2026-12-16", "month": "December", "subject": "Physics", "status": "Present", "remarks": "On time"},
        {"id": "ATT-303", "date": "2026-12-14", "month": "December", "subject": "Computer Science", "status": "Absent", "remarks": "Family event"},
        {"id": "ATT-304", "date": "2026-11-29", "month": "November", "subject": "English", "status": "Present", "remarks": "On time"},
    ],
}

_MARKS_RECORDS: dict[str, list[dict[str, Any]]] = {
    "STU-001": [
        {"id": "MRK-101", "term": "Mid-Term", "subject": "Mathematics", "assessment": "Mid-Term Exam", "score": 94, "max_score": 100, "grade": "A+", "teacher_remark": "Strong analytical problem solving."},
        {"id": "MRK-102", "term": "Mid-Term", "subject": "Computer Science", "assessment": "Mid-Term Exam", "score": 96, "max_score": 100, "grade": "A+", "teacher_remark": "Excellent Python and algorithm clarity."},
        {"id": "MRK-103", "term": "Mid-Term", "subject": "Physics", "assessment": "Mid-Term Exam", "score": 88, "max_score": 100, "grade": "A", "teacher_remark": "Consistent lab work."},
        {"id": "MRK-104", "term": "Unit Test 2", "subject": "Chemistry", "assessment": "Unit Test 2", "score": 45, "max_score": 50, "grade": "A+", "teacher_remark": "Well-structured equation balancing."},
        {"id": "MRK-105", "term": "Unit Test 2", "subject": "English", "assessment": "Unit Test 2", "score": 42, "max_score": 50, "grade": "A", "teacher_remark": "Clear essay structure."},
    ],
    "STU-007": [
        {"id": "MRK-201", "term": "Mid-Term", "subject": "Science", "assessment": "Mid-Term Exam", "score": 91, "max_score": 100, "grade": "A+", "teacher_remark": "Curious and active in experiments."},
        {"id": "MRK-202", "term": "Mid-Term", "subject": "Mathematics", "assessment": "Mid-Term Exam", "score": 86, "max_score": 100, "grade": "A", "teacher_remark": "Good progress in geometry."},
        {"id": "MRK-203", "term": "Unit Test 2", "subject": "English", "assessment": "Unit Test 2", "score": 44, "max_score": 50, "grade": "A+", "teacher_remark": "Expressive reading comprehension."},
    ],
    "STU-002": [
        {"id": "MRK-301", "term": "Mid-Term", "subject": "Mathematics", "assessment": "Mid-Term Exam", "score": 89, "max_score": 100, "grade": "A", "teacher_remark": "Steady improvement in calculus prep."},
        {"id": "MRK-302", "term": "Mid-Term", "subject": "Computer Science", "assessment": "Mid-Term Exam", "score": 92, "max_score": 100, "grade": "A+", "teacher_remark": "Clean SQL and logic exercises."},
        {"id": "MRK-303", "term": "Unit Test 2", "subject": "Physics", "assessment": "Unit Test 2", "score": 41, "max_score": 50, "grade": "A", "teacher_remark": "Review vector decomposition."},
    ],
}

_TIMETABLE_BY_CLASS: dict[str, list[dict[str, str]]] = {
    "CLS-10A": [
        {"id": "TT-1", "day": "Monday", "time_slot": "09:00 AM - 09:50 AM", "subject": "Mathematics", "teacher": "Zayed Mansoor", "room": "Room 204"},
        {"id": "TT-2", "day": "Monday", "time_slot": "10:00 AM - 10:50 AM", "subject": "Physics", "teacher": "Ananya Rao", "room": "Lab 102"},
        {"id": "TT-3", "day": "Tuesday", "time_slot": "09:00 AM - 09:50 AM", "subject": "Computer Science", "teacher": "Zayed Mansoor", "room": "CS Lab 1"},
        {"id": "TT-4", "day": "Wednesday", "time_slot": "11:00 AM - 11:50 AM", "subject": "Chemistry", "teacher": "Meenakshi Iyer", "room": "Lab 105"},
        {"id": "TT-5", "day": "Thursday", "time_slot": "10:00 AM - 10:50 AM", "subject": "English", "teacher": "Rhea Menon", "room": "Room 204"},
        {"id": "TT-6", "day": "Friday", "time_slot": "09:00 AM - 09:50 AM", "subject": "Mathematics", "teacher": "Zayed Mansoor", "room": "Room 204"},
    ],
    "CLS-07B": [
        {"id": "TT-11", "day": "Monday", "time_slot": "09:00 AM - 09:50 AM", "subject": "Science", "teacher": "Kavya Nair", "room": "Room 108"},
        {"id": "TT-12", "day": "Tuesday", "time_slot": "10:00 AM - 10:50 AM", "subject": "Mathematics", "teacher": "Suresh Kulkarni", "room": "Room 108"},
        {"id": "TT-13", "day": "Wednesday", "time_slot": "11:00 AM - 11:50 AM", "subject": "English", "teacher": "Rhea Menon", "room": "Room 108"},
        {"id": "TT-14", "day": "Thursday", "time_slot": "09:00 AM - 09:50 AM", "subject": "Social Studies", "teacher": "Arjun Verma", "room": "Room 110"},
        {"id": "TT-15", "day": "Friday", "time_slot": "10:00 AM - 10:50 AM", "subject": "Computer Lab", "teacher": "Zayed Mansoor", "room": "CS Lab 2"},
    ],
}

_FEE_RECORDS: dict[str, list[dict[str, Any]]] = {
    "STU-001": [
        {"id": "INV-2026-01", "term": "Term 1 Tuition", "amount": 42000, "due_date": "2026-07-15", "paid_date": "2026-07-10", "status": "Paid"},
        {"id": "INV-2026-02", "term": "Term 2 Tuition & Lab", "amount": 44500, "due_date": "2026-11-15", "paid_date": "2026-11-12", "status": "Paid"},
        {"id": "INV-2026-03", "term": "Annual Exam & Transport", "amount": 12500, "due_date": "2027-01-10", "paid_date": None, "status": "Pending"},
    ],
    "STU-007": [
        {"id": "INV-2026-11", "term": "Term 1 Tuition", "amount": 36000, "due_date": "2026-07-15", "paid_date": "2026-07-10", "status": "Paid"},
        {"id": "INV-2026-12", "term": "Term 2 Tuition", "amount": 36000, "due_date": "2026-11-15", "paid_date": "2026-11-12", "status": "Paid"},
    ],
    "STU-002": [
        {"id": "INV-2026-21", "term": "Term 1 Tuition", "amount": 42000, "due_date": "2026-07-15", "paid_date": "2026-07-14", "status": "Paid"},
        {"id": "INV-2026-22", "term": "Term 2 Tuition & Lab", "amount": 44500, "due_date": "2026-12-28", "paid_date": None, "status": "Pending"},
    ],
}

_ANNOUNCEMENTS: list[dict[str, str]] = [
    {
        "id": "ANN-01",
        "title": "Parent-Teacher Conference Schedule",
        "date": "2026-12-18",
        "category": "Academics",
        "audience": "All Parents",
        "summary": "Individual 15-minute progress review slots open on Dec 20 from 10:00 AM to 01:00 PM in Main Auditorium.",
    },
    {
        "id": "ANN-02",
        "title": "Mid-Term Report Cards Published (View-Only)",
        "date": "2026-12-16",
        "category": "Examinations",
        "audience": "Grades 7 - 12",
        "summary": "Verified term grades and faculty remarks are now visible in the Marks & Grades tab.",
    },
    {
        "id": "ANN-03",
        "title": "Winter Break Notice",
        "date": "2026-12-14",
        "category": "Administration",
        "audience": "School-wide",
        "summary": "Campus remains closed from Dec 24 through Jan 2. Classes resume on Jan 4, 2027.",
    },
]

# Active bearer tokens -> parent email
ACTIVE_PARENT_SESSIONS: dict[str, str] = {}

# Audit trail of blocked mutation attempts per parent ID
BLOCKED_WRITE_ATTEMPTS: dict[str, list[dict[str, str]]] = {}


def authenticate_parent(email: str, password: str) -> dict[str, Any] | None:
    """Validate parent credentials and return a copy of the parent record."""
    parent = _PARENTS_DB.get(email.strip().lower())
    if not parent or parent["password_hash"] != hash_password(password):
        return None
    return copy.deepcopy(parent)


def get_parent_by_email(email: str) -> dict[str, Any] | None:
    """Fetch a parent record by email."""
    parent = _PARENTS_DB.get(email)
    return copy.deepcopy(parent) if parent else None


def get_linked_children(parent: dict[str, Any]) -> list[dict[str, Any]]:
    """Return read-only profiles for all students linked to this parent."""
    children = [
        _STUDENTS_DB[cid]
        for cid in parent.get("child_ids", [])
        if cid in _STUDENTS_DB
    ]
    return copy.deepcopy(children)


def get_linked_child(parent: dict[str, Any], student_id: str) -> dict[str, Any] | None:
    """Return a child profile only if linked to the authenticated parent."""
    if student_id not in parent.get("child_ids", []):
        return None
    student = _STUDENTS_DB.get(student_id)
    return copy.deepcopy(student) if student else None


def compute_attendance_summary(records: list[dict[str, str]]) -> dict[str, Any]:
    """Calculate present/absent/late counts and attendance percentage."""
    total = len(records)
    present = sum(1 for r in records if r["status"] == "Present")
    late = sum(1 for r in records if r["status"] == "Late")
    absent = sum(1 for r in records if r["status"] == "Absent")
    percentage = round(((present + late) / total) * 100, 1) if total else 0.0
    return {
        "total_records": total,
        "present_count": present,
        "late_count": late,
        "absent_count": absent,
        "attendance_percentage": percentage,
    }


def compute_marks_summary(records: list[dict[str, Any]]) -> dict[str, Any]:
    """Calculate overall percentage across assessments."""
    total_obtained = sum(r["score"] for r in records)
    total_max = sum(r["max_score"] for r in records)
    average_percentage = round((total_obtained / total_max) * 100, 1) if total_max else 0.0
    return {
        "assessments_count": len(records),
        "total_obtained": total_obtained,
        "total_max": total_max,
        "average_percentage": average_percentage,
    }


def get_child_attendance(
    student_id: str,
    month: str | None = None,
    subject: str | None = None,
) -> dict[str, Any]:
    """Return read-only attendance summary and optionally filtered records."""
    all_records = _ATTENDANCE_RECORDS.get(student_id, [])
    filtered = [
        r
        for r in all_records
        if (not month or month == "ALL" or r["month"].lower() == month.lower())
        and (not subject or subject == "ALL" or r["subject"].lower() == subject.lower())
    ]
    return {
        "summary": compute_attendance_summary(all_records),
        "filtered_summary": compute_attendance_summary(filtered),
        "records": copy.deepcopy(filtered),
        "available_months": sorted({r["month"] for r in all_records}),
        "available_subjects": sorted({r["subject"] for r in all_records}),
    }


def get_child_marks(student_id: str, term: str | None = None) -> dict[str, Any]:
    """Return read-only marks summary and optionally term-filtered records."""
    all_records = _MARKS_RECORDS.get(student_id, [])
    filtered = [
        r
        for r in all_records
        if not term or term == "ALL" or r["term"].lower() == term.lower()
    ]
    enriched = [
        {
            **r,
            "percentage": round((r["score"] / r["max_score"]) * 100, 1) if r["max_score"] else 0.0,
        }
        for r in filtered
    ]
    return {
        "summary": compute_marks_summary(all_records),
        "records": copy.deepcopy(enriched),
        "available_terms": sorted({r["term"] for r in all_records}),
    }


def get_child_timetable(class_id: str) -> list[dict[str, str]]:
    """Return read-only weekly timetable for the child's class."""
    return copy.deepcopy(_TIMETABLE_BY_CLASS.get(class_id, []))


def get_child_fees(student_id: str) -> dict[str, Any]:
    """Return read-only fee invoices and balance summary."""
    invoices = _FEE_RECORDS.get(student_id, [])
    total_billed = sum(inv["amount"] for inv in invoices)
    total_paid = sum(inv["amount"] for inv in invoices if inv["status"] == "Paid")
    pending_balance = total_billed - total_paid
    return {
        "summary": {
            "total_billed": total_billed,
            "total_paid": total_paid,
            "pending_balance": pending_balance,
            "currency": "INR",
        },
        "invoices": copy.deepcopy(invoices),
    }


def get_announcements() -> list[dict[str, str]]:
    """Return read-only school and class announcements."""
    return copy.deepcopy(_ANNOUNCEMENTS)


def record_blocked_write_attempt(parent_id: str, method: str, path: str, reason: str) -> dict[str, str]:
    """Log a blocked write attempt for parent view-only security auditing."""
    entry = {
        "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "method": method,
        "path": path,
        "status": "403 Forbidden",
        "reason": reason,
    }
    history = BLOCKED_WRITE_ATTEMPTS.setdefault(parent_id, [])
    history.insert(0, entry)
    del history[25:]
    return copy.deepcopy(entry)


def get_blocked_write_attempts(parent_id: str) -> list[dict[str, str]]:
    """Return recent blocked write attempts for the given parent."""
    return copy.deepcopy(BLOCKED_WRITE_ATTEMPTS.get(parent_id, []))
