"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import "@carbon/styles/css/styles.css";
import {
  Button,
  Column,
  Content,
  DataTable,
  Grid,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderName,
  InlineLoading,
  InlineNotification,
  PasswordInput,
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
  Theme,
  Tile,
} from "@carbon/react";
import {
  Calendar,
  Download,
  Logout,
  Notification,
  Printer,
  Renew,
} from "@carbon/icons-react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:8000/api/v1";

interface StudentProfile {
  student_id: string;
  name: string;
  program: string;
  semester: string;
  section: string;
}

interface ClassSession {
  id: string;
  day: string;
  start_time: string;
  end_time: string;
  subject_code: string;
  subject_name: string;
  faculty_name: string;
  location: string;
  session_type: string;
  status: "scheduled" | "cancelled" | "rescheduled";
  note?: string | null;
}

interface TimetableResponse {
  version: number;
  student: StudentProfile;
  selected_date: string;
  selected_day: string;
  daily_classes: ClassSession[];
  weekly_classes: ClassSession[];
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  kind: "info" | "warning" | "error" | "success";
  created_at: string;
  read: boolean;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function statusTag(status: ClassSession["status"]) {
  if (status === "cancelled") {
    return <Tag type="red">Cancelled</Tag>;
  }
  if (status === "rescheduled") {
    return <Tag type="purple">Rescheduled</Tag>;
  }
  return <Tag type="green">Scheduled</Tag>;
}

export default function StudentTimetablePage() {
  const [token, setToken] = useState<string | null>(null);
  const [studentIdInput, setStudentIdInput] = useState("STU2026001");
  const [passwordInput, setPasswordInput] = useState("password123");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [selectedDate, setSelectedDate] = useState<string>("");
  const [timetable, setTimetable] = useState<TimetableResponse | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncBanner, setSyncBanner] = useState<string | null>(null);

  const fetchTimetableAndNotifications = useCallback(
    async (authToken: string, targetDate: string, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [ttRes, notifRes] = await Promise.all([
          fetch(
            `${API_BASE}/students/timetable/schedule?target_date=${encodeURIComponent(
              targetDate
            )}`,
            {
              headers: { Authorization: `Bearer ${authToken}` },
            }
          ),
          fetch(`${API_BASE}/students/timetable/notifications`, {
            headers: { Authorization: `Bearer ${authToken}` },
          }),
        ]);

        if (ttRes.status === 401 || notifRes.status === 401) {
          setToken(null);
          localStorage.removeItem("erp_student_token");
          return;
        }

        if (ttRes.ok) {
          const data: TimetableResponse = await ttRes.json();
          setTimetable((prev) => {
            if (prev && prev.version !== data.version) {
              setSyncBanner(
                `Timetable updated automatically (v${data.version}).`
              );
            }
            return data;
          });
        }
        if (notifRes.ok) {
          const notifs: NotificationItem[] = await notifRes.json();
          setNotifications(notifs);
        }
      } catch {
        // Ignore transient polling errors
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const saved = localStorage.getItem("erp_student_token");
    if (saved) {
      setToken(saved);
    }
    setSelectedDate(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    if (!token || !selectedDate) return;
    fetchTimetableAndNotifications(token, selectedDate);

    // Poll every 10 seconds to automatically reflect college schedule updates
    const interval = setInterval(() => {
      fetchTimetableAndNotifications(token, selectedDate, true);
    }, 10000);
    return () => clearInterval(interval);
  }, [token, selectedDate, fetchTimetableAndNotifications]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch(`${API_BASE}/students/timetable/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: studentIdInput,
          password: passwordInput,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setAuthError(err.detail || "Invalid Student ID or password");
        return;
      }
      const data = await res.json();
      localStorage.setItem("erp_student_token", data.access_token);
      setToken(data.access_token);
    } catch {
      setAuthError("Unable to reach FastAPI backend on localhost:8000");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("erp_student_token");
    setToken(null);
    setTimetable(null);
  };

  const handleMarkRead = async (id: string) => {
    if (!token) return;
    await fetch(`${API_BASE}/students/timetable/notifications/${id}/read`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleDownloadCsv = () => {
    if (!timetable) return;
    const headers = [
      "Day",
      "Start Time",
      "End Time",
      "Subject Code",
      "Subject Name",
      "Faculty",
      "Location",
      "Type",
      "Status",
      "Note",
    ];
    const rows = timetable.weekly_classes.map((c) => [
      c.day,
      c.start_time,
      c.end_time,
      c.subject_code,
      c.subject_name,
      c.faculty_name,
      c.location,
      c.session_type,
      c.status,
      c.note || "",
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `timetable-${timetable.student.student_id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const dailyRows = useMemo(
    () =>
      (timetable?.daily_classes || []).map((c) => ({
        id: c.id,
        time: `${c.start_time} – ${c.end_time}`,
        subject: `${c.subject_code} · ${c.subject_name}`,
        faculty: c.faculty_name,
        location: c.location,
        type: c.session_type,
        status: c.status,
        note: c.note || "—",
      })),
    [timetable]
  );

  const dailyHeaders = [
    { key: "time", header: "Time" },
    { key: "subject", header: "Subject" },
    { key: "faculty", header: "Faculty" },
    { key: "location", header: "Classroom / Lab" },
    { key: "type", header: "Type" },
    { key: "status", header: "Status" },
    { key: "note", header: "Remarks" },
  ];

  if (!token) {
    return (
      <Theme theme="g10">
        <div className="min-h-screen flex items-center justify-center p-6">
          <Tile style={{ maxWidth: 440, width: "100%", padding: "2rem" }}>
            <h2 style={{ marginBottom: "0.5rem", fontWeight: 600 }}>
              Proxima Class ERP — Student Login
            </h2>
            <p style={{ marginBottom: "1.5rem", color: "#525252" }}>
              Sign in with your Student ID and password to access your class
              timetable.
            </p>
            {authError && (
              <InlineNotification
                kind="error"
                title="Login failed"
                subtitle={authError}
                lowContrast
                style={{ marginBottom: "1rem" }}
              />
            )}
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              <TextInput
                id="student-id"
                labelText="Student ID"
                placeholder="e.g. STU2026001"
                value={studentIdInput}
                onChange={(e) => setStudentIdInput(e.target.value)}
                required
              />
              <PasswordInput
                id="student-password"
                labelText="Password"
                placeholder="Enter password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                required
              />
              <Button type="submit" disabled={authLoading}>
                {authLoading ? "Signing in..." : "Sign in to Timetable"}
              </Button>
            </form>
            <p style={{ marginTop: "1rem", fontSize: "0.75rem", color: "#6f6f6f" }}>
              Demo credentials: <code>STU2026001</code> / <code>password123</code>
            </p>
          </Tile>
        </div>
      </Theme>
    );
  }

  return (
    <Theme theme="g10">
      <Header aria-label="Proxima Class ERP">
        <HeaderName href="/student/timetable" prefix="Proxima ERP">
          Student Timetable
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction
            aria-label="Refresh timetable"
            onClick={() => fetchTimetableAndNotifications(token, selectedDate)}
          >
            <Renew size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction
            aria-label="Notifications"
            onClick={() => setShowNotifications((s) => !s)}
          >
            <div style={{ position: "relative", display: "flex" }}>
              <Notification size={20} />
              {unreadCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: -6,
                    right: -6,
                    background: "#da1e28",
                    color: "#fff",
                    borderRadius: "9999px",
                    fontSize: "10px",
                    padding: "1px 5px",
                    lineHeight: 1.2,
                  }}
                >
                  {unreadCount}
                </span>
              )}
            </div>
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Sign out" onClick={handleLogout}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <Content style={{ paddingTop: "4rem", minHeight: "100vh" }}>
        <Grid fullWidth>
          <Column lg={16} md={8} sm={4}>
            {syncBanner && (
              <InlineNotification
                kind="info"
                title="Schedule Updated"
                subtitle={syncBanner}
                onCloseButtonClick={() => setSyncBanner(null)}
                style={{ marginBottom: "1rem" }}
              />
            )}

            {showNotifications && (
              <Tile style={{ marginBottom: "1.5rem" }}>
                <h4 style={{ marginBottom: "0.75rem", fontWeight: 600 }}>
                  Timetable Notifications ({unreadCount} unread)
                </h4>
                {notifications.length === 0 ? (
                  <p>No timetable notifications.</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {notifications.map((n) => (
                      <InlineNotification
                        key={n.id}
                        kind={n.kind}
                        title={n.title}
                        subtitle={n.message}
                        lowContrast={n.read}
                        onCloseButtonClick={() => handleMarkRead(n.id)}
                      />
                    ))}
                  </div>
                )}
              </Tile>
            )}

            {timetable && (
              <Tile style={{ marginBottom: "1.5rem" }}>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "1rem",
                  }}
                >
                  <div>
                    <h3 style={{ fontWeight: 600 }}>
                      {timetable.student.name} ({timetable.student.student_id})
                    </h3>
                    <p style={{ color: "#525252", marginTop: "0.25rem" }}>
                      {timetable.student.program} · {timetable.student.semester} ·
                      Section {timetable.student.section}
                    </p>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "flex-end",
                      gap: "0.75rem",
                    }}
                  >
                    <div>
                      <label
                        htmlFor="date-select"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.25rem",
                          fontSize: "0.75rem",
                          marginBottom: "0.25rem",
                        }}
                      >
                        <Calendar size={14} /> Select Date
                      </label>
                      <input
                        id="date-select"
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        style={{
                          padding: "0.5rem 0.75rem",
                          border: "1px solid #8d8d8d",
                          background: "#fff",
                        }}
                      />
                    </div>
                    <Button
                      kind="secondary"
                      size="md"
                      renderIcon={Download}
                      onClick={handleDownloadCsv}
                    >
                      Download CSV
                    </Button>
                    <Button
                      kind="tertiary"
                      size="md"
                      renderIcon={Printer}
                      onClick={handlePrint}
                    >
                      Print
                    </Button>
                  </div>
                </div>
              </Tile>
            )}

            {loading && !timetable ? (
              <InlineLoading description="Loading timetable..." />
            ) : (
              <Tabs>
                <TabList aria-label="Timetable views">
                  <Tab>
                    Daily Timetable ({timetable?.selected_day || "Today"})
                  </Tab>
                  <Tab>Weekly Timetable (Mon–Sat)</Tab>
                </TabList>
                <TabPanels>
                  <TabPanel>
                    <DataTable rows={dailyRows} headers={dailyHeaders}>
                      {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                        <TableContainer
                          title={`Classes for ${timetable?.selected_day} (${timetable?.selected_date})`}
                          description="Displays subject code, subject name, faculty, time, and classroom/lab."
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
                              {rows.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={headers.length}>
                                    No classes scheduled for {timetable?.selected_day}.
                                  </TableCell>
                                </TableRow>
                              ) : (
                                rows.map((row) => (
                                  <TableRow {...getRowProps({ row })} key={row.id}>
                                    {row.cells.map((cell) => (
                                      <TableCell key={cell.id}>
                                        {cell.info.header === "status"
                                          ? statusTag(cell.value)
                                          : cell.value}
                                      </TableCell>
                                    ))}
                                  </TableRow>
                                ))
                              )}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      )}
                    </DataTable>
                  </TabPanel>

                  <TabPanel>
                    <div className="flex flex-col gap-4">
                      {DAYS.map((day) => {
                        const dayClasses = (timetable?.weekly_classes || []).filter(
                          (c) => c.day === day
                        );
                        return (
                          <Tile key={day}>
                            <h4 style={{ fontWeight: 600, marginBottom: "0.75rem" }}>
                              {day}
                            </h4>
                            {dayClasses.length === 0 ? (
                              <p style={{ color: "#525252" }}>No classes scheduled.</p>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                {dayClasses.map((cls) => (
                                  <Tile
                                    key={cls.id}
                                    style={{
                                      background: "#ffffff",
                                      borderLeft:
                                        cls.status === "cancelled"
                                          ? "4px solid #da1e28"
                                          : cls.status === "rescheduled"
                                          ? "4px solid #8a3ffc"
                                          : "4px solid #0f62fe",
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        marginBottom: "0.25rem",
                                      }}
                                    >
                                      <strong>{cls.subject_code}</strong>
                                      {statusTag(cls.status)}
                                    </div>
                                    <div style={{ fontWeight: 500 }}>
                                      {cls.subject_name}
                                    </div>
                                    <div
                                      style={{
                                        fontSize: "0.875rem",
                                        color: "#525252",
                                        marginTop: "0.25rem",
                                      }}
                                    >
                                      {cls.start_time} – {cls.end_time} · {cls.location}
                                    </div>
                                    <div
                                      style={{
                                        fontSize: "0.875rem",
                                        color: "#525252",
                                      }}
                                    >
                                      {cls.faculty_name}
                                    </div>
                                    {cls.note && (
                                      <div
                                        style={{
                                          fontSize: "0.75rem",
                                          color: "#da1e28",
                                          marginTop: "0.25rem",
                                        }}
                                      >
                                        {cls.note}
                                      </div>
                                    )}
                                  </Tile>
                                ))}
                              </div>
                            )}
                          </Tile>
                        );
                      })}
                    </div>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            )}
          </Column>
        </Grid>
      </Content>
    </Theme>
  );
}
