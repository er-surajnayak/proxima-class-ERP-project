from typing import Literal, Optional
from pydantic import BaseModel, Field

RoleType = Literal["student", "admin"]
NoteStatus = Literal["pending", "approved", "rejected"]


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=3, max_length=120)
    role: RoleType


class UserInfo(BaseModel):
    id: str
    name: str
    email: str
    role: RoleType
    department: str = "CSE"
    # Class/course scoping for the read-only student view. Staff accounts have none.
    semester: Optional[int] = Field(default=None, ge=1, le=8)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserInfo


class NoteOut(BaseModel):
    id: int
    topic_name: str
    subject: str
    semester: int
    department: str
    description: str
    file_name: str
    file_ext: str
    file_size: int
    uploader_id: str
    uploader_name: str
    upload_date: str
    status: NoteStatus
    likes_count: int = 0
    avg_rating: float = 0.0
    ratings_count: int = 0
    is_bookmarked: bool = False
    is_liked: bool = False
    user_rating: Optional[int] = None
    reports_count: int = 0


class NoteUpdate(BaseModel):
    topic_name: Optional[str] = Field(None, min_length=2, max_length=200)
    subject: Optional[str] = Field(None, min_length=2, max_length=120)
    semester: Optional[int] = Field(None, ge=1, le=8)
    department: Optional[str] = Field(None, min_length=2, max_length=60)
    description: Optional[str] = Field(None, max_length=1000)


class RateRequest(BaseModel):
    rating: int = Field(..., ge=1, le=5)


class ReportRequest(BaseModel):
    reason: str = Field(..., min_length=5, max_length=500)


class ReportOut(BaseModel):
    id: int
    note_id: int
    topic_name: str
    subject: str
    reporter_name: str
    reason: str
    created_at: str


class ApprovalRequest(BaseModel):
    status: Literal["approved", "rejected"]
