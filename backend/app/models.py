from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

UserRole = Literal["parent", "faculty"]
NotificationType = Literal[
    "internal_published",
    "result_published",
    "mark_updated",
    "low_score_alert",
    "announcement",
]
NotificationSeverity = Literal["info", "success", "warning", "alert"]


class InstitutionConfig(BaseModel):
    institutionName: str
    portalName: str
    lowScoreThresholdPercent: float = 60.0
    passPercentageRule: float = 40.0
    internalPassMinPercent: float = 40.0
    externalPassMinPercent: float = 35.0


class SessionUser(BaseModel):
    userId: str
    name: str
    username: str
    email: str
    role: UserRole
    wardIds: list[str]


class Ward(BaseModel):
    id: str
    usn: str
    name: str
    program: str
    department: str
    currentSemester: int
    section: str
    academicYear: str
    mentorName: str
    guardianRelation: str


class InternalAssessmentEntry(BaseModel):
    id: str
    wardId: str
    semester: int
    termLabel: str
    assessmentCode: str
    assessmentName: str
    examDate: str
    subjectCode: str
    subjectName: str
    maxMarks: float
    marksObtained: float
    publishedAt: str
    updatedAt: str | None = None
    previousMarks: float | None = None


class SubjectExamMark(BaseModel):
    subjectCode: str
    subjectName: str
    internalMarks: float
    maxInternal: float
    externalMarks: float
    maxExternal: float
    totalMarks: float
    maxTotal: float
    percentage: float
    grade: str
    status: Literal["Pass", "Fail"]


class SemesterResult(BaseModel):
    id: str
    wardId: str
    semester: int
    termLabel: str
    publishedAt: str
    updatedAt: str | None = None
    subjects: list[SubjectExamMark]
    totalMarks: float
    maxTotal: float
    percentage: float
    sgpa: float
    resultStatus: Literal["Pass", "Fail"]
    remarks: str


class NotificationItem(BaseModel):
    id: str
    wardId: str
    type: NotificationType
    title: str
    message: str
    semester: int | None = None
    subjectCode: str | None = None
    createdAt: str
    readByUserIds: list[str] = Field(default_factory=list)
    severity: NotificationSeverity
    isRead: bool = False


class AnnouncementItem(BaseModel):
    id: str
    title: str
    body: str
    category: Literal["Exam Schedule", "Results", "Academic Notice"]
    publishedAt: str


class AssessmentCell(BaseModel):
    marksObtained: float
    maxMarks: float
    percentage: float


class AssessmentComparisonRow(BaseModel):
    subjectCode: str
    subjectName: str
    assessments: dict[str, AssessmentCell]
    latestMarks: float | None = None
    previousMarks: float | None = None
    delta: float | None = None
    trend: Literal["improved", "declined", "steady", "single"]


class SemesterProgressPoint(BaseModel):
    semester: int
    termLabel: str
    totalMarks: float
    maxTotal: float
    percentage: float
    sgpa: float
    resultStatus: Literal["Pass", "Fail"]


class SubjectInsight(BaseModel):
    subjectCode: str
    subjectName: str
    percentage: float
    totalMarks: float
    maxTotal: float
    trend: Literal["improved", "declined", "steady", "single"]
    delta: float | None = None
    category: Literal["strength", "attention", "on-track"]


class WardProgressSummary(BaseModel):
    ward: Ward
    overallTotalMarks: float
    overallMaxTotal: float
    overallPercentage: float
    cgpa: float
    latestSemester: int
    latestPercentage: float
    semesterDelta: float | None = None
    semesterHistory: list[SemesterProgressPoint]
    assessmentComparison: list[AssessmentComparisonRow]
    assessmentOrder: list[str]
    subjectInsights: list[SubjectInsight]
    strengths: list[SubjectInsight]
    needsAttention: list[SubjectInsight]
    narrativeSummary: str
    thresholdPercent: float


class LoginRequest(BaseModel):
    identifier: str
    password: str


class NotificationPatchRequest(BaseModel):
    notificationId: str | None = None
    markAll: bool = False
    wardId: str | None = None


class RawSubjectMarkInput(BaseModel):
    subjectCode: str
    subjectName: str
    internalMarks: float
    maxInternal: float = 30
    externalMarks: float
    maxExternal: float = 70


class FacultyMarkActionRequest(BaseModel):
    action: Literal["internal", "result", "reset"]
    wardId: str | None = None
    semester: int | None = None
    termLabel: str | None = None
    assessmentCode: str | None = None
    assessmentName: str | None = None
    examDate: str | None = None
    subjectCode: str | None = None
    subjectName: str | None = None
    maxMarks: float | None = 30
    marksObtained: float | None = None
    remarks: str | None = None
    subjects: list[RawSubjectMarkInput] | None = None
