"use client";

import "@carbon/styles/css/styles.css";

import React, { useEffect, useState } from "react";
import {
  Button,
  Checkbox,
  ClickableTile,
  Column,
  Form,
  Grid,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderName,
  InlineLoading,
  InlineNotification,
  PasswordInput,
  Stack,
  Tag,
  TextInput,
  Theme,
  Tile,
} from "@carbon/react";
import {
  ArrowRight,
  Calendar,
  Chat,
  Education,
  Login,
  Logout,
  Security,
  UserAvatar,
  View,
} from "@carbon/icons-react";

interface StudentSummary {
  id: string;
  name: string;
  grade: string;
  section: string;
  roll_number: string;
}

interface ParentProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  students: StudentSummary[];
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

const TOKEN_KEY = "proxima_parent_token";

const PARENT_MODULES = [
  {
    title: "Attendance",
    description: "Daily attendance records and absence alerts.",
    icon: Calendar,
    tag: "P-Attendance",
  },
  {
    title: "Marks & Progress",
    description: "Subject-wise exam scores and term report cards.",
    icon: Education,
    tag: "P-Marks",
  },
  {
    title: "Student Profile",
    description: "Academic profile, class details, and roll numbers.",
    icon: UserAvatar,
    tag: "P-Student",
  },
  {
    title: "Teacher Chatbox",
    description: "Direct messaging with class and subject teachers.",
    icon: Chat,
    tag: "P-Chatbox",
  },
  {
    title: "View-Only Access",
    description: "Read-only academic circulars and fee statements.",
    icon: View,
    tag: "P-View-Only",
  },
];

export default function ParentLoginDashboardPage() {
  const [email, setEmail] = useState("parent@proximaclass.edu");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [parent, setParent] = useState<ParentProfile | null>(null);

  useEffect(() => {
    const token =
      localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
    if (!token) {
      setCheckingSession(false);
      return;
    }

    fetch(`${API_BASE}/api/v1/parents/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Session expired");
        return (await res.json()) as ParentProfile;
      })
      .then((profile) => setParent(profile))
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(TOKEN_KEY);
      })
      .finally(() => setCheckingSession(false));
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/v1/parents/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          remember_me: rememberMe,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.detail || "Unable to sign in. Please try again.");
      }

      if (rememberMe) {
        localStorage.setItem(TOKEN_KEY, data.access_token);
      } else {
        sessionStorage.setItem(TOKEN_KEY, data.access_token);
      }
      setParent(data.parent);
      setPassword("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network error connecting to FastAPI backend."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await fetch(`${API_BASE}/api/v1/parents/logout`, { method: "POST" });
    } catch {
      // Ignore network errors on logout
    }
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    setParent(null);
  }

  return (
    <Theme theme="g10">
      <div style={{ minHeight: "100vh", backgroundColor: "var(--cds-background)" }}>
        <Header aria-label="Proxima Class ERP Parent Portal">
          <HeaderName href="/" prefix="Proxima Class ERP">
            Parent Portal
          </HeaderName>
          {parent && (
            <HeaderGlobalBar>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  paddingRight: "0.75rem",
                }}
              >
                <Tag type="cool-gray" size="sm">
                  {parent.email}
                </Tag>
              </div>
              <HeaderGlobalAction
                aria-label="Sign out"
                tooltipAlignment="end"
                onClick={handleLogout}
              >
                <Logout size={20} />
              </HeaderGlobalAction>
            </HeaderGlobalBar>
          )}
        </Header>

        <main style={{ paddingTop: "4.5rem", paddingBottom: "3rem" }}>
          <Grid>
            {checkingSession ? (
              <Column lg={16} md={8} sm={4}>
                <Tile style={{ padding: "2rem" }}>
                  <InlineLoading description="Verifying parent session..." />
                </Tile>
              </Column>
            ) : parent ? (
              <>
                <Column lg={16} md={8} sm={4} style={{ marginBottom: "1.5rem" }}>
                  <Tile style={{ padding: "1.5rem" }}>
                    <Stack gap={3}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "1rem",
                        }}
                      >
                        <div>
                          <Tag type="blue" size="sm">
                            Parent Account
                          </Tag>
                          <h1
                            style={{
                              fontSize: "1.75rem",
                              fontWeight: 600,
                              marginTop: "0.5rem",
                            }}
                          >
                            Welcome, {parent.name}
                          </h1>
                          <p
                            style={{
                              color: "var(--cds-text-secondary)",
                              marginTop: "0.25rem",
                            }}
                          >
                            Signed in as <strong>{parent.email}</strong>
                            {parent.phone ? ` · ${parent.phone}` : ""}
                          </p>
                        </div>
                        <Button
                          kind="secondary"
                          renderIcon={Logout}
                          onClick={handleLogout}
                        >
                          Sign out
                        </Button>
                      </div>
                    </Stack>
                  </Tile>
                </Column>

                <Column lg={16} md={8} sm={4} style={{ marginBottom: "1.5rem" }}>
                  <h2
                    style={{
                      fontSize: "1.125rem",
                      fontWeight: 600,
                      marginBottom: "0.75rem",
                    }}
                  >
                    Linked Students
                  </h2>
                  <Grid narrow>
                    {parent.students.map((student) => (
                      <Column key={student.id} lg={8} md={4} sm={4}>
                        <Tile style={{ padding: "1.25rem", marginBottom: "1rem" }}>
                          <Stack gap={2}>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                              }}
                            >
                              <strong>{student.name}</strong>
                              <Tag type="teal" size="sm">
                                {student.roll_number}
                              </Tag>
                            </div>
                            <span style={{ color: "var(--cds-text-secondary)" }}>
                              {student.grade} · Section {student.section}
                            </span>
                          </Stack>
                        </Tile>
                      </Column>
                    ))}
                  </Grid>
                </Column>

                <Column lg={16} md={8} sm={4}>
                  <h2
                    style={{
                      fontSize: "1.125rem",
                      fontWeight: 600,
                      marginBottom: "0.75rem",
                    }}
                  >
                    Parent Portal Modules
                  </h2>
                  <Grid narrow>
                    {PARENT_MODULES.map((mod) => {
                      const Icon = mod.icon;
                      return (
                        <Column key={mod.title} lg={5} md={4} sm={4}>
                          <ClickableTile
                            href="#parent-modules"
                            style={{
                              padding: "1.25rem",
                              marginBottom: "1rem",
                              minHeight: "9rem",
                            }}
                          >
                            <Stack gap={3}>
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                }}
                              >
                                <Icon size={24} />
                                <Tag type="cool-gray" size="sm">
                                  {mod.tag}
                                </Tag>
                              </div>
                              <div>
                                <h3 style={{ fontSize: "1rem", fontWeight: 600 }}>
                                  {mod.title}
                                </h3>
                                <p
                                  style={{
                                    fontSize: "0.875rem",
                                    color: "var(--cds-text-secondary)",
                                    marginTop: "0.25rem",
                                  }}
                                >
                                  {mod.description}
                                </p>
                              </div>
                            </Stack>
                          </ClickableTile>
                        </Column>
                      );
                    })}
                  </Grid>
                </Column>
              </>
            ) : (
              <>
                <Column lg={7} md={4} sm={4} style={{ marginBottom: "1.5rem" }}>
                  <Tile style={{ padding: "2rem", height: "100%" }}>
                    <Stack gap={5}>
                      <div>
                        <Tag type="blue" size="md">
                          Parent Portal
                        </Tag>
                        <h1
                          style={{
                            fontSize: "2rem",
                            fontWeight: 600,
                            marginTop: "0.75rem",
                            lineHeight: 1.2,
                          }}
                        >
                          Proxima Class ERP
                        </h1>
                        <p
                          style={{
                            color: "var(--cds-text-secondary)",
                            marginTop: "0.75rem",
                            lineHeight: 1.5,
                          }}
                        >
                          Sign in to monitor your child&apos;s attendance, exam
                          marks, teacher messages, and academic circulars in one
                          place.
                        </p>
                      </div>

                      <Stack gap={3}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <Security size={20} />
                          <span>Role-based parent authentication via FastAPI</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <Education size={20} />
                          <span>Real-time marks, attendance, and student profile</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <Chat size={20} />
                          <span>Direct teacher communication &amp; circulars</span>
                        </div>
                      </Stack>

                      <Tile
                        style={{
                          backgroundColor: "var(--cds-layer-02)",
                          padding: "1rem",
                        }}
                      >
                        <p style={{ fontSize: "0.875rem", fontWeight: 600 }}>
                          Demo Parent Credentials (Development)
                        </p>
                        <p
                          style={{
                            fontSize: "0.8125rem",
                            color: "var(--cds-text-secondary)",
                            marginTop: "0.25rem",
                          }}
                        >
                          Email: <code>parent@proximaclass.edu</code>
                          <br />
                          Password: <code>Parent@123</code>
                        </p>
                      </Tile>
                    </Stack>
                  </Tile>
                </Column>

                <Column lg={9} md={4} sm={4}>
                  <Tile style={{ padding: "2rem" }}>
                    <Form onSubmit={handleLogin}>
                      <Stack gap={6}>
                        <div>
                          <h2 style={{ fontSize: "1.5rem", fontWeight: 600 }}>
                            Parent Sign In
                          </h2>
                          <p
                            style={{
                              fontSize: "0.875rem",
                              color: "var(--cds-text-secondary)",
                              marginTop: "0.25rem",
                            }}
                          >
                            Enter your registered parent email and password.
                          </p>
                        </div>

                        {error && (
                          <InlineNotification
                            kind="error"
                            title="Sign-in failed"
                            subtitle={error}
                            onCloseButtonClick={() => setError(null)}
                          />
                        )}

                        <TextInput
                          id="parent-email"
                          type="email"
                          labelText="Parent Email"
                          placeholder="parent@proximaclass.edu"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                        />

                        <PasswordInput
                          id="parent-password"
                          labelText="Password"
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                        />

                        <Checkbox
                          id="parent-remember-me"
                          labelText="Keep me signed in on this device"
                          checked={rememberMe}
                          onChange={(_, { checked }) => setRememberMe(checked)}
                        />

                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "1rem",
                          }}
                        >
                          <Button
                            type="submit"
                            renderIcon={loading ? undefined : ArrowRight}
                            disabled={loading}
                          >
                            {loading ? "Signing in..." : "Sign in to Parent Portal"}
                          </Button>
                          <Button kind="ghost" href="/" renderIcon={Login}>
                            Back to Portal Selection
                          </Button>
                        </div>
                      </Stack>
                    </Form>
                  </Tile>
                </Column>
              </>
            )}
          </Grid>
        </main>
      </div>
    </Theme>
  );
}
