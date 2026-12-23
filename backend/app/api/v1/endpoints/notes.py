import mimetypes
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse

from app.schemas.notes import (
    ApprovalRequest,
    LoginRequest,
    LoginResponse,
    NoteOut,
    NoteUpdate,
    RateRequest,
    ReportOut,
    ReportRequest,
    UserInfo,
)
from app.services import notes_service

router = APIRouter(prefix="/notes", tags=["Student Notes"])


def get_optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[UserInfo]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    return notes_service.verify_token(token)


def get_current_user(authorization: Optional[str] = Header(default=None)) -> UserInfo:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
        )
    token = authorization.split(" ", 1)[1].strip()
    return notes_service.verify_token(token)


def require_admin(user: UserInfo = Depends(get_current_user)) -> UserInfo:
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    return user


@router.post("/auth/login", response_model=LoginResponse)
async def login(payload: LoginRequest) -> LoginResponse:
    return notes_service.authenticate_user(payload)


@router.get("", response_model=list[NoteOut])
async def list_notes(
    search: Optional[str] = Query(default=None),
    subject: Optional[str] = Query(default=None),
    semester: Optional[int] = Query(default=None, ge=1, le=8),
    department: Optional[str] = Query(default=None),
    bookmarked_only: bool = Query(default=False),
    my_uploads_only: bool = Query(default=False),
    status_filter: Optional[str] = Query(default=None),
    current_user: Optional[UserInfo] = Depends(get_optional_user),
) -> list[NoteOut]:
    return notes_service.list_notes(
        current_user=current_user,
        search=search,
        subject=subject,
        semester=semester,
        department=department,
        bookmarked_only=bookmarked_only,
        my_uploads_only=my_uploads_only,
        status_filter=status_filter,
    )


@router.post("", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
async def upload_note(
    topic_name: str = Form(...),
    subject: str = Form(...),
    semester: int = Form(...),
    department: str = Form(...),
    description: str = Form(...),
    file: UploadFile = File(...),
    user: UserInfo = Depends(get_current_user),
) -> NoteOut:
    return await notes_service.create_note(
        topic_name=topic_name,
        subject=subject,
        semester=semester,
        department=department,
        description=description,
        file=file,
        user=user,
    )


@router.patch("/{note_id}", response_model=NoteOut)
async def edit_note(
    note_id: int,
    payload: NoteUpdate,
    user: UserInfo = Depends(get_current_user),
) -> NoteOut:
    return notes_service.update_note(note_id, payload, user)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_note(
    note_id: int,
    user: UserInfo = Depends(get_current_user),
) -> None:
    notes_service.delete_note(note_id, user)


@router.post("/{note_id}/bookmark", response_model=NoteOut)
async def toggle_bookmark(
    note_id: int,
    user: UserInfo = Depends(get_current_user),
) -> NoteOut:
    return notes_service.toggle_bookmark(note_id, user)


@router.post("/{note_id}/like", response_model=NoteOut)
async def toggle_like(
    note_id: int,
    user: UserInfo = Depends(get_current_user),
) -> NoteOut:
    return notes_service.toggle_like(note_id, user)


@router.post("/{note_id}/rate", response_model=NoteOut)
async def rate_note(
    note_id: int,
    payload: RateRequest,
    user: UserInfo = Depends(get_current_user),
) -> NoteOut:
    return notes_service.rate_note(note_id, payload.rating, user)


@router.post("/{note_id}/report", response_model=NoteOut)
async def report_note(
    note_id: int,
    payload: ReportRequest,
    user: UserInfo = Depends(get_current_user),
) -> NoteOut:
    return notes_service.report_note(note_id, payload.reason, user)


@router.get("/admin/reports", response_model=list[ReportOut])
async def get_reports(_admin: UserInfo = Depends(require_admin)) -> list[ReportOut]:
    return notes_service.list_reports()


@router.patch("/{note_id}/approval", response_model=NoteOut)
async def approve_or_reject(
    note_id: int,
    payload: ApprovalRequest,
    admin: UserInfo = Depends(require_admin),
) -> NoteOut:
    return notes_service.approve_or_reject_note(note_id, payload.status, admin)


@router.get("/{note_id}/download")
async def download_note(note_id: int) -> FileResponse:
    file_path, file_name = notes_service.get_note_file(note_id)
    media_type, _ = mimetypes.guess_type(file_name)
    return FileResponse(
        path=file_path,
        filename=file_name,
        media_type=media_type or "application/octet-stream",
    )


@router.get("/{note_id}/view")
async def view_note(note_id: int) -> FileResponse:
    file_path, file_name = notes_service.get_note_file(note_id)
    media_type, _ = mimetypes.guess_type(file_name)
    return FileResponse(
        path=file_path,
        media_type=media_type or "application/octet-stream",
        headers={"Content-Disposition": f'inline; filename="{file_name}"'},
    )
