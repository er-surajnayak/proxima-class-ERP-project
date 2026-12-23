"use client";

import React, { useEffect, useState } from "react";
import { InlineNotification, Tag, Tile } from "@carbon/react";
import { CheckmarkFilled, Trophy, WarningAlt } from "@carbon/icons-react";
import {
  InternalComparisonChart,
  SemesterTrendChart,
  SubjectPerformanceChart,
} from "@/components/Charts";
import { usePortal } from "@/components/PortalContext";
import { PortalShell } from "@/components/PortalShell";
import type { WardProgressSummary } from "@/lib/types";

export default function ProgressPage() {
  const { selectedWard, selectedWardId } = usePortal();
  const [progress, setProgress] = useState<WardProgressSummary | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedWardId) return;
    let active = true;
    setLoading(true);
    fetch(`/api/wards/${selectedWardId}/overview`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { progress?: WardProgressSummary } | null) => {
        if (active && payload?.progress) setProgress(payload.progress);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedWardId]);

  return (
    <PortalShell
      title="Academic Progress & Insights"
      subtitle={
        selectedWard
          ? `${selectedWard.name} (${selectedWard.usn}) • Multi-term trajectory, strengths, and focus areas`
          : "Select a ward to monitor academic progress"
      }
    >
      {loading && !progress ? (
        <Tile style={{ backgroundColor: "#ffffff", padding: "2rem", textAlign: "center" }}>
          Calculating academic progress...
        </Tile>
      ) : !progress ? (
        <Tile style={{ backgroundColor: "#ffffff", padding: "2rem", textAlign: "center" }}>
          Select a ward to inspect progress analytics.
        </Tile>
      ) : (
        <>
          <InlineNotification
            kind="info"
            title={`Cumulative ${progress.overallPercentage}% | CGPA ${progress.cgpa}`}
            subtitle={progress.narrativeSummary}
            hideCloseButton
            lowContrast
          />

          <div className="portal-equal-col">
            <Tile style={{ backgroundColor: "#ffffff", borderTop: "3px solid #198038" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
                <Trophy size={18} color="#198038" />
                <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Academic Strengths (80%+)</h2>
              </div>
              {progress.strengths.length === 0 ? (
                <p style={{ fontSize: "0.8rem", color: "#525252" }}>
                  No subjects currently above 80% in the active evaluation window.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {progress.strengths.map((s) => (
                    <div
                      key={s.subjectCode}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.6rem 0.75rem",
                        background: "#defbe6",
                      }}
                    >
                      <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                        {s.subjectName}{" "}
                        <span style={{ fontFamily: "monospace", fontWeight: 400, color: "#525252" }}>
                          ({s.subjectCode})
                        </span>
                      </span>
                      <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                        {s.trend === "improved" && s.delta !== null && (
                          <Tag type="green" size="sm">
                            +{s.delta}
                          </Tag>
                        )}
                        <Tag type="green" size="sm">
                          {s.percentage}%
                        </Tag>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Tile>

            <Tile style={{ backgroundColor: "#ffffff", borderTop: "3px solid #da1e28" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
                <WarningAlt size={18} color="#da1e28" />
                <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>
                  Needs Attention (&lt;{progress.thresholdPercent}% or Declining)
                </h2>
              </div>
              {progress.needsAttention.length === 0 ? (
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8rem", color: "#198038" }}>
                  <CheckmarkFilled size={16} />
                  All subjects are above the {progress.thresholdPercent}% threshold with no declining trends.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {progress.needsAttention.map((s) => (
                    <div
                      key={s.subjectCode}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.6rem 0.75rem",
                        background: "#fff1f1",
                      }}
                    >
                      <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                        {s.subjectName}{" "}
                        <span style={{ fontFamily: "monospace", fontWeight: 400, color: "#525252" }}>
                          ({s.subjectCode})
                        </span>
                      </span>
                      <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                        {s.trend === "declined" && s.delta !== null && (
                          <Tag type="red" size="sm">
                            {s.delta}
                          </Tag>
                        )}
                        <Tag type={s.percentage < progress.thresholdPercent ? "red" : "warm-gray"} size="sm">
                          {s.percentage}%
                        </Tag>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Tile>
          </div>

          <div className="portal-equal-col">
            <Tile style={{ backgroundColor: "#ffffff" }}>
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>
                Semester-by-Semester Percentage Trajectory
              </h2>
              <p style={{ fontSize: "0.75rem", color: "#525252", marginBottom: "0.75rem" }}>
                Tracks published semester exam performance over time
              </p>
              <SemesterTrendChart data={progress.semesterHistory} />
            </Tile>

            <Tile style={{ backgroundColor: "#ffffff" }}>
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Subject Standing Breakdown</h2>
              <p style={{ fontSize: "0.75rem", color: "#525252", marginBottom: "0.75rem" }}>
                Evaluated against {progress.thresholdPercent}% target threshold
              </p>
              <SubjectPerformanceChart
                insights={progress.subjectInsights}
                thresholdPercent={progress.thresholdPercent}
              />
            </Tile>
          </div>

          <Tile style={{ backgroundColor: "#ffffff" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>
              Internal Assessment Progression (Previous vs Latest)
            </h2>
            <p style={{ fontSize: "0.75rem", color: "#525252", marginBottom: "1rem" }}>
              Highlights subject-level improvements and dips across internal assessments
            </p>
            <InternalComparisonChart
              rows={progress.assessmentComparison}
              assessmentOrder={progress.assessmentOrder}
            />
          </Tile>
        </>
      )}
    </PortalShell>
  );
}

