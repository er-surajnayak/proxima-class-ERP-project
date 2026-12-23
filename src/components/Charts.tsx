"use client";

import React, { useState } from "react";
import { ProgressBar, Tag } from "@carbon/react";
import type {
  AssessmentComparisonRow,
  SemesterProgressPoint,
  SubjectInsight,
} from "@/lib/types";

export function SemesterTrendChart({ data }: { data: SemesterProgressPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div style={{ padding: "2rem", textAlign: "center", color: "#525252", fontSize: "0.875rem" }}>
        No published semester results yet for trend analysis.
      </div>
    );
  }

  const width = 560;
  const height = 220;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 36;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const minPct = 40;
  const maxPct = 100;

  const points = data.map((point, idx) => {
    const x =
      data.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (data.length - 1)) * innerW;
    const clamped = Math.max(minPct, Math.min(maxPct, point.percentage));
    const y = padTop + ((maxPct - clamped) / (maxPct - minPct)) * innerH;
    return { ...point, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : "";

  const ticks = [40, 60, 80, 100];

  return (
    <div style={{ width: "100%" }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", height: "220px", overflow: "visible" }}
        role="img"
        aria-label="Semester-wise academic percentage trend"
      >
        <defs>
          <linearGradient id="carbonAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f62fe" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#0f62fe" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {ticks.map((tick) => {
          const y = padTop + ((maxPct - tick) / (maxPct - minPct)) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={tick === 60 ? "#f1c21b" : "#e0e0e0"}
                strokeDasharray={tick === 60 ? "4 4" : undefined}
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="#525252"
                fontSize="11"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {points.length > 1 && <path d={areaPath} fill="url(#carbonAreaFill)" />}
        {points.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#0f62fe"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {points.map((pt, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={pt.semester}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: "pointer" }}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 7 : 5}
                fill="#ffffff"
                stroke="#0f62fe"
                strokeWidth="2.5"
              />
              <text
                x={pt.x}
                y={pt.y - 11}
                textAnchor="middle"
                fill="#161616"
                fontSize="11"
                fontWeight="600"
              >
                {pt.percentage}%
              </text>
              <text
                x={pt.x}
                y={height - 10}
                textAnchor="middle"
                fill="#525252"
                fontSize="11"
              >
                Sem {pt.semester}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && points[hoveredIdx] && (
        <div
          style={{
            marginTop: "0.5rem",
            padding: "0.5rem 0.75rem",
            background: "#edf5ff",
            borderLeft: "3px solid #0f62fe",
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "0.5rem",
            fontSize: "0.75rem",
          }}
        >
          <strong>{points[hoveredIdx].termLabel}</strong>
          <span className="tabular-nums">
            Total: {points[hoveredIdx].totalMarks}/{points[hoveredIdx].maxTotal} · Percentage:{" "}
            {points[hoveredIdx].percentage}% · SGPA: {points[hoveredIdx].sgpa}
          </span>
        </div>
      )}
    </div>
  );
}

export function SubjectPerformanceChart({
  insights,
  thresholdPercent,
}: {
  insights: SubjectInsight[];
  thresholdPercent: number;
}) {
  if (insights.length === 0) {
    return (
      <div style={{ padding: "2rem", textAlign: "center", color: "#525252", fontSize: "0.875rem" }}>
        No subject marks available yet.
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      {insights.map((item) => (
        <div key={item.subjectCode}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "0.25rem",
              gap: "0.5rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
              <span style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "#525252" }}>
                {item.subjectCode}
              </span>
              <span style={{ fontSize: "0.875rem", fontWeight: 600 }}>{item.subjectName}</span>
              {item.category === "strength" && (
                <Tag type="green" size="sm">
                  Strength
                </Tag>
              )}
              {item.category === "attention" && (
                <Tag type="red" size="sm">
                  Below {thresholdPercent}%
                </Tag>
              )}
            </div>
            <span className="tabular-nums" style={{ fontSize: "0.8rem", fontWeight: 600 }}>
              {item.totalMarks}/{item.maxTotal} ({item.percentage}%)
            </span>
          </div>

          <ProgressBar
            label={`${item.subjectName} progress`}
            hideLabel
            value={Math.min(100, Math.max(0, item.percentage))}
            max={100}
            status={
              item.category === "attention"
                ? "error"
                : item.category === "strength"
                  ? "finished"
                  : "active"
            }
          />
        </div>
      ))}
    </div>
  );
}

const CARBON_SERIES_COLORS = ["#8d8d8d", "#4589ff", "#0f62fe", "#007d79"];

export function InternalComparisonChart({
  rows,
  assessmentOrder,
}: {
  rows: AssessmentComparisonRow[];
  assessmentOrder: string[];
}) {
  if (rows.length === 0 || assessmentOrder.length === 0) {
    return (
      <div style={{ padding: "2rem", textAlign: "center", color: "#525252", fontSize: "0.875rem" }}>
        No internal assessment comparison data for this term.
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", fontSize: "0.75rem" }}>
        {assessmentOrder.map((code, idx) => (
          <span key={code} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
            <span
              style={{
                width: "10px",
                height: "10px",
                display: "inline-block",
                backgroundColor: CARBON_SERIES_COLORS[idx % CARBON_SERIES_COLORS.length],
              }}
            />
            {code}
          </span>
        ))}
      </div>

      {rows.map((row) => (
        <div
          key={row.subjectCode}
          style={{
            padding: "0.75rem",
            background: "#f4f4f4",
            border: "1px solid #e0e0e0",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "0.5rem",
            }}
          >
            <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>
              <span style={{ fontFamily: "monospace", color: "#525252" }}>{row.subjectCode}</span>{" "}
              {row.subjectName}
            </span>
            {row.delta !== null && (
              <Tag
                type={row.delta > 0 ? "green" : row.delta < 0 ? "red" : "cool-gray"}
                size="sm"
              >
                {row.delta > 0 ? `+${row.delta}` : row.delta} vs prev
              </Tag>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
            {assessmentOrder.map((code, idx) => {
              const entry = row.assessments[code];
              if (!entry) return null;
              return (
                <div
                  key={code}
                  style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.75rem" }}
                >
                  <span style={{ width: "2.75rem", fontFamily: "monospace", color: "#525252" }}>
                    {code}
                  </span>
                  <div
                    style={{
                      flex: 1,
                      height: "8px",
                      background: "#e0e0e0",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${Math.min(100, entry.percentage)}%`,
                        backgroundColor: CARBON_SERIES_COLORS[idx % CARBON_SERIES_COLORS.length],
                      }}
                    />
                  </div>
                  <span className="tabular-nums" style={{ width: "3.75rem", textAlign: "right" }}>
                    {entry.marksObtained}/{entry.maxMarks}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

