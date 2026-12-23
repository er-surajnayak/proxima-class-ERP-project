"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  Button,
  InlineNotification,
  Modal,
  PasswordInput,
  Stack,
  Tag,
  TextInput,
  Tile,
} from "@carbon/react";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Locked,
  Logout,
  Password,
  TrashCan,
  UserProfile,
} from "@carbon/icons-react";
import {
  changeStudentPassword,
  StudentApiError,
  updateStudentProfile,
} from "@/lib/student/api";
import type { StudentProfile } from "@/lib/student/types";

export interface StudentProfileCardProps {
  token: string;
  student: StudentProfile;
  attendancePct: number;
  onProfileUpdated: (updated: StudentProfile) => void;
  onLogout: () => void;
}

export function StudentProfileCard({
  token,
  student,
  attendancePct,
  onProfileUpdated,
  onLogout,
}: StudentProfileCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [fullProfileOpen, setFullProfileOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  // Editable phone & photo state inside Full Profile modal
  const [phoneInput, setPhoneInput] = useState(student.phone);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    kind: "success" | "error";
    title: string;
    subtitle: string;
  } | null>(null);

  // Change Password modal state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    kind: "success" | "error";
    title: string;
    subtitle: string;
  } | null>(null);

  const isAttendanceLow = attendancePct < 75;

  function openFullProfile() {
    setPhoneInput(student.phone);
    setProfileFeedback(null);
    setFullProfileOpen(true);
  }

  function openPasswordModal() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordFeedback(null);
    setPasswordModalOpen(true);
  }

  async function handleSavePhone() {
    setProfileFeedback(null);
    const trimmed = phoneInput.trim();
    if (trimmed.length < 7) {
      setProfileFeedback({
        kind: "error",
        title: "Invalid phone number",
        subtitle: "Enter at least 7 digits/characters for your contact number.",
      });
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await updateStudentProfile(token, { phone: trimmed });
      onProfileUpdated(updated);
      setProfileFeedback({
        kind: "success",
        title: "Phone number updated",
        subtitle: `Saved contact number: ${updated.phone}`,
      });
    } catch (error) {
      setProfileFeedback({
        kind: "error",
        title: "Update failed",
        subtitle:
          error instanceof StudentApiError
            ? error.message
            : "Unable to update phone number.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  function handlePhotoSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setProfileFeedback({
        kind: "error",
        title: "Unsupported file type",
        subtitle: "Please choose a PNG, JPG, or WebP image.",
      });
      return;
    }
    if (file.size > 1_200_000) {
      setProfileFeedback({
        kind: "error",
        title: "Image too large",
        subtitle: "Please select a profile image under 1.2 MB.",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      setSavingProfile(true);
      setProfileFeedback(null);
      try {
        const updated = await updateStudentProfile(token, {
          photo_data_url: dataUrl,
        });
        onProfileUpdated(updated);
        setProfileFeedback({
          kind: "success",
          title: "Profile photo updated",
          subtitle: "Your new avatar is now active across the Student Portal.",
        });
      } catch (error) {
        setProfileFeedback({
          kind: "error",
          title: "Photo upload failed",
          subtitle:
            error instanceof StudentApiError
              ? error.message
              : "Could not save profile photo.",
        });
      } finally {
        setSavingProfile(false);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleClearPhoto() {
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      const updated = await updateStudentProfile(token, { photo_data_url: "" });
      onProfileUpdated(updated);
      setProfileFeedback({
        kind: "success",
        title: "Profile photo removed",
        subtitle: "Reverted to your initials placeholder.",
      });
    } catch (error) {
      setProfileFeedback({
        kind: "error",
        title: "Could not remove photo",
        subtitle:
          error instanceof StudentApiError
            ? error.message
            : "Unable to clear profile photo.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit() {
    setPasswordFeedback(null);
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordFeedback({
        kind: "error",
        title: "Missing fields",
        subtitle: "Please fill in your current and new password.",
      });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordFeedback({
        kind: "error",
        title: "Password too short",
        subtitle: "New password must be at least 8 characters.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        kind: "error",
        title: "Passwords do not match",
        subtitle: "Confirm password must match the new password.",
      });
      return;
    }

    setChangingPassword(true);
    try {
      await changeStudentPassword(token, {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPasswordFeedback({
        kind: "success",
        title: "Password updated",
        subtitle: "Use your new password the next time you sign in.",
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      setPasswordFeedback({
        kind: "error",
        title: "Password change failed",
        subtitle:
          error instanceof StudentApiError
            ? error.message
            : "Could not update password.",
      });
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <>
      <Tile className="student-pf-card">
        <div className="student-pf-header">
          <div className="student-pf-identity">
            <div className="student-pf-avatar" aria-label="Student avatar">
              {student.photo_data_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={student.photo_data_url} alt={student.full_name} />
              ) : (
                <span>{student.avatar_initials}</span>
              )}
            </div>

            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "0.45rem",
                  marginBottom: "0.35rem",
                }}
              >
                <Tag type="blue" size="sm" renderIcon={Locked}>
                  {student.student_code}
                </Tag>
                <Tag type={isAttendanceLow ? "red" : "green"} size="sm">
                  Attendance: {attendancePct.toFixed(1)}%
                </Tag>
                <Tag type="purple" size="sm">
                  {student.academic_standing}
                </Tag>
              </div>

              <h1 style={{ fontSize: "1.5rem", fontWeight: 500, margin: 0 }}>
                {student.full_name}
              </h1>
              <p
                style={{
                  margin: "0.2rem 0 0",
                  fontSize: "0.8125rem",
                  color: "var(--cds-text-secondary)",
                }}
              >
                {student.program} · Section {student.section} · Last login:{" "}
                {student.last_login}
              </p>
            </div>
          </div>

          <div className="student-pf-actions">
            <Button
              kind="primary"
              size="sm"
              renderIcon={UserProfile}
              className="student-futuristic-btn"
              onClick={openFullProfile}
            >
              View Full Profile
            </Button>
            <Button
              kind="tertiary"
              size="sm"
              renderIcon={Password}
              className="student-futuristic-btn"
              onClick={openPasswordModal}
            >
              Change Password
            </Button>
            <Button
              kind="danger--tertiary"
              size="sm"
              renderIcon={Logout}
              className="student-futuristic-btn student-futuristic-btn--danger"
              onClick={onLogout}
            >
              Logout
            </Button>
          </div>
        </div>

        <div className="student-pf-mobile-toggle">
          <Button
            kind="ghost"
            size="sm"
            renderIcon={mobileExpanded ? ChevronUp : ChevronDown}
            className="student-futuristic-btn"
            onClick={() => setMobileExpanded((prev) => !prev)}
          >
            {mobileExpanded ? "Show less" : "View more"}
          </Button>
        </div>

        <div
          className={`student-pf-details-grid${
            mobileExpanded ? "" : " is-collapsed-mobile"
          }`}
        >
          <div className="student-pf-field">
            <span className="student-pf-field-label">
              <Locked size={12} /> Class &amp; Academic Year
            </span>
            <span className="student-pf-field-value">
              Semester {student.semester} · {student.section} ({student.batch})
            </span>
          </div>

          <div className="student-pf-field">
            <span className="student-pf-field-label">
              <Locked size={12} /> Institutional Email
            </span>
            <span className="student-pf-field-value">{student.email}</span>
          </div>

          <div className="student-pf-field">
            <span className="student-pf-field-label">
              <Locked size={12} /> Class Teacher / Mentor
            </span>
            <span className="student-pf-field-value">{student.mentor_name}</span>
          </div>

          <div className="student-pf-field">
            <span className="student-pf-field-label">
              <Locked size={12} /> Guardian Contact
            </span>
            <span className="student-pf-field-value">
              {student.guardian_name} ({student.guardian_phone}) · {student.guardian_email}
            </span>
          </div>

          <div className="student-pf-field">
            <span className="student-pf-field-label">Student Phone (Editable)</span>
            <span className="student-pf-field-value">{student.phone}</span>
          </div>
        </div>
      </Tile>

      {/* Hidden file input for photo upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handlePhotoSelect}
        style={{ display: "none" }}
      />

      {/* Full Profile & Editable Fields Modal */}
      <Modal
        open={fullProfileOpen}
        modalHeading="Student Profile & Credentials"
        modalLabel={`${student.student_code} · Read-only fields are locked by Teacher/Admin`}
        primaryButtonText={savingProfile ? "Saving..." : "Save Phone Number"}
        secondaryButtonText="Close"
        primaryButtonDisabled={savingProfile}
        onRequestClose={() => setFullProfileOpen(false)}
        onRequestSubmit={handleSavePhone}
      >
        <Stack gap={5}>
          {profileFeedback && (
            <InlineNotification
              kind={profileFeedback.kind}
              title={profileFeedback.title}
              subtitle={profileFeedback.subtitle}
              lowContrast
              onCloseButtonClick={() => setProfileFeedback(null)}
            />
          )}

          <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
            <div className="student-pf-avatar">
              {student.photo_data_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={student.photo_data_url} alt={student.full_name} />
              ) : (
                <span>{student.avatar_initials}</span>
              )}
            </div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <Button
                kind="tertiary"
                size="sm"
                renderIcon={Camera}
                className="student-futuristic-btn"
                disabled={savingProfile}
                onClick={() => fileInputRef.current?.click()}
              >
                {student.photo_data_url ? "Change Photo" : "Upload Photo"}
              </Button>
              {student.photo_data_url && (
                <Button
                  kind="danger--ghost"
                  size="sm"
                  renderIcon={TrashCan}
                  className="student-futuristic-btn student-futuristic-btn--danger"
                  disabled={savingProfile}
                  onClick={handleClearPhoto}
                >
                  Remove Photo
                </Button>
              )}
            </div>
          </div>

          <TextInput
            id="pf-phone-edit"
            labelText="Student Phone Number (Editable)"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            disabled={savingProfile}
          />

          <div className="student-pf-details-grid" style={{ marginTop: "0.25rem" }}>
            <div className="student-pf-field">
              <span className="student-pf-field-label">
                <Locked size={12} /> Full Name
              </span>
              <span className="student-pf-field-value">{student.full_name}</span>
            </div>
            <div className="student-pf-field">
              <span className="student-pf-field-label">
                <Locked size={12} /> Roll Number / Student ID
              </span>
              <span className="student-pf-field-value">{student.student_code}</span>
            </div>
            <div className="student-pf-field">
              <span className="student-pf-field-label">
                <Locked size={12} /> Program &amp; Section
              </span>
              <span className="student-pf-field-value">
                {student.program} ({student.section})
              </span>
            </div>
            <div className="student-pf-field">
              <span className="student-pf-field-label">
                <Locked size={12} /> Academic Year / Semester
              </span>
              <span className="student-pf-field-value">
                {student.batch} · Semester {student.semester}
              </span>
            </div>
            <div className="student-pf-field">
              <span className="student-pf-field-label">
                <Locked size={12} /> Email
              </span>
              <span className="student-pf-field-value">{student.email}</span>
            </div>
            <div className="student-pf-field">
              <span className="student-pf-field-label">
                <Locked size={12} /> Class Teacher
              </span>
              <span className="student-pf-field-value">{student.mentor_name}</span>
            </div>
            <div className="student-pf-field">
              <span className="student-pf-field-label">
                <Locked size={12} /> Parent / Guardian
              </span>
              <span className="student-pf-field-value">
                {student.guardian_name} · {student.guardian_phone} · {student.guardian_email}
              </span>
            </div>
            <div className="student-pf-field">
              <span className="student-pf-field-label">Last Login</span>
              <span className="student-pf-field-value">{student.last_login}</span>
            </div>
          </div>
        </Stack>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        open={passwordModalOpen}
        modalHeading="Change Student Password"
        modalLabel={student.student_code}
        primaryButtonText={changingPassword ? "Updating..." : "Update Password"}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={changingPassword}
        onRequestClose={() => setPasswordModalOpen(false)}
        onRequestSubmit={handlePasswordSubmit}
      >
        <Stack gap={5}>
          {passwordFeedback && (
            <InlineNotification
              kind={passwordFeedback.kind}
              title={passwordFeedback.title}
              subtitle={passwordFeedback.subtitle}
              lowContrast
              onCloseButtonClick={() => setPasswordFeedback(null)}
            />
          )}
          <PasswordInput
            id="pf-current-password"
            labelText="Current Password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            disabled={changingPassword}
          />
          <PasswordInput
            id="pf-new-password"
            labelText="New Password (minimum 8 characters)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={changingPassword}
          />
          <PasswordInput
            id="pf-confirm-password"
            labelText="Confirm New Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={changingPassword}
          />
        </Stack>
      </Modal>
    </>
  );
}
