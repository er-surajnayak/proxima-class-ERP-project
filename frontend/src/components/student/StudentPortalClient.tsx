"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loading, Stack, Tag, Theme } from "@carbon/react";
import { ArrowLeft, Calendar, Catalog, CheckmarkFilled, Education } from "@carbon/icons-react";
import {
  fetchStudentDashboard,
  logoutStudent,
} from "@/lib/student/api";
import type {
  StudentDashboardResponse,
  StudentLoginResponse,
} from "@/lib/student/types";
import { StudentDashboard } from "./StudentDashboard";
import { StudentLoginForm } from "./StudentLoginForm";

const TOKEN_STORAGE_KEY = "proxima_student_access_token";

function readStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem(TOKEN_STORAGE_KEY) ||
    window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
  );
}

function writeStoredToken(token: string, rememberMe: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  if (rememberMe) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
}

function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function StudentPortalClient() {
  const [token, setToken] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<StudentDashboardResponse | null>(
    null,
  );
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);

  const loadDashboard = useCallback(async (activeToken: string) => {
    const data = await fetchStudentDashboard(activeToken);
    setToken(activeToken);
    setDashboard(data);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      const saved = readStoredToken();
      if (!saved) {
        router.replace("/login");
        return;
      }
      try {
        await loadDashboard(saved);
      } catch {
        clearStoredToken();
        router.replace("/login");
        return;
      } finally {
        if (!cancelled) setCheckingSession(false);
      }
    }
    restoreSession();
    return () => {
      cancelled = true;
    };
  }, [loadDashboard, router]);

  async function handleLoginSuccess(
    session: StudentLoginResponse,
    rememberMe: boolean,
  ) {
    writeStoredToken(session.access_token, rememberMe);
    setCheckingSession(true);
    try {
      await loadDashboard(session.access_token);
    } finally {
      setCheckingSession(false);
    }
  }

  async function handleLogout() {
    if (token) {
      try {
        await logoutStudent(token);
      } catch {
        // Proceed with local sign-out even if server already expired token
      }
    }
    clearStoredToken();
    setToken(null);
    setDashboard(null);
    router.replace("/login");
  }

  if (checkingSession) {
    return (
      <Theme theme="g10">
        <Loading description="Loading Proxima Class Student Portal..." withOverlay />
      </Theme>
    );
  }

  if (token && dashboard) {
    return (
      <StudentDashboard
        token={token}
        initialData={dashboard}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <Theme theme="g10">
      <Loading description="Loading Proxima Class Student Portal..." withOverlay />
    </Theme>
  );
}
