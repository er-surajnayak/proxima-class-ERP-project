export type NotificationCategory = "Assignment" | "Attendance" | "Examination" | "Event";
export type NotificationPriority = "high" | "medium" | "low";
export type NotificationStatusFilter = "all" | "unread" | "read";
export type NotificationViewFilter = "active" | "history" | "all";

export interface StudentProfile {
  student_id: string;
  full_name: string;
  email: string;
  department: string;
  semester: number;
  section: string;
  attendance_percentage: number;
  attendance_threshold: number;
  is_attendance_low: boolean;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  student: StudentProfile;
}

export interface DemoAccountInfo {
  student_id: string;
  full_name: string;
  department: string;
  attendance_percentage: number;
  password_hint: string;
}

export interface NotificationItem {
  id: string;
  student_id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  priority: NotificationPriority;
  source_module: string;
  action_label: string;
  due_or_event_date: string | null;
  is_read: boolean;
  read_at: string | null;
  is_archived: boolean;
  archived_at: string | null;
  created_at: string;
}

export interface AttendanceSummary {
  percentage: number;
  threshold: number;
  is_below_threshold: boolean;
  status_label: string;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  total: number;
  unread_count: number;
  history_count: number;
  category_counts: Record<string, number>;
  unread_by_category: Record<string, number>;
  attendance_summary: AttendanceSummary;
}

export interface SimulateNotificationPayload {
  category?: NotificationCategory;
  title?: string;
  message?: string;
  priority?: NotificationPriority;
  due_or_event_date?: string;
}

export interface AttendanceCheckPayload {
  attendance_percentage: number;
  course_name: string;
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

const NOTIF_API = `${API_BASE_URL}/api/v1/student-notifications`;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${NOTIF_API}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (typeof errBody?.detail === "string") {
        detail = errBody.detail;
      }
    } catch {
      // Ignore non-JSON error bodies
    }
    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

export function getDemoAccounts(): Promise<DemoAccountInfo[]> {
  return requestJson<DemoAccountInfo[]>("/demo-accounts");
}

export function loginStudent(student_id: string, password: string): Promise<LoginResponse> {
  return requestJson<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ student_id, password }),
  });
}

export function logoutStudent(token: string): Promise<{ message: string }> {
  return requestJson<{ message: string }>(
    "/auth/logout",
    { method: "POST" },
    token
  );
}

export function fetchCurrentStudent(token: string): Promise<StudentProfile> {
  return requestJson<StudentProfile>("/auth/me", {}, token);
}

export function fetchNotifications(
  token: string,
  params: {
    category?: string;
    status?: NotificationStatusFilter;
    view?: NotificationViewFilter;
    search?: string;
  } = {}
): Promise<NotificationListResponse> {
  const query = new URLSearchParams();
  if (params.category) query.set("category", params.category);
  if (params.status) query.set("status", params.status);
  if (params.view) query.set("view", params.view);
  if (params.search) query.set("search", params.search);
  const suffix = query.toString() ? `/?${query.toString()}` : "/";
  return requestJson<NotificationListResponse>(suffix, {}, token);
}

export function setNotificationRead(
  token: string,
  notificationId: string,
  is_read: boolean
): Promise<NotificationItem> {
  return requestJson<NotificationItem>(
    `/${encodeURIComponent(notificationId)}/read`,
    {
      method: "PATCH",
      body: JSON.stringify({ is_read }),
    },
    token
  );
}

export function markAllNotificationsRead(
  token: string,
  category?: NotificationCategory
): Promise<{ updated_count: number }> {
  return requestJson<{ updated_count: number }>(
    "/mark-all-read",
    {
      method: "POST",
      body: JSON.stringify({ category: category ?? null }),
    },
    token
  );
}

export function setNotificationArchived(
  token: string,
  notificationId: string,
  is_archived: boolean
): Promise<NotificationItem> {
  return requestJson<NotificationItem>(
    `/${encodeURIComponent(notificationId)}/archive`,
    {
      method: "PATCH",
      body: JSON.stringify({ is_archived }),
    },
    token
  );
}

export function simulateNotification(
  token: string,
  payload: SimulateNotificationPayload
): Promise<NotificationItem> {
  return requestJson<NotificationItem>(
    "/simulate",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export function checkAttendanceAndAlert(
  token: string,
  payload: AttendanceCheckPayload
): Promise<{
  student: StudentProfile;
  alert_triggered: boolean;
  notification: NotificationItem | null;
}> {
  return requestJson(
    "/attendance-check",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export function getNotificationStreamUrl(token: string): string {
  return `${NOTIF_API}/stream?token=${encodeURIComponent(token)}`;
}
