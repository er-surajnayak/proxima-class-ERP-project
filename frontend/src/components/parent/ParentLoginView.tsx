"use client";

import React, { useState } from "react";
import {
  Button,
  Column,
  Form,
  Grid,
  InlineLoading,
  InlineNotification,
  PasswordInput,
  Stack,
  Tag,
  TextInput,
  Tile,
} from "@carbon/react";
import {
  CheckmarkFilled,
  Locked,
  Login,
  UserCertification,
  WarningAlt,
} from "@carbon/icons-react";

interface ParentLoginViewProps {
  onLogin: (username: string, password: string) => Promise<void>;
  errorMessage: string | null;
  isSubmitting: boolean;
}

const DEMO_ACCOUNTS = [
  {
    label: "Parent 1 — Aarav Sharma (1 low-attendance alert)",
    username: "ananya.parent",
    email: "ananya.sharma@parent.proxima.edu",
    password: "Parent@123",
  },
  {
    label: "Parent 2 — Diya Kulkarni (ward isolation test)",
    username: "rajesh.parent",
    email: "rajesh.k@parent.proxima.edu",
    password: "Parent@456",
  },
];

export default function ParentLoginView({
  onLogin,
  errorMessage,
  isSubmitting,
}: ParentLoginViewProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setValidationError("Enter both your registered username/email and password.");
      return;
    }
    setValidationError(null);
    await onLogin(username.trim(), password);
  };

  const applyDemoCredentials = (demoUser: string, demoPass: string) => {
    setUsername(demoUser);
    setPassword(demoPass);
    setValidationError(null);
  };

  const activeError = validationError ?? errorMessage;

  return (
    <Grid fullWidth className="parent-login-grid">
      <Column lg={8} md={8} sm={4} className="parent-login-intro">
        <Stack gap={6}>
          <div>
            <Tag type="blue" size="md">
              IBM Carbon • Parent Portal
            </Tag>
            <h1 className="parent-hero-title">
              Subject-Wise Attendance Management
            </h1>
            <p className="parent-hero-subtitle">
              Monitor your ward&apos;s overall attendance percentage, per-subject
              class breakdown, daily session history, and threshold warnings in
              one read-only portal.
            </p>
          </div>

          <Tile className="parent-feature-tile">
            <Stack gap={4}>
              <h2 className="parent-section-heading">
                Parent Portal Safeguards
              </h2>
              <div className="parent-feature-row">
                <UserCertification size={20} />
                <div>
                  <strong>Strict Ward Linking</strong>
                  <p>
                    Authenticated parent accounts automatically resolve only
                    their linked ward. Arbitrary student ID lookup is disabled.
                  </p>
                </div>
              </div>
              <div className="parent-feature-row">
                <WarningAlt size={20} />
                <div>
                  <strong>75% Threshold Alerts</strong>
                  <p>
                    Subjects below the institutional attendance threshold are
                    automatically flagged for early action.
                  </p>
                </div>
              </div>
              <div className="parent-feature-row">
                <Locked size={20} />
                <div>
                  <strong>Read-Only Verified Records</strong>
                  <p>
                    Parents can inspect verified attendance counts and daily
                    histories; only authorized faculty can modify records.
                  </p>
                </div>
              </div>
            </Stack>
          </Tile>
        </Stack>
      </Column>

      <Column lg={8} md={8} sm={4}>
        <Stack gap={5}>
          <Tile className="parent-auth-tile">
            <Stack gap={6}>
              <div>
                <h2 className="parent-card-title">Parent Sign In</h2>
                <p className="parent-muted-text">
                  Sign in with your registered parent username or email.
                </p>
              </div>

              {activeError && (
                <InlineNotification
                  kind="error"
                  title="Authentication failed"
                  subtitle={activeError}
                  lowContrast
                  hideCloseButton
                />
              )}

              <Form onSubmit={handleSubmit}>
                <Stack gap={5}>
                  <TextInput
                    id="parent-username"
                    labelText="Registered Username or Email"
                    placeholder="e.g. ananya.parent or name@parent.proxima.edu"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={isSubmitting}
                    autoComplete="username"
                  />

                  <PasswordInput
                    id="parent-password"
                    labelText="Password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isSubmitting}
                    autoComplete="current-password"
                  />

                  <div>
                    {isSubmitting ? (
                      <InlineLoading description="Verifying credentials and loading linked ward..." />
                    ) : (
                      <Button
                        type="submit"
                        renderIcon={Login}
                        size="lg"
                        className="parent-submit-btn"
                      >
                        Sign in to Parent Dashboard
                      </Button>
                    )}
                  </div>
                </Stack>
              </Form>
            </Stack>
          </Tile>

          <Tile className="parent-demo-tile">
            <Stack gap={4}>
              <div className="parent-demo-header">
                <CheckmarkFilled size={18} />
                <strong>Localhost Demo Parent Accounts</strong>
              </div>
              <p className="parent-muted-text">
                Use either account below to verify parent login, subject
                calculations, low-attendance alerts, and strict ward isolation:
              </p>
              <div className="parent-demo-list">
                {DEMO_ACCOUNTS.map((acct) => (
                  <div key={acct.username} className="parent-demo-item">
                    <div>
                      <div className="parent-demo-label">{acct.label}</div>
                      <code className="parent-demo-creds">
                        {acct.username} / {acct.password}
                      </code>
                    </div>
                    <Button
                      kind="tertiary"
                      size="sm"
                      onClick={() =>
                        applyDemoCredentials(acct.username, acct.password)
                      }
                      disabled={isSubmitting}
                    >
                      Use credentials
                    </Button>
                  </div>
                ))}
              </div>
            </Stack>
          </Tile>
        </Stack>
      </Column>
    </Grid>
  );
}
