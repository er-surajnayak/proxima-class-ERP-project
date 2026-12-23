"use client";

import { useSyncExternalStore } from "react";
import type { StudentUser } from "./types";

/**
 * Shares the session written by the notes sign-in modal so the student
 * dashboard and the notes portal stay logged in together.
 */
export const STORAGE_KEY = "proxima_carbon_notes_auth";
export const AUTH_EVENT = "proxima_carbon_notes_auth_change";

export interface StoredAuth {
  token: string;
  user: StudentUser;
}

function parse(raw: string | null): StoredAuth | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredAuth> | null;
    if (!parsed?.token || !parsed?.user) return null;
    return parsed as StoredAuth;
  } catch {
    return null;
  }
}

// useSyncExternalStore requires a stable snapshot between renders, so the
// parsed value is memoised against the raw localStorage string.
let cachedRaw: string | null | undefined;
let cachedAuth: StoredAuth | null;

function getSnapshot(): StoredAuth | null {
  const raw = typeof window === "undefined" ? null : window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw || cachedAuth === undefined) {
    cachedRaw = raw;
    cachedAuth = parse(raw);
  }
  return cachedAuth;
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(AUTH_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(AUTH_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getServerSnapshot(): StoredAuth | null {
  return null;
}

export function useStudentAuth(): StoredAuth | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function setStudentAuth(auth: StoredAuth): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function clearStudentAuth(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}
