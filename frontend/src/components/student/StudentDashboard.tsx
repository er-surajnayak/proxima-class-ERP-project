"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Button,
  Column,
  Content,
  DataTable,
  Grid,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderMenuButton,
  HeaderMenuItem,
  HeaderName,
  HeaderNavigation,
  InlineNotification,
  ProgressBar,
  SideNav,
  SideNavItems,
  SideNavLink,
  SkipToContent,
  Stack,
  StructuredListBody,
  StructuredListCell,
  StructuredListHead,
  StructuredListRow,
  StructuredListWrapper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
  Tag,
  Theme,
  Tile,
} from "@carbon/react";
import {
  Asleep,
  Calendar,
  Catalog,
  CheckmarkFilled,
  Dashboard,
  Education,
  Light,
  Logout,
  Notification,
  TaskComplete,
} from "@carbon/icons-react";
import { submitStudentAssignment } from "@/lib/student/api";
import type {
  AssignmentItem,
  StudentDashboardResponse,
} from "@/lib/student/types";

type NavSection =
  | "overview"
  | "timetable"
  | "attendance"
  | "assignments"
  | "grades";

export interface StudentDashboardProps {
  token: string;
  initialData: StudentDashboardResponse;
  onLogout: () => void;
}

export function StudentDashboard({
  token,
  initialData,
  onLogout,
}: StudentDashboardProps) {
  const [dashboard, setDashboard] =
    useState<StudentDashboardResponse>(initialData);
  const [activeSection, setActiveSection] = useState<NavSection>("overview");
  const [isSideNavExpanded, setIsSideNavExpanded] = useState(true);
  const [carbonTheme, setCarbonTheme] = useState<"g10" | "g100">("g10");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    kind: "success" | "error";
    title: string;
    subtitle: string;
  } | null>(null);

  const { student, kpis, timetable, attendance, assignments, grades, announcements } =
    dashboard;

  async function handleSubmitAssignment(assignment: AssignmentItem) {
    setSubmittingId(assignment.id);
    setBanner(null);
    try {
      const updated = await submitStudentAssignment(
        token,
        assignment.id,
        `Submitted by ${student.student_code} via Student Portal`,
      );
      setDashboard((prev) => {
        const nextAssignments = prev.assignments.map((item) =>
          item.id === updated.id ? updated : item,
        );
        const pendingCount = nextAssignments.filter(
          (item) => item.status === "Pending",
        ).length;
        return {
          ...prev,
          assignments: nextAssignments,
          kpis: {
            ...prev.kpis,
            pending_assignments_count: pendingCount,
          },
        };
      });
      setBanner({
        kind: "success",
        title: "Assignment submitted",
        subtitle: `"${assignment.title}" was marked as Submitted.`,
      });
    } catch (err) {
      setBanner({
        kind: "error",
        title: "Submission failed",
        subtitle:
          err instanceof Error ? err.message : "Could not submit assignment.",
      });
    } finally {
      setSubmittingId(null);
    }
  }

  const attendanceRows = useMemo(
    () =>
      attendance.map((item) => ({
        id: item.course_code,
        course_code: item.course_code,
        course_name: item.course_name,
        faculty: item.faculty,
        attended: `${item.attended_classes} / ${item.total_classes}`,
        percentage: `${item.percentage.toFixed(1)}%`,
        status: item.status,
      })),
    [attendance],
  );

  const assignmentRows = useMemo(
    () =>
      assignments.map((item) => ({
        id: item.id,
        course_code: item.course_code,
        title: item.title,
        due_date: item.due_date,
        priority: item.priority,
        status: item.status,
        score:
          item.score !== null ? `${item.score} / ${item.max_score}` : `— / ${item.max_score}`,
      })),
    [assignments],
  );

  const gradeRows = useMemo(
    () =>
      grades.map((item) => ({
        id: item.course_code,
        course_code: item.course_code,
        course_name: item.course_name,
        credits: String(item.credits),
        internal_marks: String(item.internal_marks),
        exam_marks: String(item.exam_marks),
        total_marks: String(item.total_marks),
        grade: item.grade,
        grade_points: item.grade_points.toFixed(1),
      })),
    [grades],
  );

  const assignmentById = useMemo(
    () => new Map(assignments.map((a) => [a.id, a])),
    [assignments],
  );

  const navItems: {
    id: NavSection;
    label: string;
    icon: typeof Dashboard;
  }[] = [
    { id: "overview", label: "Overview", icon: Dashboard },
    { id: "timetable", label: "Timetable", icon: Calendar },
    { id: "attendance", label: "Attendance", icon: CheckmarkFilled },
    { id: "assignments", label: "Assignments", icon: TaskComplete },
    { id: "grades", label: "Grades & Results", icon: Catalog },
  ];

  return (
    <Theme theme={carbonTheme} style={{ minHeight: "100vh" }}>
      <Header aria-label="Proxima Class Student ERP">
        <SkipToContent />
        <HeaderMenuButton
          aria-label={isSideNavExpanded ? "Close menu" : "Open menu"}
          onClick={() => setIsSideNavExpanded((prev) => !prev)}
          isActive={isSideNavExpanded}
          aria-expanded={isSideNavExpanded}
        />
        <HeaderName as={Link} href="/student" prefix="Proxima Class">
          Student ERP
        </HeaderName>
        <HeaderNavigation aria-label="Student Portal Sections">
          {navItems.map((item) => (
            <HeaderMenuItem
              key={item.id}
              isActive={activeSection === item.id}
              onClick={() => setActiveSection(item.id)}
              href={`#${item.id}`}
            >
              {item.label}
            </HeaderMenuItem>
          ))}
        </HeaderNavigation>
        <HeaderGlobalBar>
          <HeaderGlobalAction
            aria-label={
              carbonTheme === "g10"
                ? "Switch to Carbon Dark (g100)"
                : "Switch to Carbon Light (g10)"
            }
            tooltipAlignment="end"
            onClick={() =>
              setCarbonTheme((prev) => (prev === "g10" ? "g100" : "g10"))
            }
          >
            {carbonTheme === "g10" ? <Asleep size={20} /> : <Light size={20} />}
          </HeaderGlobalAction>
          <HeaderGlobalAction
            aria-label="Jump to announcements"
            tooltipAlignment="end"
            onClick={() => setActiveSection("overview")}
          >
            <Notification size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction
            aria-label="Sign out"
            tooltipAlignment="end"
            onClick={onLogout}
          >
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <SideNav
        aria-label="Student navigation"
        expanded={isSideNavExpanded}
        isPersistent
      >
        <SideNavItems>
          {navItems.map((item) => (
            <SideNavLink
              key={item.id}
              renderIcon={item.icon}
              isActive={activeSection === item.id}
              onClick={() => setActiveSection(item.id)}
              href={`#${item.id}`}
            >
              {item.label}
            </SideNavLink>
          ))}
          <SideNavLink renderIcon={CheckmarkFilled} as={Link} href="/student/attendance">
            Attendance Report
          </SideNavLink>
          <SideNavLink renderIcon={Catalog} as={Link} href="/student/marks">
            Marks &amp; Report Card
          </SideNavLink>
          <SideNavLink renderIcon={Calendar} as={Link} href="/student/timetable">
            Timetable
          </SideNavLink>
          <SideNavLink renderIcon={Notification} as={Link} href="/student/notifications">
            Notifications
          </SideNavLink>
          <SideNavLink renderIcon={Education} as={Link} href="/student/materials">
            Study Materials
          </SideNavLink>
          <SideNavLink renderIcon={Education} as={Link} href="/login">
            Switch Portal
          </SideNavLink>
          <SideNavLink renderIcon={Logout} onClick={onLogout} href="#logout">
            Sign Out
          </SideNavLink>
        </SideNavItems>
      </SideNav>

      <Content className="student-dashboard-content">
        <Grid fullWidth>
          <Column lg={16} md={8} sm={4}>
            <div className="student-section-heading">
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                    marginBottom: "0.35rem",
                  }}
                >
                  <Tag type="blue">{student.student_code}</Tag>
                  <Tag type="teal">
                    Semester {student.semester} · {student.section}
                  </Tag>
                  <Tag type="purple">{student.academic_standing}</Tag>
                </div>
                <h1 style={{ fontSize: "1.75rem", fontWeight: 400, margin: 0 }}>
                  Welcome back, {student.full_name}
                </h1>
                <p
                  style={{
                    marginTop: "0.25rem",
                    color: "var(--cds-text-secondary)",
                    fontSize: "0.875rem",
                  }}
                >
                  {student.program} · Batch {student.batch} · Faculty Mentor:{" "}
                  {student.mentor_name}
                </p>
              </div>
              <Button kind="ghost" size="sm" renderIcon={Logout} onClick={onLogout}>
                Sign out
              </Button>
            </div>
          </Column>

          {banner && (
            <Column lg={16} md={8} sm={4} style={{ marginBottom: "1rem" }}>
              <InlineNotification
                kind={banner.kind}
                title={banner.title}
                subtitle={banner.subtitle}
                lowContrast
                onCloseButtonClick={() => setBanner(null)}
              />
            </Column>
          )}

          {/* KPI Summary Strip */}
          <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
            <Tile className="student-kpi-tile">
              <span style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary)" }}>
                OVERALL ATTENDANCE
              </span>
              <div className="student-kpi-value">
                {kpis.overall_attendance_pct.toFixed(1)}%
              </div>
              <ProgressBar
                label={`${kpis.classes_attended} / ${kpis.total_classes} classes`}
                value={kpis.overall_attendance_pct}
                max={100}
                status={kpis.overall_attendance_pct >= 75 ? "finished" : "error"}
              />
            </Tile>
          </Column>

          <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
            <Tile className="student-kpi-tile">
              <span style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary)" }}>
                CURRENT CGPA
              </span>
              <div className="student-kpi-value">{kpis.current_cgpa.toFixed(2)}</div>
              <span style={{ fontSize: "0.8125rem", color: "var(--cds-text-secondary)" }}>
                {kpis.credits_completed} / {kpis.total_credits} credits earned
              </span>
            </Tile>
          </Column>

          <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
            <Tile className="student-kpi-tile">
              <span style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary)" }}>
                PENDING ASSIGNMENTS
              </span>
              <div className="student-kpi-value">{kpis.pending_assignments_count}</div>
              <Button
                kind="ghost"
                size="sm"
                onClick={() => setActiveSection("assignments")}
                style={{ paddingLeft: 0 }}
              >
                Open assignments queue
              </Button>
            </Tile>
          </Column>

          <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
            <Tile className="student-kpi-tile">
              <span style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary)" }}>
                NEXT CLASS
              </span>
              <div style={{ fontSize: "1.05rem", fontWeight: 500 }}>
                {kpis.next_class_summary}
              </div>
              <Button
                kind="ghost"
                size="sm"
                onClick={() => setActiveSection("timetable")}
                style={{ paddingLeft: 0 }}
              >
                View full timetable
              </Button>
            </Tile>
          </Column>

          {/* OVERVIEW SECTION */}
          {activeSection === "overview" && (
            <>
              <Column lg={10} md={8} sm={4} style={{ marginBottom: "1.5rem" }}>
                <Tile>
                  <div className="student-section-heading">
                    <h2 style={{ fontSize: "1.125rem", fontWeight: 500, margin: 0 }}>
                      Today&apos;s Class Schedule
                    </h2>
                    <Button
                      kind="tertiary"
                      size="sm"
                      onClick={() => setActiveSection("timetable")}
                    >
                      All Sessions
                    </Button>
                  </div>
                  <StructuredListWrapper isCondensed>
                    <StructuredListHead>
                      <StructuredListRow head>
                        <StructuredListCell head>Time</StructuredListCell>
                        <StructuredListCell head>Course</StructuredListCell>
                        <StructuredListCell head>Room</StructuredListCell>
                        <StructuredListCell head>Status</StructuredListCell>
                      </StructuredListRow>
                    </StructuredListHead>
                    <StructuredListBody>
                      {timetable.slice(0, 4).map((slot) => (
                        <StructuredListRow key={slot.id}>
                          <StructuredListCell>
                            {slot.start_time} – {slot.end_time}
                          </StructuredListCell>
                          <StructuredListCell>
                            <strong>{slot.course_code}</strong> · {slot.course_name}
                          </StructuredListCell>
                          <StructuredListCell>{slot.room}</StructuredListCell>
                          <StructuredListCell>
                            <Tag
                              size="sm"
                              type={
                                slot.status === "In Progress"
                                  ? "blue"
                                  : slot.status === "Completed"
                                    ? "green"
                                    : "cool-gray"
                              }
                            >
                              {slot.status}
                            </Tag>
                          </StructuredListCell>
                        </StructuredListRow>
                      ))}
                    </StructuredListBody>
                  </StructuredListWrapper>
                </Tile>
              </Column>

              <Column lg={6} md={8} sm={4} style={{ marginBottom: "1.5rem" }}>
                <Tile>
                  <h2
                    style={{
                      fontSize: "1.125rem",
                      fontWeight: 500,
                      marginBottom: "1rem",
                    }}
                  >
                    Campus &amp; Academic Notices
                  </h2>
                  <Stack gap={4}>
                    {announcements.map((notice) => (
                      <Tile key={notice.id} className="student-announcement-tile">
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "0.5rem",
                            marginBottom: "0.35rem",
                          }}
                        >
                          <Tag size="sm" type="cyan">
                            {notice.category}
                          </Tag>
                          <span
                            style={{
                              fontSize: "0.75rem",
                              color: "var(--cds-text-secondary)",
                            }}
                          >
                            {notice.posted_at}
                          </span>
                        </div>
                        <h3
                          style={{
                            fontSize: "0.9375rem",
                            fontWeight: 600,
                            margin: "0 0 0.25rem",
                          }}
                        >
                          {notice.title}
                        </h3>
                        <p
                          style={{
                            fontSize: "0.8125rem",
                            color: "var(--cds-text-secondary)",
                            margin: 0,
                          }}
                        >
                          {notice.summary}
                        </p>
                      </Tile>
                    ))}
                  </Stack>
                </Tile>
              </Column>
            </>
          )}

          {/* TIMETABLE SECTION */}
          {activeSection === "timetable" && (
            <Column lg={16} md={8} sm={4}>
              <Tile>
                <h2
                  style={{
                    fontSize: "1.25rem",
                    fontWeight: 400,
                    marginBottom: "1rem",
                  }}
                >
                  Weekly Academic Timetable
                </h2>
                <StructuredListWrapper>
                  <StructuredListHead>
                    <StructuredListRow head>
                      <StructuredListCell head>Day &amp; Time</StructuredListCell>
                      <StructuredListCell head>Course</StructuredListCell>
                      <StructuredListCell head>Faculty</StructuredListCell>
                      <StructuredListCell head>Location</StructuredListCell>
                      <StructuredListCell head>Type</StructuredListCell>
                      <StructuredListCell head>Status</StructuredListCell>
                    </StructuredListRow>
                  </StructuredListHead>
                  <StructuredListBody>
                    {timetable.map((slot) => (
                      <StructuredListRow key={slot.id}>
                        <StructuredListCell>
                          {slot.day} · {slot.start_time}–{slot.end_time}
                        </StructuredListCell>
                        <StructuredListCell>
                          <strong>{slot.course_code}</strong> — {slot.course_name}
                        </StructuredListCell>
                        <StructuredListCell>{slot.faculty}</StructuredListCell>
                        <StructuredListCell>{slot.room}</StructuredListCell>
                        <StructuredListCell>
                          <Tag size="sm" type="outline">
                            {slot.session_type}
                          </Tag>
                        </StructuredListCell>
                        <StructuredListCell>
                          <Tag
                            size="sm"
                            type={
                              slot.status === "In Progress"
                                ? "blue"
                                : slot.status === "Completed"
                                  ? "green"
                                  : "cool-gray"
                            }
                          >
                            {slot.status}
                          </Tag>
                        </StructuredListCell>
                      </StructuredListRow>
                    ))}
                  </StructuredListBody>
                </StructuredListWrapper>
              </Tile>
            </Column>
          )}

          {/* ATTENDANCE SECTION */}
          {activeSection === "attendance" && (
            <Column lg={16} md={8} sm={4}>
              <DataTable
                rows={attendanceRows}
                headers={[
                  { key: "course_code", header: "Code" },
                  { key: "course_name", header: "Course" },
                  { key: "faculty", header: "Faculty" },
                  { key: "attended", header: "Attended" },
                  { key: "percentage", header: "Rate" },
                  { key: "status", header: "Standing" },
                ]}
                isSortable
              >
                {({
                  rows,
                  headers,
                  getHeaderProps,
                  getRowProps,
                  getTableProps,
                  onInputChange,
                }) => (
                  <TableContainer
                    title="Course-wise Attendance"
                    description="Minimum 75% attendance is required per course for end-semester examinations."
                  >
                    <TableToolbar>
                      <TableToolbarContent>
                        <TableToolbarSearch
                          placeholder="Filter courses..."
                          onChange={onInputChange}
                        />
                      </TableToolbarContent>
                    </TableToolbar>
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
                        {rows.map((row) => (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {cell.info.header === "status" ? (
                                  <Tag
                                    size="sm"
                                    type={
                                      cell.value === "Healthy" ? "green" : "red"
                                    }
                                  >
                                    {String(cell.value)}
                                  </Tag>
                                ) : (
                                  cell.value
                                )}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            </Column>
          )}

          {/* ASSIGNMENTS SECTION */}
          {activeSection === "assignments" && (
            <Column lg={16} md={8} sm={4}>
              <DataTable
                rows={assignmentRows}
                headers={[
                  { key: "course_code", header: "Course" },
                  { key: "title", header: "Assignment" },
                  { key: "due_date", header: "Due Date" },
                  { key: "priority", header: "Priority" },
                  { key: "status", header: "Status" },
                  { key: "score", header: "Score" },
                ]}
                isSortable
              >
                {({
                  rows,
                  headers,
                  getHeaderProps,
                  getRowProps,
                  getTableProps,
                  onInputChange,
                }) => (
                  <TableContainer
                    title="Assignments & Submissions"
                    description="Submit pending coursework directly to the FastAPI student portal."
                  >
                    <TableToolbar>
                      <TableToolbarContent>
                        <TableToolbarSearch
                          placeholder="Search assignments..."
                          onChange={onInputChange}
                        />
                      </TableToolbarContent>
                    </TableToolbar>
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
                          <TableHeader>Action</TableHeader>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => {
                          const original = assignmentById.get(row.id);
                          return (
                            <TableRow {...getRowProps({ row })} key={row.id}>
                              {row.cells.map((cell) => (
                                <TableCell key={cell.id}>
                                  {cell.info.header === "priority" ? (
                                    <Tag
                                      size="sm"
                                      type={
                                        cell.value === "High"
                                          ? "red"
                                          : cell.value === "Medium"
                                            ? "warm-gray"
                                            : "cool-gray"
                                      }
                                    >
                                      {String(cell.value)}
                                    </Tag>
                                  ) : cell.info.header === "status" ? (
                                    <Tag
                                      size="sm"
                                      type={
                                        cell.value === "Graded"
                                          ? "green"
                                          : cell.value === "Submitted"
                                            ? "blue"
                                            : "magenta"
                                      }
                                    >
                                      {String(cell.value)}
                                    </Tag>
                                  ) : (
                                    cell.value
                                  )}
                                </TableCell>
                              ))}
                              <TableCell>
                                {original?.status === "Pending" ? (
                                  <Button
                                    size="sm"
                                    kind="primary"
                                    disabled={submittingId === original.id}
                                    onClick={() => handleSubmitAssignment(original)}
                                  >
                                    {submittingId === original.id
                                      ? "Submitting..."
                                      : "Mark Submitted"}
                                  </Button>
                                ) : (
                                  <span
                                    style={{
                                      fontSize: "0.75rem",
                                      color: "var(--cds-text-secondary)",
                                    }}
                                  >
                                    {original?.submitted_at || "Completed"}
                                  </span>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            </Column>
          )}

          {/* GRADES SECTION */}
          {activeSection === "grades" && (
            <Column lg={16} md={8} sm={4}>
              <DataTable
                rows={gradeRows}
                headers={[
                  { key: "course_code", header: "Code" },
                  { key: "course_name", header: "Course" },
                  { key: "credits", header: "Credits" },
                  { key: "internal_marks", header: "Internal (50)" },
                  { key: "exam_marks", header: "Exam (50)" },
                  { key: "total_marks", header: "Total (100)" },
                  { key: "grade", header: "Grade" },
                  { key: "grade_points", header: "GP" },
                ]}
                isSortable
              >
                {({
                  rows,
                  headers,
                  getHeaderProps,
                  getRowProps,
                  getTableProps,
                }) => (
                  <TableContainer
                    title={`Semester ${student.semester} Assessment & Grades`}
                    description={`Cumulative GPA: ${student.cgpa.toFixed(2)} · Standing: ${student.academic_standing}`}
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
                        {rows.map((row) => (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {cell.info.header === "grade" ? (
                                  <Tag size="sm" type="teal">
                                    {String(cell.value)}
                                  </Tag>
                                ) : (
                                  cell.value
                                )}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            </Column>
          )}
        </Grid>
      </Content>
    </Theme>
  );
}
