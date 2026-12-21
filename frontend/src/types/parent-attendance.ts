export interface ParentProfile {
  parent_id: number;
  name: string;
  username: string;
  email: string;
}

export interface StudentProfile {
  student_id: number;
  name: string;
  usn: string;
  class_name: string;
  section: string;
}

export interface ParentLoginResponse {
  access_token: string;
  token_type: "bearer";
  parent: ParentProfile;
  ward: StudentProfile;
  read_only: boolean;
}

export interface SubjectAttendanceSummary {
  subject_id: number;
  subject_code: string;
  subject_name: string;
  faculty_name: string;
  total_classes: number;
  attended_classes: number;
  absent_classes: number;
  attendance_percentage: number;
  threshold: number;
  is_low_attendance: boolean;
}

export interface OverallAttendanceSummary {
  total_classes: number;
  attended_classes: number;
  absent_classes: number;
  attendance_percentage: number;
  threshold: number;
  is_low_attendance: boolean;
  low_attendance_subjects_count: number;
}

export interface ParentAttendanceDashboardResponse {
  parent: ParentProfile;
  ward: StudentProfile;
  overall: OverallAttendanceSummary;
  subjects: SubjectAttendanceSummary[];
  low_attendance_warnings: SubjectAttendanceSummary[];
  read_only: boolean;
}

export type AttendanceStatus = "Present" | "Absent";
export type AttendanceStatusFilter = "All" | AttendanceStatus;

export interface AttendanceHistoryRecord {
  attendance_id: number;
  subject_id: number;
  subject_code: string;
  subject_name: string;
  date: string;
  session_label: string;
  status: AttendanceStatus;
}

export interface SubjectDetailResponse {
  ward: StudentProfile;
  subject: SubjectAttendanceSummary;
  records: AttendanceHistoryRecord[];
  read_only: boolean;
}

export interface AttendanceHistoryResponse {
  ward: StudentProfile;
  total_records: number;
  records: AttendanceHistoryRecord[];
  read_only: boolean;
}
