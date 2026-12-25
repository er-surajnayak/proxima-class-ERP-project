"use client";

import React, { useCallback, useEffect, useState } from "react";
import "@carbon/styles/css/styles.css";
import {
  Button,
  DataTable,
  InlineNotification,
  Modal,
  NumberInput,
  RadioButton,
  RadioButtonGroup,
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
  Toggle,
} from "@carbon/react";
import {
  CheckmarkFilled,
  Download,
  Edit,
  Notification,
  WarningFilled,
} from "@carbon/icons-react";

import { API_BASE, authFetch, downloadFile } from "@/lib/api";

type AttendanceStatus = "Present" | "Absent" | "Late";

interface ClassInfo {
  id: string;
  name: string;
  grade: string;
  section: string;
}

interface StudentInfo {
  id: string;
  roll_no: string;
  name: string;
  class_id: string;
  parent_name: string;
  parent_contact: string;
}

interface StudentSummary {
  student_id: string;
  roll_no: string;
  student_name: string;
  present_count: number;
  absent_count: number;
  late_count: number;
  total_sessions: number;
  attendance_percentage: number;
  flagged: boolean;
}

interface ClassSummary {
  class_id: string;
  class_name: string;
  period: string;
  start_date: string;
  end_date: string;
  total_students: number;
  average_attendance_percentage: number;
  flagged_count: number;
  threshold_percent: number;
  students: StudentSummary[];
}

interface AuditLogEntry {
  id: string;
  timestamp: string;
  student_id: string;
  student_name: string;
  class_id: string;
  date: string;
  session: string;
  old_status: AttendanceStatus | null;
  new_status: AttendanceStatus;
  changed_by: string;
  reason: string;
}

interface ParentNotification {
  id: string;
  timestamp: string;
  student_id: string;
  student_name: string;
  parent_name: string;
  parent_contact: string;
  date: string;
  session: string;
  message: string;
  status: string;
}

export default function TeacherPortalPage() {
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>("CLS-10A");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSession, setSelectedSession] = useState<string>("Morning");

  useEffect(() => {
    setSelectedDate(new Date().toISOString().split("T")[0]);
  }, []);
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<
    Record<string, AttendanceStatus>
  >({});

  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [summary, setSummary] = useState<ClassSummary | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [notifications, setNotifications] = useState<ParentNotification[]>([]);

  const [thresholdPercent, setThresholdPercent] = useState<number>(75);
  const [notifyParents, setNotifyParents] = useState<boolean>(true);

  const [banner, setBanner] = useState<{
    kind: "success" | "error" | "info";
    title: string;
    subtitle: string;
  } | null>(null);

  // Correction Modal state (FR-10)
  const [correctModalOpen, setCorrectModalOpen] = useState(false);
  const [correctStudent, setCorrectStudent] = useState<StudentInfo | null>(
    null
  );
  const [correctStatus, setCorrectStatus] =
    useState<AttendanceStatus>("Present");
  const [correctReason, setCorrectReason] = useState("");

  const fetchClasses = useCallback(async () => {
    const res = await authFetch(`${API_BASE}/teachers/attendance/classes`);
    if (res.ok) {
      const data = await res.json();
      setClasses(data.classes || []);
    }
  }, []);

  const fetchStudentsAndSession = useCallback(async () => {
    const [stuRes, sesRes] = await Promise.all([
      authFetch(
        `${API_BASE}/teachers/attendance/students?class_id=${selectedClass}`
      ),
      authFetch(
        `${API_BASE}/teachers/attendance/session?class_id=${selectedClass}&date=${selectedDate}&session=${selectedSession}`
      ),
    ]);
    if (stuRes.ok) {
      const stuData = await stuRes.json();
      const stuList: StudentInfo[] = stuData.students || [];
      setStudents(stuList);

      const initialMap: Record<string, AttendanceStatus> = {};
      stuList.forEach((s) => {
        initialMap[s.id] = "Present";
      });

      if (sesRes.ok) {
        const sesData = await sesRes.json();
        (sesData.records || []).forEach(
          (rec: { student_id: string; status: AttendanceStatus }) => {
            initialMap[rec.student_id] = rec.status;
          }
        );
      }
      setAttendanceMap(initialMap);
    }
  }, [selectedClass, selectedDate, selectedSession]);

  const fetchSummary = useCallback(async () => {
    const res = await authFetch(
      `${API_BASE}/teachers/attendance/summary?class_id=${selectedClass}&period=${period}&date=${selectedDate}`
    );
    if (res.ok) {
      setSummary(await res.json());
    }
  }, [selectedClass, period, selectedDate]);

  const fetchAuditLogs = useCallback(async () => {
    const res = await authFetch(`${API_BASE}/teachers/attendance/audit-logs`);
    if (res.ok) {
      const data = await res.json();
      setAuditLogs(data.logs || []);
    }
  }, []);

  const fetchSettingsAndNotifications = useCallback(async () => {
    const [setRes, ntfRes] = await Promise.all([
      authFetch(`${API_BASE}/teachers/attendance/settings`),
      authFetch(`${API_BASE}/teachers/attendance/notifications`),
    ]);
    if (setRes.ok) {
      const s = await setRes.json();
      setThresholdPercent(s.threshold_percent);
      setNotifyParents(s.notify_parents_on_absent);
    }
    if (ntfRes.ok) {
      const n = await ntfRes.json();
      setNotifications(n.notifications || []);
    }
  }, []);

  useEffect(() => {
    fetchClasses().catch(() =>
      setBanner({
        kind: "error",
        title: "Backend unreachable",
        subtitle: `Could not connect to FastAPI at ${API_BASE}`,
      })
    );
    fetchSettingsAndNotifications().catch(() => {});
  }, [fetchClasses, fetchSettingsAndNotifications]);

  useEffect(() => {
    fetchStudentsAndSession().catch(() => {});
    fetchSummary().catch(() => {});
    fetchAuditLogs().catch(() => {});
  }, [fetchStudentsAndSession, fetchSummary, fetchAuditLogs]);

  const handleMarkAttendance = async () => {
    const payload = {
      class_id: selectedClass,
      date: selectedDate,
      session: selectedSession,
      records: students.map((s) => ({
        student_id: s.id,
        status: attendanceMap[s.id] || "Present",
      })),
    };
    const res = await authFetch(`${API_BASE}/teachers/attendance/mark`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      setBanner({
        kind: "success",
        title: "Attendance saved",
        subtitle: `Saved ${data.saved_count} records. Parent absence notifications sent: ${data.notifications_sent}.`,
      });
      fetchSummary();
      fetchSettingsAndNotifications();
    } else {
      setBanner({
        kind: "error",
        title: "Save failed",
        subtitle: "Unable to save attendance records.",
      });
    }
  };

  const openCorrectionModal = (student: StudentInfo) => {
    setCorrectStudent(student);
    setCorrectStatus(attendanceMap[student.id] || "Present");
    setCorrectReason("");
    setCorrectModalOpen(true);
  };

  const handleCorrectSubmit = async () => {
    if (!correctStudent || correctReason.trim().length < 3) return;
    const res = await authFetch(`${API_BASE}/teachers/attendance/correct`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        student_id: correctStudent.id,
        class_id: selectedClass,
        date: selectedDate,
        session: selectedSession,
        new_status: correctStatus,
        reason: correctReason.trim(),
      }),
    });
    if (res.ok) {
      setCorrectModalOpen(false);
      setBanner({
        kind: "success",
        title: "Attendance corrected",
        subtitle: `Updated ${correctStudent.name} to ${correctStatus} and recorded in audit log.`,
      });
      fetchStudentsAndSession();
      fetchSummary();
      fetchAuditLogs();
      fetchSettingsAndNotifications();
    }
  };

  const handleSaveSettings = async () => {
    const res = await authFetch(`${API_BASE}/teachers/attendance/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        threshold_percent: thresholdPercent,
        notify_parents_on_absent: notifyParents,
      }),
    });
    if (res.ok) {
      setBanner({
        kind: "success",
        title: "Settings updated",
        subtitle: `Threshold set to ${thresholdPercent}%. Parent absence alerts: ${
          notifyParents ? "Enabled" : "Disabled"
        }.`,
      });
      fetchSummary();
    }
  };

  const handleExport = (format: "csv" | "pdf") => {
    void downloadFile(
      `/teachers/attendance/export/${format}?class_id=${selectedClass}&period=${period}&date=${selectedDate}`,
      `attendance_${selectedClass}.${format}`,
      "teacher"
    );
  };

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "2rem 1.5rem" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "2rem", fontWeight: 400, marginBottom: "0.25rem" }}>
          Attendance ERP — Teachers Module
        </h1>
        <p style={{ color: "#525252" }}>
          Mark daily attendance, correct records with audit trail, monitor
          thresholds, export reports, and manage parent notifications.
        </p>
      </div>

      {banner && (
        <div style={{ marginBottom: "1rem" }}>
          <InlineNotification
            kind={banner.kind}
            title={banner.title}
            subtitle={banner.subtitle}
            onCloseButtonClick={() => setBanner(null)}
          />
        </div>
      )}

      {/* Global Class / Date / Session Selector */}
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
            id="class-select"
            labelText="Class / Section"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
          >
            {classes.map((c) => (
              <SelectItem key={c.id} value={c.id} text={c.name} />
            ))}
          </Select>

          <TextInput
            id="date-input"
            type="date"
            labelText="Date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />

          <Select
            id="session-select"
            labelText="Session"
            value={selectedSession}
            onChange={(e) => setSelectedSession(e.target.value)}
          >
            <SelectItem value="Morning" text="Morning" />
            <SelectItem value="Afternoon" text="Afternoon" />
          </Select>
        </div>
      </Tile>

      <Tabs>
        <TabList aria-label="Attendance ERP tabs">
          <Tab>Mark Attendance (FR-09 / FR-10)</Tab>
          <Tab>Summaries &amp; Thresholds (FR-11 / FR-12 / FR-13)</Tab>
          <Tab>Audit Log (FR-10)</Tab>
          <Tab>Settings &amp; Parent Alerts (FR-12 / FR-14)</Tab>
        </TabList>

        <TabPanels>
          {/* TAB 1: Mark & Correct Attendance */}
          <TabPanel>
            <TableContainer
              title="Student Roster"
              description={`Marking ${selectedSession} session for ${selectedDate}`}
            >
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>Roll No</TableHeader>
                    <TableHeader>Student Name</TableHeader>
                    <TableHeader>Status (FR-09)</TableHeader>
                    <TableHeader>Correction (FR-10)</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {students.map((stu) => (
                    <TableRow key={stu.id}>
                      <TableCell>{stu.roll_no}</TableCell>
                      <TableCell>{stu.name}</TableCell>
                      <TableCell>
                        <RadioButtonGroup
                          name={`status-${stu.id}`}
                          valueSelected={attendanceMap[stu.id] || "Present"}
                          onChange={(val) =>
                            setAttendanceMap((prev) => ({
                              ...prev,
                              [stu.id]: val as AttendanceStatus,
                            }))
                          }
                        >
                          <RadioButton
                            id={`p-${stu.id}`}
                            labelText="Present"
                            value="Present"
                          />
                          <RadioButton
                            id={`a-${stu.id}`}
                            labelText="Absent"
                            value="Absent"
                          />
                          <RadioButton
                            id={`l-${stu.id}`}
                            labelText="Late"
                            value="Late"
                          />
                        </RadioButtonGroup>
                      </TableCell>
                      <TableCell>
                        <Button
                          kind="ghost"
                          size="sm"
                          renderIcon={Edit}
                          onClick={() => openCorrectionModal(stu)}
                        >
                          Correct
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <div style={{ marginTop: "1rem", display: "flex", justifyContent: "flex-end" }}>
              <Button
                kind="primary"
                renderIcon={CheckmarkFilled}
                onClick={handleMarkAttendance}
              >
                Save Attendance
              </Button>
            </div>
          </TabPanel>

          {/* TAB 2: Summaries, Flagging & Export */}
          <TabPanel>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "1rem",
                justifyContent: "space-between",
                alignItems: "flex-end",
                marginBottom: "1rem",
              }}
            >
              <div style={{ width: 220 }}>
                <Select
                  id="period-select"
                  labelText="Summary Period (FR-11)"
                  value={period}
                  onChange={(e) =>
                    setPeriod(e.target.value as "daily" | "weekly" | "monthly")
                  }
                >
                  <SelectItem value="daily" text="Daily" />
                  <SelectItem value="weekly" text="Weekly (Last 7 Days)" />
                  <SelectItem value="monthly" text="Monthly (Last 30 Days)" />
                </Select>
              </div>

              <div style={{ display: "flex", gap: "0.5rem" }}>
                <Button
                  kind="secondary"
                  size="md"
                  renderIcon={Download}
                  onClick={() => handleExport("csv")}
                >
                  Export CSV (FR-13)
                </Button>
                <Button
                  kind="tertiary"
                  size="md"
                  renderIcon={Download}
                  onClick={() => handleExport("pdf")}
                >
                  Export PDF (FR-13)
                </Button>
              </div>
            </div>

            {summary && (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: "1rem",
                    marginBottom: "1rem",
                  }}
                >
                  <Tile>
                    <div style={{ fontSize: "0.75rem", color: "#525252" }}>
                      Class Average
                    </div>
                    <div style={{ fontSize: "1.75rem", fontWeight: 600 }}>
                      {summary.average_attendance_percentage}%
                    </div>
                  </Tile>
                  <Tile>
                    <div style={{ fontSize: "0.75rem", color: "#525252" }}>
                      Threshold (FR-12)
                    </div>
                    <div style={{ fontSize: "1.75rem", fontWeight: 600 }}>
                      {summary.threshold_percent}%
                    </div>
                  </Tile>
                  <Tile>
                    <div style={{ fontSize: "0.75rem", color: "#525252" }}>
                      Flagged Students
                    </div>
                    <div
                      style={{
                        fontSize: "1.75rem",
                        fontWeight: 600,
                        color: summary.flagged_count > 0 ? "#da1e28" : "#198038",
                      }}
                    >
                      {summary.flagged_count} / {summary.total_students}
                    </div>
                  </Tile>
                </div>

                <DataTable
                  rows={summary.students.map((st) => ({
                    id: st.student_id,
                    roll_no: st.roll_no,
                    student_name: st.student_name,
                    present: st.present_count,
                    absent: st.absent_count,
                    late: st.late_count,
                    pct: `${st.attendance_percentage}%`,
                    flagged: st.flagged ? "Flagged" : "OK",
                  }))}
                  headers={[
                    { key: "roll_no", header: "Roll No" },
                    { key: "student_name", header: "Student" },
                    { key: "present", header: "Present" },
                    { key: "absent", header: "Absent" },
                    { key: "late", header: "Late" },
                    { key: "pct", header: "Attendance %" },
                    { key: "flagged", header: "Status" },
                  ]}
                >
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <TableContainer
                      title={`${summary.class_name} — ${summary.period.toUpperCase()} Summary`}
                      description={`${summary.start_date} to ${summary.end_date}`}
                    >
                      <Table {...getTableProps()}>
                        <TableHead>
                          <TableRow>
                            {headers.map((header) => (
                              <TableHeader
                                {...getHeaderProps({ header })}
                                key={header.key}
                              >
                                {header.header}
                              </TableHeader>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row) => {
                            const isFlagged =
                              row.cells.find((c) => c.info.header === "flagged")
                                ?.value === "Flagged";
                            return (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map((cell) => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === "flagged" ? (
                                      <Tag
                                        type={isFlagged ? "red" : "green"}
                                        renderIcon={
                                          isFlagged
                                            ? WarningFilled
                                            : CheckmarkFilled
                                        }
                                      >
                                        {cell.value}
                                      </Tag>
                                    ) : (
                                      cell.value
                                    )}
                                  </TableCell>
                                ))}
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </DataTable>
              </>
            )}
          </TabPanel>

          {/* TAB 3: Audit Log */}
          <TabPanel>
            <TableContainer
              title="Attendance Correction Audit Log (FR-10)"
              description="Every manual attendance correction is recorded with timestamp, reason, and teacher."
            >
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>Timestamp</TableHeader>
                    <TableHeader>Student</TableHeader>
                    <TableHeader>Date / Session</TableHeader>
                    <TableHeader>Change</TableHeader>
                    <TableHeader>Reason</TableHeader>
                    <TableHeader>Changed By</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {auditLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6}>
                        No corrections recorded yet. Use the &quot;Correct&quot;
                        button on the Mark Attendance tab to test.
                      </TableCell>
                    </TableRow>
                  ) : (
                    auditLogs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>
                          {new Date(log.timestamp).toLocaleString()}
                        </TableCell>
                        <TableCell>{log.student_name}</TableCell>
                        <TableCell>
                          {log.date} ({log.session})
                        </TableCell>
                        <TableCell>
                          <Tag type="gray">{log.old_status || "None"}</Tag> →{" "}
                          <Tag type="blue">{log.new_status}</Tag>
                        </TableCell>
                        <TableCell>{log.reason}</TableCell>
                        <TableCell>{log.changed_by}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </TabPanel>

          {/* TAB 4: Settings & Parent Notifications */}
          <TabPanel>
            <Tile style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ fontSize: "1.125rem", marginBottom: "1rem" }}>
                School Attendance Configuration
              </h3>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: "1.5rem",
                  alignItems: "center",
                }}
              >
                <NumberInput
                  id="threshold-input"
                  label="Minimum Attendance Threshold (%) — FR-12"
                  min={0}
                  max={100}
                  value={thresholdPercent}
                  onChange={(_, { value }) =>
                    setThresholdPercent(Number(value) || 0)
                  }
                />

                <Toggle
                  id="notify-toggle"
                  labelText="Parent Absence Notifications — FR-14"
                  labelA="Disabled"
                  labelB="Enabled"
                  toggled={notifyParents}
                  onToggle={(checked) => setNotifyParents(checked)}
                />
              </div>

              <div style={{ marginTop: "1rem" }}>
                <Button kind="primary" onClick={handleSaveSettings}>
                  Save Settings
                </Button>
              </div>
            </Tile>

            <TableContainer
              title="Parent Absence Notifications Log (FR-14)"
              description="Automated alerts triggered when a student is marked Absent and notifications are enabled."
            >
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>Time</TableHeader>
                    <TableHeader>Student</TableHeader>
                    <TableHeader>Parent / Contact</TableHeader>
                    <TableHeader>Message</TableHeader>
                    <TableHeader>Status</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {notifications.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5}>
                        No parent notifications sent yet. Mark a student Absent
                        to trigger one.
                      </TableCell>
                    </TableRow>
                  ) : (
                    notifications.map((n) => (
                      <TableRow key={n.id}>
                        <TableCell>
                          {new Date(n.timestamp).toLocaleString()}
                        </TableCell>
                        <TableCell>{n.student_name}</TableCell>
                        <TableCell>
                          {n.parent_name} ({n.parent_contact})
                        </TableCell>
                        <TableCell>{n.message}</TableCell>
                        <TableCell>
                          <Tag type="teal" renderIcon={Notification}>
                            {n.status}
                          </Tag>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* FR-10 Correction Modal */}
      <Modal
        open={correctModalOpen}
        modalHeading={`Correct Attendance — ${correctStudent?.name || ""}`}
        primaryButtonText="Save Correction"
        secondaryButtonText="Cancel"
        onRequestClose={() => setCorrectModalOpen(false)}
        onRequestSubmit={handleCorrectSubmit}
        primaryButtonDisabled={correctReason.trim().length < 3}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <Select
            id="correct-status"
            labelText="New Status"
            value={correctStatus}
            onChange={(e) =>
              setCorrectStatus(e.target.value as AttendanceStatus)
            }
          >
            <SelectItem value="Present" text="Present" />
            <SelectItem value="Absent" text="Absent" />
            <SelectItem value="Late" text="Late" />
          </Select>

          <TextInput
            id="correct-reason"
            labelText="Reason for Correction (Required for Audit Log)"
            placeholder="e.g., Medical excuse submitted"
            value={correctReason}
            onChange={(e) => setCorrectReason(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
