"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Button,
  Form,
  InlineLoading,
  InlineNotification,
  Stack,
  Tag,
  TextInput,
  Theme,
  Tile,
} from "@carbon/react";
import { ArrowRight, Camera, Locked, Rocket, TrashCan } from "@carbon/icons-react";
import { completeStudentOnboarding, StudentApiError } from "@/lib/student/api";
import type { StudentProfile } from "@/lib/student/types";

export interface StudentCredentialsSetupProps {
  token: string;
  student: StudentProfile;
  onComplete: () => Promise<void> | void;
}

export function StudentCredentialsSetup({
  token,
  student,
  onComplete,
}: StudentCredentialsSetupProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [phone, setPhone] = useState(
    student.phone && student.phone !== "+91 00000 00000" ? student.phone : "",
  );
  const [guardianName, setGuardianName] = useState(
    student.guardian_name && student.guardian_name !== "Parent / Guardian"
      ? student.guardian_name
      : "",
  );
  const [guardianEmail, setGuardianEmail] = useState(student.guardian_email || "");
  const [guardianPhone, setGuardianPhone] = useState(
    student.guardian_phone && student.guardian_phone !== "+91 00000 00001"
      ? student.guardian_phone
      : "",
  );
  const [mentorName, setMentorName] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(
    student.photo_data_url || null,
  );
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handlePhotoSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select a valid PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > 1_200_000) {
      setErrorMessage("Please select an image smaller than 1.2 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
        setErrorMessage(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (
      phone.trim().length < 7 ||
      guardianName.trim().length < 2 ||
      guardianPhone.trim().length < 7 ||
      mentorName.trim().length < 2
    ) {
      setErrorMessage(
        "Please complete your phone number, guardian details, and class teacher name.",
      );
      return;
    }

    setSaving(true);
    try {
      await completeStudentOnboarding(token, {
        phone: phone.trim(),
        guardian_name: guardianName.trim(),
        guardian_email: guardianEmail.trim() || undefined,
        guardian_phone: guardianPhone.trim(),
        mentor_name: mentorName.trim(),
        photo_data_url: photoDataUrl,
      });
      await onComplete();
    } catch (error) {
      setErrorMessage(
        error instanceof StudentApiError
          ? error.message
          : "Could not save credentials. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Theme theme="g10" style={{ minHeight: "100vh", padding: "2.5rem 1.5rem" }}>
      <div style={{ maxWidth: "740px", marginInline: "auto" }}>
        <Tile className="student-pf-card" style={{ padding: "2rem" }}>
          <Stack gap={6}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
              <div>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.5rem" }}>
                  <Tag type="blue" size="sm" renderIcon={Locked}>
                    {student.student_code}
                  </Tag>
                  <Tag type="teal" size="sm">
                    Step 2 of 2 · Profile Credentials Setup
                  </Tag>
                </div>
                <h1 style={{ fontSize: "1.75rem", fontWeight: 400, margin: 0 }}>
                  Complete Your Student Profile, {student.full_name}
                </h1>
                <p style={{ marginTop: "0.35rem", color: "var(--cds-text-secondary)", fontSize: "0.875rem" }}>
                  Enter your contact, guardian, and class teacher credentials below,
                  then jump straight to your Student ERP Dashboard.
                </p>
              </div>
            </div>

            {errorMessage && (
              <InlineNotification
                kind="error"
                title="Setup incomplete"
                subtitle={errorMessage}
                lowContrast
                onCloseButtonClick={() => setErrorMessage(null)}
              />
            )}

            <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
              <div className="student-pf-avatar">
                {photoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoDataUrl} alt={student.full_name} />
                ) : (
                  <span>{student.avatar_initials}</span>
                )}
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <Button
                  type="button"
                  kind="tertiary"
                  size="sm"
                  renderIcon={Camera}
                  className="student-futuristic-btn"
                  disabled={saving}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {photoDataUrl ? "Change Photo" : "Upload Profile Photo"}
                </Button>
                {photoDataUrl && (
                  <Button
                    type="button"
                    kind="danger--ghost"
                    size="sm"
                    renderIcon={TrashCan}
                    className="student-futuristic-btn student-futuristic-btn--danger"
                    disabled={saving}
                    onClick={() => setPhotoDataUrl(null)}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoSelect}
                style={{ display: "none" }}
              />
            </div>

            <Form onSubmit={handleSubmit}>
              <Stack gap={5}>
                <div className="student-pf-details-grid" style={{ marginTop: 0, paddingTop: "0.75rem" }}>
                  <div className="student-pf-field">
                    <span className="student-pf-field-label">
                      <Locked size={12} /> Registered Email
                    </span>
                    <span className="student-pf-field-value">{student.email}</span>
                  </div>
                  <div className="student-pf-field">
                    <span className="student-pf-field-label">
                      <Locked size={12} /> Class &amp; Batch
                    </span>
                    <span className="student-pf-field-value">
                      {student.program} · Sem {student.semester} ({student.section})
                    </span>
                  </div>
                </div>

                <TextInput
                  id="setup-phone"
                  labelText="Student Phone Number"
                  placeholder="e.g. +91 98450 41209"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={saving}
                  required
                />

                <TextInput
                  id="setup-guardian-name"
                  labelText="Parent / Guardian Full Name"
                  placeholder="e.g. Raghavendra Rao"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  disabled={saving}
                  required
                />

                <TextInput
                  id="setup-guardian-email"
                  labelText="Parent / Guardian Email"
                  placeholder="e.g. parent@example.com"
                  value={guardianEmail}
                  onChange={(e) => setGuardianEmail(e.target.value)}
                  disabled={saving}
                />

                <TextInput
                  id="setup-guardian-phone"
                  labelText="Parent / Guardian Contact Number"
                  placeholder="e.g. +91 98450 11002"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  disabled={saving}
                  required
                />

                <TextInput
                  id="setup-mentor-name"
                  labelText="Class Teacher / Faculty Mentor Name"
                  placeholder="e.g. Dr. Meera Krishnan"
                  value={mentorName}
                  onChange={(e) => setMentorName(e.target.value)}
                  disabled={saving}
                  required
                />

                <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
                  {saving ? (
                    <InlineLoading description="Saving credentials & launching dashboard..." />
                  ) : (
                    <>
                      <Button
                        type="submit"
                        kind="primary"
                        size="lg"
                        renderIcon={Rocket}
                        className="student-futuristic-btn"
                      >
                        Save Credentials &amp; Jump to Dashboard
                      </Button>
                      <Button
                        type="button"
                        kind="ghost"
                        size="lg"
                        renderIcon={ArrowRight}
                        className="student-futuristic-btn"
                        onClick={() => onComplete()}
                      >
                        Skip for now &amp; Go to Dashboard
                      </Button>
                    </>
                  )}
                </div>
              </Stack>
            </Form>
          </Stack>
        </Tile>
      </div>
    </Theme>
  );
}
