"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Button,
  Checkbox,
  ContentSwitcher,
  Form,
  InlineLoading,
  InlineNotification,
  NumberInput,
  PasswordInput,
  Stack,
  Switch,
  Tag,
  TextInput,
  Tile,
} from "@carbon/react";
import { ArrowRight, Camera, Education, TrashCan, UserFollow } from "@carbon/icons-react";
import {
  loginStudent,
  registerStudent,
  StudentApiError,
} from "@/lib/student/api";
import type { StudentLoginResponse } from "@/lib/student/types";

export interface StudentLoginFormProps {
  /** Called after FastAPI authenticates or registers the student. */
  onSuccess: (
    session: StudentLoginResponse,
    rememberMe: boolean,
    isNewRegistration?: boolean,
  ) => void;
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");

  // Sign-in state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);

  // Sign-up state
  const [fullName, setFullName] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [email, setEmail] = useState("");
  const [program, setProgram] = useState("B.Tech Computer Science & Engineering");
  const [semester, setSemester] = useState(1);
  const [section, setSection] = useState("CSE-A");
  const [batch, setBatch] = useState("2026-2030");
  const [guardianName, setGuardianName] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoSkipped, setPhotoSkipped] = useState(false);
  const [regPassword, setRegPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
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
      onSuccess(session, rememberMe, false);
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

  function handlePhotoSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select a PNG, JPG, or WebP image for your profile picture.");
      return;
    }
    if (file.size > 1_200_000) {
      setErrorMessage("Profile picture must be smaller than 1.2 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
        setPhotoSkipped(false);
        setErrorMessage(null);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleSkipPhoto() {
    setPhotoDataUrl(null);
    setPhotoSkipped(true);
  }

  async function handleSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (
      fullName.trim().length < 2 ||
      studentCode.trim().length < 3 ||
      !email.includes("@") ||
      !guardianEmail.includes("@") ||
      guardianPhone.trim().length < 7 ||
      regPassword.length < 8
    ) {
      setErrorMessage(
        "Fill in your full name, Student ID, student email, parent/guardian email & phone, and a password of at least 8 characters.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const session = await registerStudent({
        full_name: fullName.trim(),
        student_code: studentCode.trim(),
        email: email.trim(),
        password: regPassword,
        program: program.trim() || "B.Tech Computer Science & Engineering",
        semester,
        section: section.trim() || "A",
        batch: batch.trim() || "2026-2030",
        guardian_name: guardianName.trim() || "Parent / Guardian",
        guardian_email: guardianEmail.trim(),
        guardian_phone: guardianPhone.trim(),
        photo_data_url: photoSkipped ? null : photoDataUrl,
      });
      onSuccess(session, true, true);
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
    setMode("signin");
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
            {mode === "signin"
              ? "Sign in to Proxima Class"
              : "Create Student Account"}
          </h2>
          <p
            style={{
              marginTop: "0.375rem",
              color: "var(--cds-text-secondary)",
              fontSize: "0.875rem",
            }}
          >
            {mode === "signin"
              ? "Use your Student Roll ID or university email to access timetable, attendance, assignments, and semester results."
              : "Register your student account, then complete your profile credentials before jumping to the dashboard."}
          </p>
        </div>

        <ContentSwitcher
          selectedIndex={mode === "signin" ? 0 : 1}
          onChange={(data) => {
            setMode(data.index === 0 ? "signin" : "signup");
            setErrorMessage(null);
          }}
        >
          <Switch name="signin" text="Sign In" />
          <Switch name="signup" text="Sign Up" />
        </ContentSwitcher>

        {errorMessage && (
          <InlineNotification
            kind="error"
            title={mode === "signin" ? "Authentication failed" : "Registration failed"}
            subtitle={errorMessage}
            lowContrast
            onCloseButtonClick={() => setErrorMessage(null)}
          />
        )}

        {mode === "signin" ? (
          <Form onSubmit={handleSignIn}>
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
                  className="student-futuristic-btn"
                  style={{ width: "100%", maxWidth: "100%" }}
                >
                  Sign in to Student Dashboard
                </Button>
              )}
            </Stack>
          </Form>
        ) : (
          <Form onSubmit={handleSignUp}>
            <Stack gap={4}>
              <TextInput
                id="reg-full-name"
                labelText="Full Name"
                placeholder="e.g. Rohan Verma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={submitting}
                required
              />

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <TextInput
                  id="reg-student-code"
                  labelText="Student ID / Roll No"
                  placeholder="STU-2026-0991"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  disabled={submitting}
                  required
                />
                <TextInput
                  id="reg-section"
                  labelText="Section"
                  placeholder="CSE-A"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <TextInput
                id="reg-email"
                labelText="Institutional Email"
                placeholder="rohan.v@proximaclass.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                required
              />

              <TextInput
                id="reg-program"
                labelText="Program / Branch"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                disabled={submitting}
                required
              />

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <NumberInput
                  id="reg-semester"
                  label="Semester"
                  min={1}
                  max={12}
                  value={semester}
                  onChange={(_, state) =>
                    setSemester(Number(state.value) || 1)
                  }
                  disabled={submitting}
                />
                <TextInput
                  id="reg-batch"
                  labelText="Academic Batch"
                  value={batch}
                  onChange={(e) => setBatch(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "1rem",
                  flexWrap: "wrap",
                  padding: "0.75rem",
                  border: "1px solid var(--cds-border-subtle-01)",
                  backgroundColor: "var(--cds-layer-02)",
                }}
              >
                <div className="student-pf-avatar" style={{ width: "56px", height: "56px", fontSize: "1.1rem" }}>
                  {photoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photoDataUrl} alt="Student preview" />
                  ) : (
                    <span>
                      {(fullName
                        .trim()
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase() || "")
                        .join("")) || "ST"}
                    </span>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: "180px" }}>
                  <p style={{ margin: "0 0 0.35rem", fontSize: "0.75rem", color: "var(--cds-text-secondary)" }}>
                    Profile Picture (Optional)
                  </p>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                    <Button
                      type="button"
                      kind="tertiary"
                      size="sm"
                      renderIcon={Camera}
                      className="student-futuristic-btn"
                      disabled={submitting}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {photoDataUrl ? "Change Photo" : "Add Profile Picture"}
                    </Button>
                    {photoDataUrl ? (
                      <Button
                        type="button"
                        kind="danger--ghost"
                        size="sm"
                        renderIcon={TrashCan}
                        className="student-futuristic-btn student-futuristic-btn--danger"
                        disabled={submitting}
                        onClick={handleSkipPhoto}
                      >
                        Remove
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        kind="ghost"
                        size="sm"
                        className="student-futuristic-btn"
                        disabled={submitting}
                        onClick={handleSkipPhoto}
                      >
                        {photoSkipped ? "Skipped for now" : "Skip for now"}
                      </Button>
                    )}
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoSelect}
                  style={{ display: "none" }}
                />
              </div>

              <TextInput
                id="reg-guardian-name"
                labelText="Parent / Guardian Name (Optional)"
                placeholder="e.g. Mahesh Verma"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                disabled={submitting}
              />

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <TextInput
                  id="reg-guardian-email"
                  labelText="Parent / Guardian Email"
                  placeholder="parent@example.com"
                  value={guardianEmail}
                  onChange={(e) => setGuardianEmail(e.target.value)}
                  disabled={submitting}
                  required
                />
                <TextInput
                  id="reg-guardian-phone"
                  labelText="Parent / Guardian Phone"
                  placeholder="+91 98111 99887"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <PasswordInput
                id="reg-password"
                labelText="Create Password (min 8 characters)"
                placeholder="Create a strong password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                disabled={submitting}
                required
              />

              {submitting ? (
                <InlineLoading description="Creating student account..." />
              ) : (
                <Button
                  type="submit"
                  kind="primary"
                  size="lg"
                  renderIcon={UserFollow}
                  className="student-futuristic-btn"
                  style={{ width: "100%", maxWidth: "100%" }}
                >
                  Sign Up &amp; Enter Credentials
                </Button>
              )}
            </Stack>
          </Form>
        )}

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
                className="student-futuristic-btn"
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
