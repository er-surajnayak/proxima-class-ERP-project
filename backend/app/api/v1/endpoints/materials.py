from __future__ import annotations

import json
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.api.deps import require_teacher, require_teacher_or_student
from app.core.config import settings

router = APIRouter(prefix="/materials", tags=["materials"])

BASE_DIR = Path(__file__).resolve().parents[4]
UPLOAD_DIR = BASE_DIR / "uploads" / "materials"
DATA_FILE = BASE_DIR / "data" / "materials.json"


class MaterialOut(BaseModel):
    id: str
    title: str
    description: str
    class_name: str
    subject: str
    chapter: str
    date: str
    file_name: str
    file_ext: str
    file_size: int
    content_type: str
    is_published: bool
    teacher_id: str
    created_at: str
    updated_at: str


class VisibilityUpdate(BaseModel):
    is_published: bool


def _ensure_storage() -> None:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    if not DATA_FILE.exists():
        DATA_FILE.write_text("[]", encoding="utf-8")


def _load_materials() -> list[dict]:
    _ensure_storage()
    try:
        return json.loads(DATA_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []


def _save_materials(items: list[dict]) -> None:
    _ensure_storage()
    DATA_FILE.write_text(json.dumps(items, indent=2), encoding="utf-8")


async def _validate_and_save_file(upload: UploadFile) -> tuple[str, str, int, str, str]:
    filename = Path(upload.filename or "untitled").name
    ext = Path(filename).suffix.lower()
    if ext not in settings.allowed_material_extensions:
        allowed = ", ".join(settings.allowed_material_extensions)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{ext or 'unknown'}'. Allowed types: {allowed}",
        )

    content = await upload.read()
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File size exceeds the {settings.max_upload_size_mb} MB limit.",
        )

    _ensure_storage()
    stored_name = f"{uuid.uuid4().hex}{ext}"
    (UPLOAD_DIR / stored_name).write_bytes(content)
    return (
        filename,
        ext,
        len(content),
        upload.content_type or "application/octet-stream",
        stored_name,
    )


def _delete_stored_file(stored_name: str | None) -> None:
    if not stored_name:
        return
    target = UPLOAD_DIR / stored_name
    if target.exists() and target.is_file():
        target.unlink()


@router.get("/settings")
async def get_material_settings() -> dict:
    """Return upload validation settings for the frontend."""
    return {
        "max_upload_size_mb": settings.max_upload_size_mb,
        "allowed_extensions": list(settings.allowed_material_extensions),
    }


@router.get("", response_model=list[MaterialOut])
async def list_materials(
    identity: tuple = Depends(require_teacher_or_student),
    role: Literal["teacher", "student"] = Query("teacher"),
    class_name: Optional[str] = Query(None),
    subject: Optional[str] = Query(None),
    chapter: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    sort_by: Literal["date", "subject", "chapter", "title"] = Query("date"),
) -> list[dict]:
    """List materials with teacher/student visibility and FR-08 organization/search."""
    items = _load_materials()

    # Students only ever see published materials, whatever they ask for.
    if identity[0] == "student" or role == "student":
        items = [m for m in items if m.get("is_published")]

    if class_name:
        items = [m for m in items if m.get("class_name", "").lower() == class_name.lower()]
    if subject:
        items = [m for m in items if m.get("subject", "").lower() == subject.lower()]
    if chapter:
        items = [m for m in items if chapter.lower() in m.get("chapter", "").lower()]
    if date_from:
        items = [m for m in items if m.get("date", "") >= date_from]
    if date_to:
        items = [m for m in items if m.get("date", "") <= date_to]
    if q:
        needle = q.strip().lower()
        items = [
            m
            for m in items
            if needle in m.get("title", "").lower()
            or needle in m.get("description", "").lower()
            or needle in m.get("subject", "").lower()
            or needle in m.get("chapter", "").lower()
            or needle in m.get("file_name", "").lower()
        ]

    reverse = sort_by == "date"
    items.sort(key=lambda m: str(m.get(sort_by, "")).lower(), reverse=reverse)
    return items


@router.post("", response_model=MaterialOut, status_code=status.HTTP_201_CREATED)
async def upload_material(
    title: str = Form(...),
    description: str = Form(""),
    class_name: str = Form(...),
    subject: str = Form(...),
    chapter: str = Form("General"),
    material_date: Optional[str] = Form(None),
    is_published: bool = Form(False),
    teacher_id: str = Form("teacher-1"),
    file: UploadFile = File(...),
    teacher: dict = Depends(require_teacher),
) -> dict:
    """FR-05: Upload PDF, PPT, DOC, or image file with metadata and settings validation."""
    file_name, file_ext, file_size, content_type, stored_name = await _validate_and_save_file(file)
    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": uuid.uuid4().hex,
        "title": title.strip(),
        "description": description.strip(),
        "class_name": class_name.strip(),
        "subject": subject.strip(),
        "chapter": chapter.strip() or "General",
        "date": (material_date or date.today().isoformat()).strip(),
        "file_name": file_name,
        "file_ext": file_ext,
        "file_size": file_size,
        "content_type": content_type,
        "stored_name": stored_name,
        "is_published": is_published,
        "teacher_id": teacher_id,
        "created_at": now,
        "updated_at": now,
    }
    items = _load_materials()
    items.append(record)
    _save_materials(items)
    return record


@router.patch("/{material_id}", response_model=MaterialOut)
async def update_material(
    material_id: str,
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    class_name: Optional[str] = Form(None),
    subject: Optional[str] = Form(None),
    chapter: Optional[str] = Form(None),
    material_date: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    teacher: dict = Depends(require_teacher),
) -> dict:
    """FR-06: Edit metadata and/or replace the attached study material file."""
    items = _load_materials()
    idx = next((i for i, m in enumerate(items) if m["id"] == material_id), None)
    if idx is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Material not found.")

    item = items[idx]
    if title is not None:
        item["title"] = title.strip()
    if description is not None:
        item["description"] = description.strip()
    if class_name is not None:
        item["class_name"] = class_name.strip()
    if subject is not None:
        item["subject"] = subject.strip()
    if chapter is not None:
        item["chapter"] = chapter.strip() or "General"
    if material_date is not None:
        item["date"] = material_date.strip()

    if file is not None and file.filename:
        file_name, file_ext, file_size, content_type, stored_name = await _validate_and_save_file(file)
        _delete_stored_file(item.get("stored_name"))
        item["file_name"] = file_name
        item["file_ext"] = file_ext
        item["file_size"] = file_size
        item["content_type"] = content_type
        item["stored_name"] = stored_name

    item["updated_at"] = datetime.now(timezone.utc).isoformat()
    items[idx] = item
    _save_materials(items)
    return item


@router.patch("/{material_id}/visibility", response_model=MaterialOut)
async def set_material_visibility(material_id: str, payload: VisibilityUpdate, teacher: dict = Depends(require_teacher)) -> dict:
    """FR-07: Publish or hide a material."""
    items = _load_materials()
    idx = next((i for i, m in enumerate(items) if m["id"] == material_id), None)
    if idx is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Material not found.")

    items[idx]["is_published"] = payload.is_published
    items[idx]["updated_at"] = datetime.now(timezone.utc).isoformat()
    _save_materials(items)
    return items[idx]


@router.delete("/{material_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_material(material_id: str, teacher: dict = Depends(require_teacher)) -> None:
    """FR-06: Delete a material and its stored file."""
    items = _load_materials()
    idx = next((i for i, m in enumerate(items) if m["id"] == material_id), None)
    if idx is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Material not found.")

    removed = items.pop(idx)
    _delete_stored_file(removed.get("stored_name"))
    _save_materials(items)


@router.get("/{material_id}/download")
async def download_material(
    material_id: str,
    identity: tuple = Depends(require_teacher_or_student),
    role: Literal["teacher", "student"] = Query("teacher"),
) -> FileResponse:
    """Download/preview a material file (hidden materials are blocked for students)."""
    items = _load_materials()
    item = next((m for m in items if m["id"] == material_id), None)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Material not found.")
    if (identity[0] == "student" or role == "student") and not item.get("is_published"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Material is not published.")

    file_path = UPLOAD_DIR / item["stored_name"]
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored file not found.")

    return FileResponse(
        path=file_path,
        filename=item["file_name"],
        media_type=item.get("content_type", "application/octet-stream"),
    )
