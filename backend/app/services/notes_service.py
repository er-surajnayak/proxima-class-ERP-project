import base64
import hashlib
import hmac
import json
import os
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from fastapi import HTTPException, UploadFile, status

from app.db.notes_db import UPLOAD_DIR, get_connection, init_db
from app.schemas.notes import (
    LoginRequest,
    LoginResponse,
    NoteOut,
    NoteUpdate,
    ReportOut,
    UserInfo,
)

ALLOWED_EXTENSIONS = {".pdf", ".ppt", ".pptx", ".doc", ".docx"}
MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024
TOKEN_SECRET = os.getenv("NOTES_AUTH_SECRET", "proxima-erp-notes-secret-2026").encode("utf-8")
TOKEN_TTL_SECONDS = 60 * 60 * 24

DEMO_USERS: dict[tuple[str, str], dict[str, Any]] = {
    ("ramyashree@college.edu", "student"): {
        "id": "stu-ramya",
        "name": "Ramyashree S",
        "email": "ramyashree@college.edu",
        "password": "student123",
        "role": "student",
        "department": "CSE",
        "semester": 3,
    },
    ("aarav@college.edu", "student"): {
        "id": "stu-aarav",
        "name": "Aarav Patel",
        "email": "aarav@college.edu",
        "password": "student123",
        "role": "student",
        "department": "CSE",
        "semester": 4,
    },
    ("admin@college.edu", "admin"): {
        "id": "adm-001",
        "name": "ERP Admin",
        "email": "admin@college.edu",
        "password": "admin123",
        "role": "admin",
        "department": "ADMIN",
    },
}


def ensure_ready() -> None:
    init_db()


def _sign_token(payload: dict) -> str:
    data = base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8")).decode("utf-8")
    sig = hmac.new(TOKEN_SECRET, data.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{data}.{sig}"


def verify_token(token: str) -> UserInfo:
    try:
        data, sig = token.split(".", 1)
        expected_sig = hmac.new(TOKEN_SECRET, data.encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            raise ValueError("Invalid signature")
        payload = json.loads(base64.urlsafe_b64decode(data.encode("utf-8")).decode("utf-8"))
        if payload.get("exp", 0) < time.time():
            raise ValueError("Token expired")
        # Re-read the canonical class/course from the directory so tokens
        # issued before a user's semester existed still scope correctly.
        record = DEMO_USERS.get((str(payload.get("email", "")).lower(), payload.get("role", "")))
        return UserInfo(
            id=payload["id"],
            name=payload["name"],
            email=payload["email"],
            role=payload["role"],
            department=(record or {}).get("department") or payload.get("department", "CSE"),
            semester=(record or {}).get("semester") or payload.get("semester"),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please log in again.",
        ) from exc


def authenticate_user(req: LoginRequest) -> LoginResponse:
    email_norm = req.email.strip().lower()
    record = DEMO_USERS.get((email_norm, req.role))
    if not record or record["password"] != req.password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials. Use the demo credentials shown on the login modal.",
        )
    user = UserInfo(
        id=record["id"],
        name=record["name"],
        email=record["email"],
        role=req.role,
        department=record["department"],
        semester=record.get("semester"),
    )
    token = _sign_token(
        {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "department": user.department,
            "semester": user.semester,
            "exp": int(time.time()) + TOKEN_TTL_SECONDS,
        }
    )
    return LoginResponse(access_token=token, user=user)


def _enrich_note(conn, row, current_user_id: Optional[str]) -> NoteOut:
    note_id = row["id"]
    likes_count = conn.execute(
        "SELECT COUNT(*) FROM note_likes WHERE note_id = ?", (note_id,)
    ).fetchone()[0]
    rating_row = conn.execute(
        "SELECT COALESCE(AVG(rating), 0) AS avg_r, COUNT(*) AS cnt FROM note_ratings WHERE note_id = ?",
        (note_id,),
    ).fetchone()
    reports_count = conn.execute(
        "SELECT COUNT(*) FROM note_reports WHERE note_id = ?", (note_id,)
    ).fetchone()[0]

    is_bookmarked = False
    is_liked = False
    user_rating = None
    if current_user_id:
        is_bookmarked = (
            conn.execute(
                "SELECT 1 FROM note_bookmarks WHERE user_id = ? AND note_id = ?",
                (current_user_id, note_id),
            ).fetchone()
            is not None
        )
        is_liked = (
            conn.execute(
                "SELECT 1 FROM note_likes WHERE user_id = ? AND note_id = ?",
                (current_user_id, note_id),
            ).fetchone()
            is not None
        )
        ur = conn.execute(
            "SELECT rating FROM note_ratings WHERE user_id = ? AND note_id = ?",
            (current_user_id, note_id),
        ).fetchone()
        if ur:
            user_rating = ur["rating"]

    return NoteOut(
        id=row["id"],
        topic_name=row["topic_name"],
        subject=row["subject"],
        semester=row["semester"],
        department=row["department"],
        description=row["description"],
        file_name=row["file_name"],
        file_ext=row["file_ext"],
        file_size=row["file_size"],
        uploader_id=row["uploader_id"],
        uploader_name=row["uploader_name"],
        upload_date=row["upload_date"],
        status=row["status"],
        likes_count=likes_count,
        avg_rating=round(float(rating_row["avg_r"]), 1),
        ratings_count=rating_row["cnt"],
        is_bookmarked=is_bookmarked,
        is_liked=is_liked,
        user_rating=user_rating,
        reports_count=reports_count,
    )


def list_notes(
    *,
    current_user: Optional[UserInfo],
    search: Optional[str] = None,
    subject: Optional[str] = None,
    semester: Optional[int] = None,
    department: Optional[str] = None,
    bookmarked_only: bool = False,
    my_uploads_only: bool = False,
    status_filter: Optional[str] = None,
) -> list[NoteOut]:
    ensure_ready()
    conn = get_connection()
    try:
        query = "SELECT n.* FROM notes n WHERE 1=1"
        params: list = []

        if current_user and current_user.role == "admin":
            if status_filter and status_filter != "all":
                query += " AND n.status = ?"
                params.append(status_filter)
        elif my_uploads_only and current_user:
            query += " AND n.uploader_id = ?"
            params.append(current_user.id)
        else:
            query += " AND n.status = 'approved'"

        if subject and subject.strip() and subject != "All":
            query += " AND LOWER(n.subject) = LOWER(?)"
            params.append(subject.strip())

        if semester is not None:
            query += " AND n.semester = ?"
            params.append(semester)

        if department and department.strip() and department != "All":
            query += " AND LOWER(n.department) = LOWER(?)"
            params.append(department.strip())

        if search and search.strip():
            term = f"%{search.strip()}%"
            query += " AND (n.topic_name LIKE ? OR n.subject LIKE ? OR n.description LIKE ?)"
            params.extend([term, term, term])

        if bookmarked_only and current_user:
            query += " AND EXISTS (SELECT 1 FROM note_bookmarks b WHERE b.note_id = n.id AND b.user_id = ?)"
            params.append(current_user.id)

        query += " ORDER BY n.upload_date DESC, n.id DESC"
        rows = conn.execute(query, params).fetchall()
        uid = current_user.id if current_user else None
        return [_enrich_note(conn, r, uid) for r in rows]
    finally:
        conn.close()


async def create_note(
    *,
    topic_name: str,
    subject: str,
    semester: int,
    department: str,
    description: str,
    file: UploadFile,
    user: UserInfo,
) -> NoteOut:
    ensure_ready()
    original_name = Path(file.filename or "untitled").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: PDF, PPT, PPTX, DOC, DOCX.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="File size exceeds 25 MB limit.")

    stored_name = f"{uuid.uuid4().hex}{ext}"
    (UPLOAD_DIR / stored_name).write_bytes(content)
    upload_date = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    initial_status = "approved" if user.role == "admin" else "pending"

    conn = get_connection()
    try:
        cur = conn.execute(
            """
            INSERT INTO notes (
                topic_name, subject, semester, department, description,
                file_name, stored_name, file_ext, file_size,
                uploader_id, uploader_name, upload_date, status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                topic_name.strip(),
                subject.strip(),
                semester,
                department.strip(),
                description.strip(),
                original_name,
                stored_name,
                ext,
                len(content),
                user.id,
                user.name,
                upload_date,
                initial_status,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (cur.lastrowid,)).fetchone()
        return _enrich_note(conn, row, user.id)
    finally:
        conn.close()


def update_note(note_id: int, payload: NoteUpdate, user: UserInfo) -> NoteOut:
    ensure_ready()
    conn = get_connection()
    try:
        existing = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Note not found.")
        if user.role != "admin" and existing["uploader_id"] != user.id:
            raise HTTPException(
                status_code=403,
                detail="You can only edit your own uploaded notes.",
            )

        conn.execute(
            """
            UPDATE notes
            SET topic_name = ?, subject = ?, semester = ?, department = ?, description = ?
            WHERE id = ?
            """,
            (
                payload.topic_name.strip() if payload.topic_name is not None else existing["topic_name"],
                payload.subject.strip() if payload.subject is not None else existing["subject"],
                payload.semester if payload.semester is not None else existing["semester"],
                payload.department.strip() if payload.department is not None else existing["department"],
                payload.description.strip() if payload.description is not None else existing["description"],
                note_id,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        return _enrich_note(conn, row, user.id)
    finally:
        conn.close()


def delete_note(note_id: int, user: UserInfo) -> None:
    ensure_ready()
    conn = get_connection()
    try:
        existing = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Note not found.")
        if user.role != "admin" and existing["uploader_id"] != user.id:
            raise HTTPException(
                status_code=403,
                detail="You can only delete your own uploaded notes.",
            )

        file_path = UPLOAD_DIR / existing["stored_name"]
        if file_path.exists():
            file_path.unlink()

        conn.execute("DELETE FROM notes WHERE id = ?", (note_id,))
        conn.execute("DELETE FROM note_bookmarks WHERE note_id = ?", (note_id,))
        conn.execute("DELETE FROM note_likes WHERE note_id = ?", (note_id,))
        conn.execute("DELETE FROM note_ratings WHERE note_id = ?", (note_id,))
        conn.execute("DELETE FROM note_reports WHERE note_id = ?", (note_id,))
        conn.commit()
    finally:
        conn.close()


def toggle_bookmark(note_id: int, user: UserInfo) -> NoteOut:
    ensure_ready()
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Note not found.")
        exists = conn.execute(
            "SELECT 1 FROM note_bookmarks WHERE user_id = ? AND note_id = ?",
            (user.id, note_id),
        ).fetchone()
        if exists:
            conn.execute(
                "DELETE FROM note_bookmarks WHERE user_id = ? AND note_id = ?",
                (user.id, note_id),
            )
        else:
            conn.execute(
                "INSERT INTO note_bookmarks (user_id, note_id) VALUES (?, ?)",
                (user.id, note_id),
            )
        conn.commit()
        return _enrich_note(conn, row, user.id)
    finally:
        conn.close()


def toggle_like(note_id: int, user: UserInfo) -> NoteOut:
    ensure_ready()
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Note not found.")
        exists = conn.execute(
            "SELECT 1 FROM note_likes WHERE user_id = ? AND note_id = ?",
            (user.id, note_id),
        ).fetchone()
        if exists:
            conn.execute(
                "DELETE FROM note_likes WHERE user_id = ? AND note_id = ?",
                (user.id, note_id),
            )
        else:
            conn.execute(
                "INSERT INTO note_likes (user_id, note_id) VALUES (?, ?)",
                (user.id, note_id),
            )
        conn.commit()
        return _enrich_note(conn, row, user.id)
    finally:
        conn.close()


def rate_note(note_id: int, rating: int, user: UserInfo) -> NoteOut:
    ensure_ready()
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Note not found.")
        conn.execute(
            """
            INSERT INTO note_ratings (user_id, note_id, rating)
            VALUES (?, ?, ?)
            ON CONFLICT(user_id, note_id) DO UPDATE SET rating = excluded.rating
            """,
            (user.id, note_id, rating),
        )
        conn.commit()
        return _enrich_note(conn, row, user.id)
    finally:
        conn.close()


def report_note(note_id: int, reason: str, user: UserInfo) -> NoteOut:
    ensure_ready()
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Note not found.")
        created_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(
            """
            INSERT INTO note_reports (note_id, user_id, reporter_name, reason, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (note_id, user.id, user.name, reason.strip(), created_at),
        )
        conn.commit()
        return _enrich_note(conn, row, user.id)
    finally:
        conn.close()


def list_reports() -> list[ReportOut]:
    ensure_ready()
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT r.id, r.note_id, n.topic_name, n.subject, r.reporter_name, r.reason, r.created_at
            FROM note_reports r
            JOIN notes n ON n.id = r.note_id
            ORDER BY r.created_at DESC
            """
        ).fetchall()
        return [
            ReportOut(
                id=r["id"],
                note_id=r["note_id"],
                topic_name=r["topic_name"],
                subject=r["subject"],
                reporter_name=r["reporter_name"],
                reason=r["reason"],
                created_at=r["created_at"],
            )
            for r in rows
        ]
    finally:
        conn.close()


def approve_or_reject_note(note_id: int, new_status: str, admin: UserInfo) -> NoteOut:
    ensure_ready()
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Note not found.")
        conn.execute("UPDATE notes SET status = ? WHERE id = ?", (new_status, note_id))
        conn.commit()
        updated = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        return _enrich_note(conn, updated, admin.id)
    finally:
        conn.close()


def get_note_file(note_id: int) -> tuple[Path, str]:
    ensure_ready()
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Note not found.")
        file_path = UPLOAD_DIR / row["stored_name"]
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="File not found on server.")
        return file_path, row["file_name"]
    finally:
        conn.close()


# ────────────────────────────────────────────────────────────────
# Student read-only access (student dashboard → Notes)
#
# Every helper below is scoped on the SERVER so a student only ever
# receives approved notes belonging to their own class/course.
# There are intentionally no create/update/delete helpers here.
# ────────────────────────────────────────────────────────────────


def _student_scope_clause(user: UserInfo) -> tuple[str, list]:
    """Approved-only + class/course scoping shared by all student reads."""
    if user.role == "admin":
        # Staff reviewing the student view are not bound to a class.
        return "", []
    if not user.department:
        raise HTTPException(status_code=403, detail="No class/course assigned to this account.")
    clause = " AND LOWER(n.department) = LOWER(?)"
    params: list = [user.department]
    if user.semester is not None:
        clause += " AND n.semester = ?"
        params.append(user.semester)
    return clause, params


def _scoped_note_row(conn, note_id: int, user: UserInfo):
    scope_sql, scope_params = _student_scope_clause(user)
    row = conn.execute(
        "SELECT n.* FROM notes n WHERE n.id = ? AND n.status = 'approved'" + scope_sql,
        [note_id, *scope_params],
    ).fetchone()
    if not row:
        # Out-of-scope and missing notes are indistinguishable on purpose.
        raise HTTPException(status_code=404, detail="Note not found.")
    return row


def list_student_notes(
    *,
    user: UserInfo,
    search: Optional[str] = None,
    subject: Optional[str] = None,
) -> list[NoteOut]:
    ensure_ready()
    conn = get_connection()
    try:
        scope_sql, scope_params = _student_scope_clause(user)
        query = "SELECT n.* FROM notes n WHERE n.status = 'approved'" + scope_sql
        params: list = list(scope_params)

        if subject and subject.strip() and subject != "All":
            query += " AND LOWER(n.subject) = LOWER(?)"
            params.append(subject.strip())

        if search and search.strip():
            term = f"%{search.strip()}%"
            query += " AND (n.topic_name LIKE ? OR n.subject LIKE ? OR n.description LIKE ? OR n.uploader_name LIKE ?)"
            params.extend([term, term, term, term])

        query += " ORDER BY n.subject ASC, n.upload_date DESC, n.id DESC"
        rows = conn.execute(query, params).fetchall()
        return [_enrich_note(conn, r, user.id) for r in rows]
    finally:
        conn.close()


def list_student_subjects(user: UserInfo) -> list[str]:
    """Distinct subjects available to this student, for the filter dropdown."""
    ensure_ready()
    conn = get_connection()
    try:
        scope_sql, scope_params = _student_scope_clause(user)
        rows = conn.execute(
            "SELECT DISTINCT n.subject FROM notes n WHERE n.status = 'approved'"
            + scope_sql
            + " ORDER BY n.subject ASC",
            scope_params,
        ).fetchall()
        return [r["subject"] for r in rows]
    finally:
        conn.close()


def get_student_note(note_id: int, user: UserInfo) -> NoteOut:
    ensure_ready()
    conn = get_connection()
    try:
        row = _scoped_note_row(conn, note_id, user)
        return _enrich_note(conn, row, user.id)
    finally:
        conn.close()


def get_student_note_file(note_id: int, user: UserInfo) -> tuple[Path, str]:
    ensure_ready()
    conn = get_connection()
    try:
        row = _scoped_note_row(conn, note_id, user)
        file_path = UPLOAD_DIR / row["stored_name"]
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="File not found on server.")
        return file_path, row["file_name"]
    finally:
        conn.close()
