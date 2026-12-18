from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class GradeRule(BaseModel):
    grade: str
    min_percentage: float = Field(ge=0, le=100)
    max_percentage: float = Field(ge=0, le=100)
    remark: str = ""


class SubjectInfo(BaseModel):
    id: str
    code: str
    name: str
    class_name: str
    teacher_name: str


class AssessmentInfo(BaseModel):
    id: str
    subject_id: str
    title: str
    max_marks: float = Field(gt=0)
    weightage: float = Field(gt=0, le=100)
    status: Literal["draft", "published"] = "draft"
    published_at: datetime | None = None
    published_by: str | None = None


class StudentInfo(BaseModel):
    id: str
    roll_no: str
    name: str
    class_name: str


class MarkEntryInput(BaseModel):
    student_id: str
    marks_obtained: float = Field(ge=0)
    teacher_name: str = "Prof. Rithesh"
    reason: str = "Initial entry"


class BulkMarksInput(BaseModel):
    entries: list[MarkEntryInput]


class MarkRecord(BaseModel):
    id: str
    assessment_id: str
    student_id: str
    student_name: str
    roll_no: str
    marks_obtained: float
    max_marks: float
    percentage: float
    grade: str
    updated_at: datetime
    updated_by: str


class AuditLogEntry(BaseModel):
    id: str
    assessment_id: str
    assessment_title: str
    student_id: str
    student_name: str
    old_marks: float | None
    new_marks: float
    changed_by: str
    changed_at: datetime
    reason: str


class ClassStatistics(BaseModel):
    assessment_id: str
    assessment_title: str
    subject_name: str
    max_marks: float
    total_students: int
    evaluated_students: int
    average_marks: float
    average_percentage: float
    highest_marks: float
    lowest_marks: float
    pass_rate: float
    grade_distribution: dict[str, int]


class StudentResultItem(BaseModel):
    assessment_id: str
    assessment_title: str
    subject_code: str
    subject_name: str
    marks_obtained: float
    max_marks: float
    percentage: float
    grade: str
    published_at: datetime | None


class StudentReportSummary(BaseModel):
    student: StudentInfo
    total_obtained: float
    total_max: float
    overall_percentage: float
    overall_grade: str
    results: list[StudentResultItem]
