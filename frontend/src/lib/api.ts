/**
 * Single source of truth for the backend address and auth headers.
 *
 * NEXT_PUBLIC_API_URL may be set with or without the /api/v1 suffix
 * (e.g. https://proxima-class-erp-api.onrender.com or .../api/v1);
 * API_BASE always ends with /api/v1 and never with a trailing slash.
 */
const RAW_API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export const API_BASE = `${RAW_API_URL.replace(/\/$/, "").replace(
  /\/api\/v1$/,
  "",
)}/api/v1`;

export const TOKEN_KEYS = {
  teacher: "teacher_token",
  student: "proxima_student_access_token",
  parent: "proxima_parent_token",
} as const;

export type PortalRole = keyof typeof TOKEN_KEYS;

export function getToken(role: PortalRole): string | null {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem(TOKEN_KEYS[role]) ||
    window.sessionStorage.getItem(TOKEN_KEYS[role])
  );
}

export function clearToken(role: PortalRole): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEYS[role]);
  window.sessionStorage.removeItem(TOKEN_KEYS[role]);
}

function resolveUrl(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("http")) return pathOrUrl;
  return `${API_BASE}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

/** fetch() with the portal's bearer token attached. */
export async function authFetch(
  pathOrUrl: string,
  init: RequestInit = {},
  role: PortalRole = "teacher",
): Promise<Response> {
  const token = getToken(role);
  return fetch(resolveUrl(pathOrUrl), {
    ...init,
    headers: {
      ...(init.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
  });
}

export async function apiJson<T>(
  path: string,
  role: PortalRole,
  init: RequestInit = {},
): Promise<T> {
  const res = await authFetch(path, init, role);
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: string };
      if (data.detail) detail = data.detail;
    } catch {
      // keep default message
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

/** Authenticated file download (exports/report cards/materials). */
export async function downloadFile(
  pathOrUrl: string,
  filename: string,
  role: PortalRole = "teacher",
): Promise<void> {
  const res = await authFetch(pathOrUrl, {}, role);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
