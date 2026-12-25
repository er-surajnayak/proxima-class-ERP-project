import { API_BASE, authFetch, downloadFile } from "./api";

export { API_BASE };

export interface SubjectInfo {
  id: string;
  code: string;
  name: string;
  class_name: string;
  teacher_name: string;
}

export interface AssessmentInfo {
  id: string;
  subject_id: string;
  title: string;
  max_marks: number;
  weightage: number;
  status: "draft" | "published";
  published_at: string | null;
  published_by: string | null;
}

export interface StudentInfo {
  id: string;
  roll_no: string;
  name: string;
  class_name: string;
}

export interface MarkRecord {
  id: string;
  assessment_id: string;
  student_id: string;
  student_name: string;
  roll_no: string;
  marks_obtained: number;
  max_marks: number;
  percentage: number;
  grade: string;
  updated_at: string;
  updated_by: string;
}

export interface AuditLogEntry {
  id: string;
  assessment_id: string;
  assessment_title: string;
  student_id: string;
  student_name: string;
  old_marks: number | null;
  new_marks: number;
  changed_by: string;
  changed_at: string;
  reason: string;
}

export interface ClassStatistics {
  assessment_id: string;
  assessment_title: string;
  subject_name: string;
  max_marks: number;
  total_students: number;
  evaluated_students: number;
  average_marks: number;
  average_percentage: number;
  highest_marks: number;
  lowest_marks: number;
  pass_rate: number;
  grade_distribution: Record<string, number>;
}

export interface GradeRule {
  grade: string;
  min_percentage: number;
  max_percentage: number;
  remark: string;
}

export interface StudentResultItem {
  assessment_id: string;
  assessment_title: string;
  subject_code: string;
  subject_name: string;
  marks_obtained: number;
  max_marks: number;
  percentage: number;
  grade: string;
  published_at: string | null;
}

export interface StudentReportSummary {
  student: StudentInfo;
  total_obtained: number;
  total_max: number;
  overall_percentage: number;
  overall_grade: string;
  results: StudentResultItem[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authFetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json() as Promise<T>;
}

export const marksApi = {
  getSubjects: () => request<SubjectInfo[]>("/marks/subjects"),
  getAssessments: (subjectId?: string) =>
    request<AssessmentInfo[]>(
      subjectId ? `/marks/assessments?subject_id=${subjectId}` : "/marks/assessments"
    ),
  getStudents: () => request<StudentInfo[]>("/marks/students"),
  getAssessmentMarks: (assessmentId: string) =>
    request<MarkRecord[]>(`/marks/assessments/${assessmentId}/marks`),
  saveMarks: (
    assessmentId: string,
    entries: Array<{
      student_id: string;
      marks_obtained: number;
      teacher_name: string;
      reason: string;
    }>
  ) =>
    request<MarkRecord[]>(`/marks/assessments/${assessmentId}/marks`, {
      method: "PUT",
      body: JSON.stringify({ entries }),
    }),
  publishAssessment: (assessmentId: string, teacherName = "Prof. Rithesh") =>
    request<AssessmentInfo>(
      `/marks/assessments/${assessmentId}/publish?teacher_name=${encodeURIComponent(teacherName)}`,
      { method: "POST" }
    ),
  getStatistics: (assessmentId: string) =>
    request<ClassStatistics>(`/marks/assessments/${assessmentId}/statistics`),
  getAuditLogs: (assessmentId?: string) =>
    request<AuditLogEntry[]>(
      assessmentId ? `/marks/audit-logs?assessment_id=${assessmentId}` : "/marks/audit-logs"
    ),
  getGradeRules: () => request<GradeRule[]>("/marks/grade-rules"),
  getStudentReport: (studentId: string) =>
    request<StudentReportSummary>(`/marks/students/${studentId}/report?published_only=true`),
  downloadReportCardPdf: (studentId: string) =>
    downloadFile(
      `/marks/students/${studentId}/report-card.pdf`,
      `report-card-${studentId}.pdf`,
      "teacher"
    ),
};
