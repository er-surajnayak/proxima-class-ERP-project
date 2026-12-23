"use client";

import React, { useState } from "react";
import {
  Button,
  InlineNotification,
  NumberInput,
  Select,
  SelectItem,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  TextInput,
  Tile,
} from "@carbon/react";
import { Add, Reset, Send, TrashCan } from "@carbon/icons-react";
import { usePortal } from "@/components/PortalContext";
import { PortalShell } from "@/components/PortalShell";

interface SubjectRowDraft {
  subjectCode: string;
  subjectName: string;
  internalMarks: number;
  maxInternal: number;
  externalMarks: number;
  maxExternal: number;
}

const DEFAULT_RESULT_SUBJECTS: SubjectRowDraft[] = [
  {
    subjectCode: "21EC21",
    subjectName: "Signals & Systems",
    internalMarks: 17,
    maxInternal: 30,
    externalMarks: 44,
    maxExternal: 70,
  },
  {
    subjectCode: "21EC22",
    subjectName: "Electronic Devices",
    internalMarks: 25,
    maxInternal: 30,
    externalMarks: 58,
    maxExternal: 70,
  },
  {
    subjectCode: "21EC23",
    subjectName: "Engineering Mathematics II",
    internalMarks: 26,
    maxInternal: 30,
    externalMarks: 61,
    maxExternal: 70,
  },
];

export default function FacultyPublisherPage() {
  const { user, wards, selectedWardId, refreshSession } = usePortal();

  const [tabIndex, setTabIndex] = useState(0);
  const [wardId, setWardId] = useState(selectedWardId || "ward-aarav");
  const [semester, setSemester] = useState(5);
  const [assessmentCode, setAssessmentCode] = useState("IA-3");
  const [assessmentName, setAssessmentName] = useState("Internal Assessment 3");
  const [examDate, setExamDate] = useState("2026-12-15");
  const [subjectCode, setSubjectCode] = useState("21CS52");
  const [subjectName, setSubjectName] = useState("Physics");
  const [maxMarks, setMaxMarks] = useState(30);
  const [marksObtained, setMarksObtained] = useState(26);

  const [resultWardId, setResultWardId] = useState(selectedWardId || "ward-ananya");
  const [resultSemester, setResultSemester] = useState(2);
  const [resultTermLabel, setResultTermLabel] = useState("Semester 2 (Even 2026)");
  const [resultRemarks, setResultRemarks] = useState("First Class");
  const [resultSubjects, setResultSubjects] = useState<SubjectRowDraft[]>(DEFAULT_RESULT_SUBJECTS);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user && user.role !== "faculty") {
    return (
      <PortalShell
        title="Publish & Update Marks"
        subtitle="Authorized faculty & exam controller workspace"
      >
        <InlineNotification
          kind="error"
          title="Access Denied (403)"
          subtitle="Only authorized teachers or administrators can publish or correct marks. Sign in with faculty.admin / Faculty@123 on the login page to test live updates."
          hideCloseButton
          lowContrast
        />
      </PortalShell>
    );
  }

  async function handlePublishInternal(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/faculty/marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "internal",
          wardId: wardId || selectedWardId,
          semester,
          assessmentCode,
          assessmentName,
          examDate,
          subjectCode,
          subjectName,
          maxMarks,
          marksObtained,
        }),
      });
      const data = (await res.json()) as {
        detail?: string;
        error?: string;
        notificationsCreated?: Array<{ title: string }>;
      };
      if (!res.ok) {
        setErrorMessage(data.detail ?? data.error ?? "Failed to publish internal marks.");
        return;
      }
      const createdTitles = (data.notificationsCreated ?? []).map((n) => n.title).join(" | ");
      setStatusMessage(
        `Saved ${subjectName} (${assessmentCode}): ${marksObtained}/${maxMarks}. Parent notifications triggered: ${createdTitles}`
      );
      await refreshSession();
    } catch {
      setErrorMessage("Network error while publishing marks to FastAPI.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishResult(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/faculty/marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "result",
          wardId: resultWardId || selectedWardId,
          semester: resultSemester,
          termLabel: resultTermLabel,
          remarks: resultRemarks,
          subjects: resultSubjects,
        }),
      });
      const data = (await res.json()) as {
        detail?: string;
        error?: string;
        result?: { totalMarks: number; maxTotal: number; percentage: number; resultStatus: string };
        notificationsCreated?: Array<{ title: string }>;
      };
      if (!res.ok) {
        setErrorMessage(data.detail ?? data.error ?? "Failed to publish semester result.");
        return;
      }
      const createdTitles = (data.notificationsCreated ?? []).map((n) => n.title).join(" | ");
      const summary = data.result
        ? `${data.result.totalMarks}/${data.result.maxTotal} (${data.result.percentage}% — ${data.result.resultStatus})`
        : "Saved";
      setStatusMessage(
        `Published Semester ${resultSemester} result: ${summary}. Notifications: ${createdTitles}`
      );
      await refreshSession();
    } catch {
      setErrorMessage("Network error while publishing semester result to FastAPI.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDemo() {
    setBusy(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/faculty/marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      if (res.ok) {
        setStatusMessage("Demo SQLite marks and notifications restored to initial seed state.");
        await refreshSession();
      }
    } finally {
      setBusy(false);
    }
  }

  function updateSubjectRow(index: number, patch: Partial<SubjectRowDraft>) {
    setResultSubjects((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  }

  return (
    <PortalShell
      title="Faculty & Admin Marks Publisher"
      subtitle="Publish or update internal marks and semester results in FastAPI SQLite to trigger live Parent Portal updates and notifications"
      actions={
        <Button
          kind="secondary"
          size="sm"
          renderIcon={Reset}
          disabled={busy}
          onClick={() => void handleResetDemo()}
        >
          Reset Demo Data
        </Button>
      }
    >
      <Tile style={{ backgroundColor: "#ffffff", padding: "1.5rem" }}>
        <Tabs
          selectedIndex={tabIndex}
          onChange={({ selectedIndex }) => {
            setTabIndex(selectedIndex);
            setStatusMessage(null);
            setErrorMessage(null);
          }}
        >
          <TabList aria-label="Marks publishing mode">
            <Tab>Internal Assessment Marks</Tab>
            <Tab>Semester Examination Result</Tab>
          </TabList>
          <TabPanels>
            <TabPanel>
              <form
                onSubmit={handlePublishInternal}
                style={{ display: "flex", flexDirection: "column", gap: "1.25rem", marginTop: "1rem" }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "1rem",
                  }}
                >
                  <Select
                    id="faculty-ward-select"
                    labelText="Student / Ward"
                    value={wardId || selectedWardId}
                    onChange={(e) => setWardId(e.target.value)}
                  >
                    {wards.map((w) => (
                      <SelectItem key={w.id} value={w.id} text={`${w.name} (${w.usn})`} />
                    ))}
                  </Select>

                  <NumberInput
                    id="faculty-semester"
                    label="Semester"
                    min={1}
                    max={8}
                    value={semester}
                    onChange={(_e, { value }) => setSemester(Number(value))}
                  />

                  <TextInput
                    id="faculty-exam-date"
                    labelText="Exam Date (YYYY-MM-DD)"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                  />

                  <TextInput
                    id="faculty-assessment-code"
                    labelText="Assessment Code"
                    value={assessmentCode}
                    onChange={(e) => setAssessmentCode(e.target.value)}
                  />

                  <TextInput
                    id="faculty-assessment-name"
                    labelText="Assessment Name"
                    value={assessmentName}
                    onChange={(e) => setAssessmentName(e.target.value)}
                  />

                  <TextInput
                    id="faculty-subject-code"
                    labelText="Subject Code"
                    value={subjectCode}
                    onChange={(e) => setSubjectCode(e.target.value)}
                  />

                  <TextInput
                    id="faculty-subject-name"
                    labelText="Subject Name"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                  />

                  <NumberInput
                    id="faculty-max-marks"
                    label="Max Marks"
                    min={1}
                    max={100}
                    value={maxMarks}
                    onChange={(_e, { value }) => setMaxMarks(Number(value))}
                  />

                  <NumberInput
                    id="faculty-marks-obtained"
                    label="Marks Obtained"
                    min={0}
                    max={maxMarks}
                    value={marksObtained}
                    onChange={(_e, { value }) => setMarksObtained(Number(value))}
                  />
                </div>

                <div>
                  <Button type="submit" renderIcon={Send} disabled={busy}>
                    {busy ? "Publishing..." : "Publish / Update Internal Marks"}
                  </Button>
                </div>
              </form>
            </TabPanel>

            <TabPanel>
              <form
                onSubmit={handlePublishResult}
                style={{ display: "flex", flexDirection: "column", gap: "1.25rem", marginTop: "1rem" }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "1rem",
                  }}
                >
                  <Select
                    id="result-ward-select"
                    labelText="Student / Ward"
                    value={resultWardId || selectedWardId}
                    onChange={(e) => setResultWardId(e.target.value)}
                  >
                    {wards.map((w) => (
                      <SelectItem key={w.id} value={w.id} text={`${w.name} (${w.usn})`} />
                    ))}
                  </Select>

                  <NumberInput
                    id="result-semester"
                    label="Semester"
                    min={1}
                    max={8}
                    value={resultSemester}
                    onChange={(_e, { value }) => setResultSemester(Number(value))}
                  />

                  <TextInput
                    id="result-term-label"
                    labelText="Term Label"
                    value={resultTermLabel}
                    onChange={(e) => setResultTermLabel(e.target.value)}
                  />

                  <TextInput
                    id="result-remarks"
                    labelText="Institutional Remarks"
                    value={resultRemarks}
                    onChange={(e) => setResultRemarks(e.target.value)}
                  />
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "0.875rem", fontWeight: 600 }}>
                      Subject Marks Breakdown
                    </span>
                    <Button
                      kind="tertiary"
                      size="sm"
                      renderIcon={Add}
                      type="button"
                      onClick={() =>
                        setResultSubjects((prev) => [
                          ...prev,
                          {
                            subjectCode: `21CS${resultSemester}${prev.length + 1}`,
                            subjectName: "New Subject",
                            internalMarks: 22,
                            maxInternal: 30,
                            externalMarks: 52,
                            maxExternal: 70,
                          },
                        ])
                      }
                    >
                      Add Subject
                    </Button>
                  </div>

                  {resultSubjects.map((subj, idx) => (
                    <div
                      key={`${subj.subjectCode}-${idx}`}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                        gap: "0.75rem",
                        padding: "0.75rem",
                        background: "#f4f4f4",
                        border: "1px solid #e0e0e0",
                        alignItems: "end",
                      }}
                    >
                      <TextInput
                        id={`res-code-${idx}`}
                        labelText="Code"
                        size="sm"
                        value={subj.subjectCode}
                        onChange={(e) => updateSubjectRow(idx, { subjectCode: e.target.value })}
                        required
                      />
                      <TextInput
                        id={`res-name-${idx}`}
                        labelText="Subject Name"
                        size="sm"
                        value={subj.subjectName}
                        onChange={(e) => updateSubjectRow(idx, { subjectName: e.target.value })}
                        required
                      />
                      <NumberInput
                        id={`res-int-${idx}`}
                        label={`Internal (${subj.maxInternal})`}
                        size="sm"
                        min={0}
                        max={subj.maxInternal}
                        value={subj.internalMarks}
                        onChange={(_e, { value }) =>
                          updateSubjectRow(idx, { internalMarks: Number(value) })
                        }
                      />
                      <NumberInput
                        id={`res-ext-${idx}`}
                        label={`External (${subj.maxExternal})`}
                        size="sm"
                        min={0}
                        max={subj.maxExternal}
                        value={subj.externalMarks}
                        onChange={(_e, { value }) =>
                          updateSubjectRow(idx, { externalMarks: Number(value) })
                        }
                      />
                      <div>
                        <Button
                          kind="danger--ghost"
                          size="sm"
                          hasIconOnly
                          iconDescription="Remove subject"
                          renderIcon={TrashCan}
                          type="button"
                          disabled={resultSubjects.length <= 1}
                          onClick={() =>
                            setResultSubjects((prev) => prev.filter((_, i) => i !== idx))
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <Button type="submit" renderIcon={Send} disabled={busy}>
                    {busy ? "Publishing..." : "Publish / Update Semester Result"}
                  </Button>
                </div>
              </form>
            </TabPanel>
          </TabPanels>
        </Tabs>

        {statusMessage && (
          <div style={{ marginTop: "1.25rem" }}>
            <InlineNotification
              kind="success"
              title="Marks Published"
              subtitle={statusMessage}
              hideCloseButton
              lowContrast
            />
          </div>
        )}

        {errorMessage && (
          <div style={{ marginTop: "1.25rem" }}>
            <InlineNotification
              kind="error"
              title="Publish Failed"
              subtitle={errorMessage}
              hideCloseButton
              lowContrast
            />
          </div>
        )}
      </Tile>
    </PortalShell>
  );
}
