"use client";

import "@carbon/styles/css/styles.css";
import React, { useEffect, useState } from "react";
import {
  Button,
  ClickableTile,
  Column,
  DataTable,
  Form,
  Grid,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderName,
  InlineNotification,
  Modal,
  PasswordInput,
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
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  TextArea,
  TextInput,
  Tile,
} from "@carbon/react";
import {
  Calendar,
  Education,
  Launch,
  Logout,
  Notification,
  UserAvatar,
} from "@carbon/icons-react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1";

interface AssignedClass {
  id: string;
  name: string;
  subject: string;
  schedule: string;
}

interface Announcement {
  id: string;
  title: string;
  date: string;
  category: string;
}

interface UpcomingEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
}

interface QuickLink {
  label: string;
  href: string;
  description: string;
}

interface Student {
  id: string;
  name: string;
  class_id: string;
  class_name: string;
  subject: string;
  attendance: string;
}

interface DashboardData {
  teacher: {
    id: string;
    name: string;
    email: string;
    department: string;
  };
  assigned_classes: AssignedClass[];
  assigned_students_count: number;
  recent_announcements: Announcement[];
  upcoming_events: UpcomingEvent[];
  quick_links: QuickLink[];
}

interface ProfileData {
  id: string;
  name: string;
  email: string;
  department: string;
  phone: string;
  office_room: string;
  bio: string;
}

export default function TeacherPortalPage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("zayed@proximaclass.edu");
  const [password, setPassword] = useState("Teacher@123");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("ALL");

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [phone, setPhone] = useState("");
  const [officeRoom, setOfficeRoom] = useState("");
  const [bio, setBio] = useState("");
  const [profileMsg, setProfileMsg] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [newClassSubject, setNewClassSubject] = useState("");
  const [newClassSchedule, setNewClassSchedule] = useState("");

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [newStudentClassId, setNewStudentClassId] = useState("");
  const [newStudentName, setNewStudentName] = useState("");
  const [newStudentRoll, setNewStudentRoll] = useState("");
  const [newStudentEmail, setNewStudentEmail] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);

  const handleCreateClass = async () => {
    if (!token || !newClassName.trim() || !newClassSubject.trim()) return;
    setModalError(null);
    const res = await fetch(`${API_BASE}/teachers/classes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: newClassName.trim(),
        subject: newClassSubject.trim(),
        schedule: newClassSchedule.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setModalError(data.detail || "Failed to create class.");
      return;
    }
    setNewClassName("");
    setNewClassSubject("");
    setNewClassSchedule("");
    setClassModalOpen(false);
    await loadTeacherData(token);
  };

  const handleAddStudent = async () => {
    if (!token || !newStudentClassId || !newStudentName.trim()) return;
    setModalError(null);
    const res = await fetch(`${API_BASE}/teachers/students`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        class_id: newStudentClassId,
        name: newStudentName.trim(),
        roll_number: newStudentRoll.trim(),
        email: newStudentEmail.trim() || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setModalError(data.detail || "Failed to add student.");
      return;
    }
    setNewStudentName("");
    setNewStudentRoll("");
    setNewStudentEmail("");
    setStudentModalOpen(false);
    await loadTeacherData(token);
  };

  const loadTeacherData = async (authToken: string) => {
    const headers = { Authorization: `Bearer ${authToken}` };
    const [dashRes, studRes, profRes] = await Promise.all([
      fetch(`${API_BASE}/teachers/dashboard`, { headers }),
      fetch(`${API_BASE}/teachers/students`, { headers }),
      fetch(`${API_BASE}/teachers/profile`, { headers }),
    ]);

    if (!dashRes.ok || !studRes.ok || !profRes.ok) {
      throw new Error("Failed to load teacher portal data.");
    }

    const dashJson: DashboardData = await dashRes.json();
    const studJson: { students: Student[] } = await studRes.json();
    const profJson: ProfileData = await profRes.json();

    setDashboard(dashJson);
    setStudents(studJson.students);
    setProfile(profJson);
    setPhone(profJson.phone);
    setOfficeRoom(profJson.office_room);
    setBio(profJson.bio);
  };

  useEffect(() => {
    const saved = window.localStorage.getItem("teacher_token");
    if (saved) {
      setToken(saved);
      loadTeacherData(saved).catch(() => {
        window.localStorage.removeItem("teacher_token");
        setToken(null);
      });
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/teachers/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.detail ?? "Login failed.");
        return;
      }
      window.localStorage.setItem("teacher_token", data.access_token);
      setToken(data.access_token);
      await loadTeacherData(data.access_token);
    } catch {
      setAuthError("Unable to reach FastAPI backend at " + API_BASE);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch(`${API_BASE}/teachers/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    window.localStorage.removeItem("teacher_token");
    setToken(null);
    setDashboard(null);
    setStudents([]);
    setProfile(null);
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setProfileMsg(null);
    const res = await fetch(`${API_BASE}/teachers/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ phone, office_room: officeRoom, bio }),
    });
    const data = await res.json();
    if (!res.ok) {
      setProfileMsg({ kind: "error", text: data.detail ?? "Update failed." });
      return;
    }
    setProfile(data.profile);
    setProfileMsg({ kind: "success", text: data.message });
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPasswordMsg(null);
    const res = await fetch(`${API_BASE}/teachers/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPasswordMsg({
        kind: "error",
        text: data.detail ?? "Password change failed.",
      });
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setPasswordMsg({ kind: "success", text: data.message });
  };

  const filteredStudents =
    selectedClassId === "ALL"
      ? students
      : students.filter((s) => s.class_id === selectedClassId);

  if (!token || !dashboard) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#f4f4f4",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem",
        }}
      >
        <Tile style={{ padding: "2rem", maxWidth: "28rem", width: "100%" }}>
          <h2 style={{ marginBottom: "0.5rem" }}>
            {loading ? "Loading your Teacher Dashboard..." : "Please sign in"}
          </h2>
          <p style={{ marginBottom: "1.5rem", color: "#525252" }}>
            {loading
              ? "Verifying your session with Proxima Class ERP."
              : "Use the unified Sign in / Sign up page to access your Teacher Portal."}
          </p>
          {authError && (
            <InlineNotification
              kind="error"
              title="Session Error"
              subtitle={authError}
              lowContrast
              style={{ marginBottom: "1rem" }}
            />
          )}
          <Button href="/" kind="primary">
            Go to Sign in
          </Button>
        </Tile>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f4f4f4" }}>
      <Header aria-label="Proxima Class ERP">
        <HeaderName href="/teacher" prefix="Proxima">
          Teacher Portal
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction
            aria-label="Logout"
            tooltipAlignment="end"
            onClick={handleLogout}
          >
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: "4.5rem 2rem 2rem" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "1rem",
            marginBottom: "1.5rem",
          }}
        >
          <div>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 400 }}>
              Welcome, {dashboard.teacher.name}
            </h1>
            <p style={{ color: "#525252" }}>
              {dashboard.teacher.department} · {dashboard.teacher.id}
            </p>
          </div>
          <Button kind="tertiary" renderIcon={Logout} onClick={handleLogout}>
            Log out
          </Button>
        </div>

        <Tabs>
          <TabList aria-label="Teacher Portal Sections">
            <Tab>Dashboard</Tab>
            <Tab>Assigned Students ({students.length})</Tab>
            <Tab>Profile &amp; Security</Tab>
          </TabList>
          <TabPanels>
            {/* FR-02: Dashboard */}
            <TabPanel>
              <Grid fullWidth style={{ padding: "1rem 0" }}>
                <Column lg={10} md={8} sm={4} style={{ marginBottom: "1rem" }}>
                  <Tile style={{ padding: "1.25rem", marginBottom: "1rem" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "0.5rem",
                        marginBottom: "1rem",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <Education size={20} />
                        <h3>Assigned Classes &amp; Subjects</h3>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          setModalError(null);
                          setClassModalOpen(true);
                        }}
                      >
                        + Create Class
                      </Button>
                    </div>
                    <div style={{ display: "grid", gap: "0.75rem" }}>
                      {dashboard.assigned_classes.length === 0 ? (
                        <div style={{ fontSize: "0.875rem", color: "#525252" }}>
                          No classes created yet. Click &ldquo;+ Create Class&rdquo; to get started.
                        </div>
                      ) : (
                        dashboard.assigned_classes.map((cls) => (
                          <Tile
                            key={cls.id}
                            style={{
                              background: "#f4f4f4",
                              padding: "1rem",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: "0.5rem",
                            }}
                          >
                            <div>
                              <strong>{cls.name}</strong>
                              <div style={{ fontSize: "0.875rem", color: "#525252" }}>
                                {cls.schedule}
                              </div>
                            </div>
                            <Tag type="blue">{cls.subject}</Tag>
                          </Tile>
                        ))
                      )}
                    </div>
                  </Tile>

                  <Tile style={{ padding: "1.25rem" }}>
                    <h3 style={{ marginBottom: "1rem" }}>Quick Links</h3>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                        gap: "0.75rem",
                      }}
                    >
                      {dashboard.quick_links.map((link) => {
                        const routeMap: Record<string, string> = {
                          "Mark Attendance": "/attendance",
                          "Enter Marks & Results": "/marks",
                          "Upload Class Notes": "/materials",
                          "Announcements & Hub": "/teacher-hub",
                          "Academic Calendar": "/academic-calendar",
                        };
                        return (
                        <ClickableTile
                          key={link.label}
                          href={routeMap[link.label] || link.href}
                          style={{ background: "#f4f4f4", padding: "1rem" }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginBottom: "0.25rem",
                            }}
                          >
                            <strong>{link.label}</strong>
                            <Launch size={16} />
                          </div>
                          <p style={{ fontSize: "0.8125rem", color: "#525252" }}>
                            {link.description}
                          </p>
                        </ClickableTile>
                        );
                      })}
                    </div>
                  </Tile>
                </Column>

                <Column lg={6} md={8} sm={4}>
                  <Tile style={{ padding: "1.25rem", marginBottom: "1rem" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        marginBottom: "1rem",
                      }}
                    >
                      <Notification size={20} />
                      <h3>Recent Announcements</h3>
                    </div>
                    <div style={{ display: "grid", gap: "0.75rem" }}>
                      {dashboard.recent_announcements.length === 0 ? (
                        <div style={{ fontSize: "0.875rem", color: "#525252" }}>
                          No announcements yet.
                        </div>
                      ) : (
                        dashboard.recent_announcements.map((ann) => (
                          <div
                            key={ann.id}
                            style={{
                              borderBottom: "1px solid #e0e0e0",
                              paddingBottom: "0.5rem",
                            }}
                          >
                            <div style={{ fontWeight: 600 }}>{ann.title}</div>
                            <div style={{ fontSize: "0.8125rem", color: "#525252" }}>
                              {ann.category} · {ann.date}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </Tile>

                  <Tile style={{ padding: "1.25rem" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        marginBottom: "1rem",
                      }}
                    >
                      <Calendar size={20} />
                      <h3>Upcoming Events</h3>
                    </div>
                    <div style={{ display: "grid", gap: "0.75rem" }}>
                      {dashboard.upcoming_events.length === 0 ? (
                        <div style={{ fontSize: "0.875rem", color: "#525252" }}>
                          No upcoming events.{" "}
                          <a href="/academic-calendar" style={{ color: "#0f62fe" }}>
                            Open Academic Calendar
                          </a>
                        </div>
                      ) : (
                        dashboard.upcoming_events.map((evt) => (
                          <div
                            key={evt.id}
                            style={{
                              borderBottom: "1px solid #e0e0e0",
                              paddingBottom: "0.5rem",
                            }}
                          >
                            <div style={{ fontWeight: 600 }}>{evt.title}</div>
                            <div style={{ fontSize: "0.8125rem", color: "#525252" }}>
                              {evt.date} · {evt.time}
                            </div>
                            <div style={{ fontSize: "0.8125rem", color: "#525252" }}>
                              {evt.location}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </Tile>
                </Column>
              </Grid>
            </TabPanel>

            {/* FR-04: Assigned Students */}
            <TabPanel>
              <div style={{ padding: "1rem 0" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    flexWrap: "wrap",
                    gap: "1rem",
                    marginBottom: "1rem",
                  }}
                >
                  <div style={{ maxWidth: "20rem", width: "100%" }}>
                  <Select
                    id="class-filter"
                    labelText="Filter by Assigned Class"
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                  >
                    <SelectItem value="ALL" text="All Assigned Classes" />
                    {dashboard.assigned_classes.map((cls) => (
                      <SelectItem
                        key={cls.id}
                        value={cls.id}
                        text={`${cls.name} (${cls.subject})`}
                      />
                    ))}
                  </Select>
                  </div>
                  <Button
                    size="sm"
                    disabled={dashboard.assigned_classes.length === 0}
                    onClick={() => {
                      setModalError(null);
                      setNewStudentClassId(dashboard.assigned_classes[0]?.id || "");
                      setStudentModalOpen(true);
                    }}
                  >
                    + Add Student
                  </Button>
                </div>

                <DataTable
                  rows={filteredStudents}
                  headers={[
                    { key: "id", header: "Student ID" },
                    { key: "name", header: "Student Name" },
                    { key: "class_name", header: "Class" },
                    { key: "subject", header: "Subject" },
                    { key: "attendance", header: "Attendance" },
                  ]}
                >
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <Table {...getTableProps()}>
                      <TableHead>
                        <TableRow>
                          {headers.map((header) => (
                            <TableHeader {...getHeaderProps({ header })} key={header.key}>
                              {header.header}
                            </TableHeader>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>{cell.value}</TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </DataTable>
              </div>
            </TabPanel>

            {/* FR-03: Profile & Password */}
            <TabPanel>
              <Grid fullWidth style={{ padding: "1rem 0" }}>
                <Column lg={8} md={8} sm={4} style={{ marginBottom: "1rem" }}>
                  <Tile style={{ padding: "1.5rem" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        marginBottom: "1rem",
                      }}
                    >
                      <UserAvatar size={20} />
                      <h3>Profile Details</h3>
                    </div>

                    {profileMsg && (
                      <InlineNotification
                        kind={profileMsg.kind}
                        title={profileMsg.kind === "success" ? "Saved" : "Error"}
                        subtitle={profileMsg.text}
                        lowContrast
                        style={{ marginBottom: "1rem" }}
                      />
                    )}

                    <Form onSubmit={handleProfileSave}>
                      <div style={{ display: "grid", gap: "1rem" }}>
                        <TextInput
                          id="prof-name"
                          labelText="Full Name (Read-only)"
                          value={profile?.name ?? ""}
                          readOnly
                        />
                        <TextInput
                          id="prof-email"
                          labelText="Email (Read-only)"
                          value={profile?.email ?? ""}
                          readOnly
                        />
                        <TextInput
                          id="prof-phone"
                          labelText="Phone Number"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          required
                        />
                        <TextInput
                          id="prof-office"
                          labelText="Office Room"
                          value={officeRoom}
                          onChange={(e) => setOfficeRoom(e.target.value)}
                          required
                        />
                        <TextArea
                          id="prof-bio"
                          labelText="Bio"
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                          rows={3}
                        />
                        <Button type="submit">Save Profile</Button>
                      </div>
                    </Form>
                  </Tile>
                </Column>

                <Column lg={8} md={8} sm={4}>
                  <Tile style={{ padding: "1.5rem" }}>
                    <h3 style={{ marginBottom: "1rem" }}>Change Password</h3>

                    {passwordMsg && (
                      <InlineNotification
                        kind={passwordMsg.kind}
                        title={passwordMsg.kind === "success" ? "Updated" : "Error"}
                        subtitle={passwordMsg.text}
                        lowContrast
                        style={{ marginBottom: "1rem" }}
                      />
                    )}

                    <Form onSubmit={handlePasswordChange}>
                      <div style={{ display: "grid", gap: "1rem" }}>
                        <PasswordInput
                          id="curr-pass"
                          labelText="Current Password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          required
                        />
                        <PasswordInput
                          id="new-pass"
                          labelText="New Password (min 6 characters)"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          required
                        />
                        <Button type="submit" kind="secondary">
                          Update Password
                        </Button>
                      </div>
                    </Form>
                  </Tile>
                </Column>
              </Grid>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </div>

      <Modal
        open={classModalOpen}
        modalHeading="Create Class"
        primaryButtonText="Create Class"
        secondaryButtonText="Cancel"
        onRequestClose={() => setClassModalOpen(false)}
        onRequestSubmit={handleCreateClass}
      >
        <div style={{ display: "grid", gap: "1rem" }}>
          {modalError && (
            <InlineNotification kind="error" title="Error" subtitle={modalError} lowContrast />
          )}
          <TextInput
            id="new-class-name"
            labelText="Class Name"
            placeholder="e.g. Grade 10 - Section A"
            value={newClassName}
            onChange={(e) => setNewClassName(e.target.value)}
          />
          <TextInput
            id="new-class-subject"
            labelText="Subject"
            placeholder="e.g. Mathematics"
            value={newClassSubject}
            onChange={(e) => setNewClassSubject(e.target.value)}
          />
          <TextInput
            id="new-class-schedule"
            labelText="Schedule (optional)"
            placeholder="e.g. Mon, Wed, Fri · 09:00 AM"
            value={newClassSchedule}
            onChange={(e) => setNewClassSchedule(e.target.value)}
          />
        </div>
      </Modal>

      <Modal
        open={studentModalOpen}
        modalHeading="Add Student to Class"
        primaryButtonText="Add Student"
        secondaryButtonText="Cancel"
        onRequestClose={() => setStudentModalOpen(false)}
        onRequestSubmit={handleAddStudent}
      >
        <div style={{ display: "grid", gap: "1rem" }}>
          {modalError && (
            <InlineNotification kind="error" title="Error" subtitle={modalError} lowContrast />
          )}
          <Select
            id="new-student-class"
            labelText="Class"
            value={newStudentClassId}
            onChange={(e) => setNewStudentClassId(e.target.value)}
          >
            {dashboard.assigned_classes.map((cls) => (
              <SelectItem key={cls.id} value={cls.id} text={`${cls.name} (${cls.subject})`} />
            ))}
          </Select>
          <TextInput
            id="new-student-name"
            labelText="Student Name"
            placeholder="e.g. Aarav Sharma"
            value={newStudentName}
            onChange={(e) => setNewStudentName(e.target.value)}
          />
          <TextInput
            id="new-student-roll"
            labelText="Roll Number (optional)"
            placeholder="e.g. 10A-01"
            value={newStudentRoll}
            onChange={(e) => setNewStudentRoll(e.target.value)}
          />
          <TextInput
            id="new-student-email"
            labelText="Student Email (optional)"
            placeholder="e.g. student@school.edu"
            type="email"
            value={newStudentEmail}
            onChange={(e) => setNewStudentEmail(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
