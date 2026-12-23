"""Read-only Notes endpoints consumed by the student dashboard.

Design rules (see the feature spec):
* Authentication is mandatory on every route.
* Only GET routes exist here — create / edit / delete / upload requests
  against this router are rejected by FastAPI with 405 before any handler
  runs, so a student can never mutate anything through this surface.
* Visibility is enforced in the service layer: approved notes only, scoped
  to the student's own class/course (department + semester).
"""

import mimetypes
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from fastapi.responses import FileResponse

from app.schemas.notes import NoteOut, UserInfo
from app.services import notes_service

router = APIRouter(prefix="/student-notes", tags=["Student Notes (read-only)"])


def get_read_user(
    authorization: Optional[str] = Header(default=None),
    access_token: Optional[str] = Query(default=None),
) -> UserInfo:
    """Accepts `Authorization: Bearer …` or `?access_token=…`.

    The query form exists so `<iframe>`/`<a>` file viewers (which cannot set
    request headers) can still authenticate.
    """
    token: Optional[str] = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1].strip()
    elif access_token:
        token = access_token.strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
        )
    return notes_service.verify_token(token)


@router.get("", response_model=list[NoteOut])
async def list_authorized_notes(
    search: Optional[str] = Query(default=None, max_length=200),
    subject: Optional[str] = Query(default=None, max_length=120),
    user: UserInfo = Depends(get_read_user),
) -> list[NoteOut]:
    """Approved notes belonging to the student's class/course."""
    return notes_service.list_student_notes(user=user, search=search, subject=subject)


@router.get("/subjects", response_model=list[str])
async def list_available_subjects(user: UserInfo = Depends(get_read_user)) -> list[str]:
    """Subjects the signed-in student actually has notes for."""
    return notes_service.list_student_subjects(user)


@router.get("/{note_id}", response_model=NoteOut)
async def get_note(note_id: int, user: UserInfo = Depends(get_read_user)) -> NoteOut:
    return notes_service.get_student_note(note_id, user)


@router.get("/{note_id}/view")
async def view_note_inline(note_id: int, user: UserInfo = Depends(get_read_user)) -> FileResponse:
    """Inline preview (used by the in-page PDF viewer)."""
    file_path, file_name = notes_service.get_student_note_file(note_id, user)
    media_type, _ = mimetypes.guess_type(file_name)
    return FileResponse(
        path=file_path,
        media_type=media_type or "application/octet-stream",
        headers={"Content-Disposition": f'inline; filename="{file_name}"'},
    )


@router.get("/{note_id}/download")
async def download_note(note_id: int, user: UserInfo = Depends(get_read_user)) -> FileResponse:
    file_path, file_name = notes_service.get_student_note_file(note_id, user)
    media_type, _ = mimetypes.guess_type(file_name)
    return FileResponse(
        path=file_path,
        filename=file_name,
        media_type=media_type or "application/octet-stream",
    )
