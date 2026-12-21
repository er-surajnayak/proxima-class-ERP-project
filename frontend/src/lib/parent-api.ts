import type {
  AttendanceHistoryResponse,
  AttendanceStatusFilter,
  ParentAttendanceDashboardResponse,
  ParentLoginResponse,
  SubjectDetailResponse,
} from "@/types/parent-attendance";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:8000/api/v1";

export class ParentApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ParentApiError";
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new ParentApiError(
      "Unable to reach the FastAPI backend at http://localhost:8000. Ensure the backend server is running.",
      0
    );
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errBody = (await response.json()) as { detail?: string };
      if (errBody.detail) {
        detail = errBody.detail;
      }
    } catch {
      // keep default detail
    }
    throw new ParentApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

export function loginParent(
  username: string,
  password: string
): Promise<ParentLoginResponse> {
  return requestJson<ParentLoginResponse>("/parents/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function fetchParentDashboard(
  token: string
): Promise<ParentAttendanceDashboardResponse> {
  return requestJson<ParentAttendanceDashboardResponse>(
    "/parents/attendance/dashboard",
    { method: "GET" },
    token
  );
}

export function fetchSubjectAttendanceDetail(
  token: string,
  subjectId: number,
  statusFilter: AttendanceStatusFilter = "All"
): Promise<SubjectDetailResponse> {
  const params = new URLSearchParams({ status_filter: statusFilter });
  return requestJson<SubjectDetailResponse>(
    `/parents/attendance/subjects/${subjectId}?${params.toString()}`,
    { method: "GET" },
    token
  );
}

export function fetchAttendanceHistory(
  token: string,
  subjectId?: number,
  statusFilter: AttendanceStatusFilter = "All"
): Promise<AttendanceHistoryResponse> {
  const params = new URLSearchParams({ status_filter: statusFilter });
  if (subjectId !== undefined) {
    params.set("subject_id", String(subjectId));
  }
  return requestJson<AttendanceHistoryResponse>(
    `/parents/attendance/history?${params.toString()}`,
    { method: "GET" },
    token
  );
}
