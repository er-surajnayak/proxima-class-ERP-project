import type { LoginResponse, NoteItem, ReportItem, RoleType } from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000/api/v1";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        message = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function authHeaders(token: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function loginUser(
  email: string,
  password: string,
  role: RoleType
): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE}/notes/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, role }),
  });
  return handleResponse<LoginResponse>(res);
}

export async function fetchNotes(
  token: string | null,
  params?: {
    search?: string;
    subject?: string;
    semester?: number | null;
    department?: string;
    bookmarked_only?: boolean;
    my_uploads_only?: boolean;
    status_filter?: string;
  }
): Promise<NoteItem[]> {
  const qs = new URLSearchParams();
  if (params?.search?.trim()) qs.set("search", params.search.trim());
  if (params?.subject && params.subject !== "All") qs.set("subject", params.subject);
  if (params?.semester) qs.set("semester", String(params.semester));
  if (params?.department && params.department !== "All") qs.set("department", params.department);
  if (params?.bookmarked_only) qs.set("bookmarked_only", "true");
  if (params?.my_uploads_only) qs.set("my_uploads_only", "true");
  if (params?.status_filter) qs.set("status_filter", params.status_filter);

  const query = qs.toString();
  const res = await fetch(`${API_BASE}/notes${query ? `?${query}` : ""}`, {
    headers: authHeaders(token),
    cache: "no-store",
  });
  return handleResponse<NoteItem[]>(res);
}

export async function uploadNote(
  token: string,
  payload: {
    topic_name: string;
    subject: string;
    semester: number;
    department: string;
    description: string;
    file: File;
  }
): Promise<NoteItem> {
  const form = new FormData();
  form.append("topic_name", payload.topic_name);
  form.append("subject", payload.subject);
  form.append("semester", String(payload.semester));
  form.append("department", payload.department);
  form.append("description", payload.description);
  form.append("file", payload.file);

  const res = await fetch(`${API_BASE}/notes`, {
    method: "POST",
    headers: authHeaders(token),
    body: form,
  });
  return handleResponse<NoteItem>(res);
}

export async function updateNote(
  token: string,
  noteId: number,
  payload: {
    topic_name: string;
    subject: string;
    semester: number;
    department: string;
    description: string;
  }
): Promise<NoteItem> {
  const res = await fetch(`${API_BASE}/notes/${noteId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify(payload),
  });
  return handleResponse<NoteItem>(res);
}

export async function deleteNote(token: string, noteId: number): Promise<void> {
  const res = await fetch(`${API_BASE}/notes/${noteId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  return handleResponse<void>(res);
}

export async function toggleBookmark(token: string, noteId: number): Promise<NoteItem> {
  const res = await fetch(`${API_BASE}/notes/${noteId}/bookmark`, {
    method: "POST",
    headers: authHeaders(token),
  });
  return handleResponse<NoteItem>(res);
}

export async function toggleLike(token: string, noteId: number): Promise<NoteItem> {
  const res = await fetch(`${API_BASE}/notes/${noteId}/like`, {
    method: "POST",
    headers: authHeaders(token),
  });
  return handleResponse<NoteItem>(res);
}

export async function rateNote(token: string, noteId: number, rating: number): Promise<NoteItem> {
  const res = await fetch(`${API_BASE}/notes/${noteId}/rate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify({ rating }),
  });
  return handleResponse<NoteItem>(res);
}

export async function reportNote(token: string, noteId: number, reason: string): Promise<NoteItem> {
  const res = await fetch(`${API_BASE}/notes/${noteId}/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify({ reason }),
  });
  return handleResponse<NoteItem>(res);
}

export async function fetchReports(token: string): Promise<ReportItem[]> {
  const res = await fetch(`${API_BASE}/notes/admin/reports`, {
    headers: authHeaders(token),
    cache: "no-store",
  });
  return handleResponse<ReportItem[]>(res);
}

export async function approveOrRejectNote(
  token: string,
  noteId: number,
  status: "approved" | "rejected"
): Promise<NoteItem> {
  const res = await fetch(`${API_BASE}/notes/${noteId}/approval`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify({ status }),
  });
  return handleResponse<NoteItem>(res);
}

export function getViewUrl(noteId: number): string {
  return `${API_BASE}/notes/${noteId}/view`;
}

export function getDownloadUrl(noteId: number): string {
  return `${API_BASE}/notes/${noteId}/download`;
}
