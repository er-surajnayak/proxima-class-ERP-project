"use client";

import React, { useEffect, useState } from "react";
import {
  Button,
  Tab,
  TabList,
  Tabs,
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
import { DocumentPdf, Printer } from "@carbon/icons-react";
import { usePortal } from "@/components/PortalContext";
import { PortalShell } from "@/components/PortalShell";
import { downloadBackendPdf } from "@/lib/downloadPdf";
import type { InstitutionConfig, SemesterResult, Ward } from "@/lib/types";

interface ResultsResponse {
  ward: Ward;
  results: SemesterResult[];
  availableSemesters: number[];
  config: InstitutionConfig;
}

export default function ResultsPage() {
  const { selectedWard, selectedWardId, config } = usePortal();
  const [data, setData] = useState<ResultsResponse | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSelectedIndex(0);
  }, [selectedWardId]);

  useEffect(() => {
    if (!selectedWardId) return;
    let active = true;
    setLoading(true);
    fetch(`/api/wards/${selectedWardId}/results`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: ResultsResponse | null) => {
        if (active && payload) {
          setData(payload);
          setSelectedIndex(0);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedWardId]);

  const results = data?.results ?? [];
  const activeResult = results[selectedIndex] ?? results[0] ?? null;
  const threshold =
    data?.config.lowScoreThresholdPercent ?? config?.lowScoreThresholdPercent ?? 60;

  return (
    <PortalShell
      title="Examination Results"
      subtitle={
        selectedWard
          ? `${selectedWard.name} (${selectedWard.usn}) • Published semester examination marksheets`
          : "Select a ward to view examination results"
      }
      actions={
        activeResult &&
        selectedWard && (
          <>
            <Button
              kind="secondary"
              size="sm"
              renderIcon={Printer}
              onClick={() => window.print()}
            >
              Print Marksheet
            </Button>
            <Button
              kind="primary"
              size="sm"
              renderIcon={DocumentPdf}
              onClick={() =>
                void downloadBackendPdf(
                  `/api/wards/${selectedWard.id}/reports/pdf?report_type=semester&semester=${activeResult.semester}`,
                  `${selectedWard.usn}_Semester_${activeResult.semester}_Report.pdf`
                )
              }
            >
              Download PDF
            </Button>
          </>
        )
      }
    >
      {results.length > 0 && (
        <div className="no-print">
          <Tabs
            selectedIndex={selectedIndex}
            onChange={({ selectedIndex: nextIdx }) => setSelectedIndex(nextIdx)}
          >
            <TabList aria-label="Published Semesters">
              {results.map((r) => (
                <Tab key={r.semester}>Semester {r.semester}</Tab>
              ))}
            </TabList>
          </Tabs>
        </div>
      )}

      {loading && !data ? (
        <Tile style={{ backgroundColor: "#ffffff", padding: "2rem", textAlign: "center" }}>
          Loading published examination results...
        </Tile>
      ) : !activeResult || !selectedWard ? (
        <Tile style={{ backgroundColor: "#ffffff", padding: "2rem", textAlign: "center" }}>
          No published semester examination results found for this ward yet.
        </Tile>
      ) : (
        <Tile className="print-sheet" style={{ backgroundColor: "#ffffff", padding: 0 }}>
          <div
            style={{
              padding: "1.25rem",
              borderBottom: "1px solid #e0e0e0",
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: "1rem",
              alignItems: "center",
            }}
          >
            <div>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>{activeResult.termLabel}</h2>
              <p style={{ fontSize: "0.75rem", color: "#525252", marginTop: "0.25rem", marginBottom: 0 }}>
                {selectedWard.name} ({selectedWard.usn}) · Published{" "}
                {new Date(activeResult.publishedAt).toLocaleDateString()}
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
              <Tag type="cool-gray" size="md">
                Total: {activeResult.totalMarks}/{activeResult.maxTotal}
              </Tag>
              <Tag type="blue" size="md">
                {activeResult.percentage}% · SGPA {activeResult.sgpa}
              </Tag>
              <Tag type={activeResult.resultStatus === "Pass" ? "green" : "red"} size="md">
                Result: {activeResult.resultStatus}
              </Tag>
            </div>
          </div>

          <TableContainer>
            <Table size="md">
              <TableHead>
                <TableRow>
                  <TableHeader>Code</TableHeader>
                  <TableHeader>Subject</TableHeader>
                  <TableHeader>Internal</TableHeader>
                  <TableHeader>External</TableHeader>
                  <TableHeader>Total</TableHeader>
                  <TableHeader>%</TableHeader>
                  <TableHeader>Grade</TableHeader>
                  <TableHeader>Status</TableHeader>
                  <TableHeader>Standing</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {activeResult.subjects.map((subj) => {
                  const standing =
                    subj.percentage < threshold || subj.status === "Fail"
                      ? "Needs Attention"
                      : subj.percentage >= 85
                        ? "High Score"
                        : "Good";
                  return (
                    <TableRow key={subj.subjectCode}>
                      <TableCell style={{ fontFamily: "monospace" }}>{subj.subjectCode}</TableCell>
                      <TableCell style={{ fontWeight: 600 }}>{subj.subjectName}</TableCell>
                      <TableCell className="tabular-nums">
                        {subj.internalMarks}/{subj.maxInternal}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {subj.externalMarks}/{subj.maxExternal}
                      </TableCell>
                      <TableCell className="tabular-nums" style={{ fontWeight: 600 }}>
                        {subj.totalMarks}/{subj.maxTotal}
                      </TableCell>
                      <TableCell className="tabular-nums">{subj.percentage}%</TableCell>
                      <TableCell style={{ fontWeight: 700 }}>{subj.grade}</TableCell>
                      <TableCell>
                        <Tag type={subj.status === "Pass" ? "green" : "red"} size="sm">
                          {subj.status}
                        </Tag>
                      </TableCell>
                      <TableCell>
                        <Tag
                          type={
                            standing === "Needs Attention"
                              ? "red"
                              : standing === "High Score"
                                ? "green"
                                : "blue"
                          }
                          size="sm"
                        >
                          {standing}
                        </Tag>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          <div style={{ padding: "1rem 1.25rem", background: "#f4f4f4", fontSize: "0.75rem", color: "#525252" }}>
            <strong>Institutional Remarks:</strong> {activeResult.remarks} · Pass rules:{" "}
            {data?.config.passPercentageRule ?? 40}% overall,{" "}
            {data?.config.internalPassMinPercent ?? 40}% internal,{" "}
            {data?.config.externalPassMinPercent ?? 35}% external.
          </div>
        </Tile>
      )}
    </PortalShell>
  );
}

