"use client";

import "@carbon/styles/css/styles.css";
import React, { useCallback, useEffect, useState } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  Button,
  Column,
  Form,
  Grid,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderName,
  InlineNotification,
  PasswordInput,
  Select,
  SelectItem,
  Tag,
  TextInput,
  Tile,
} from "@carbon/react";
import { Locked, Logout, View } from "@carbon/icons-react";
import { ChildDataTabs } from "@/components/parent/ChildDataTabs";
import { ReadOnlyAccessBanner } from "@/components/parent/ReadOnlyAccessBanner";
import type {
  AccessPolicyResponse,
  AnnouncementItem,
  AttendanceResponse,
  BlockedAttempt,
  ChildOverviewResponse,
  FeesResponse,
  MarksResponse,
  ParentUser,
  StudentProfile,
  TimetableSlot,
} from "@/components/parent/types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
const STORAGE_KEY = "parent_view_only_token";

interface ChildBundle {
  overview: ChildOverviewResponse;
  attendance: AttendanceResponse;
  marks: MarksResponse;
  timetable: TimetableSlot[];
  fees: FeesResponse;
}

export default function ParentPortalPage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("meera.sharma@parent.proximaclass.edu");
  const [password, setPassword] = useState("Parent@123");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [parent, setParent] = useState<ParentUser | null>(null);
  const [childrenList, setChildrenList] = useState<StudentProfile[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [childBundle, setChildBundle] = useState<ChildBundle | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [policy, setPolicy] = useState<AccessPolicyResponse | null>(null);
  const [auditLog, setAuditLog] = useState<BlockedAttempt[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  const refreshAuditLog = useCallback(
    async (activeToken?: string) => {
      const authToken = activeToken ?? token;
      if (!authToken) return;
      const res = await fetch(`${API_BASE}/parents/audit-log`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAuditLog(data.blocked_attempts ?? []);
      }
    },
    [token]
  );

  const loadChildBundle = useCallback(
    async (authToken: string, studentId: string) => {
      const headers = { Authorization: `Bearer ${authToken}` };
      const [overviewRes, attRes, marksRes, ttRes, feesRes] = await Promise.all([
        fetch(`${API_BASE}/parents/children/${studentId}/overview`, { headers }),
        fetch(`${API_BASE}/parents/children/${studentId}/attendance`, { headers }),
        fetch(`${API_BASE}/parents/children/${studentId}/marks`, { headers }),
        fetch(`${API_BASE}/parents/children/${studentId}/timetable`, { headers }),
        fetch(`${API_BASE}/parents/children/${studentId}/fees`, { headers }),
      ]);

      if (
        !overviewRes.ok ||
        !attRes.ok ||
        !marksRes.ok ||
        !ttRes.ok ||
        !feesRes.ok
      ) {
        throw new Error("Failed to load child view-only records.");
      }

      const [overview, attendance, marks, ttData, fees] = await Promise.all([
        overviewRes.json() as Promise<ChildOverviewResponse>,
        attRes.json() as Promise<AttendanceResponse>,
        marksRes.json() as Promise<MarksResponse>,
        ttRes.json() as Promise<{ schedule: TimetableSlot[] }>,
        feesRes.json() as Promise<FeesResponse>,
      ]);

      setParent(overview.parent);
      setToken(authToken);
      setChildBundle({
        overview,
        attendance,
        marks,
        timetable: ttData.schedule,
        fees,
      });
    },
    []
  );

  const loadPortalSession = useCallback(
    async (authToken: string, preferredChildId?: string) => {
      const headers = { Authorization: `Bearer ${authToken}` };

      const [childrenRes, policyRes, annRes, auditRes] = await Promise.all([
        fetch(`${API_BASE}/parents/children`, { headers }),
        fetch(`${API_BASE}/parents/access-policy`, { headers }),
        fetch(`${API_BASE}/parents/announcements`, { headers }),
        fetch(`${API_BASE}/parents/audit-log`, { headers }),
      ]);

      if (!childrenRes.ok || !policyRes.ok || !annRes.ok) {
        throw new Error("Parent session expired or unauthorized.");
      }

      const childrenData = (await childrenRes.json()) as {
        children: StudentProfile[];
      };
      const policyData = (await policyRes.json()) as AccessPolicyResponse;
      const annData = (await annRes.json()) as {
        announcements: AnnouncementItem[];
      };
      const auditData = auditRes.ok
        ? ((await auditRes.json()) as { blocked_attempts: BlockedAttempt[] })
        : { blocked_attempts: [] };

      setDataError(null);
      setChildrenList(childrenData.children);
      setPolicy(policyData);
      setAnnouncements(annData.announcements);
      setAuditLog(auditData.blocked_attempts ?? []);

      const targetChildId =
        preferredChildId &&
        childrenData.children.some((c) => c.id === preferredChildId)
          ? preferredChildId
          : (childrenData.children[0]?.id ?? "");

      setSelectedChildId(targetChildId);
      if (targetChildId) {
        await loadChildBundle(authToken, targetChildId);
      }
    },
    [loadChildBundle]
  );

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    let cancelled = false;
    const restore = async () => {
      await Promise.resolve();
      if (cancelled) return;
      try {
        await loadPortalSession(saved);
      } catch {
        if (!cancelled) {
          window.localStorage.removeItem(STORAGE_KEY);
          setToken(null);
        }
      }
    };
    void restore();
    return () => {
      cancelled = true;
    };
  }, [loadPortalSession]);

  const authenticateWithCredentials = async (
    loginEmail: string,
    loginPassword: string
  ) => {
    setAuthError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/parents/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.detail ?? "Sign in failed.");
        return;
      }

      window.localStorage.setItem(STORAGE_KEY, data.access_token);
      setToken(data.access_token);
      setParent(data.parent);
      await loadPortalSession(data.access_token, data.children?.[0]?.id);
    } catch {
      setAuthError(`Unable to reach FastAPI backend at ${API_BASE}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await authenticateWithCredentials(email, password);
  };

  const handleChildSwitch = async (nextChildId: string) => {
    if (!token || !nextChildId) return;
    setSelectedChildId(nextChildId);
    setDataError(null);
    try {
      await loadChildBundle(token, nextChildId);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : "Failed to switch student view."
      );
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch(`${API_BASE}/parents/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    window.localStorage.removeItem(STORAGE_KEY);
    setToken(null);
    setParent(null);
    setChildrenList([]);
    setSelectedChildId("");
    setChildBundle(null);
    setPolicy(null);
    setAuditLog([]);
  };

  if (!token || !childBundle) {
    return (
      <div style={{ minHeight: "100vh", background: "#f4f4f4" }}>
        <Header aria-label="Proxima Class ERP Parent Portal">
          <HeaderName href="/" prefix="Proxima">
            Class ERP · Parent Portal
          </HeaderName>
        </Header>

        <Grid style={{ paddingTop: "5rem", maxWidth: "38rem" }}>
          <Column lg={16} md={8} sm={4}>
            <Tile style={{ padding: "2rem" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "0.5rem",
                  marginBottom: "0.75rem",
                }}
              >
                <h2 style={{ margin: 0 }}>Parent Portal Sign In</h2>
                <Tag type="purple" renderIcon={View}>
                  View-Only Access
                </Tag>
              </div>
              <p style={{ marginBottom: "1.5rem", color: "#525252" }}>
                Sign in with your parent/guardian account to monitor your linked
                child&apos;s attendance, grades, timetable, announcements, and fee
                status in read-only mode.
              </p>

              {authError && (
                <InlineNotification
                  kind="error"
                  title="Authentication Error"
                  subtitle={authError}
                  lowContrast
                  style={{ marginBottom: "1rem" }}
                />
              )}

              <Form onSubmit={handleLoginSubmit}>
                <div style={{ display: "grid", gap: "1rem" }}>
                  <TextInput
                    id="parent-email"
                    labelText="Parent Email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <PasswordInput
                    id="parent-password"
                    labelText="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <Button type="submit" disabled={loading} renderIcon={Locked}>
                    {loading ? "Signing in..." : "Sign In (View-Only)"}
                  </Button>
                </div>
              </Form>

              <div
                style={{
                  marginTop: "1.5rem",
                  paddingTop: "1rem",
                  borderTop: "1px solid #e0e0e0",
                  fontSize: "0.875rem",
                  color: "#525252",
                }}
              >
                <strong style={{ display: "block", marginBottom: "0.5rem" }}>
                  Demo Parent Accounts (Localhost Quick Sign-In):
                </strong>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                  <Button
                    kind="tertiary"
                    size="sm"
                    disabled={loading}
                    onClick={() => {
                      const demoEmail = "meera.sharma@parent.proximaclass.edu";
                      setEmail(demoEmail);
                      setPassword("Parent@123");
                      void authenticateWithCredentials(demoEmail, "Parent@123");
                    }}
                  >
                    Meera Sharma (2 Children)
                  </Button>
                  <Button
                    kind="tertiary"
                    size="sm"
                    disabled={loading}
                    onClick={() => {
                      const demoEmail = "rajesh.patel@parent.proximaclass.edu";
                      setEmail(demoEmail);
                      setPassword("Parent@123");
                      void authenticateWithCredentials(demoEmail, "Parent@123");
                    }}
                  >
                    Rajesh Patel (1 Child)
                  </Button>
                </div>
              </div>
            </Tile>
          </Column>
        </Grid>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f4f4f4" }}>
      <Header aria-label="Proxima Class ERP Parent Portal">
        <HeaderName href="/parent" prefix="Proxima">
          Parent Portal · View Only
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction
            aria-label="Sign out"
            tooltipAlignment="end"
            onClick={handleLogout}
          >
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: "4.5rem 2rem 2.5rem" }}>
        <Breadcrumb noTrailingSlash style={{ marginBottom: "0.75rem" }}>
          <BreadcrumbItem href="/">Portals</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>
            Parent Portal (View-Only)
          </BreadcrumbItem>
        </Breadcrumb>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            flexWrap: "wrap",
            gap: "1rem",
            marginBottom: "1.25rem",
          }}
        >
          <div>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 400 }}>
              Welcome, {parent?.name}
            </h1>
            <p style={{ color: "#525252", fontSize: "0.875rem" }}>
              {parent?.relationship} · {parent?.id} · {parent?.email}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              flexWrap: "wrap",
              gap: "0.75rem",
            }}
          >
            {childrenList.length > 0 && (
              <div style={{ minWidth: "240px" }}>
                <Select
                  id="linked-child-selector"
                  labelText="Linked Student (Scoped View)"
                  value={selectedChildId}
                  onChange={(e) => void handleChildSwitch(e.target.value)}
                >
                  {childrenList.map((child) => (
                    <SelectItem
                      key={child.id}
                      value={child.id}
                      text={`${child.name} (${child.class_name})`}
                    />
                  ))}
                </Select>
              </div>
            )}
            <Button kind="tertiary" renderIcon={Logout} onClick={handleLogout}>
              Sign out
            </Button>
          </div>
        </div>

        {dataError && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={dataError}
            lowContrast
            style={{ marginBottom: "1rem" }}
          />
        )}

        <ReadOnlyAccessBanner
          studentName={childBundle.overview.student.name}
          classNameLabel={childBundle.overview.student.class_name}
        />

        <ChildDataTabs
          apiBase={API_BASE}
          token={token}
          overview={childBundle.overview}
          attendance={childBundle.attendance}
          marks={childBundle.marks}
          timetable={childBundle.timetable}
          fees={childBundle.fees}
          announcements={announcements}
          policy={policy}
          auditLog={auditLog}
          onRefreshAuditLog={() => refreshAuditLog()}
        />
      </div>
    </div>
  );
}
