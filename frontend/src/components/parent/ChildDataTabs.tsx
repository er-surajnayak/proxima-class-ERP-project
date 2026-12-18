"use client";

import React, { useMemo, useState } from "react";
import {
  Button,
  Column,
  DataTable,
  Grid,
  ProgressBar,
  Select,
  SelectItem,
  StructuredListBody,
  StructuredListCell,
  StructuredListHead,
  StructuredListRow,
  StructuredListWrapper,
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
  Tile,
} from "@carbon/react";
import {
  Calendar,
  Currency,
  Education,
  Locked,
  Notification,
  Time,
  UserAvatar,
} from "@carbon/icons-react";
import { AccessPolicyPanel } from "./AccessPolicyPanel";
import type {
  AccessPolicyResponse,
  AnnouncementItem,
  AttendanceResponse,
  BlockedAttempt,
  ChildOverviewResponse,
  FeesResponse,
  MarksResponse,
  TimetableSlot,
} from "./types";

interface ChildDataTabsProps {
  apiBase: string;
  token: string;
  overview: ChildOverviewResponse;
  attendance: AttendanceResponse;
  marks: MarksResponse;
  timetable: TimetableSlot[];
  fees: FeesResponse;
  announcements: AnnouncementItem[];
  policy: AccessPolicyResponse | null;
  auditLog: BlockedAttempt[];
  onRefreshAuditLog: () => Promise<void>;
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function ChildDataTabs({
  apiBase,
  token,
  overview,
  attendance,
  marks,
  timetable,
  fees,
  announcements,
  policy,
  auditLog,
  onRefreshAuditLog,
}: ChildDataTabsProps) {
  const [selectedMonth, setSelectedMonth] = useState("ALL");
  const [selectedSubject, setSelectedSubject] = useState("ALL");
  const [selectedTerm, setSelectedTerm] = useState("ALL");

  const filteredAttendance = useMemo(
    () =>
      attendance.records.filter(
        (rec) =>
          (selectedMonth === "ALL" || rec.month === selectedMonth) &&
          (selectedSubject === "ALL" || rec.subject === selectedSubject)
      ),
    [attendance.records, selectedMonth, selectedSubject]
  );

  const filteredMarks = useMemo(
    () =>
      marks.records.filter(
        (rec) => selectedTerm === "ALL" || rec.term === selectedTerm
      ),
    [marks.records, selectedTerm]
  );

  const student = overview.student;

  const attendanceHeaders = [
    { key: "date", header: "Date" },
    { key: "subject", header: "Subject" },
    { key: "status", header: "Status" },
    { key: "remarks", header: "Remarks" },
  ];

  const attendanceRows = filteredAttendance.map((rec) => ({
    id: rec.id,
    date: rec.date,
    subject: rec.subject,
    status: rec.status,
    remarks: rec.remarks,
  }));

  const marksHeaders = [
    { key: "term", header: "Term" },
    { key: "subject", header: "Subject" },
    { key: "assessment", header: "Assessment" },
    { key: "scoreLabel", header: "Score" },
    { key: "percentageLabel", header: "Percentage" },
    { key: "grade", header: "Grade" },
    { key: "teacher_remark", header: "Faculty Remark" },
  ];

  const marksRows = filteredMarks.map((rec) => ({
    id: rec.id,
    term: rec.term,
    subject: rec.subject,
    assessment: rec.assessment,
    scoreLabel: `${rec.score} / ${rec.max_score}`,
    percentageLabel: `${rec.percentage}%`,
    grade: rec.grade,
    teacher_remark: rec.teacher_remark,
  }));

  const timetableHeaders = [
    { key: "day", header: "Day" },
    { key: "time_slot", header: "Time Slot" },
    { key: "subject", header: "Subject" },
    { key: "teacher", header: "Faculty" },
    { key: "room", header: "Room" },
  ];

  const feeHeaders = [
    { key: "id", header: "Invoice ID" },
    { key: "term", header: "Fee Term" },
    { key: "amountLabel", header: "Amount" },
    { key: "due_date", header: "Due Date" },
    { key: "paidDateLabel", header: "Paid Date" },
    { key: "status", header: "Status" },
  ];

  const feeRows = fees.invoices.map((inv) => ({
    id: inv.id,
    term: inv.term,
    amountLabel: formatInr(inv.amount),
    due_date: inv.due_date,
    paidDateLabel: inv.paid_date ?? "—",
    status: inv.status,
  }));

  return (
    <Tabs>
      <TabList aria-label="Parent View-Only Sections" contained>
        <Tab>Overview &amp; Profile</Tab>
        <Tab>Attendance ({attendance.records.length})</Tab>
        <Tab>Marks &amp; Grades ({marks.records.length})</Tab>
        <Tab>Timetable &amp; Notices</Tab>
        <Tab>Fee Ledger ({fees.invoices.length})</Tab>
        <Tab>Access Policy &amp; Guard</Tab>
      </TabList>

      <TabPanels>
        {/* Overview & Student Profile */}
        <TabPanel>
          <Grid fullWidth style={{ padding: "1rem 0" }}>
            <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem", height: "100%" }}>
                <div style={{ color: "#525252", fontSize: "0.75rem" }}>
                  ATTENDANCE RATE
                </div>
                <div
                  style={{
                    fontSize: "2rem",
                    fontWeight: 300,
                    margin: "0.25rem 0",
                  }}
                >
                  {overview.kpis.attendance_percentage}%
                </div>
                <Tag type="green" renderIcon={Locked}>
                  Read-Only
                </Tag>
              </Tile>
            </Column>

            <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem", height: "100%" }}>
                <div style={{ color: "#525252", fontSize: "0.75rem" }}>
                  AVERAGE MARKS
                </div>
                <div
                  style={{
                    fontSize: "2rem",
                    fontWeight: 300,
                    margin: "0.25rem 0",
                  }}
                >
                  {overview.kpis.average_marks_percentage}%
                </div>
                <Tag type="blue" renderIcon={Locked}>
                  Read-Only
                </Tag>
              </Tile>
            </Column>

            <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem", height: "100%" }}>
                <div style={{ color: "#525252", fontSize: "0.75rem" }}>
                  PENDING FEE BALANCE
                </div>
                <div
                  style={{
                    fontSize: "2rem",
                    fontWeight: 300,
                    margin: "0.25rem 0",
                  }}
                >
                  {formatInr(overview.kpis.pending_fee_balance)}
                </div>
                <Tag
                  type={
                    overview.kpis.pending_fee_balance > 0 ? "warm-gray" : "green"
                  }
                  renderIcon={Locked}
                >
                  {overview.kpis.pending_fee_balance > 0
                    ? "Installment Due"
                    : "All Cleared"}
                </Tag>
              </Tile>
            </Column>

            <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem", height: "100%" }}>
                <div style={{ color: "#525252", fontSize: "0.75rem" }}>
                  ACTIVE NOTICES
                </div>
                <div
                  style={{
                    fontSize: "2rem",
                    fontWeight: 300,
                    margin: "0.25rem 0",
                  }}
                >
                  {overview.kpis.announcements_count}
                </div>
                <Tag type="cool-gray" renderIcon={Locked}>
                  School Circulars
                </Tag>
              </Tile>
            </Column>

            <Column lg={9} md={8} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "1rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <UserAvatar size={20} />
                    <h3>Student Profile</h3>
                  </div>
                  <Tag type="cool-gray" renderIcon={Locked}>
                    Profile Locked (Read-Only)
                  </Tag>
                </div>

                <StructuredListWrapper isCondensed>
                  <StructuredListHead>
                    <StructuredListRow head>
                      <StructuredListCell head>Field</StructuredListCell>
                      <StructuredListCell head>Recorded Value</StructuredListCell>
                    </StructuredListRow>
                  </StructuredListHead>
                  <StructuredListBody>
                    <StructuredListRow>
                      <StructuredListCell>Student Name</StructuredListCell>
                      <StructuredListCell>
                        <strong>{student.name}</strong>
                      </StructuredListCell>
                    </StructuredListRow>
                    <StructuredListRow>
                      <StructuredListCell>Student ID / Roll No.</StructuredListCell>
                      <StructuredListCell>
                        {student.id} · {student.roll_number}
                      </StructuredListCell>
                    </StructuredListRow>
                    <StructuredListRow>
                      <StructuredListCell>Grade &amp; Section</StructuredListCell>
                      <StructuredListCell>{student.class_name}</StructuredListCell>
                    </StructuredListRow>
                    <StructuredListRow>
                      <StructuredListCell>Class Teacher</StructuredListCell>
                      <StructuredListCell>{student.class_teacher}</StructuredListCell>
                    </StructuredListRow>
                    <StructuredListRow>
                      <StructuredListCell>Academic Year</StructuredListCell>
                      <StructuredListCell>{student.academic_year}</StructuredListCell>
                    </StructuredListRow>
                    <StructuredListRow>
                      <StructuredListCell>House / Blood Group</StructuredListCell>
                      <StructuredListCell>
                        {student.house} · {student.blood_group}
                      </StructuredListCell>
                    </StructuredListRow>
                    <StructuredListRow>
                      <StructuredListCell>Guardian Contact</StructuredListCell>
                      <StructuredListCell>
                        {student.guardian_contact}
                      </StructuredListCell>
                    </StructuredListRow>
                  </StructuredListBody>
                </StructuredListWrapper>
              </Tile>
            </Column>

            <Column lg={7} md={8} sm={4}>
              <Tile style={{ padding: "1.25rem" }}>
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
                  {overview.recent_announcements.map((item) => (
                    <Tile
                      key={item.id}
                      style={{ background: "#f4f4f4", padding: "0.875rem" }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "0.5rem",
                          marginBottom: "0.25rem",
                        }}
                      >
                        <strong>{item.title}</strong>
                        <Tag type="teal">{item.category}</Tag>
                      </div>
                      <p
                        style={{
                          fontSize: "0.8125rem",
                          color: "#525252",
                          marginBottom: "0.25rem",
                        }}
                      >
                        {item.summary}
                      </p>
                      <span style={{ fontSize: "0.75rem", color: "#6f6f6f" }}>
                        {item.date} · {item.audience}
                      </span>
                    </Tile>
                  ))}
                </div>
              </Tile>
            </Column>
          </Grid>
        </TabPanel>

        {/* Attendance */}
        <TabPanel>
          <Grid fullWidth style={{ padding: "1rem 0" }}>
            <Column lg={16} md={8} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    marginBottom: "1rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Calendar size={20} />
                    <h3>Attendance Summary (View-Only)</h3>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                    <Tag type="green">
                      Present: {attendance.summary.present_count}
                    </Tag>
                    <Tag type="warm-gray">
                      Late: {attendance.summary.late_count}
                    </Tag>
                    <Tag type="red">
                      Absent: {attendance.summary.absent_count}
                    </Tag>
                  </div>
                </div>

                <ProgressBar
                  label={`Overall Attendance (${attendance.summary.attendance_percentage}%)`}
                  value={attendance.summary.attendance_percentage}
                  max={100}
                  helperText="Calculated from verified faculty registers. Parents cannot modify attendance records."
                />
              </Tile>
            </Column>

            <Column lg={16} md={8} sm={4}>
              <Tile style={{ padding: "1.25rem" }}>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "1rem",
                    marginBottom: "1rem",
                  }}
                >
                  <div style={{ minWidth: "200px" }}>
                    <Select
                      id="attendance-month-filter"
                      labelText="Filter by Month"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                    >
                      <SelectItem value="ALL" text="All Months" />
                      {attendance.available_months.map((m) => (
                        <SelectItem key={m} value={m} text={m} />
                      ))}
                    </Select>
                  </div>

                  <div style={{ minWidth: "220px" }}>
                    <Select
                      id="attendance-subject-filter"
                      labelText="Filter by Subject"
                      value={selectedSubject}
                      onChange={(e) => setSelectedSubject(e.target.value)}
                    >
                      <SelectItem value="ALL" text="All Subjects" />
                      {attendance.available_subjects.map((sub) => (
                        <SelectItem key={sub} value={sub} text={sub} />
                      ))}
                    </Select>
                  </div>
                </div>

                <DataTable rows={attendanceRows} headers={attendanceHeaders}>
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <TableContainer>
                      <Table {...getTableProps()} size="md">
                        <TableHead>
                          <TableRow>
                            {headers.map((header) => {
                              const { key, ...rest } = getHeaderProps({ header });
                              return (
                                <TableHeader key={key} {...rest}>
                                  {header.header}
                                </TableHeader>
                              );
                            })}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row) => {
                            const { key, ...rowRest } = getRowProps({ row });
                            return (
                              <TableRow key={key} {...rowRest}>
                                {row.cells.map((cell) => {
                                  if (cell.info.header === "status") {
                                    const statusVal = String(cell.value);
                                    const tagType =
                                      statusVal === "Present"
                                        ? "green"
                                        : statusVal === "Late"
                                          ? "warm-gray"
                                          : "red";
                                    return (
                                      <TableCell key={cell.id}>
                                        <Tag type={tagType}>{statusVal}</Tag>
                                      </TableCell>
                                    );
                                  }
                                  return (
                                    <TableCell key={cell.id}>
                                      {String(cell.value)}
                                    </TableCell>
                                  );
                                })}
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </DataTable>
              </Tile>
            </Column>
          </Grid>
        </TabPanel>

        {/* Marks & Grades */}
        <TabPanel>
          <Grid fullWidth style={{ padding: "1rem 0" }}>
            <Column lg={16} md={8} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    marginBottom: "1rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Education size={20} />
                    <h3>Academic Performance (View-Only)</h3>
                  </div>
                  <Tag type="purple" renderIcon={Locked}>
                    Score Editing Locked
                  </Tag>
                </div>

                <ProgressBar
                  label={`Cumulative Score: ${marks.summary.total_obtained} / ${marks.summary.total_max} (${marks.summary.average_percentage}%)`}
                  value={marks.summary.average_percentage}
                  max={100}
                  helperText="Official grades published by subject faculty."
                />
              </Tile>
            </Column>

            <Column lg={16} md={8} sm={4}>
              <Tile style={{ padding: "1.25rem" }}>
                <div style={{ maxWidth: "240px", marginBottom: "1rem" }}>
                  <Select
                    id="marks-term-filter"
                    labelText="Filter by Examination Term"
                    value={selectedTerm}
                    onChange={(e) => setSelectedTerm(e.target.value)}
                  >
                    <SelectItem value="ALL" text="All Terms" />
                    {marks.available_terms.map((term) => (
                      <SelectItem key={term} value={term} text={term} />
                    ))}
                  </Select>
                </div>

                <DataTable rows={marksRows} headers={marksHeaders}>
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <TableContainer>
                      <Table {...getTableProps()} size="md">
                        <TableHead>
                          <TableRow>
                            {headers.map((header) => {
                              const { key, ...rest } = getHeaderProps({ header });
                              return (
                                <TableHeader key={key} {...rest}>
                                  {header.header}
                                </TableHeader>
                              );
                            })}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row) => {
                            const { key, ...rowRest } = getRowProps({ row });
                            return (
                              <TableRow key={key} {...rowRest}>
                                {row.cells.map((cell) => {
                                  if (cell.info.header === "grade") {
                                    return (
                                      <TableCell key={cell.id}>
                                        <Tag type="blue">
                                          {String(cell.value)}
                                        </Tag>
                                      </TableCell>
                                    );
                                  }
                                  return (
                                    <TableCell key={cell.id}>
                                      {String(cell.value)}
                                    </TableCell>
                                  );
                                })}
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </DataTable>
              </Tile>
            </Column>
          </Grid>
        </TabPanel>

        {/* Timetable & Announcements */}
        <TabPanel>
          <Grid fullWidth style={{ padding: "1rem 0" }}>
            <Column lg={10} md={8} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    marginBottom: "1rem",
                  }}
                >
                  <Time size={20} />
                  <h3>Weekly Class Timetable ({student.class_name})</h3>
                </div>
                <DataTable rows={timetable} headers={timetableHeaders}>
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <TableContainer>
                      <Table {...getTableProps()} size="md">
                        <TableHead>
                          <TableRow>
                            {headers.map((header) => {
                              const { key, ...rest } = getHeaderProps({ header });
                              return (
                                <TableHeader key={key} {...rest}>
                                  {header.header}
                                </TableHeader>
                              );
                            })}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row) => {
                            const { key, ...rowRest } = getRowProps({ row });
                            return (
                              <TableRow key={key} {...rowRest}>
                                {row.cells.map((cell) => (
                                  <TableCell key={cell.id}>
                                    {String(cell.value)}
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
              </Tile>
            </Column>

            <Column lg={6} md={8} sm={4}>
              <Tile style={{ padding: "1.25rem" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    marginBottom: "1rem",
                  }}
                >
                  <Notification size={20} />
                  <h3>All School Announcements</h3>
                </div>
                <div style={{ display: "grid", gap: "0.75rem" }}>
                  {announcements.map((item) => (
                    <Tile
                      key={item.id}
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
                        <strong>{item.title}</strong>
                        <Tag type="teal">{item.category}</Tag>
                      </div>
                      <p
                        style={{
                          fontSize: "0.875rem",
                          color: "#525252",
                          marginBottom: "0.5rem",
                        }}
                      >
                        {item.summary}
                      </p>
                      <div style={{ fontSize: "0.75rem", color: "#6f6f6f" }}>
                        Published: {item.date} · Audience: {item.audience}
                      </div>
                    </Tile>
                  ))}
                </div>
              </Tile>
            </Column>
          </Grid>
        </TabPanel>

        {/* Fee Ledger */}
        <TabPanel>
          <Grid fullWidth style={{ padding: "1rem 0" }}>
            <Column lg={5} md={4} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem" }}>
                <div style={{ color: "#525252", fontSize: "0.75rem" }}>
                  TOTAL BILLED
                </div>
                <div style={{ fontSize: "1.75rem", fontWeight: 300 }}>
                  {formatInr(fees.summary.total_billed)}
                </div>
              </Tile>
            </Column>
            <Column lg={5} md={4} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem" }}>
                <div style={{ color: "#525252", fontSize: "0.75rem" }}>
                  TOTAL PAID
                </div>
                <div style={{ fontSize: "1.75rem", fontWeight: 300 }}>
                  {formatInr(fees.summary.total_paid)}
                </div>
              </Tile>
            </Column>
            <Column lg={6} md={8} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1.25rem" }}>
                <div style={{ color: "#525252", fontSize: "0.75rem" }}>
                  PENDING BALANCE
                </div>
                <div style={{ fontSize: "1.75rem", fontWeight: 300 }}>
                  {formatInr(fees.summary.pending_balance)}
                </div>
              </Tile>
            </Column>

            <Column lg={16} md={8} sm={4}>
              <Tile style={{ padding: "1.25rem" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    marginBottom: "1rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Currency size={20} />
                    <h3>Fee Invoices &amp; Receipts (View-Only)</h3>
                  </div>
                  <Button kind="secondary" size="sm" disabled renderIcon={Locked}>
                    Invoice Adjustments Disabled (View-Only)
                  </Button>
                </div>

                <DataTable rows={feeRows} headers={feeHeaders}>
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <TableContainer>
                      <Table {...getTableProps()} size="md">
                        <TableHead>
                          <TableRow>
                            {headers.map((header) => {
                              const { key, ...rest } = getHeaderProps({ header });
                              return (
                                <TableHeader key={key} {...rest}>
                                  {header.header}
                                </TableHeader>
                              );
                            })}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row) => {
                            const { key, ...rowRest } = getRowProps({ row });
                            return (
                              <TableRow key={key} {...rowRest}>
                                {row.cells.map((cell) => {
                                  if (cell.info.header === "status") {
                                    const val = String(cell.value);
                                    return (
                                      <TableCell key={cell.id}>
                                        <Tag
                                          type={
                                            val === "Paid" ? "green" : "warm-gray"
                                          }
                                        >
                                          {val}
                                        </Tag>
                                      </TableCell>
                                    );
                                  }
                                  return (
                                    <TableCell key={cell.id}>
                                      {String(cell.value)}
                                    </TableCell>
                                  );
                                })}
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </DataTable>
              </Tile>
            </Column>
          </Grid>
        </TabPanel>

        {/* Access Policy & Guard */}
        <TabPanel>
          <AccessPolicyPanel
            apiBase={apiBase}
            token={token}
            studentId={student.id}
            policy={policy}
            auditLog={auditLog}
            onRefreshAuditLog={onRefreshAuditLog}
          />
        </TabPanel>
      </TabPanels>
    </Tabs>
  );
}
