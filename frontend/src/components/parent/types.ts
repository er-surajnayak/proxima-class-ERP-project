export interface ParentUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  relationship: string;
}

export interface StudentProfile {
  id: string;
  name: string;
  roll_number: string;
  class_id: string;
  class_name: string;
  class_teacher: string;
  academic_year: string;
  house: string;
  blood_group: string;
  guardian_contact: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  date: string;
  category: string;
  audience: string;
  summary: string;
}

export interface ChildOverviewResponse {
  access_mode: string;
  read_only: boolean;
  parent: ParentUser;
  student: StudentProfile;
  kpis: {
    attendance_percentage: number;
    average_marks_percentage: number;
    pending_fee_balance: number;
    announcements_count: number;
  };
  recent_announcements: AnnouncementItem[];
}

export interface AttendanceRecord {
  id: string;
  date: string;
  month: string;
  subject: string;
  status: "Present" | "Absent" | "Late";
  remarks: string;
}

export interface AttendanceSummary {
  total_records: number;
  present_count: number;
  late_count: number;
  absent_count: number;
  attendance_percentage: number;
}

export interface AttendanceResponse {
  access_mode: string;
  read_only: boolean;
  summary: AttendanceSummary;
  filtered_summary: AttendanceSummary;
  records: AttendanceRecord[];
  available_months: string[];
  available_subjects: string[];
}

export interface MarkRecord {
  id: string;
  term: string;
  subject: string;
  assessment: string;
  score: number;
  max_score: number;
  percentage: number;
  grade: string;
  teacher_remark: string;
}

export interface MarksResponse {
  access_mode: string;
  read_only: boolean;
  summary: {
    assessments_count: number;
    total_obtained: number;
    total_max: number;
    average_percentage: number;
  };
  records: MarkRecord[];
  available_terms: string[];
}

export interface TimetableSlot {
  id: string;
  day: string;
  time_slot: string;
  subject: string;
  teacher: string;
  room: string;
}

export interface FeeInvoice {
  id: string;
  term: string;
  amount: number;
  due_date: string;
  paid_date: string | null;
  status: "Paid" | "Pending";
}

export interface FeesResponse {
  access_mode: string;
  read_only: boolean;
  summary: {
    total_billed: number;
    total_paid: number;
    pending_balance: number;
    currency: string;
  };
  invoices: FeeInvoice[];
}

export interface ModulePermission {
  module: string;
  view: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  scope: string;
}

export interface AccessPolicyResponse {
  parent_id: string;
  parent_name: string;
  role: string;
  access_mode: string;
  read_only: boolean;
  allowed_methods: string[];
  blocked_methods: string[];
  permissions: ModulePermission[];
}

export interface BlockedAttempt {
  timestamp: string;
  method: string;
  path: string;
  status: string;
  reason: string;
}
