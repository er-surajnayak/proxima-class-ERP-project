export interface StudentProfile {
  id: string;
  student_code: string;
  full_name: string;
  email: string;
  program: string;
  semester: number;
  section: string;
  batch: string;
  mentor_name: string;
  cgpa: number;
  credits_completed: number;
  total_credits: number;
  academic_standing: string;
  avatar_initials: string;
  phone: string;
  guardian_name: string;
  guardian_email: string;
  guardian_phone: string;
  photo_data_url: string | null;
  last_login: string;
}

export interface StudentProfileUpdateRequest {
  phone?: string;
  photo_data_url?: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface StudentLoginRequest {
  identifier: string;
  password: string;
  remember_me: boolean;
}

export interface StudentRegisterRequest {
  full_name: string;
  student_code: string;
  email: string;
  password: string;
  program: string;
  semester: number;
  section: string;
  batch: string;
  guardian_name: string;
  guardian_email: string;
  guardian_phone: string;
  photo_data_url?: string | null;
}

export interface StudentOnboardingRequest {
  phone: string;
  guardian_name: string;
  guardian_email?: string;
  guardian_phone: string;
  mentor_name: string;
  photo_data_url?: string | null;
}

export interface StudentLoginResponse {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  auth_source: "supabase" | "local_dev";
  student: StudentProfile;
}

export interface StudentKPIs {
  overall_attendance_pct: number;
  classes_attended: number;
  total_classes: number;
  pending_assignments_count: number;
  current_cgpa: number;
  credits_completed: number;
  total_credits: number;
  next_class_summary: string;
}

export interface TimetableSlot {
  id: string;
  day: string;
  start_time: string;
  end_time: string;
  course_code: string;
  course_name: string;
  faculty: string;
  room: string;
  session_type: "Lecture" | "Lab" | "Tutorial";
  status: "Completed" | "In Progress" | "Upcoming";
}

export interface AttendanceRecord {
  course_code: string;
  course_name: string;
  faculty: string;
  attended_classes: number;
  total_classes: number;
  percentage: number;
  status: "Healthy" | "Attention Needed";
}

export interface AssignmentItem {
  id: string;
  course_code: string;
  course_name: string;
  title: string;
  due_date: string;
  status: "Pending" | "Submitted" | "Graded";
  priority: "High" | "Medium" | "Low";
  score: number | null;
  max_score: number;
  submitted_at: string | null;
  submission_note: string | null;
}

export interface GradeRecord {
  course_code: string;
  course_name: string;
  credits: number;
  internal_marks: number;
  exam_marks: number;
  total_marks: number;
  grade: string;
  grade_points: number;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  category: "Academic" | "Examination" | "Campus" | "Placement";
  posted_by: string;
  posted_at: string;
  summary: string;
}

export interface StudentDashboardResponse {
  student: StudentProfile;
  kpis: StudentKPIs;
  timetable: TimetableSlot[];
  attendance: AttendanceRecord[];
  assignments: AssignmentItem[];
  grades: GradeRecord[];
  announcements: AnnouncementItem[];
}
