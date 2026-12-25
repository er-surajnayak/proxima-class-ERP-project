"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Column,
  Content,
  Grid,
  Header,
  HeaderMenuItem,
  HeaderName,
  HeaderNavigation,
  InlineNotification,
  NumberInput,
  Select,
  SelectItem,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  TextInput,
  Tile,
} from "@carbon/react";
import {
  ArrowLeft,
  CheckmarkFilled,
  DocumentDownload,
  Locked,
  Save,
} from "@carbon/icons-react";
import {
  AssessmentInfo,
  AuditLogEntry,
  ClassStatistics,
  GradeRule,
  MarkRecord,
  StudentInfo,
  StudentReportSummary,
  SubjectInfo,
  marksApi,
} from "@/lib/marksApi";

export default function MarksResultsDashboard() {
  const [subjects, setSubjects] = useState<SubjectInfo[]>([]);
  const [assessments, setAssessments] = useState<AssessmentInfo[]>([]);
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [gradeRules, setGradeRules] = useState<GradeRule[]>([]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>("");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");

  const [marks, setMarks] = useState<MarkRecord[]>([]);
  const [draftScores, setDraftScores] = useState<Record<string, number>>({});
  const [editReason, setEditReason] = useState<string>("Regular evaluation update");
  const [stats, setStats] = useState<ClassStatistics | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [studentReport, setStudentReport] = useState<StudentReportSummary | null>(null);

  const [loading, setLoading] = useState<boolean>(false);
  const [notification, setNotification] = useState<{
    kind: "success" | "error" | "info";
    title: string;
    subtitle?: string;
  } | null>(null);

  const currentAssessment = useMemo(
    () => assessments.find((a) => a.id === selectedAssessmentId) ?? null,
    [assessments, selectedAssessmentId]
  );

  const loadInitialData = useCallback(async () => {
    try {
      const [subs, stus, rules] = await Promise.all([
        marksApi.getSubjects(),
        marksApi.getStudents(),
        marksApi.getGradeRules(),
      ]);
      setSubjects(subs);
      setStudents(stus);
      setGradeRules(rules);

      if (subs.length > 0) {
        setSelectedSubjectId(subs[0].id);
      }
      if (stus.length > 0) {
        setSelectedStudentId(stus[0].id);
      }
    } catch (err) {
      setNotification({
        kind: "error",
        title: "Failed to load initial data",
        subtitle: err instanceof Error ? err.message : "Check if FastAPI backend is running on port 8000.",
      });
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (!selectedSubjectId) return;
    marksApi
      .getAssessments(selectedSubjectId)
      .then((list) => {
        setAssessments(list);
        if (list.length > 0) {
          setSelectedAssessmentId(list[0].id);
        } else {
          setSelectedAssessmentId("");
        }
      })
      .catch((err) =>
        setNotification({
          kind: "error",
          title: "Could not load assessments",
          subtitle: err instanceof Error ? err.message : undefined,
        })
      );
  }, [selectedSubjectId]);

  const loadAssessmentDetails = useCallback(async (assessmentId: string) => {
    if (!assessmentId) return;
    setLoading(true);
    try {
      const [markList, statData, logs] = await Promise.all([
        marksApi.getAssessmentMarks(assessmentId),
        marksApi.getStatistics(assessmentId),
        marksApi.getAuditLogs(assessmentId),
      ]);
      setMarks(markList);
      setStats(statData);
      setAuditLogs(logs);

      const initialDraft: Record<string, number> = {};
      for (const stu of students) {
        const existing = markList.find((m) => m.student_id === stu.id);
        initialDraft[stu.id] = existing ? existing.marks_obtained : 0;
      }
      setDraftScores(initialDraft);
    } catch (err) {
      setNotification({
        kind: "error",
        title: "Failed to load assessment marks",
        subtitle: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [students]);

  useEffect(() => {
    if (selectedAssessmentId && students.length > 0) {
      loadAssessmentDetails(selectedAssessmentId);
    }
  }, [selectedAssessmentId, students, loadAssessmentDetails]);

  useEffect(() => {
    if (!selectedStudentId) return;
    marksApi
      .getStudentReport(selectedStudentId)
      .then(setStudentReport)
      .catch(() => setStudentReport(null));
  }, [selectedStudentId, assessments]);

  const handleSaveMarks = async () => {
    if (!currentAssessment) return;

    for (const stu of students) {
      const val = draftScores[stu.id] ?? 0;
      if (val < 0 || val > currentAssessment.max_marks) {
        setNotification({
          kind: "error",
          title: "Validation Error (FR-15)",
          subtitle: `Marks for ${stu.name} (${val}) must be between 0 and ${currentAssessment.max_marks}.`,
        });
        return;
      }
    }

    setLoading(true);
    try {
      const entries = students.map((stu) => ({
        student_id: stu.id,
        marks_obtained: draftScores[stu.id] ?? 0,
        teacher_name: "Prof. Rithesh",
        reason: editReason || "Updated marks",
      }));
      await marksApi.saveMarks(currentAssessment.id, entries);
      await loadAssessmentDetails(currentAssessment.id);
      setNotification({
        kind: "success",
        title: "Marks saved",
        subtitle: "All valid marks have been recorded and audited.",
      });
    } catch (err) {
      setNotification({
        kind: "error",
        title: "Failed to save marks",
        subtitle: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!currentAssessment) return;
    setLoading(true);
    try {
      const updated = await marksApi.publishAssessment(currentAssessment.id, "Prof. Rithesh");
      setAssessments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      if (selectedStudentId) {
        const rep = await marksApi.getStudentReport(selectedStudentId);
        setStudentReport(rep);
      }
      setNotification({
        kind: "success",
        title: "Results Published (FR-18)",
        subtitle: `${updated.title} is now visible to students and locked from further edits.`,
      });
    } catch (err) {
      setNotification({
        kind: "error",
        title: "Publish failed",
        subtitle: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  const isPublished = currentAssessment?.status === "published";

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f4f4f4" }}>
      <Header aria-label="Proxima Class ERP">
        <HeaderName href="/teacher" prefix="Proxima">
          Class ERP — Marks &amp; Results
        </HeaderName>
        <HeaderNavigation aria-label="Teacher navigation">
          <HeaderMenuItem href="/teacher">Dashboard</HeaderMenuItem>
          <HeaderMenuItem href="/attendance">Attendance</HeaderMenuItem>
          <HeaderMenuItem href="/materials">Materials</HeaderMenuItem>
          <HeaderMenuItem href="/teacher-hub">Teacher Hub</HeaderMenuItem>
          <HeaderMenuItem href="/">Home</HeaderMenuItem>
        </HeaderNavigation>
      </Header>

      <Content style={{ paddingTop: "4.5rem", paddingBottom: "3rem" }}>
        <Grid>
          <Column lg={16} md={8} sm={4}>
            <div style={{ marginBottom: "1.5rem" }}>
              <Button kind="secondary" size="sm" renderIcon={ArrowLeft} href="/teacher" style={{ marginBottom: "0.75rem" }}>
                Back to Teacher Dashboard
              </Button>
              <h1 style={{ fontSize: "1.75rem", fontWeight: 400, marginBottom: "0.25rem" }}>
                3.4 Marks &amp; Results Management
              </h1>
              <p style={{ color: "#525252", fontSize: "0.875rem" }}>
                Enter &amp; validate assessment marks, track edit audit logs, publish results, and export PDF report cards.
              </p>
            </div>

            {notification && (
              <div style={{ marginBottom: "1rem" }}>
                <InlineNotification
                  kind={notification.kind}
                  title={notification.title}
                  subtitle={notification.subtitle}
                  onCloseButtonClick={() => setNotification(null)}
                />
              </div>
            )}

            <Tabs>
              <TabList aria-label="Marks and Results Sections">
                <Tab>Marks Entry &amp; Publishing</Tab>
                <Tab>Class Statistics</Tab>
                <Tab>Student Results &amp; PDF</Tab>
                <Tab>Audit Log</Tab>
                <Tab>Grading Rules</Tab>
              </TabList>

              <TabPanels>
                {/* TAB 1: FR-15, FR-16, FR-17, FR-18 */}
                <TabPanel>
                  <Tile style={{ marginBottom: "1.5rem" }}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                        gap: "1rem",
                        alignItems: "end",
                      }}
                    >
                      <Select
                        id="subject-select"
                        labelText="Assigned Subject"
                        value={selectedSubjectId}
                        onChange={(e) => setSelectedSubjectId(e.target.value)}
                      >
                        {subjects.map((sub) => (
                          <SelectItem key={sub.id} value={sub.id} text={`${sub.code} — ${sub.name}`} />
                        ))}
                      </Select>

                      <Select
                        id="assessment-select"
                        labelText="Assessment"
                        value={selectedAssessmentId}
                        onChange={(e) => setSelectedAssessmentId(e.target.value)}
                      >
                        {assessments.map((asm) => (
                          <SelectItem key={asm.id} value={asm.id} text={`${asm.title} (Max: ${asm.max_marks})`} />
                        ))}
                      </Select>

                      <TextInput
                        id="edit-reason"
                        labelText="Change Reason (Audit Log)"
                        value={editReason}
                        disabled={isPublished}
                        onChange={(e) => setEditReason(e.target.value)}
                      />

                      <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
                        {currentAssessment && (
                          <Tag type={isPublished ? "green" : "blue"} size="md">
                            {isPublished ? "Published (Locked)" : "Draft"}
                          </Tag>
                        )}
                        <Button
                          kind="primary"
                          size="md"
                          renderIcon={Save}
                          disabled={loading || isPublished || !currentAssessment}
                          onClick={handleSaveMarks}
                        >
                          Save Marks
                        </Button>
                        <Button
                          kind="tertiary"
                          size="md"
                          renderIcon={isPublished ? Locked : CheckmarkFilled}
                          disabled={loading || isPublished || !currentAssessment}
                          onClick={handlePublish}
                        >
                          {isPublished ? "Published" : "Publish Results"}
                        </Button>
                      </div>
                    </div>
                  </Tile>

                  <TableContainer
                    title={currentAssessment ? `${currentAssessment.title} — Student Marks` : "Student Marks"}
                    description={
                      currentAssessment
                        ? `Maximum Marks: ${currentAssessment.max_marks} | Weightage: ${currentAssessment.weightage}%`
                        : ""
                    }
                  >
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeader>Roll No</TableHeader>
                          <TableHeader>Student Name</TableHeader>
                          <TableHeader>Marks Obtained</TableHeader>
                          <TableHeader>Max Marks</TableHeader>
                          <TableHeader>Percentage</TableHeader>
                          <TableHeader>Grade</TableHeader>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {students.map((stu) => {
                          const record = marks.find((m) => m.student_id === stu.id);
                          const val = draftScores[stu.id] ?? 0;
                          const max = currentAssessment?.max_marks ?? 100;
                          const isInvalid = val < 0 || val > max;
                          const livePct = max > 0 ? ((val / max) * 100).toFixed(1) : "0.0";

                          return (
                            <TableRow key={stu.id}>
                              <TableCell>{stu.roll_no}</TableCell>
                              <TableCell>{stu.name}</TableCell>
                              <TableCell>
                                <NumberInput
                                  id={`marks-${stu.id}`}
                                  label=""
                                  hideLabel
                                  min={0}
                                  max={max}
                                  step={0.5}
                                  value={val}
                                  disabled={isPublished}
                                  invalid={isInvalid}
                                  invalidText={`Must be 0 - ${max}`}
                                  onChange={(_e, { value }) => {
                                    const num = typeof value === "number" ? value : Number(value) || 0;
                                    setDraftScores((prev) => ({ ...prev, [stu.id]: num }));
                                  }}
                                />
                              </TableCell>
                              <TableCell>{max}</TableCell>
                              <TableCell>{record ? `${record.percentage}%` : `${livePct}%`}</TableCell>
                              <TableCell>
                                <Tag type={record?.grade === "F" ? "red" : "cool-gray"}>
                                  {record ? record.grade : "—"}
                                </Tag>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </TabPanel>

                {/* TAB 2: FR-19 Class Statistics */}
                <TabPanel>
                  {stats ? (
                    <div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                          gap: "1rem",
                          marginBottom: "1.5rem",
                        }}
                      >
                        <Tile>
                          <p style={{ fontSize: "0.75rem", color: "#525252" }}>Class Average</p>
                          <h2 style={{ fontSize: "2rem", fontWeight: 300 }}>
                            {stats.average_marks} / {stats.max_marks}
                          </h2>
                          <p style={{ fontSize: "0.875rem", color: "#0f62fe" }}>{stats.average_percentage}%</p>
                        </Tile>
                        <Tile>
                          <p style={{ fontSize: "0.75rem", color: "#525252" }}>Highest Score</p>
                          <h2 style={{ fontSize: "2rem", fontWeight: 300 }}>{stats.highest_marks}</h2>
                        </Tile>
                        <Tile>
                          <p style={{ fontSize: "0.75rem", color: "#525252" }}>Lowest Score</p>
                          <h2 style={{ fontSize: "2rem", fontWeight: 300 }}>{stats.lowest_marks}</h2>
                        </Tile>
                        <Tile>
                          <p style={{ fontSize: "0.75rem", color: "#525252" }}>Pass Rate</p>
                          <h2 style={{ fontSize: "2rem", fontWeight: 300 }}>{stats.pass_rate}%</h2>
                          <p style={{ fontSize: "0.875rem", color: "#525252" }}>
                            {stats.evaluated_students} / {stats.total_students} evaluated
                          </p>
                        </Tile>
                      </div>

                      <Tile>
                        <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>
                          Grade Distribution — {stats.subject_name} ({stats.assessment_title})
                        </h3>
                        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                          {Object.entries(stats.grade_distribution).map(([grade, count]) => (
                            <Tag key={grade} type="blue" size="md">
                              {grade}: {count} student{count === 1 ? "" : "s"}
                            </Tag>
                          ))}
                        </div>
                      </Tile>
                    </div>
                  ) : (
                    <Tile>Select an assessment to view class statistics.</Tile>
                  )}
                </TabPanel>

                {/* TAB 3: FR-18 & FR-19 Student Results & PDF */}
                <TabPanel>
                  <Tile style={{ marginBottom: "1.5rem" }}>
                    <div style={{ display: "flex", gap: "1rem", alignItems: "end", flexWrap: "wrap" }}>
                      <div style={{ minWidth: "260px" }}>
                        <Select
                          id="student-report-select"
                          labelText="Select Student"
                          value={selectedStudentId}
                          onChange={(e) => setSelectedStudentId(e.target.value)}
                        >
                          {students.map((stu) => (
                            <SelectItem key={stu.id} value={stu.id} text={`${stu.roll_no} — ${stu.name}`} />
                          ))}
                        </Select>
                      </div>

                      {selectedStudentId && (
                        <Button
                          kind="primary"
                          renderIcon={DocumentDownload}
                          onClick={() =>
                            void marksApi.downloadReportCardPdf(selectedStudentId)
                          }
                        >
                          Export Report Card (PDF)
                        </Button>
                      )}
                    </div>
                  </Tile>

                  {studentReport && (
                    <TableContainer
                      title={`Published Results — ${studentReport.student.name} (${studentReport.student.roll_no})`}
                      description={`Overall: ${studentReport.total_obtained} / ${studentReport.total_max} (${studentReport.overall_percentage}%) | Grade: ${studentReport.overall_grade}`}
                    >
                      <Table>
                        <TableHead>
                          <TableRow>
                            <TableHeader>Subject</TableHeader>
                            <TableHeader>Assessment</TableHeader>
                            <TableHeader>Marks</TableHeader>
                            <TableHeader>Max</TableHeader>
                            <TableHeader>Percentage</TableHeader>
                            <TableHeader>Grade</TableHeader>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {studentReport.results.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={6}>
                                No published results available for this student yet.
                              </TableCell>
                            </TableRow>
                          ) : (
                            studentReport.results.map((res) => (
                              <TableRow key={res.assessment_id}>
                                <TableCell>{`${res.subject_code} — ${res.subject_name}`}</TableCell>
                                <TableCell>{res.assessment_title}</TableCell>
                                <TableCell>{res.marks_obtained}</TableCell>
                                <TableCell>{res.max_marks}</TableCell>
                                <TableCell>{res.percentage}%</TableCell>
                                <TableCell>
                                  <Tag type={res.grade === "F" ? "red" : "green"}>{res.grade}</Tag>
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </TabPanel>

                {/* TAB 4: FR-16 Audit Log */}
                <TabPanel>
                  <TableContainer
                    title="Marks Edit Audit Log"
                    description="Every mark entry or modification is recorded with who made it and when."
                  >
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeader>Student</TableHeader>
                          <TableHeader>Assessment</TableHeader>
                          <TableHeader>Old Marks</TableHeader>
                          <TableHeader>New Marks</TableHeader>
                          <TableHeader>Changed By</TableHeader>
                          <TableHeader>Timestamp</TableHeader>
                          <TableHeader>Reason</TableHeader>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {auditLogs.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={7}>
                              No edits recorded for this assessment yet. Save a mark change to see audit entries.
                            </TableCell>
                          </TableRow>
                        ) : (
                          auditLogs.map((log) => (
                            <TableRow key={log.id}>
                              <TableCell>{log.student_name}</TableCell>
                              <TableCell>{log.assessment_title}</TableCell>
                              <TableCell>{log.old_marks ?? "—"}</TableCell>
                              <TableCell>{log.new_marks}</TableCell>
                              <TableCell>{log.changed_by}</TableCell>
                              <TableCell>{new Date(log.changed_at).toLocaleString()}</TableCell>
                              <TableCell>{log.reason}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </TabPanel>

                {/* TAB 5: FR-17 Grading Rules */}
                <TabPanel>
                  <TableContainer
                    title="Configured Grading Rules"
                    description="Totals, percentages, and grades are calculated automatically from these rules."
                  >
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeader>Grade</TableHeader>
                          <TableHeader>Min %</TableHeader>
                          <TableHeader>Max %</TableHeader>
                          <TableHeader>Remark</TableHeader>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {gradeRules.map((rule) => (
                          <TableRow key={rule.grade}>
                            <TableCell>
                              <Tag type={rule.grade === "F" ? "red" : "blue"}>{rule.grade}</Tag>
                            </TableCell>
                            <TableCell>{rule.min_percentage}%</TableCell>
                            <TableCell>{rule.max_percentage}%</TableCell>
                            <TableCell>{rule.remark}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </Column>
        </Grid>
      </Content>
    </div>
  );
}
