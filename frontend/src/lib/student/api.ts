import type {
  AssignmentItem,
  ChangePasswordRequest,
  StudentDashboardResponse,
  StudentLoginRequest,
  StudentLoginResponse,
  StudentOnboardingRequest,
  StudentProfile,
  StudentProfileUpdateRequest,
  StudentRegisterRequest,
} from "./types";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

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
  const response = await fetch(`${API_BASE_URL}${path}`, {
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
  return requestJson<StudentLoginResponse>("/api/v1/students/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function registerStudent(
  payload: StudentRegisterRequest,
): Promise<StudentLoginResponse> {
  return requestJson<StudentLoginResponse>("/api/v1/students/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function completeStudentOnboarding(
  token: string,
  payload: StudentOnboardingRequest,
): Promise<StudentProfile> {
  return requestJson<StudentProfile>("/api/v1/students/onboarding", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export function logoutStudent(token: string): Promise<{ status: string }> {
  return requestJson<{ status: string }>("/api/v1/students/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function fetchStudentProfile(token: string): Promise<StudentProfile> {
  return requestJson<StudentProfile>("/api/v1/students/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function fetchStudentDashboard(
  token: string,
): Promise<StudentDashboardResponse> {
  return requestJson<StudentDashboardResponse>("/api/v1/students/dashboard", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function submitStudentAssignment(
  token: string,
  assignmentId: string,
  submissionNote?: string,
): Promise<AssignmentItem> {
  return requestJson<AssignmentItem>(
    `/api/v1/students/assignments/${encodeURIComponent(assignmentId)}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ submission_note: submissionNote || null }),
    },
  );
}

export function updateStudentProfile(
  token: string,
  payload: StudentProfileUpdateRequest,
): Promise<StudentProfile> {
  return requestJson<StudentProfile>("/api/v1/students/profile", {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export function changeStudentPassword(
  token: string,
  payload: ChangePasswordRequest,
): Promise<{ status: string }> {
  return requestJson<{ status: string }>("/api/v1/students/change-password", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}
