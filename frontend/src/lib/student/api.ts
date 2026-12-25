import type {
  AssignmentItem,
  StudentDashboardResponse,
  StudentLoginRequest,
  StudentLoginResponse,
  StudentProfile,
} from "./types";

import { API_BASE } from "../api";

export class StudentApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "StudentApiError";
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const data = (await response.json()) as { detail?: string };
      if (data.detail) {
        detail = data.detail;
      }
    } catch {
      // Ignore non-JSON error payloads
    }
    throw new StudentApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

export function loginStudent(
  payload: StudentLoginRequest,
): Promise<StudentLoginResponse> {
  return requestJson<StudentLoginResponse>("/students/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function logoutStudent(token: string): Promise<{ status: string }> {
  return requestJson<{ status: string }>("/students/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function fetchStudentProfile(token: string): Promise<StudentProfile> {
  return requestJson<StudentProfile>("/students/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function fetchStudentDashboard(
  token: string,
): Promise<StudentDashboardResponse> {
  return requestJson<StudentDashboardResponse>("/students/dashboard", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function submitStudentAssignment(
  token: string,
  assignmentId: string,
  submissionNote?: string,
): Promise<AssignmentItem> {
  return requestJson<AssignmentItem>(
    `/students/assignments/${encodeURIComponent(assignmentId)}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ submission_note: submissionNote || null }),
    },
  );
}
