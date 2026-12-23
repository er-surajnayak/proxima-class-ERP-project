"use client";

import React, { useEffect, useState } from "react";
import {
  Button,
  Select,
  SelectItem,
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
import { DocumentPdf } from "@carbon/icons-react";
import { InternalComparisonChart } from "@/components/Charts";
import { usePortal } from "@/components/PortalContext";
import { PortalShell } from "@/components/PortalShell";
import { downloadBackendPdf } from "@/lib/downloadPdf";
import type { AssessmentComparisonRow, InternalAssessmentEntry, Ward } from "@/lib/types";

interface InternalsResponse {
  ward: Ward;
  entries: InternalAssessmentEntry[];
  availableSemesters: number[];
  comparison: {
    rows: AssessmentComparisonRow[];
    assessmentOrder: string[];
  };
}

export default function InternalMarksPage() {
  const { selectedWard, selectedWardId, config } = usePortal();
  const [semesterFilter, setSemesterFilter] = useState<string>("latest");
  const [assessmentFilter, setAssessmentFilter] = useState<string>("all");
  const [data, setData] = useState<InternalsResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSemesterFilter("latest");
    setAssessmentFilter("all");
  }, [selectedWardId]);

  useEffect(() => {
    if (!selectedWardId) return;
    let active = true;
    setLoading(true);

    const targetSem =
      semesterFilter === "latest" && selectedWard
        ? selectedWard.currentSemester
        : semesterFilter === "all"
          ? ""
          : semesterFilter;
    const query = targetSem ? `?semester=${targetSem}` : "";

    fetch(`/api/wards/${selectedWardId}/internals${query}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: InternalsResponse | null) => {
        if (active && payload) setData(payload);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedWardId, selectedWard, semesterFilter]);

  const entries = data?.entries ?? [];
  const filteredEntries =
    assessmentFilter === "all"
      ? entries
      : entries.filter((e) => e.assessmentCode === assessmentFilter);
  const assessmentOptions = Array.from(new Set(entries.map((e) => e.assessmentCode))).sort();
  const threshold = config?.lowScoreThresholdPercent ?? 60;

  const activeSemNumber =
    semesterFilter === "latest" && selectedWard
      ? selectedWard.currentSemester
      : semesterFilter === "all"
        ? null
        : Number(semesterFilter);

  return (
    <PortalShell
      title="Internal Assessment Marks"
      subtitle={
        selectedWard
          ? `${selectedWard.name} (${selectedWard.usn}) • Assessment-wise & subject-wise internal marks`
          : "Select a ward to view internal marks"
      }
      actions={
        selectedWard &&
        filteredEntries.length > 0 && (
          <Button
            kind="primary"
            size="sm"
            renderIcon={DocumentPdf}
            onClick={() => {
              const semParam = activeSemNumber ? `&semester=${activeSemNumber}` : "";
              void downloadBackendPdf(
                `/api/wards/${selectedWard.id}/reports/pdf?report_type=internal${semParam}`,
                `${selectedWard.usn}_Internal_Marks.pdf`
              );
            }}
          >
            Download Internal PDF
          </Button>
        )
      }
    >
      <Tile style={{ backgroundColor: "#ffffff" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
            <div style={{ minWidth: "200px" }}>
              <Select
                id="ia-semester-filter"
                labelText="Semester / Term"
                size="sm"
                value={semesterFilter}
                onChange={(e) => {
                  setSemesterFilter(e.target.value);
                  setAssessmentFilter("all");
                }}
              >
                {selectedWard && (
                  <SelectItem
                    value="latest"
                    text={`Current (Semester ${selectedWard.currentSemester})`}
                  />
                )}
                {(data?.availableSemesters ?? []).map((sem) => (
                  <SelectItem key={sem} value={String(sem)} text={`Semester ${sem}`} />
                ))}
                <SelectItem value="all" text="All Semesters" />
              </Select>
            </div>

            <div style={{ minWidth: "180px" }}>
              <Select
                id="ia-assessment-filter"
                labelText="Assessment"
                size="sm"
                value={assessmentFilter}
                onChange={(e) => setAssessmentFilter(e.target.value)}
              >
                <SelectItem value="all" text="All Assessments" />
                {assessmentOptions.map((code) => (
                  <SelectItem key={code} value={code} text={code} />
                ))}
              </Select>
            </div>
          </div>

          <span style={{ fontSize: "0.75rem", color: "#525252" }}>
            Showing <strong>{filteredEntries.length}</strong> assessment record(s)
          </span>
        </div>
      </Tile>

      {loading && !data ? (
        <Tile style={{ backgroundColor: "#ffffff", padding: "2rem", textAlign: "center" }}>
          Loading internal assessment marks...
        </Tile>
      ) : (
        <div className="portal-two-col">
          <Tile style={{ backgroundColor: "#ffffff", padding: 0 }}>
            <TableContainer
              title="Subject & Assessment Records"
              description="Assessment name, exam date, maximum marks, and marks obtained"
            >
              {filteredEntries.length === 0 ? (
                <div style={{ padding: "1.5rem", fontSize: "0.875rem", color: "#525252" }}>
                  No internal assessment records found for this filter.
                </div>
              ) : (
                <Table size="md">
                  <TableHead>
                    <TableRow>
                      <TableHeader>Assessment</TableHeader>
                      <TableHeader>Subject</TableHeader>
                      <TableHeader>Exam Date</TableHeader>
                      <TableHeader>Marks</TableHeader>
                      <TableHeader>%</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredEntries.map((entry) => {
                      const pct =
                        entry.maxMarks > 0
                          ? Math.round((entry.marksObtained / entry.maxMarks) * 1000) / 10
                          : 0;
                      const isLow = pct < threshold;
                      return (
                        <TableRow key={entry.id}>
                          <TableCell>
                            <Tag type="blue" size="sm">
                              {entry.assessmentCode}
                            </Tag>
                            <div style={{ fontSize: "0.75rem", color: "#525252", marginTop: "0.2rem" }}>
                              {entry.termLabel}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div style={{ fontWeight: 600 }}>{entry.subjectName}</div>
                            <div style={{ fontSize: "0.75rem", fontFamily: "monospace", color: "#525252" }}>
                              {entry.subjectCode}
                            </div>
                          </TableCell>
                          <TableCell className="tabular-nums">{entry.examDate}</TableCell>
                          <TableCell className="tabular-nums">
                            <strong>{entry.marksObtained}</strong> / {entry.maxMarks}
                            {entry.updatedAt && entry.previousMarks !== null && entry.previousMarks !== undefined && (
                              <div style={{ fontSize: "0.7rem", color: "#8e6a00" }}>
                                Updated (was {entry.previousMarks})
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Tag type={isLow ? "red" : pct >= 80 ? "green" : "cool-gray"} size="sm">
                              {pct}%
                            </Tag>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </TableContainer>
          </Tile>

          <Tile style={{ backgroundColor: "#ffffff" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.25rem" }}>
              Compare Internal Assessments
            </h2>
            <p style={{ fontSize: "0.75rem", color: "#525252", marginBottom: "1rem" }}>
              Side-by-side comparison across assessments
            </p>
            <InternalComparisonChart
              rows={data?.comparison.rows ?? []}
              assessmentOrder={data?.comparison.assessmentOrder ?? []}
            />
          </Tile>
        </div>
      )}
    </PortalShell>
  );
}

