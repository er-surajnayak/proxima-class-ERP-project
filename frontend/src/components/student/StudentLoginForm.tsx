"use client";

import { useState, type FormEvent } from "react";
import {
  Button,
  Checkbox,
  Form,
  InlineLoading,
  InlineNotification,
  PasswordInput,
  Stack,
  Tag,
  TextInput,
  Tile,
} from "@carbon/react";
import { ArrowRight, Education } from "@carbon/icons-react";
import { loginStudent, StudentApiError } from "@/lib/student/api";
import type { StudentLoginResponse } from "@/lib/student/types";

export interface StudentLoginFormProps {
  /** Called after FastAPI authenticates the student and returns a Bearer session. */
  onSuccess: (session: StudentLoginResponse, rememberMe: boolean) => void;
  /** Compact mode for embedding inside the future unified multi-role login page. */
  embedded?: boolean;
}

const DEMO_STUDENTS = [
  {
    label: "Siddarth R. (Sem 6 CSE)",
    identifier: "STU-2026-0412",
    password: "Student@2026",
  },
  {
    label: "Ananya K. (Sem 4 ISE)",
    identifier: "ananya.k@proximaclass.edu",
    password: "Student@2026",
  },
];

export function StudentLoginForm({
  onSuccess,
  embedded = false,
}: StudentLoginFormProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!identifier.trim() || !password) {
      setErrorMessage("Enter your Student ID or institutional email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const session = await loginStudent({
        identifier: identifier.trim(),
        password,
        remember_me: rememberMe,
      });
      onSuccess(session, rememberMe);
    } catch (error) {
      if (error instanceof StudentApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(
          "Unable to reach the FastAPI backend. Ensure uvicorn is running on port 8000.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  function applyDemoAccount(demoIdentifier: string, demoPassword: string) {
    setIdentifier(demoIdentifier);
    setPassword(demoPassword);
    setErrorMessage(null);
  }

  return (
    <Tile className="student-login-card" style={{ padding: embedded ? "1.5rem" : "2rem" }}>
      <Stack gap={6}>
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
              marginBottom: "0.75rem",
            }}
          >
            <Tag type="blue" size="md" renderIcon={Education}>
              Student Portal
            </Tag>
            <Tag type="cool-gray" size="sm">
              IBM Carbon UI
            </Tag>
          </div>
          <h2 style={{ fontSize: "1.75rem", fontWeight: 400, margin: 0 }}>
            Sign in to Proxima Class
          </h2>
          <p
            style={{
              marginTop: "0.375rem",
              color: "var(--cds-text-secondary)",
              fontSize: "0.875rem",
            }}
          >
            Use your Student Roll ID or university email to access timetable,
            attendance, assignments, and semester results.
          </p>
        </div>

        {errorMessage && (
          <InlineNotification
            kind="error"
            title="Authentication failed"
            subtitle={errorMessage}
            lowContrast
            onCloseButtonClick={() => setErrorMessage(null)}
          />
        )}

        <Form onSubmit={handleSubmit}>
          <Stack gap={5}>
            <TextInput
              id="student-identifier"
              labelText="Student ID or Institutional Email"
              placeholder="e.g. STU-2026-0412 or siddarth.r@proximaclass.edu"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              disabled={submitting}
              required
            />

            <PasswordInput
              id="student-password"
              labelText="Password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              disabled={submitting}
              required
            />

            <Checkbox
              id="student-remember-me"
              labelText="Keep me signed in on this device (7 days)"
              checked={rememberMe}
              onChange={(_, data) => setRememberMe(data.checked)}
              disabled={submitting}
            />

            {submitting ? (
              <InlineLoading description="Verifying student credentials..." />
            ) : (
              <Button
                type="submit"
                kind="primary"
                size="lg"
                renderIcon={ArrowRight}
                style={{ width: "100%", maxWidth: "100%" }}
              >
                Sign in to Student Dashboard
              </Button>
            )}
          </Stack>
        </Form>

        <div
          style={{
            borderTop: "1px solid var(--cds-border-subtle-01)",
            paddingTop: "1rem",
          }}
        >
          <p
            style={{
              fontSize: "0.75rem",
              color: "var(--cds-text-secondary)",
              marginBottom: "0.5rem",
            }}
          >
            Quick-fill demo student accounts (local dev):
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            {DEMO_STUDENTS.map((demo) => (
              <Button
                key={demo.identifier}
                type="button"
                kind="tertiary"
                size="sm"
                onClick={() => applyDemoAccount(demo.identifier, demo.password)}
                disabled={submitting}
              >
                {demo.label}
              </Button>
            ))}
          </div>
        </div>
      </Stack>
    </Tile>
  );
}
