"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Button,
  InlineNotification,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  Tile,
} from "@carbon/react";
import { ArrowRight, DocumentPdf, WarningAlt } from "@carbon/icons-react";
import { SemesterTrendChart, SubjectPerformanceChart } from "@/components/Charts";
import { usePortal } from "@/components/PortalContext";
import { PortalShell } from "@/components/PortalShell";
import { downloadBackendPdf } from "@/lib/downloadPdf";
import type {
  AnnouncementItem,
  InstitutionConfig,
  InternalAssessmentEntry,
  NotificationItem,
  SemesterResult,
  WardProgressSummary,
} from "@/lib/types";

interface OverviewResponse {
  progress: WardProgressSummary;
  latestResult: SemesterResult | null;
  allResults: SemesterResult[];
  recentInternals: InternalAssessmentEntry[];
  notifications: Array<NotificationItem & { isRead: boolean }>;
  announcements: AnnouncementItem[];
  config: InstitutionConfig;
}

export default function DashboardPage() {
  const { selectedWard, selectedWardId, config } = usePortal();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedWardId) return;
    let active = true;
    setLoading(true);
    fetch(`/api/wards/${selectedWardId}/overview`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: OverviewResponse | null) => {
        if (active && payload) setData(payload);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedWardId]);

  const latestResult = data?.latestResult ?? null;
  const progress = data?.progress ?? null;
  const threshold =
    data?.config.lowScoreThresholdPercent ?? config?.lowScoreThresholdPercent ?? 60;

  return (
    <PortalShell
      title="Academic Performance Dashboard"
      subtitle={
        selectedWard
          ? `${selectedWard.name} (${selectedWard.usn}) • ${selectedWard.program}`
          : "Select a registered ward to view academic performance"
      }
      actions={
        latestResult &&
        selectedWard && (
          <Button
            kind="primary"
            size="sm"
            renderIcon={DocumentPdf}
            onClick={() =>
              void downloadBackendPdf(
                `/api/wards/${selectedWard.id}/reports/pdf?report_type=semester&semester=${latestResult.semester}`,
                `${selectedWard.usn}_Semester_${latestResult.semester}_Report.pdf`
              )
            }
          >
            Download Latest PDF Report
          </Button>
        )
      }
    >
      {loading && !data ? (
        <Tile style={{ backgroundColor: "#ffffff", padding: "2rem", textAlign: "center" }}>
          Loading academic dashboard from FastAPI...
        </Tile>
      ) : !selectedWard || !progress ? (
        <Tile style={{ backgroundColor: "#ffffff", padding: "2rem", textAlign: "center" }}>
          No ward selected. Use the Ward selector above to inspect student records.
        </Tile>
      ) : (
        <>
          {/* Carbon KPI Tiles */}
          <div className="portal-kpi-grid">
            <Tile style={{ backgroundColor: "#ffffff" }}>
              <div style={{ fontSize: "0.75rem", color: "#525252" }}>Current Semester &amp; USN</div>
              <div style={{ fontSize: "1.5rem", fontWeight: 600, marginTop: "0.5rem" }}>
                Semester {selectedWard.currentSemester}
              </div>
              <div style={{ fontSize: "0.75rem", color: "#525252", fontFamily: "monospace", marginTop: "0.35rem" }}>
                {selectedWard.usn} · Section {selectedWard.section}
              </div>
            </Tile>

            <Tile style={{ backgroundColor: "#ffffff" }}>
              <div style={{ fontSize: "0.75rem", color: "#525252" }}>Latest Published Percentage</div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.5rem" }}>
                <span className="tabular-nums" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
                  {progress.latestPercentage}%
                </span>
                {progress.semesterDelta !== null && (
                  <Tag type={progress.semesterDelta >= 0 ? "green" : "red"} size="sm">
                    {progress.semesterDelta >= 0
                      ? `+${progress.semesterDelta}%`
                      : `${progress.semesterDelta}%`}
                  </Tag>
                )}
              </div>
              <div className="tabular-nums" style={{ fontSize: "0.75rem", color: "#525252", marginTop: "0.35rem" }}>
                {latestResult
                  ? `${latestResult.totalMarks}/${latestResult.maxTotal} (${latestResult.termLabel})`
                  : "Awaiting semester exam results"}
              </div>
            </Tile>

            <Tile style={{ backgroundColor: "#ffffff" }}>
              <div style={{ fontSize: "0.75rem", color: "#525252" }}>Cumulative CGPA</div>
              <div className="tabular-nums" style={{ fontSize: "1.5rem", fontWeight: 600, marginTop: "0.5rem" }}>
                {progress.cgpa} <span style={{ fontSize: "0.875rem", color: "#6f6f6f" }}>/ 10</span>
              </div>
              <div className="tabular-nums" style={{ fontSize: "0.75rem", color: "#525252", marginTop: "0.35rem" }}>
                Aggregate: {progress.overallPercentage}% across {progress.semesterHistory.length} term(s)
              </div>
            </Tile>

            <Tile style={{ backgroundColor: "#ffffff" }}>
              <div style={{ fontSize: "0.75rem", color: "#525252" }}>Result &amp; Standing</div>
              <div style={{ marginTop: "0.5rem" }}>
                {latestResult ? (
                  <Tag type={latestResult.resultStatus === "Pass" ? "green" : "red"} size="md">
                    Result: {latestResult.resultStatus}
                  </Tag>
                ) : (
                  <Tag type="cool-gray" size="md">
                    In Progress
                  </Tag>
                )}
              </div>
              <div style={{ fontSize: "0.75rem", color: "#525252", marginTop: "0.5rem" }}>
                {progress.needsAttention.length > 0
                  ? `${progress.needsAttention.length} subject(s) flagged for review`
                  : "All subjects above threshold"}
              </div>
            </Tile>
          </div>

          <InlineNotification
            kind="info"
            title="Academic Progress Summary"
            subtitle={progress.narrativeSummary}
            hideCloseButton
            lowContrast
          />

          {/* Subject Table (Section 4 layout) + Subject Standing */}
          <div className="portal-two-col">
            <Tile style={{ backgroundColor: "#ffffff", padding: 0 }}>
              <TableContainer
                title={
                  latestResult
                    ? `Subject-Wise Marks (${latestResult.termLabel})`
                    : "Subject-Wise Marks"
                }
                description="Internal + External examination breakdown"
              >
                {latestResult ? (
                  <Table size="md">
                    <TableHead>
                      <TableRow>
                        <TableHeader>Subject</TableHeader>
                        <TableHeader>Internal (30)</TableHeader>
                        <TableHeader>External (70)</TableHeader>
                        <TableHeader>Total (100)</TableHeader>
                        <TableHeader>Grade</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {latestResult.subjects.map((subj) => (
                        <TableRow key={subj.subjectCode}>
                          <TableCell>
                            <div style={{ fontWeight: 600 }}>{subj.subjectName}</div>
                            <div style={{ fontSize: "0.75rem", fontFamily: "monospace", color: "#525252" }}>
                              {subj.subjectCode}
                            </div>
                          </TableCell>
                          <TableCell className="tabular-nums">{subj.internalMarks}</TableCell>
                          <TableCell className="tabular-nums">{subj.externalMarks}</TableCell>
                          <TableCell className="tabular-nums" style={{ fontWeight: 600 }}>
                            {subj.totalMarks}
                          </TableCell>
                          <TableCell>
                            <Tag type={subj.status === "Pass" ? "green" : "red"} size="sm">
                              {subj.grade}
                            </Tag>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div style={{ padding: "1.5rem", fontSize: "0.875rem", color: "#525252" }}>
                    No published semester results yet.
                  </div>
                )}
              </TableContainer>

              {latestResult && (
                <div
                  className="tabular-nums"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                    padding: "1rem",
                    background: "#f4f4f4",
                    borderTop: "1px solid #e0e0e0",
                    fontSize: "0.875rem",
                    fontWeight: 600,
                  }}
                >
                  <span>
                    Total = {latestResult.totalMarks}/{latestResult.maxTotal}
                  </span>
                  <span>Percentage = {latestResult.percentage}%</span>
                  <span>Result = {latestResult.resultStatus}</span>
                </div>
              )}
            </Tile>

            <Tile style={{ backgroundColor: "#ffffff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <div>
                  <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Subject Standing</h2>
                  <p style={{ fontSize: "0.75rem", color: "#525252", margin: 0 }}>
                    Strengths vs attention threshold ({threshold}%)
                  </p>
                </div>
                <Link href="/progress" style={{ fontSize: "0.75rem", color: "#0f62fe", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                  Analytics <ArrowRight size={14} />
                </Link>
              </div>
              <SubjectPerformanceChart
                insights={progress.subjectInsights}
                thresholdPercent={threshold}
              />
            </Tile>
          </div>

          {/* Trend Chart + Alerts */}
          <div className="portal-two-col">
            <Tile style={{ backgroundColor: "#ffffff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                <div>
                  <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>
                    Semester-Wise Performance Trend
                  </h2>
                  <p style={{ fontSize: "0.75rem", color: "#525252", margin: 0 }}>
                    Hover over points to view semester total and SGPA
                  </p>
                </div>
                <Link href="/internal-marks" style={{ fontSize: "0.75rem", color: "#0f62fe", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                  Internal Marks <ArrowRight size={14} />
                </Link>
              </div>
              <SemesterTrendChart data={progress.semesterHistory} />
            </Tile>

            <Tile style={{ backgroundColor: "#ffffff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Recent Alerts &amp; Updates</h2>
                <Link href="/notifications" style={{ fontSize: "0.75rem", color: "#0f62fe", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                  View All <ArrowRight size={14} />
                </Link>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {(data?.notifications ?? []).map((notif) => (
                  <div
                    key={notif.id}
                    style={{
                      padding: "0.75rem",
                      background: notif.severity === "alert" ? "#fff1f1" : "#f4f4f4",
                      borderLeft: `3px solid ${
                        notif.severity === "alert"
                          ? "#da1e28"
                          : notif.severity === "warning"
                            ? "#f1c21b"
                            : "#0f62fe"
                      }`,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "center" }}>
                      <span style={{ fontSize: "0.8rem", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        {notif.severity === "alert" && <WarningAlt size={14} color="#da1e28" />}
                        {notif.title}
                      </span>
                      {!notif.isRead && (
                        <Tag type="blue" size="sm">
                          New
                        </Tag>
                      )}
                    </div>
                    <p style={{ fontSize: "0.75rem", color: "#525252", marginTop: "0.35rem", marginBottom: 0 }}>
                      {notif.message}
                    </p>
                  </div>
                ))}
              </div>
            </Tile>
          </div>
        </>
      )}
    </PortalShell>
  );
}

