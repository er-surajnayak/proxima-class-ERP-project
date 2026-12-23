"use client";

import React, { useEffect, useState } from "react";
import {
  Button,
  Select,
  SelectItem,
  Tab,
  TabList,
  Tabs,
  Table,
  TableBody,
  TableCell,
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
import type {
  InstitutionConfig,
  InternalAssessmentEntry,
  SemesterResult,
  Ward,
} from "@/lib/types";

interface ResultsPayload {
  ward: Ward;
  results: SemesterResult[];
  config: InstitutionConfig;
}

interface InternalsPayload {
  entries: InternalAssessmentEntry[];
  availableSemesters: number[];
}

export default function ReportsPage() {
  const { user, selectedWard, selectedWardId, config } = usePortal();
  const [resultsData, setResultsData] = useState<ResultsPayload | null>(null);
  const [internalsData, setInternalsData] = useState<InternalsPayload | null>(null);
  const [reportTab, setReportTab] = useState(0); // 0 = semester, 1 = internal
  const [selectedSem, setSelectedSem] = useState<number>(0);

  useEffect(() => {
    if (!selectedWardId) return;
    let active = true;

    Promise.all([
      fetch(`/api/wards/${selectedWardId}/results`, { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch(`/api/wards/${selectedWardId}/internals`, { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ]).then(([resPayload, intPayload]: [ResultsPayload | null, InternalsPayload | null]) => {
      if (!active) return;
      if (resPayload) setResultsData(resPayload);
      if (intPayload) setInternalsData(intPayload);

      if (resPayload && resPayload.results.length > 0) {
        setReportTab(0);
        setSelectedSem(resPayload.results[0].semester);
      } else if (intPayload && intPayload.availableSemesters.length > 0) {
        setReportTab(1);
        setSelectedSem(intPayload.availableSemesters[0]);
      }
    });

    return () => {
      active = false;
    };
  }, [selectedWardId]);

  const reportType = reportTab === 0 ? "semester" : "internal";
  const semesterResults = resultsData?.results ?? [];
  const activeResult =
    semesterResults.find((r) => r.semester === selectedSem) ?? semesterResults[0] ?? null;

  const internalSemesters = internalsData?.availableSemesters ?? [];
  const activeInternalSem = internalSemesters.includes(selectedSem)
    ? selectedSem
    : (internalSemesters[0] ?? selectedWard?.currentSemester ?? 1);
  const activeInternals = (internalsData?.entries ?? []).filter(
    (e) => e.semester === activeInternalSem
  );

  const institutionName =
    resultsData?.config.institutionName ??
    config?.institutionName ??
    "Proxima Institute of Technology";

  return (
    <PortalShell
      title="Academic Reports & PDF Center"
      subtitle={
        selectedWard
          ? `${selectedWard.name} (${selectedWard.usn}) • Download FastAPI-generated PDF reports or print summaries`
          : "Select a ward to view and download reports"
      }
      actions={
        selectedWard && (
          <>
            <Button
              kind="secondary"
              size="sm"
              renderIcon={Printer}
              onClick={() => window.print()}
            >
              Print-Friendly Summary
            </Button>

            {reportType === "semester" && activeResult && (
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
                Download Semester PDF
              </Button>
            )}

            {reportType === "internal" && activeInternals.length > 0 && (
              <Button
                kind="primary"
                size="sm"
                renderIcon={DocumentPdf}
                onClick={() =>
                  void downloadBackendPdf(
                    `/api/wards/${selectedWard.id}/reports/pdf?report_type=internal&semester=${activeInternalSem}`,
                    `${selectedWard.usn}_Semester_${activeInternalSem}_Internal_Marks.pdf`
                  )
                }
              >
                Download Internal PDF
              </Button>
            )}
          </>
        )
      }
    >
      <Tile className="no-print" style={{ backgroundColor: "#ffffff" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: "1rem" }}>
          <Tabs
            selectedIndex={reportTab}
            onChange={({ selectedIndex }) => setReportTab(selectedIndex)}
          >
            <TabList aria-label="Report format">
              <Tab>Semester Examination Report</Tab>
              <Tab>Internal Assessment Report</Tab>
            </TabList>
          </Tabs>

          <div style={{ minWidth: "180px" }}>
            <Select
              id="report-term-select"
              labelText="Select Term"
              size="sm"
              value={String(reportType === "semester" ? (activeResult?.semester ?? "") : activeInternalSem)}
              onChange={(e) => setSelectedSem(Number(e.target.value))}
            >
              {(reportType === "semester"
                ? semesterResults.map((r) => r.semester)
                : internalSemesters
              ).map((sem) => (
                <SelectItem key={sem} value={String(sem)} text={`Semester ${sem}`} />
              ))}
            </Select>
          </div>
        </div>
      </Tile>

      {selectedWard && user && (
        <Tile className="print-sheet" style={{ backgroundColor: "#ffffff", padding: "2rem" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: "1rem",
              paddingBottom: "1rem",
              borderBottom: "2px solid #161616",
            }}
          >
            <div>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f62fe" }}>
                {institutionName.toUpperCase()}
              </div>
              <h2 style={{ fontSize: "1.25rem", fontWeight: 600, marginTop: "0.25rem" }}>
                {reportType === "semester"
                  ? "Official Semester Academic Performance Report"
                  : "Internal Assessment Performance Summary"}
              </h2>
            </div>
            <Tag type="blue" size="md">
              {reportType === "semester"
                ? activeResult?.termLabel ?? "No Result"
                : `Semester ${activeInternalSem}`}
            </Tag>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "0.75rem",
              padding: "1rem",
              background: "#f4f4f4",
              marginTop: "1rem",
              marginBottom: "1.5rem",
              fontSize: "0.8rem",
            }}
          >
            <div>
              <div style={{ color: "#525252" }}>Student Name</div>
              <strong>{selectedWard.name}</strong>
            </div>
            <div>
              <div style={{ color: "#525252" }}>USN / Student ID</div>
              <strong style={{ fontFamily: "monospace" }}>{selectedWard.usn}</strong>
            </div>
            <div>
              <div style={{ color: "#525252" }}>Program</div>
              <strong>{selectedWard.program}</strong>
            </div>
            <div>
              <div style={{ color: "#525252" }}>Parent / Guardian</div>
              <strong>{user.name}</strong>
            </div>
          </div>

          {reportType === "semester" ? (
            activeResult ? (
              <>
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
                      <TableHeader>Result</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {activeResult.subjects.map((s) => (
                      <TableRow key={s.subjectCode}>
                        <TableCell style={{ fontFamily: "monospace" }}>{s.subjectCode}</TableCell>
                        <TableCell style={{ fontWeight: 600 }}>{s.subjectName}</TableCell>
                        <TableCell className="tabular-nums">
                          {s.internalMarks}/{s.maxInternal}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {s.externalMarks}/{s.maxExternal}
                        </TableCell>
                        <TableCell className="tabular-nums" style={{ fontWeight: 600 }}>
                          {s.totalMarks}/{s.maxTotal}
                        </TableCell>
                        <TableCell className="tabular-nums">{s.percentage}%</TableCell>
                        <TableCell style={{ fontWeight: 700 }}>{s.grade}</TableCell>
                        <TableCell>{s.status}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div
                  className="tabular-nums"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    gap: "1rem",
                    padding: "1rem",
                    background: "#f4f4f4",
                    marginTop: "1rem",
                    fontWeight: 700,
                    fontSize: "0.9rem",
                  }}
                >
                  <span>
                    Total = {activeResult.totalMarks} / {activeResult.maxTotal}
                  </span>
                  <span>Percentage = {activeResult.percentage}%</span>
                  <span>SGPA = {activeResult.sgpa}</span>
                  <span>Result = {activeResult.resultStatus}</span>
                </div>
              </>
            ) : (
              <p style={{ color: "#525252" }}>
                No published semester results available for this ward yet.
              </p>
            )
          ) : activeInternals.length > 0 ? (
            <Table size="md">
              <TableHead>
                <TableRow>
                  <TableHeader>Assessment</TableHeader>
                  <TableHeader>Exam Date</TableHeader>
                  <TableHeader>Code</TableHeader>
                  <TableHeader>Subject</TableHeader>
                  <TableHeader>Marks Obtained</TableHeader>
                  <TableHeader>Max Marks</TableHeader>
                  <TableHeader>%</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {activeInternals.map((e) => {
                  const pct =
                    e.maxMarks > 0
                      ? Math.round((e.marksObtained / e.maxMarks) * 1000) / 10
                      : 0;
                  return (
                    <TableRow key={e.id}>
                      <TableCell>{e.assessmentName}</TableCell>
                      <TableCell className="tabular-nums">{e.examDate}</TableCell>
                      <TableCell style={{ fontFamily: "monospace" }}>{e.subjectCode}</TableCell>
                      <TableCell style={{ fontWeight: 600 }}>{e.subjectName}</TableCell>
                      <TableCell className="tabular-nums" style={{ fontWeight: 600 }}>
                        {e.marksObtained}
                      </TableCell>
                      <TableCell className="tabular-nums">{e.maxMarks}</TableCell>
                      <TableCell className="tabular-nums">{pct}%</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <p style={{ color: "#525252" }}>
              No internal assessment records available for Semester {activeInternalSem}.
            </p>
          )}
        </Tile>
      )}
    </PortalShell>
  );
}

