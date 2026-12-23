"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Column,
  Grid,
  InlineNotification,
  PasswordInput,
  Tag,
  TextInput,
  Theme,
  Tile,
} from "@carbon/react";
import { Login, Security, UserMultiple } from "@carbon/icons-react";
import { usePortal } from "@/components/PortalContext";

const DEMO_ACCOUNTS = [
  {
    name: "Rajesh Sharma — Multi-Ward Parent (Aarav & Ananya)",
    identifier: "parent.sharma",
    password: "Parent@123",
    badge: "Parent Demo",
    tagType: "blue" as const,
  },
  {
    name: "Sunita Verma — Single-Ward Parent (Rohan Verma)",
    identifier: "parent.verma",
    password: "Parent@123",
    badge: "Access Isolation",
    tagType: "teal" as const,
  },
  {
    name: "Dr. Meera Nair — Exam Controller / Faculty",
    identifier: "faculty.admin",
    password: "Faculty@123",
    badge: "Publish Marks",
    tagType: "purple" as const,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { refreshSession } = usePortal();

  const [identifier, setIdentifier] = useState("parent.sharma");
  const [password, setPassword] = useState("Parent@123");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = (await res.json()) as {
        detail?: string;
        error?: string;
        user?: { role: string };
      };
      if (!res.ok) {
        setError(data.detail ?? data.error ?? "Sign in failed.");
        return;
      }
      await refreshSession();
      router.push(data.user?.role === "faculty" ? "/faculty" : "/");
    } catch {
      setError("Could not reach FastAPI backend. Ensure uvicorn is running on port 8000.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Theme theme="g10">
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", padding: "2rem 1rem" }}>
        <Grid style={{ maxWidth: "1040px", width: "100%" }}>
          <Column lg={8} md={4} sm={4} style={{ marginBottom: "1.5rem" }}>
            <Theme theme="g100">
              <Tile style={{ height: "100%", padding: "2.5rem" }}>
                <Tag type="blue" size="md">
                  Proxima Class ERP • Parents Portal
                </Tag>
                <h1 style={{ fontSize: "2rem", fontWeight: 600, marginTop: "1.25rem" }}>
                  Marks &amp; Academic Performance Monitor
                </h1>
                <p style={{ color: "#c6c6c6", marginTop: "1rem", lineHeight: 1.6 }}>
                  Powered by IBM Carbon Design System and FastAPI. Securely monitor your
                  ward&apos;s internal assessment marks, semester examination results,
                  subject-wise analytics, alerts, and official PDF reports.
                </p>

                <div style={{ marginTop: "2.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
                    <Security size={20} style={{ color: "#42be65", flexShrink: 0 }} />
                    <span style={{ fontSize: "0.875rem", color: "#f4f4f4" }}>
                      Strict parent-to-ward access isolation enforced by FastAPI session auth.
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
                    <UserMultiple size={20} style={{ color: "#78a9ff", flexShrink: 0 }} />
                    <span style={{ fontSize: "0.875rem", color: "#f4f4f4" }}>
                      Multi-ward switching for parents with multiple enrolled students.
                    </span>
                  </div>
                </div>
              </Tile>
            </Theme>
          </Column>

          <Column lg={8} md={4} sm={4}>
            <Tile style={{ backgroundColor: "#ffffff", padding: "2.5rem" }}>
              <h2 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Parent &amp; Portal Sign In</h2>
              <p style={{ fontSize: "0.875rem", color: "#525252", marginTop: "0.25rem" }}>
                Sign in with your registered username or email and password.
              </p>

              <form
                onSubmit={handleSubmit}
                style={{ marginTop: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}
              >
                <TextInput
                  id="login-identifier"
                  labelText="Username or Email"
                  placeholder="parent.sharma or sharma.parent@proxima.edu"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />

                <PasswordInput
                  id="login-password"
                  labelText="Password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                {error && (
                  <InlineNotification
                    kind="error"
                    title="Authentication Error"
                    subtitle={error}
                    hideCloseButton
                    lowContrast
                  />
                )}

                <Button
                  type="submit"
                  renderIcon={Login}
                  disabled={submitting}
                  style={{ width: "100%", maxWidth: "100%" }}
                >
                  {submitting ? "Signing in..." : "Sign In to Portal"}
                </Button>
              </form>

              <div style={{ marginTop: "2rem", paddingTop: "1.25rem", borderTop: "1px solid #e0e0e0" }}>
                <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "#525252", marginBottom: "0.75rem" }}>
                  DEMO CREDENTIALS (CLICK TO AUTOFILL)
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {DEMO_ACCOUNTS.map((acct) => (
                    <button
                      key={acct.identifier}
                      type="button"
                      onClick={() => {
                        setIdentifier(acct.identifier);
                        setPassword(acct.password);
                        setError(null);
                      }}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        width: "100%",
                        padding: "0.75rem",
                        border: "1px solid #e0e0e0",
                        background: "#f4f4f4",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#161616" }}>
                          {acct.name}
                        </div>
                        <div style={{ fontSize: "0.75rem", fontFamily: "monospace", color: "#525252" }}>
                          {acct.identifier} / {acct.password}
                        </div>
                      </div>
                      <Tag type={acct.tagType} size="sm">
                        {acct.badge}
                      </Tag>
                    </button>
                  ))}
                </div>
              </div>
            </Tile>
          </Column>
        </Grid>
      </div>
    </Theme>
  );
}

