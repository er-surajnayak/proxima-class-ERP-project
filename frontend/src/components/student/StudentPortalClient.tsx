"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loading, Stack, Tag, Theme } from "@carbon/react";
import { ArrowLeft, Calendar, Catalog, CheckmarkFilled, Education } from "@carbon/icons-react";
import {
  fetchStudentDashboard,
  logoutStudent,
} from "@/lib/student/api";
import type {
  StudentDashboardResponse,
  StudentLoginResponse,
  StudentProfile,
} from "@/lib/student/types";
import { StudentCredentialsSetup } from "./StudentCredentialsSetup";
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
  const [onboardingStudent, setOnboardingStudent] =
    useState<StudentProfile | null>(null);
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
        if (!cancelled) setCheckingSession(false);
        return;
      }
      try {
        await loadDashboard(saved);
      } catch {
        clearStoredToken();
      } finally {
        if (!cancelled) setCheckingSession(false);
      }
    }
    restoreSession();
    return () => {
      cancelled = true;
    };
  }, [loadDashboard]);

  async function handleLoginSuccess(
    session: StudentLoginResponse,
    rememberMe: boolean,
    isNewRegistration = false,
  ) {
    writeStoredToken(session.access_token, rememberMe);
    if (isNewRegistration) {
      setToken(session.access_token);
      setOnboardingStudent(session.student);
      return;
    }

    setCheckingSession(true);
    try {
      await loadDashboard(session.access_token);
    } finally {
      setCheckingSession(false);
    }
  }

  async function handleOnboardingComplete() {
    if (!token) return;
    setCheckingSession(true);
    try {
      await loadDashboard(token);
      setOnboardingStudent(null);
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
    setOnboardingStudent(null);
  }

  if (checkingSession) {
    return (
      <Theme theme="g10">
        <Loading description="Loading Proxima Class Student Portal..." withOverlay />
      </Theme>
    );
  }

  if (token && onboardingStudent) {
    return (
      <StudentCredentialsSetup
        token={token}
        student={onboardingStudent}
        onComplete={handleOnboardingComplete}
      />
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
    <main className="student-login-shell">
      <Theme theme="g100" className="student-login-hero">
        <Stack gap={6}>
          <div>
            <Link
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                color: "var(--cds-link-inverse)",
                textDecoration: "none",
                fontSize: "0.875rem",
              }}
            >
              <ArrowLeft size={16} />
              Back to Portal Selection
            </Link>
          </div>

          <div>
            <Tag type="blue" size="md" renderIcon={Education}>
              Proxima Class ERP · Academic Workspace
            </Tag>
            <h1
              style={{
                fontSize: "2.5rem",
                fontWeight: 300,
                lineHeight: 1.15,
                marginTop: "1rem",
                marginBottom: "0.75rem",
              }}
            >
              Student Login &amp; Academic Dashboard
            </h1>
            <p
              style={{
                fontSize: "1rem",
                color: "var(--cds-text-secondary)",
                maxWidth: "34rem",
                lineHeight: 1.5,
              }}
            >
              Built with IBM Carbon Design System and backed by FastAPI for
              real-time timetable tracking, attendance monitoring, assignment
              submissions, and semester grades.
            </p>
          </div>

          <Stack gap={4} style={{ marginTop: "0.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <Calendar size={20} />
              <span>Live daily &amp; weekly class timetable with room status</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <CheckmarkFilled size={20} />
              <span>Course-wise attendance threshold alerts (&ge; 75%)</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <Catalog size={20} />
              <span>Interactive assignment submission &amp; CGPA breakdown</span>
            </div>
          </Stack>
        </Stack>

        <div
          style={{
            marginTop: "2rem",
            paddingTop: "1rem",
            borderTop: "1px solid var(--cds-border-subtle-01)",
            fontSize: "0.75rem",
            color: "var(--cds-text-secondary)",
          }}
        >
          Modular Student Auth · Ready for unified Teacher / Student / Parent
          single-page integration
        </div>
      </Theme>

      <Theme theme="g10" className="student-login-panel">
        <StudentLoginForm onSuccess={handleLoginSuccess} />
      </Theme>
    </main>
  );
}
