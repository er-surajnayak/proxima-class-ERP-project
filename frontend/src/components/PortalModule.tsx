"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Button,
  Column,
  Grid,
  Header,
  HeaderMenuItem,
  HeaderName,
  HeaderNavigation,
  InlineLoading,
  InlineNotification,
  Stack,
  Tag,
  Theme,
  Tile,
} from "@carbon/react";
import { ArrowLeft, Home } from "@carbon/icons-react";
import { apiJson, getToken, type PortalRole } from "@/lib/api";

export function usePortalData<T>(path: string, role: PortalRole, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (!getToken(role)) {
      queueMicrotask(() => {
        if (!cancelled) {
          setError("Please sign in first, then open this module from your portal.");
          setLoading(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }
    apiJson<T>(path, role)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "Could not load this module.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, role, reloadCount, ...deps]);

  return { data, error, loading, reload: () => { setLoading(true); setError(null); setReloadCount((c) => c + 1); } };
}

export function ModuleShell({
  title,
  subtitle,
  backHref,
  backLabel,
  children,
}: {
  title: string;
  subtitle: string;
  backHref: string;
  backLabel: string;
  children: React.ReactNode;
}) {
  const navLinks: { label: string; href: string }[] =
    backHref === "/student"
      ? [
          { label: "Dashboard", href: "/student" },
          { label: "Attendance", href: "/student/attendance" },
          { label: "Marks", href: "/student/marks" },
          { label: "Timetable", href: "/student/timetable" },
          { label: "Notifications", href: "/student/notifications" },
          { label: "Materials", href: "/student/materials" },
          { label: "Home", href: "/" },
        ]
      : backHref === "/parent"
        ? [
            { label: "Dashboard", href: "/parent" },
            { label: "Attendance", href: "/parent/attendance" },
            { label: "Marks", href: "/parent/marks" },
            { label: "Chatbox", href: "/parent/chatbox" },
            { label: "Home", href: "/" },
          ]
        : [
            { label: "Dashboard", href: "/teacher" },
            { label: "Attendance", href: "/attendance" },
            { label: "Marks", href: "/marks" },
            { label: "Materials", href: "/materials" },
            { label: "Teacher Hub", href: "/teacher-hub" },
            { label: "Calendar", href: "/academic-calendar" },
            { label: "Chatbox", href: "/teacher/chatbox" },
            { label: "Home", href: "/" },
          ];
  return (
    <Theme theme="g10">
      <div style={{ minHeight: "100vh", backgroundColor: "var(--cds-background)" }}>
        <Header aria-label="Proxima Class ERP">
          <HeaderName as={Link} href={backHref} prefix="Proxima Class ERP">
            {title}
          </HeaderName>
          <HeaderNavigation aria-label="Portal navigation">
            {navLinks.map((link) => (
              <HeaderMenuItem key={link.href} as={Link} href={link.href}>
                {link.label}
              </HeaderMenuItem>
            ))}
          </HeaderNavigation>
        </Header>
        <main style={{ paddingTop: "4.5rem", paddingBottom: "3rem" }}>
          <Grid>
            <Column lg={16} md={8} sm={4}>
              <Stack gap={5}>
                <div>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <Button kind="secondary" size="sm" renderIcon={ArrowLeft} href={backHref}>
                      {backLabel}
                    </Button>
                    <Button kind="ghost" size="sm" renderIcon={Home} href="/">
                      Home
                    </Button>
                  </div>
                  <h1 style={{ fontSize: "1.75rem", fontWeight: 600, marginTop: "0.5rem" }}>
                    {title}
                  </h1>
                  <p style={{ color: "var(--cds-text-secondary)", marginTop: "0.25rem" }}>
                    {subtitle}
                  </p>
                </div>
                {children}
              </Stack>
            </Column>
          </Grid>
        </main>
      </div>
    </Theme>
  );
}

export function ModuleState({
  loading,
  error,
  empty,
  emptyText,
}: {
  loading: boolean;
  error: string | null;
  empty?: boolean;
  emptyText?: string;
}) {
  if (loading)
    return (
      <Tile style={{ padding: "2rem" }}>
        <InlineLoading description="Loading…" />
      </Tile>
    );
  if (error)
    return (
      <InlineNotification
        kind="error"
        title="Could not load"
        subtitle={error}
        lowContrast
        hideCloseButton
      />
    );
  if (empty)
    return (
      <Tile style={{ padding: "2rem" }}>
        <p style={{ color: "var(--cds-text-secondary)" }}>{emptyText}</p>
      </Tile>
    );
  return null;
}

export function StatTiles({
  stats,
}: {
  stats: { label: string; value: string; tag?: string }[];
}) {
  return (
    <Grid narrow>
      {stats.map((stat) => (
        <Column key={stat.label} lg={4} md={4} sm={4}>
          <Tile style={{ padding: "1.25rem", marginBottom: "1rem", minHeight: "7rem" }}>
            <Stack gap={2}>
              <span style={{ color: "var(--cds-text-secondary)", fontSize: "0.875rem" }}>
                {stat.label}
              </span>
              <strong style={{ fontSize: "1.75rem", fontWeight: 600 }}>{stat.value}</strong>
              {stat.tag && (
                <Tag type="cool-gray" size="sm">
                  {stat.tag}
                </Tag>
              )}
            </Stack>
          </Tile>
        </Column>
      ))}
    </Grid>
  );
}

export function SimpleTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: (string | number)[][];
}) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", background: "var(--cds-layer)" }}>
        <thead>
          <tr>
            {headers.map((h) => (
              <th
                key={h}
                style={{
                  textAlign: "left",
                  padding: "0.75rem 1rem",
                  borderBottom: "1px solid var(--cds-border-subtle)",
                  fontSize: "0.875rem",
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td
                  key={j}
                  style={{
                    padding: "0.75rem 1rem",
                    borderBottom: "1px solid var(--cds-border-subtle)",
                    fontSize: "0.875rem",
                  }}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface AttendanceView {
  source: string;
  threshold_percent: number;
  summary: {
    present: number;
    late: number;
    absent: number;
    total_sessions: number;
    attended_sessions: number;
    percentage: number;
  };
  monthly: { month: string; present: number; late: number; absent: number; total: number }[];
  subjects: {
    course_code: string;
    course_name: string;
    faculty: string;
    attended_classes: number;
    total_classes: number;
    percentage: number;
    status: string;
  }[];
  records: {
    id: string;
    date: string;
    session: string;
    status: string;
    class_id: string;
    marked_by: string;
  }[];
  student?: { id: string; name: string; grade: string; section: string; roll_number: string };
}

export function AttendanceViewBody({ view }: { view: AttendanceView }) {
  const s = view.summary;
  return (
    <Stack gap={5}>
      <StatTiles
        stats={[
          {
            label: "Overall attendance",
            value: `${s.percentage.toFixed(1)}%`,
            tag:
              s.total_sessions === 0
                ? "No records yet"
                : s.percentage >= view.threshold_percent
                  ? `Above ${view.threshold_percent}% requirement`
                  : `Below ${view.threshold_percent}% requirement`,
          },
          { label: "Attended", value: String(s.attended_sessions) },
          { label: "Absent", value: String(s.absent) },
          { label: "Total sessions", value: String(s.total_sessions) },
        ]}
      />
      {view.subjects.length > 0 && (
        <SimpleTable
          headers={["Course", "Faculty", "Attended", "Total", "Percentage", "Status"]}
          rows={view.subjects.map((sub) => [
            `${sub.course_code} ${sub.course_name}`,
            sub.faculty,
            sub.attended_classes,
            sub.total_classes,
            `${sub.percentage.toFixed(1)}%`,
            sub.status,
          ])}
        />
      )}
      {view.monthly.length > 0 && (
        <SimpleTable
          headers={["Month", "Present", "Late", "Absent", "Total"]}
          rows={view.monthly.map((m) => [m.month, m.present, m.late, m.absent, m.total])}
        />
      )}
      {view.records.length > 0 && (
        <SimpleTable
          headers={["Date", "Session", "Status", "Marked by"]}
          rows={view.records.map((r) => [r.date, r.session, r.status, r.marked_by])}
        />
      )}
      {s.total_sessions === 0 && (
        <Tile style={{ padding: "1.5rem" }}>
          No attendance has been recorded yet. Once a teacher marks attendance,
          it will appear here automatically.
        </Tile>
      )}
    </Stack>
  );
}

export interface MarksView {
  source: string;
  overall_percentage: number;
  overall_grade: string;
  total_obtained: number;
  total_max: number;
  subjects: {
    subject_code: string;
    subject_name: string;
    obtained: number;
    max: number;
    assessments: number;
    percentage: number;
    grade: string;
  }[];
  results: {
    assessment_id: string;
    assessment_title: string;
    subject_code: string;
    subject_name: string;
    marks_obtained: number;
    max_marks: number;
    percentage: number;
    grade: string;
    published_at: string | null;
  }[];
  strongest_subject: string | null;
  weakest_subject: string | null;
  student?: { id: string; name: string; grade: string; section: string; roll_number: string };
}

export function MarksViewBody({ view }: { view: MarksView }) {
  return (
    <Stack gap={5}>
      <StatTiles
        stats={[
          { label: "Overall", value: `${view.overall_percentage.toFixed(1)}%` },
          { label: "Grade", value: view.overall_grade },
          {
            label: "Total",
            value: `${view.total_obtained.toFixed(0)} / ${view.total_max.toFixed(0)}`,
          },
          {
            label: "Strongest subject",
            value: view.strongest_subject || "—",
            tag: view.weakest_subject ? `Focus area: ${view.weakest_subject}` : undefined,
          },
        ]}
      />
      {view.subjects.length > 0 && (
        <SimpleTable
          headers={["Subject", "Marks", "Max", "Percentage", "Grade"]}
          rows={view.subjects.map((sub) => [
            `${sub.subject_code} ${sub.subject_name}`.trim(),
            sub.obtained.toFixed(1),
            sub.max.toFixed(1),
            `${sub.percentage.toFixed(1)}%`,
            sub.grade,
          ])}
        />
      )}
      {view.results.length > 0 && (
        <SimpleTable
          headers={["Assessment", "Subject", "Marks", "Percentage", "Grade", "Published"]}
          rows={view.results.map((r) => [
            r.assessment_title,
            `${r.subject_code} ${r.subject_name}`.trim(),
            `${r.marks_obtained} / ${r.max_marks}`,
            `${r.percentage.toFixed(1)}%`,
            r.grade,
            r.published_at ? r.published_at.slice(0, 10) : "—",
          ])}
        />
      )}
      {view.subjects.length === 0 && view.results.length === 0 && (
        <Tile style={{ padding: "1.5rem" }}>
          No published results yet. Marks appear here as soon as a teacher
          publishes an assessment.
        </Tile>
      )}
    </Stack>
  );
}
