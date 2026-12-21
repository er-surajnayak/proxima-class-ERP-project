export type AttendanceStatus = "present" | "absent" | "leave" | "holiday" | "neutral";

export interface SubjectInfo {
  subject_id: string;
  subject_code: string;
  subject_name: string;
}

export interface PeriodDetail {
  period: number;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  status: AttendanceStatus;
  updated_at: string;
}

export interface CalendarDay {
  date: string;
  status: AttendanceStatus;
  label: string;
  periods_count: number;
  attended_count: number;
  holiday_name?: string | null;
}

export interface SubjectAttendance {
  subject_id: string;
  subject_code: string;
  subject_name: string;
  attended: number;
  held: number;
  percentage: number | null;
  below_minimum: boolean;
  classes_needed: number;
}

export interface AttendanceSummary {
  student_id: string;
  overall_percentage: number | null;
  total_attended: number;
  total_held: number;
  minimum_percentage: number;
  below_minimum: boolean;
  classes_needed: number;
  last_updated: string | null;
  has_records: boolean;
}

export interface DayDetailResponse {
  student_id: string;
  date: string;
  status: AttendanceStatus;
  holiday_name?: string | null;
  periods: PeriodDetail[];
}

export interface AttendanceOverviewResponse {
  summary: AttendanceSummary;
  subjects: SubjectAttendance[];
  calendar: CalendarDay[];
  month: number;
  year: number;
  available_subjects: SubjectInfo[];
}

export interface AttendanceSettings {
  minimum_percentage: number;
  leave_counts_as_attended: boolean;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";
export const LOGGED_IN_STUDENT_ID = "STU-101";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Student-Id": LOGGED_IN_STUDENT_ID,
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) message = body.detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export function fetchAttendanceSummary(): Promise<AttendanceSummary> {
  return apiFetch<AttendanceSummary>("/attendance/summary");
}

export function fetchAttendanceOverview(params: {
  month: number;
  year: number;
  subject_id?: string;
  start_date?: string;
  end_date?: string;
  student_id?: string | null;
}): Promise<AttendanceOverviewResponse> {
  const search = new URLSearchParams({
    month: String(params.month),
    year: String(params.year),
  });
  if (params.subject_id) search.set("subject_id", params.subject_id);
  if (params.start_date) search.set("start_date", params.start_date);
  if (params.end_date) search.set("end_date", params.end_date);
  if (params.student_id) search.set("student_id", params.student_id);

  return apiFetch<AttendanceOverviewResponse>(`/attendance/overview?${search.toString()}`);
}

export function fetchDayDetail(targetDate: string): Promise<DayDetailResponse> {
  return apiFetch<DayDetailResponse>(`/attendance/day/${targetDate}`);
}

export function updateAttendanceSettings(
  payload: Partial<AttendanceSettings>
): Promise<AttendanceSettings> {
  return apiFetch<AttendanceSettings>("/attendance/settings", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
