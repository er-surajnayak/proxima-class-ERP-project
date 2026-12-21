"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Checkbox,
  InlineNotification,
  PasswordInput,
  Stack,
  TextInput,
  Theme,
  Tile,
} from "@carbon/react";
import { Login } from "@carbon/icons-react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export default function UnifiedLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          remember_me: rememberMe,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Invalid email/ID or password");
      }

      if (data.role === "teacher") {
        window.localStorage.setItem("teacher_token", data.access_token);
      } else if (data.role === "student") {
        if (rememberMe) {
          window.localStorage.setItem(
            "proxima_student_access_token",
            data.access_token
          );
        } else {
          window.sessionStorage.setItem(
            "proxima_student_access_token",
            data.access_token
          );
        }
      } else if (data.role === "parent") {
        if (rememberMe) {
          window.localStorage.setItem("proxima_parent_token", data.access_token);
        } else {
          window.sessionStorage.setItem(
            "proxima_parent_token",
            data.access_token
          );
        }
      }

      router.push(data.redirect_to || "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Theme theme="g10">
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#f4f4f4",
          padding: "2rem 1rem",
        }}
      >
        <div style={{ width: "100%", maxWidth: "440px" }}>
          <Tile
            style={{
              backgroundColor: "#ffffff",
              border: "1px solid #e0e0e0",
              padding: "2.5rem",
            }}
          >
            <Stack gap={6}>
              <div>
                <p
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "#0f62fe",
                    marginBottom: "0.5rem",
                  }}
                >
                  Proxima Class ERP
                </p>
                <h1
                  style={{
                    fontSize: "1.75rem",
                    fontWeight: 600,
                    lineHeight: 1.25,
                    color: "#161616",
                    margin: 0,
                  }}
                >
                  Sign in to your portal
                </h1>
                <p
                  style={{
                    fontSize: "0.875rem",
                    color: "#525252",
                    marginTop: "0.5rem",
                    lineHeight: 1.5,
                  }}
                >
                  Teachers, students, and parents sign in here to access their
                  respective dashboards.
                </p>
              </div>

              {error && (
                <InlineNotification
                  kind="error"
                  title="Authentication failed"
                  subtitle={error}
                  onCloseButtonClick={() => setError(null)}
                  lowContrast
                />
              )}

              <form onSubmit={handleSubmit}>
                <Stack gap={5}>
                  <TextInput
                    id="login-email"
                    labelText="Email or Student ID"
                    placeholder="name@proximaclass.edu"
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />

                  <PasswordInput
                    id="login-password"
                    labelText="Password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />

                  <Checkbox
                    id="remember-me"
                    labelText="Keep me signed in"
                    checked={rememberMe}
                    onChange={(_, { checked }) => setRememberMe(checked)}
                  />

                  <Button
                    type="submit"
                    renderIcon={Login}
                    disabled={loading}
                    style={{ width: "100%", maxWidth: "100%" }}
                  >
                    {loading ? "Signing in..." : "Sign in"}
                  </Button>
                </Stack>
              </form>
            </Stack>
          </Tile>
        </div>
      </main>
    </Theme>
  );
}
