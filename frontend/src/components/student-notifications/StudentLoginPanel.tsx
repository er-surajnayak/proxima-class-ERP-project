"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Button,
  ClickableTile,
  Column,
  Grid,
  InlineLoading,
  InlineNotification,
  PasswordInput,
  Tag,
  TextInput,
  Tile,
} from "@carbon/react";
import {
  ArrowRight,
  Login,
  Notification,
  UserAvatar,
} from "@carbon/icons-react";

import {
  getDemoAccounts,
  loginStudent,
  type DemoAccountInfo,
  type LoginResponse,
} from "@/lib/notificationsApi";

interface StudentLoginPanelProps {
  onLoginSuccess: (session: LoginResponse) => void;
  sessionNotice?: string | null;
}

export function StudentLoginPanel({
  onLoginSuccess,
  sessionNotice,
}: StudentLoginPanelProps) {
  const [studentId, setStudentId] = useState("STU2026001");
  const [password, setPassword] = useState("Student@123");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountInfo[]>([]);

  useEffect(() => {
    let active = true;
    getDemoAccounts()
      .then((accounts) => {
        if (active) setDemoAccounts(accounts);
      })
      .catch(() => {
        // Backend may still be starting up; form remains usable manually
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (!studentId.trim() || !password) {
      setErrorMessage("Please enter both your Student ID and password.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await loginStudent(studentId.trim(), password);
      onLoginSuccess(response);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to authenticate student."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="student-login-wrapper">
      <div className="student-login-card">
        <Grid fullWidth>
          <Column lg={8} md={4} sm={4} style={{ marginBottom: "1rem" }}>
            <Tile style={{ height: "100%", padding: "2rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Notification size={24} />
                <span style={{ fontSize: "0.875rem", fontWeight: 600 }}>
                  PROXIMA CLASS ERP
                </span>
              </div>

              <h1 style={{ fontSize: "2rem", fontWeight: 400, marginTop: "1rem" }}>
                Student Notification System
              </h1>
              <p
                style={{
                  marginTop: "0.75rem",
                  color: "var(--cds-text-secondary, #525252)",
                  lineHeight: 1.5,
                }}
              >
                Sign in with your Student ID to receive real-time alerts for
                assignments, attendance (&lt;75% warnings), examination timetables,
                and campus events.
              </p>

              <div
                style={{
                  marginTop: "1.5rem",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.5rem",
                }}
              >
                <Tag type="purple">Assignment</Tag>
                <Tag type="red">Attendance (&lt;75%)</Tag>
                <Tag type="cyan">Examination</Tag>
                <Tag type="green">Event</Tag>
              </div>

              {demoAccounts.length > 0 && (
                <div style={{ marginTop: "2rem" }}>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      color: "var(--cds-text-secondary, #525252)",
                      marginBottom: "0.75rem",
                    }}
                  >
                    Demo Student Accounts (Click to Autofill)
                  </p>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    {demoAccounts.map((acc) => (
                      <ClickableTile
                        key={acc.student_id}
                        onClick={() => {
                          setStudentId(acc.student_id);
                          setPassword(acc.password_hint);
                          setErrorMessage(null);
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "0.5rem",
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: "0.35rem" }}>
                              <UserAvatar size={16} />
                              {acc.student_id} — {acc.full_name}
                            </div>
                            <div
                              style={{
                                fontSize: "0.75rem",
                                color: "var(--cds-text-secondary, #525252)",
                                marginTop: "0.2rem",
                              }}
                            >
                              {acc.department} · Password: <code>{acc.password_hint}</code>
                            </div>
                          </div>
                          <Tag
                            type={acc.attendance_percentage < 75 ? "red" : "green"}
                            size="sm"
                          >
                            {acc.attendance_percentage.toFixed(1)}% Att.
                          </Tag>
                        </div>
                      </ClickableTile>
                    ))}
                  </div>
                </div>
              )}
            </Tile>
          </Column>

          <Column lg={8} md={4} sm={4} style={{ marginBottom: "1rem" }}>
            <Tile style={{ height: "100%", padding: "2rem" }}>
              <h2 style={{ fontSize: "1.5rem", fontWeight: 400, marginBottom: "1.25rem" }}>
                Student Login
              </h2>

              {sessionNotice && (
                <InlineNotification
                  kind="info"
                  title="Session Notice"
                  subtitle={sessionNotice}
                  lowContrast
                  hideCloseButton
                  style={{ marginBottom: "1rem" }}
                />
              )}

              {errorMessage && (
                <InlineNotification
                  kind="error"
                  title="Login Failed"
                  subtitle={errorMessage}
                  lowContrast
                  onCloseButtonClick={() => setErrorMessage(null)}
                  style={{ marginBottom: "1rem" }}
                />
              )}

              <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                <TextInput
                  id="student-id-input"
                  labelText="Student ID"
                  placeholder="e.g., STU2026001"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  required
                />

                <PasswordInput
                  id="student-password-input"
                  labelText="Password"
                  placeholder="Enter your ERP password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <div style={{ marginTop: "0.5rem" }}>
                  {submitting ? (
                    <InlineLoading description="Verifying student credentials..." />
                  ) : (
                    <Button
                      type="submit"
                      renderIcon={Login}
                      style={{ width: "100%", maxWidth: "none" }}
                    >
                      Sign in to Student Portal
                    </Button>
                  )}
                </div>

                <div
                  style={{
                    marginTop: "0.75rem",
                    paddingTop: "1rem",
                    borderTop: "1px solid var(--cds-border-subtle-01, #e0e0e0)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: "0.875rem",
                  }}
                >
                  <span style={{ color: "var(--cds-text-secondary, #525252)" }}>
                    Back to portal selection
                  </span>
                  <Button
                    kind="ghost"
                    size="sm"
                    href="/"
                    renderIcon={ArrowRight}
                  >
                    All Portals
                  </Button>
                </div>
              </form>
            </Tile>
          </Column>
        </Grid>
      </div>
    </div>
  );
}
