"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Checkbox,
  InlineNotification,
  PasswordInput,
  Select,
  SelectItem,
  Stack,
  Tab,
  TabList,
  Tabs,
  TextInput,
  Theme,
  Tile,
} from "@carbon/react";
import { Login, UserFollow } from "@carbon/icons-react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

function storeRoleToken(role: string, token: string, rememberMe: boolean) {
  if (role === "teacher") {
    window.localStorage.setItem("teacher_token", token);
  } else if (role === "student") {
    if (rememberMe) {
      window.localStorage.setItem("proxima_student_access_token", token);
    } else {
      window.sessionStorage.setItem("proxima_student_access_token", token);
    }
  } else if (role === "parent") {
    if (rememberMe) {
      window.localStorage.setItem("proxima_parent_token", token);
    } else {
      window.sessionStorage.setItem("proxima_parent_token", token);
    }
  }
}

export default function UnifiedLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");

  // Sign-in state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);

  // Sign-up state
  const [fullName, setFullName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [role, setRole] = useState("student");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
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

      storeRoleToken(data.role, data.access_token, rememberMe);
      router.push(data.redirect_to || "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: signupEmail.trim(),
          password: signupPassword,
          role,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Could not create account");
      }

      if (data.access_token) {
        storeRoleToken(data.role, data.access_token, true);
        router.push(data.redirect_to || "/");
      } else {
        setSuccess(
          data.message ||
            "Account created! Check your email to confirm, then sign in."
        );
        setMode("signin");
        setEmail(signupEmail.trim());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed");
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
        <div style={{ width: "100%", maxWidth: "460px" }}>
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
                  {mode === "signin"
                    ? "Sign in to your portal"
                    : "Create your account"}
                </h1>
                <p
                  style={{
                    fontSize: "0.875rem",
                    color: "#525252",
                    marginTop: "0.5rem",
                    lineHeight: 1.5,
                  }}
                >
                  {mode === "signin"
                    ? "Teachers, students, and parents sign in here to access their respective dashboards."
                    : "Sign up with your email and select your role."}
                </p>
              </div>

              <Tabs
                selectedIndex={mode === "signin" ? 0 : 1}
                onChange={({ selectedIndex }) => {
                  setError(null);
                  setSuccess(null);
                  setMode(selectedIndex === 0 ? "signin" : "signup");
                }}
              >
                <TabList aria-label="Authentication mode">
                  <Tab>Sign in</Tab>
                  <Tab>Sign up</Tab>
                </TabList>
              </Tabs>

              {error && (
                <InlineNotification
                  kind="error"
                  title="Authentication failed"
                  subtitle={error}
                  onCloseButtonClick={() => setError(null)}
                  lowContrast
                />
              )}

              {success && (
                <InlineNotification
                  kind="success"
                  title="Success"
                  subtitle={success}
                  onCloseButtonClick={() => setSuccess(null)}
                  lowContrast
                />
              )}

              {mode === "signin" ? (
                <form onSubmit={handleSignIn}>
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
              ) : (
                <form onSubmit={handleSignUp}>
                  <Stack gap={5}>
                    <TextInput
                      id="signup-name"
                      labelText="Full name"
                      placeholder="Enter your full name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />

                    <TextInput
                      id="signup-email"
                      labelText="Email address"
                      placeholder="name@proximaclass.edu"
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      required
                    />

                    <PasswordInput
                      id="signup-password"
                      labelText="Password"
                      placeholder="Minimum 6 characters"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      required
                      minLength={6}
                    />

                    <Select
                      id="signup-role"
                      labelText="Role"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                    >
                      <SelectItem value="teacher" text="Teacher" />
                      <SelectItem value="student" text="Student" />
                      <SelectItem value="parent" text="Parent" />
                    </Select>

                    <Button
                      type="submit"
                      renderIcon={UserFollow}
                      disabled={loading}
                      style={{ width: "100%", maxWidth: "100%" }}
                    >
                      {loading ? "Creating account..." : "Create account"}
                    </Button>
                  </Stack>
                </form>
              )}
            </Stack>
          </Tile>
        </div>
      </main>
    </Theme>
  );
}
