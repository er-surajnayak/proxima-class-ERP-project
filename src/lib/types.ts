export type UserRole = "parent" | "faculty";

export interface SessionUser {
  userId: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  wardIds: string[];
}

export interface Ward {
  id: string;
  usn: string;
  name: string;
  program: string;
  department: string;
  currentSemester: number;
  section: string;
  academicYear: string;
  mentorName: string;
  guardianRelation: string;
}

export interface InternalAssessmentEntry {
  id: string;
  wardId: string;
  semester: number;
  termLabel: string;
  assessmentCode: string;
  assessmentName: string;
  examDate: string;
  subjectCode: string;
  subjectName: string;
  maxMarks: number;
  marksObtained: number;
  publishedAt: string;
  updatedAt?: string | null;
  previousMarks?: number | null;
}

export interface SubjectExamMark {
  subjectCode: string;
  subjectName: string;
  internalMarks: number;
  maxInternal: number;
  externalMarks: number;
  maxExternal: number;
  totalMarks: number;
  maxTotal: number;
  percentage: number;
  grade: string;
  status: "Pass" | "Fail";
}

export interface SemesterResult {
  id: string;
  wardId: string;
  semester: number;
  termLabel: string;
  publishedAt: string;
  updatedAt?: string | null;
  subjects: SubjectExamMark[];
  totalMarks: number;
  maxTotal: number;
  percentage: number;
  sgpa: number;
  resultStatus: "Pass" | "Fail";
  remarks: string;
}

export type NotificationType =
  | "internal_published"
  | "result_published"
  | "mark_updated"
  | "low_score_alert"
  | "announcement";

export type NotificationSeverity = "info" | "success" | "warning" | "alert";

export interface NotificationItem {
  id: string;
  wardId: string | "all";
  type: NotificationType;
  title: string;
  message: string;
  semester?: number | null;
  subjectCode?: string | null;
  createdAt: string;
  readByUserIds: string[];
  severity: NotificationSeverity;
  isRead?: boolean;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  category: "Exam Schedule" | "Results" | "Academic Notice";
  publishedAt: string;
}

export interface InstitutionConfig {
  institutionName: string;
  portalName: string;
  lowScoreThresholdPercent: number;
  passPercentageRule: number;
  internalPassMinPercent: number;
  externalPassMinPercent: number;
}

export interface AssessmentComparisonRow {
  subjectCode: string;
  subjectName: string;
  assessments: Record<string, { marksObtained: number; maxMarks: number; percentage: number }>;
  latestMarks: number | null;
  previousMarks: number | null;
  delta: number | null;
  trend: "improved" | "declined" | "steady" | "single";
}

export interface SemesterProgressPoint {
  semester: number;
  termLabel: string;
  totalMarks: number;
  maxTotal: number;
  percentage: number;
  sgpa: number;
  resultStatus: "Pass" | "Fail";
}

export interface SubjectInsight {
  subjectCode: string;
  subjectName: string;
  percentage: number;
  totalMarks: number;
  maxTotal: number;
  trend: "improved" | "declined" | "steady" | "single";
  delta: number | null;
  category: "strength" | "attention" | "on-track";
}

export interface WardProgressSummary {
  ward: Ward;
  overallTotalMarks: number;
  overallMaxTotal: number;
  overallPercentage: number;
  cgpa: number;
  latestSemester: number;
  latestPercentage: number;
  semesterDelta: number | null;
  semesterHistory: SemesterProgressPoint[];
  assessmentComparison: AssessmentComparisonRow[];
  assessmentOrder: string[];
  subjectInsights: SubjectInsight[];
  strengths: SubjectInsight[];
  needsAttention: SubjectInsight[];
  narrativeSummary: string;
  thresholdPercent: number;
}
