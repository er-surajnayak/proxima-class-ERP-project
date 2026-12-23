import type { LoginResponse, StudentNote } from "./types";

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
      // keep the generic message
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function authHeaders(token: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function loginStudent(
  email: string,
  password: string,
  role: "student" | "admin"
): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE}/notes/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, role }),
  });
  return handleResponse<LoginResponse>(res);
}

export async function fetchAuthorizedNotes(
  token: string,
  params: { search?: string; subject?: string } = {}
): Promise<StudentNote[]> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.subject && params.subject !== "All") qs.set("subject", params.subject);
  const query = qs.toString();
  const res = await fetch(`${API_BASE}/student-notes${query ? `?${query}` : ""}`, {
    headers: authHeaders(token),
    cache: "no-store",
  });
  return handleResponse<StudentNote[]>(res);
}

export async function fetchAvailableSubjects(token: string): Promise<string[]> {
  const res = await fetch(`${API_BASE}/student-notes/subjects`, {
    headers: authHeaders(token),
    cache: "no-store",
  });
  return handleResponse<string[]>(res);
}

export async function fetchAuthorizedNote(token: string, noteId: number): Promise<StudentNote> {
  const res = await fetch(`${API_BASE}/student-notes/${noteId}`, {
    headers: authHeaders(token),
    cache: "no-store",
  });
  return handleResponse<StudentNote>(res);
}

/** Inline preview URL. The viewer cannot set headers, so auth rides in the query. */
export function getViewUrl(noteId: number, token: string): string {
  return `${API_BASE}/student-notes/${noteId}/view?access_token=${encodeURIComponent(token)}`;
}

export function getDownloadUrl(noteId: number, token: string): string {
  return `${API_BASE}/student-notes/${noteId}/download?access_token=${encodeURIComponent(token)}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export const PREVIEWABLE_EXTENSIONS = new Set([".pdf"]);
