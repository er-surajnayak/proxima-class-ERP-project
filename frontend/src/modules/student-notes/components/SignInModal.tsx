"use client";

import { useState } from "react";
import { InlineNotification, Modal, Select, SelectItem, TextInput } from "@carbon/react";
import { loginStudent } from "../api";
import { setStudentAuth } from "../auth";
import type { RoleType } from "../types";

interface SignInModalProps {
  open: boolean;
  onClose: () => void;
}

export function SignInModal({ open, onClose }: SignInModalProps) {
  const [role, setRole] = useState<RoleType>("student");
  const [email, setEmail] = useState("ramyashree@college.edu");
  const [password, setPassword] = useState("student123");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await loginStudent(email.trim(), password, role);
      setStudentAuth({ token: res.access_token, user: res.user });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      size="sm"
      modalHeading="Sign in to view Notes"
      secondaryButtonText="Cancel"
      primaryButtonText={busy ? "Signing in…" : "Sign in"}
      onRequestClose={onClose}
      onRequestSubmit={() => void handleSubmit()}
      preventCloseOnClickOutside={busy || undefined}
    >
      <div style={{ display: "grid", gap: "1rem" }}>
        {error && (
          <InlineNotification
            kind="error"
            title="Sign in failed"
            subtitle={error}
            hideCloseButton
            lowContrast
          />
        )}

        <Select
          id="student-notes-role"
          labelText="Role"
          value={role}
          onChange={(event) => {
            const next = event.target.value as RoleType;
            setRole(next);
            if (next === "admin") {
              setEmail("admin@college.edu");
              setPassword("admin123");
            } else {
              setEmail("ramyashree@college.edu");
              setPassword("student123");
            }
          }}
        >
          <SelectItem value="student" text="Student" />
          <SelectItem value="admin" text="Admin" />
        </Select>

        <TextInput
          id="student-notes-email"
          labelText="Email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextInput
          id="student-notes-password"
          type="password"
          labelText="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        <div
          style={{
            background: "#f4f4f4",
            borderRadius: "6px",
            padding: "0.75rem 1rem",
            fontSize: "0.75rem",
            color: "#525252",
            lineHeight: 1.7,
          }}
        >
          <strong>Demo credentials</strong>
          <br />
          Student: ramyashree@college.edu / student123 (CSE, semester 3)
          <br />
          Student: aarav@college.edu / student123 (CSE, semester 4)
          <br />
          Admin: admin@college.edu / admin123
        </div>
      </div>
    </Modal>
  );
}
