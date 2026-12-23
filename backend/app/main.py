from __future__ import annotations

import os
from fastapi import Depends, FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware

from .auth import (
    SESSION_COOKIE_NAME,
    create_session_token,
    get_optional_session,
    require_session,
)
from .models import FacultyMarkActionRequest, LoginRequest, NotificationPatchRequest, SessionUser
from .pdf_generator import generate_internal_report_pdf, generate_semester_report_pdf
from .store import (
    authenticate_user,
    get_authorized_wards,
    get_institution_config,
    get_notifications_for_session,
    get_ward_by_id,
    get_ward_internal_marks,
    get_ward_progress,
    get_ward_semester_results,
    mark_all_notifications_read,
    mark_notification_read,
    publish_or_update_internal_mark,
    publish_or_update_semester_result,
    reset_portal_state,
)

app = FastAPI(
    title="Proxima Class ERP — Parents Portal API",
    version="1.0.0",
    description="FastAPI backend for Marks and Academic Performance monitoring.",
)

allowed_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
if extra_origin := os.environ.get("FRONTEND_ORIGIN"):
    allowed_origins.append(extra_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "parents-portal-fastapi"}


@app.post("/api/auth/login")
def login(payload: LoginRequest, response: Response):
    identifier = payload.identifier.strip()
    if not identifier or not payload.password:
        raise HTTPException(status_code=400, detail="Username/email and password are required.")

    user = authenticate_user(identifier, payload.password)
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid username/email or password.")

    token = create_session_token(user)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=os.environ.get("NODE_ENV") == "production",
        path="/",
        max_age=60 * 60 * 24 * 7,
    )
    return {
        "user": user,
        "wards": get_authorized_wards(user),
        "config": get_institution_config(),
    }


@app.post("/api/auth/logout")
def logout(response: Response):
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return {"ok": True}


@app.get("/api/auth/session")
def get_session(session: SessionUser | None = Depends(get_optional_session)):
    if session is None:
        return {"authenticated": False}
    wards = get_authorized_wards(session)
    notif_data = get_notifications_for_session(session)
    return {
        "authenticated": True,
        "user": session,
        "wards": wards,
        "unreadCount": notif_data["unreadCount"],
        "config": get_institution_config(),
    }


@app.get("/api/wards/{ward_id}/overview")
def ward_overview(ward_id: str, session: SessionUser = Depends(require_session)):
    progress = get_ward_progress(session, ward_id)
    results_data = get_ward_semester_results(session, ward_id)
    internals_data = get_ward_internal_marks(session, ward_id, progress.ward.currentSemester)
    notif_data = get_notifications_for_session(session, ward_id)
    results = results_data["results"]
    return {
        "ward": progress.ward,
        "progress": progress,
        "latestResult": results[0] if results else None,
        "allResults": results,
        "recentInternals": internals_data["entries"][:10],  # type: ignore[index]
        "comparison": internals_data["comparison"],
        "notifications": notif_data["notifications"][:6],  # type: ignore[index]
        "unreadCount": notif_data["unreadCount"],
        "announcements": notif_data["announcements"],
        "config": get_institution_config(),
    }


@app.get("/api/wards/{ward_id}/internals")
def ward_internals(
    ward_id: str,
    semester: int | None = Query(default=None),
    session: SessionUser = Depends(require_session),
):
    ward = get_ward_by_id(session, ward_id)
    data = get_ward_internal_marks(session, ward_id, semester)
    return {"ward": ward, **data}


@app.get("/api/wards/{ward_id}/results")
def ward_results(
    ward_id: str,
    semester: int | None = Query(default=None),
    session: SessionUser = Depends(require_session),
):
    ward = get_ward_by_id(session, ward_id)
    data = get_ward_semester_results(session, ward_id, semester)
    return {"ward": ward, **data, "config": get_institution_config()}


@app.get("/api/wards/{ward_id}/reports/pdf")
def download_ward_pdf(
    ward_id: str,
    report_type: str = Query(default="semester"),
    semester: int | None = Query(default=None),
    session: SessionUser = Depends(require_session),
):
    ward = get_ward_by_id(session, ward_id)
    cfg = get_institution_config()

    if report_type == "internal":
        data = get_ward_internal_marks(session, ward_id, semester)
        entries = data["entries"]
        if not entries:
            raise HTTPException(status_code=404, detail="No internal assessment marks found for report.")
        sem_label = f"Semester {semester}" if semester is not None else "All Semesters"
        pdf_bytes = generate_internal_report_pdf(
            cfg.institutionName,
            ward,
            session.name,
            sem_label,
            entries,  # type: ignore[arg-type]
        )
        filename = f"{ward.usn}_Internal_Marks_Report.pdf"
    else:
        data = get_ward_semester_results(session, ward_id, semester)
        results = data["results"]
        if not results:
            raise HTTPException(status_code=404, detail="No published semester results found for report.")
        selected_result = results[0]  # type: ignore[index]
        pdf_bytes = generate_semester_report_pdf(
            cfg.institutionName,
            ward,
            session.name,
            selected_result,
        )
        filename = f"{ward.usn}_Semester_{selected_result.semester}_Report.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/notifications")
def list_notifications(
    wardId: str | None = Query(default=None),
    session: SessionUser = Depends(require_session),
):
    return get_notifications_for_session(session, wardId)


@app.patch("/api/notifications")
def update_notifications(
    payload: NotificationPatchRequest,
    session: SessionUser = Depends(require_session),
):
    if payload.markAll:
        mark_all_notifications_read(session, payload.wardId)
    elif payload.notificationId:
        mark_notification_read(session, payload.notificationId)
    else:
        raise HTTPException(status_code=400, detail="Invalid notification update payload.")
    return get_notifications_for_session(session, payload.wardId)


@app.post("/api/faculty/marks")
def faculty_marks_action(
    payload: FacultyMarkActionRequest,
    session: SessionUser = Depends(require_session),
):
    if payload.action == "reset":
        if session.role != "faculty":
            raise HTTPException(status_code=403, detail="Only faculty/admin can reset demo data.")
        reset_portal_state()
        return {"ok": True, "message": "Demo portal data reset to defaults."}
    if payload.action == "internal":
        return publish_or_update_internal_mark(session, payload)
    if payload.action == "result":
        return publish_or_update_semester_result(session, payload)
    raise HTTPException(status_code=400, detail="Unsupported action.")
