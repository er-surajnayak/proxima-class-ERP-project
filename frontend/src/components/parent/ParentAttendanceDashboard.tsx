"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  ClickableTile,
  Column,
  ContentSwitcher,
  DataTable,
  Grid,
  InlineLoading,
  InlineNotification,
  Pagination,
  ProgressBar,
  Select,
  SelectItem,
  Stack,
  Switch,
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
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
  Tag,
  Tile,
} from "@carbon/react";
import {
  Calendar,
  CheckmarkFilled,
  Education,
  Locked,
  Renew,
  View,
  WarningAltFilled,
} from "@carbon/icons-react";
import {
  fetchAttendanceHistory,
  fetchSubjectAttendanceDetail,
  ParentApiError,
} from "@/lib/parent-api";
import type {
  AttendanceHistoryRecord,
  AttendanceStatusFilter,
  ParentAttendanceDashboardResponse,
  SubjectAttendanceSummary,
  SubjectDetailResponse,
} from "@/types/parent-attendance";
import SubjectDetailModal from "./SubjectDetailModal";

interface ParentAttendanceDashboardProps {
  token: string;
  dashboard: ParentAttendanceDashboardResponse;
  onRefreshDashboard: () => Promise<void>;
  isRefreshing: boolean;
}

const SUBJECT_TABLE_HEADERS = [
  { key: "subject_name", header: "Subject" },
  { key: "faculty_name", header: "Faculty" },
  { key: "total_classes", header: "Total Classes" },
  { key: "attended_classes", header: "Attended" },
  { key: "absent_classes", header: "Absent" },
  { key: "attendance_percentage", header: "Attendance %" },
  { key: "status_label", header: "Status" },
  { key: "actions", header: "Details" },
];

const HISTORY_TABLE_HEADERS = [
  { key: "date", header: "Date" },
  { key: "subject_name", header: "Subject" },
  { key: "subject_code", header: "Code" },
  { key: "session_label", header: "Session" },
  { key: "status", header: "Status" },
];

export default function ParentAttendanceDashboard({
  token,
  dashboard,
  onRefreshDashboard,
  isRefreshing,
}: ParentAttendanceDashboardProps) {
  const { parent, ward, overall, subjects, low_attendance_warnings: warnings } =
    dashboard;

  const [viewModeIndex, setViewModeIndex] = useState(0); // 0 = Table, 1 = Cards
  const [subjectSearch, setSubjectSearch] = useState("");

  // Subject Detail Modal state
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(
    null
  );
  const [detailFilter, setDetailFilter] =
    useState<AttendanceStatusFilter>("All");
  const [subjectDetail, setSubjectDetail] =
    useState<SubjectDetailResponse | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Full Daily History tab state
  const [historyRecords, setHistoryRecords] = useState<
    AttendanceHistoryRecord[]
  >([]);
  const [historySubjectFilter, setHistorySubjectFilter] =
    useState<string>("all");
  const [historyStatusFilter, setHistoryStatusFilter] =
    useState<AttendanceStatusFilter>("All");
  const [historySearch, setHistorySearch] = useState("");
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(10);

  const loadSubjectDetail = useCallback(
    async (subjectId: number, filter: AttendanceStatusFilter) => {
      setIsDetailLoading(true);
      setDetailError(null);
      try {
        const res = await fetchSubjectAttendanceDetail(token, subjectId, filter);
        setSubjectDetail(res);
      } catch (err) {
        setDetailError(
          err instanceof ParentApiError
            ? err.message
            : "Failed to load subject attendance history."
        );
      } finally {
        setIsDetailLoading(false);
      }
    },
    [token]
  );

  const openSubjectDetail = (subjectId: number) => {
    setSelectedSubjectId(subjectId);
    setSubjectDetail(null);
    setDetailError(null);
    setDetailFilter("All");
    void loadSubjectDetail(subjectId, "All");
  };

  const handleDetailFilterChange = (nextFilter: AttendanceStatusFilter) => {
    setDetailFilter(nextFilter);
    if (selectedSubjectId !== null) {
      void loadSubjectDetail(selectedSubjectId, nextFilter);
    }
  };

  const loadHistory = useCallback(
    async (
      subjectFilterValue: string,
      statusFilterValue: AttendanceStatusFilter
    ) => {
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const parsedSubject =
          subjectFilterValue === "all" ? undefined : Number(subjectFilterValue);
        const res = await fetchAttendanceHistory(
          token,
          parsedSubject,
          statusFilterValue
        );
        setHistoryRecords(res.records);
        setHistoryPage(1);
      } catch (err) {
        setHistoryError(
          err instanceof ParentApiError
            ? err.message
            : "Failed to load daily attendance history."
        );
      } finally {
        setHistoryLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    let active = true;
    const parsedSubject =
      historySubjectFilter === "all" ? undefined : Number(historySubjectFilter);

    fetchAttendanceHistory(token, parsedSubject, historyStatusFilter)
      .then((res) => {
        if (!active) return;
        setHistoryRecords(res.records);
        setHistoryError(null);
        setHistoryPage(1);
      })
      .catch((err) => {
        if (!active) return;
        setHistoryError(
          err instanceof ParentApiError
            ? err.message
            : "Failed to load daily attendance history."
        );
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, historySubjectFilter, historyStatusFilter]);

  const filteredSubjects = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter(
      (s) =>
        s.subject_name.toLowerCase().includes(q) ||
        s.subject_code.toLowerCase().includes(q) ||
        s.faculty_name.toLowerCase().includes(q)
    );
  }, [subjects, subjectSearch]);

  const subjectById = useMemo(() => {
    const map = new Map<number, SubjectAttendanceSummary>();
    for (const s of subjects) {
      map.set(s.subject_id, s);
    }
    return map;
  }, [subjects]);

  const subjectRows = useMemo(
    () =>
      filteredSubjects.map((s) => ({
        id: String(s.subject_id),
        subject_name: `${s.subject_name} (${s.subject_code})`,
        faculty_name: s.faculty_name,
        total_classes: String(s.total_classes),
        attended_classes: String(s.attended_classes),
        absent_classes: String(s.absent_classes),
        attendance_percentage: `${s.attendance_percentage.toFixed(1)}%`,
        status_label: s.is_low_attendance ? "Low Attendance" : "On Track",
        actions: String(s.subject_id),
      })),
    [filteredSubjects]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return historyRecords;
    return historyRecords.filter(
      (r) =>
        r.date.toLowerCase().includes(q) ||
        r.subject_name.toLowerCase().includes(q) ||
        r.subject_code.toLowerCase().includes(q) ||
        r.session_label.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
    );
  }, [historyRecords, historySearch]);

  const pagedHistoryRows = useMemo(() => {
    const start = (historyPage - 1) * historyPageSize;
    return filteredHistory.slice(start, start + historyPageSize).map((rec) => ({
      id: String(rec.attendance_id),
      date: rec.date,
      subject_name: rec.subject_name,
      subject_code: rec.subject_code,
      session_label: rec.session_label,
      status: rec.status,
    }));
  }, [filteredHistory, historyPage, historyPageSize]);

  return (
    <Grid fullWidth className="parent-dashboard-grid">
      {/* Ward Profile & Read-Only Banner */}
      <Column lg={16} md={8} sm={4}>
        <Tile className="parent-ward-banner">
          <div className="parent-ward-header">
            <div className="parent-ward-identity">
              <div className="parent-ward-badges">
                <Tag type="blue" renderIcon={Education}>
                  Linked Ward Profile
                </Tag>
                <Tag type="cool-gray" renderIcon={Locked}>
                  Read-Only Parent Access
                </Tag>
              </div>
              <h1 className="parent-ward-name">{ward.name}</h1>
              <div className="parent-ward-meta">
                <span>
                  <strong>USN:</strong> {ward.usn}
                </span>
                <span>
                  <strong>Class:</strong> {ward.class_name}
                </span>
                <span>
                  <strong>Section:</strong> {ward.section}
                </span>
                <span>
                  <strong>Parent Account:</strong> {parent.name} ({parent.username})
                </span>
              </div>
            </div>

            <div className="parent-ward-actions">
              <Button
                kind="secondary"
                size="md"
                renderIcon={Renew}
                onClick={() => {
                  void onRefreshDashboard();
                  void loadHistory(historySubjectFilter, historyStatusFilter);
                }}
                disabled={isRefreshing}
              >
                {isRefreshing ? "Refreshing..." : "Refresh Records"}
              </Button>
            </div>
          </div>
        </Tile>
      </Column>

      {/* Low Attendance Threshold Notification */}
      <Column lg={16} md={8} sm={4}>
        {warnings.length > 0 ? (
          <InlineNotification
            kind="warning"
            title={`Low Attendance Warning (${warnings.length} subject${warnings.length > 1 ? "s" : ""} below ${overall.threshold}%)`}
            subtitle={warnings
              .map(
                (w) =>
                  `${w.subject_name} (${w.subject_code}): ${w.attendance_percentage.toFixed(1)}% (${w.attended_classes}/${w.total_classes})`
              )
              .join(" • ")}
            lowContrast
            hideCloseButton
          />
        ) : (
          <InlineNotification
            kind="success"
            title="All subjects meet the attendance requirement"
            subtitle={`Your ward meets or exceeds the ${overall.threshold}% institutional threshold across all ${subjects.length} subjects.`}
            lowContrast
            hideCloseButton
          />
        )}
      </Column>

      {/* Overall Attendance KPI Summary Cards */}
      <Column lg={4} md={4} sm={4}>
        <Tile className="parent-kpi-tile">
          <Stack gap={3}>
            <div className="parent-kpi-top">
              <span className="parent-kpi-label">Overall Attendance</span>
              <Tag type={overall.is_low_attendance ? "red" : "green"} size="sm">
                {overall.is_low_attendance ? "Below Threshold" : "Good Standing"}
              </Tag>
            </div>
            <div className="parent-kpi-value">
              {overall.attendance_percentage.toFixed(1)}%
            </div>
            <ProgressBar
              label={`Required minimum: ${overall.threshold}%`}
              value={overall.attendance_percentage}
              max={100}
              status={overall.is_low_attendance ? "error" : "finished"}
            />
          </Stack>
        </Tile>
      </Column>

      <Column lg={4} md={4} sm={4}>
        <Tile className="parent-kpi-tile">
          <Stack gap={3}>
            <span className="parent-kpi-label">Total Classes Conducted</span>
            <div className="parent-kpi-value">{overall.total_classes}</div>
            <p className="parent-kpi-caption">
              Across {subjects.length} enrolled subjects
            </p>
          </Stack>
        </Tile>
      </Column>

      <Column lg={4} md={4} sm={4}>
        <Tile className="parent-kpi-tile">
          <Stack gap={3}>
            <div className="parent-kpi-top">
              <span className="parent-kpi-label">Classes Attended</span>
              <CheckmarkFilled size={18} className="parent-icon-green" />
            </div>
            <div className="parent-kpi-value">{overall.attended_classes}</div>
            <p className="parent-kpi-caption">Verified Present sessions</p>
          </Stack>
        </Tile>
      </Column>

      <Column lg={4} md={4} sm={4}>
        <Tile className="parent-kpi-tile">
          <Stack gap={3}>
            <div className="parent-kpi-top">
              <span className="parent-kpi-label">Classes Absent</span>
              {warnings.length > 0 && (
                <WarningAltFilled size={18} className="parent-icon-red" />
              )}
            </div>
            <div className="parent-kpi-value">{overall.absent_classes}</div>
            <p className="parent-kpi-caption">
              {warnings.length} subject(s) below {overall.threshold}%
            </p>
          </Stack>
        </Tile>
      </Column>

      {/* Main Content Tabs: Subject-Wise & Daily History */}
      <Column lg={16} md={8} sm={4}>
        <Tabs>
          <TabList aria-label="Parent attendance sections" contained>
            <Tab>Subject-Wise Attendance ({subjects.length})</Tab>
            <Tab>Daily Attendance History ({overall.total_classes})</Tab>
          </TabList>
          <TabPanels>
            {/* Tab 1: Subject-wise breakdown */}
            <TabPanel>
              <Stack gap={5}>
                <div className="parent-tab-toolbar">
                  <div>
                    <h2 className="parent-section-heading">
                      Subject-Wise Attendance Breakdown
                    </h2>
                    <p className="parent-muted-text">
                      Select any subject to inspect date-by-date Present/Absent
                      records. Formula: (Classes Attended ÷ Total Conducted) ×
                      100.
                    </p>
                  </div>

                  <div className="parent-switcher-wrap">
                    <ContentSwitcher
                      selectedIndex={viewModeIndex}
                      onChange={({ index }) => setViewModeIndex(index ?? 0)}
                      size="md"
                    >
                      <Switch name="table" text="Table View" />
                      <Switch name="cards" text="Card View" />
                    </ContentSwitcher>
                  </div>
                </div>

                {viewModeIndex === 0 ? (
                  <DataTable rows={subjectRows} headers={SUBJECT_TABLE_HEADERS}>
                    {({
                      rows,
                      headers,
                      getHeaderProps,
                      getRowProps,
                      getTableProps,
                    }) => (
                      <TableContainer>
                        <TableToolbar>
                          <TableToolbarContent>
                            <TableToolbarSearch
                              placeholder="Filter by subject, code, or faculty..."
                              value={subjectSearch}
                              onChange={(e) => {
                                if (typeof e !== "string" && e?.target) {
                                  setSubjectSearch(e.target.value);
                                } else {
                                  setSubjectSearch("");
                                }
                              }}
                            />
                          </TableToolbarContent>
                        </TableToolbar>
                        <Table {...getTableProps()} size="lg">
                          <TableHead>
                            <TableRow>
                              {headers.map((header) => {
                                const { key, ...rest } = getHeaderProps({
                                  header,
                                });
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
                              const { key, ...rowProps } = getRowProps({ row });
                              const subj = subjectById.get(Number(row.id));
                              if (!subj) return null;
                              return (
                                <TableRow
                                  key={key}
                                  {...rowProps}
                                  className={
                                    subj.is_low_attendance
                                      ? "parent-low-row"
                                      : undefined
                                  }
                                >
                                  <TableCell>
                                    <strong>{subj.subject_name}</strong>{" "}
                                    <span className="parent-code-muted">
                                      ({subj.subject_code})
                                    </span>
                                  </TableCell>
                                  <TableCell>{subj.faculty_name}</TableCell>
                                  <TableCell>{subj.total_classes}</TableCell>
                                  <TableCell>{subj.attended_classes}</TableCell>
                                  <TableCell>{subj.absent_classes}</TableCell>
                                  <TableCell className="parent-progress-cell">
                                    <div className="parent-inline-progress">
                                      <span
                                        className={
                                          subj.is_low_attendance
                                            ? "parent-pct-danger"
                                            : "parent-pct-ok"
                                        }
                                      >
                                        {subj.attendance_percentage.toFixed(1)}%
                                      </span>
                                      <ProgressBar
                                        label=""
                                        hideLabel
                                        value={subj.attendance_percentage}
                                        max={100}
                                        size="small"
                                        status={
                                          subj.is_low_attendance
                                            ? "error"
                                            : "finished"
                                        }
                                      />
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <Tag
                                      type={
                                        subj.is_low_attendance ? "red" : "green"
                                      }
                                      size="sm"
                                    >
                                      {subj.is_low_attendance
                                        ? `Below ${subj.threshold}%`
                                        : "On Track"}
                                    </Tag>
                                  </TableCell>
                                  <TableCell>
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      renderIcon={View}
                                      onClick={() =>
                                        openSubjectDetail(subj.subject_id)
                                      }
                                    >
                                      Daily History
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </DataTable>
                ) : (
                  <Grid narrow>
                    {filteredSubjects.map((subj) => (
                      <Column
                        key={subj.subject_id}
                        lg={5}
                        md={4}
                        sm={4}
                        className="parent-subject-card-col"
                      >
                        <ClickableTile
                          onClick={() => openSubjectDetail(subj.subject_id)}
                          className={`parent-subject-card ${
                            subj.is_low_attendance
                              ? "parent-subject-card--warning"
                              : ""
                          }`}
                        >
                          <Stack gap={4}>
                            <div className="parent-card-header">
                              <div>
                                <div className="parent-code-muted">
                                  {subj.subject_code}
                                </div>
                                <h3 className="parent-card-title">
                                  {subj.subject_name}
                                </h3>
                              </div>
                              <Tag
                                type={subj.is_low_attendance ? "red" : "green"}
                                size="sm"
                              >
                                {subj.attendance_percentage.toFixed(1)}%
                              </Tag>
                            </div>

                            <ProgressBar
                              label={`${subj.attended_classes} attended / ${subj.total_classes} total`}
                              value={subj.attendance_percentage}
                              max={100}
                              status={
                                subj.is_low_attendance ? "error" : "finished"
                              }
                            />

                            <div className="parent-card-stats">
                              <span>Conducted: {subj.total_classes}</span>
                              <span>Attended: {subj.attended_classes}</span>
                              <span>Absent: {subj.absent_classes}</span>
                            </div>

                            <div className="parent-card-footer">
                              <span>{subj.faculty_name}</span>
                              <span className="parent-card-link">
                                View history →
                              </span>
                            </div>
                          </Stack>
                        </ClickableTile>
                      </Column>
                    ))}
                  </Grid>
                )}
              </Stack>
            </TabPanel>

            {/* Tab 2: All-subjects Daily History */}
            <TabPanel>
              <Stack gap={5}>
                <div className="parent-history-filters">
                  <Select
                    id="history-subject-select"
                    labelText="Subject"
                    value={historySubjectFilter}
                    onChange={(e) => {
                      setHistoryLoading(true);
                      setHistorySubjectFilter(e.target.value);
                    }}
                  >
                    <SelectItem value="all" text="All Subjects" />
                    {subjects.map((s) => (
                      <SelectItem
                        key={s.subject_id}
                        value={String(s.subject_id)}
                        text={`${s.subject_name} (${s.subject_code})`}
                      />
                    ))}
                  </Select>

                  <Select
                    id="history-status-select"
                    labelText="Attendance Status"
                    value={historyStatusFilter}
                    onChange={(e) => {
                      setHistoryLoading(true);
                      setHistoryStatusFilter(
                        e.target.value as AttendanceStatusFilter
                      );
                    }}
                  >
                    <SelectItem value="All" text="All (Present & Absent)" />
                    <SelectItem value="Present" text="Present Only" />
                    <SelectItem value="Absent" text="Absent Only" />
                  </Select>

                  <div className="parent-readonly-chip">
                    <Tag type="cool-gray" renderIcon={Calendar}>
                      Showing {filteredHistory.length} session(s)
                    </Tag>
                  </div>
                </div>

                {historyError && (
                  <InlineNotification
                    kind="error"
                    title="Error loading history"
                    subtitle={historyError}
                    lowContrast
                    hideCloseButton
                  />
                )}

                {historyLoading ? (
                  <InlineLoading description="Loading daily attendance log..." />
                ) : (
                  <>
                    <DataTable
                      rows={pagedHistoryRows}
                      headers={HISTORY_TABLE_HEADERS}
                    >
                      {({
                        rows,
                        headers,
                        getHeaderProps,
                        getRowProps,
                        getTableProps,
                      }) => (
                        <TableContainer>
                          <TableToolbar>
                            <TableToolbarContent>
                              <TableToolbarSearch
                                placeholder="Search date (YYYY-MM-DD), subject, or session..."
                                value={historySearch}
                                onChange={(e) => {
                                  if (typeof e !== "string" && e?.target) {
                                    setHistorySearch(e.target.value);
                                    setHistoryPage(1);
                                  } else {
                                    setHistorySearch("");
                                  }
                                }}
                              />
                            </TableToolbarContent>
                          </TableToolbar>
                          <Table {...getTableProps()} size="md">
                            <TableHead>
                              <TableRow>
                                {headers.map((header) => {
                                  const { key, ...rest } = getHeaderProps({
                                    header,
                                  });
                                  return (
                                    <TableHeader key={key} {...rest}>
                                      {header.header}
                                    </TableHeader>
                                  );
                                })}
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {rows.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={5}>
                                    No daily attendance records found for the
                                    selected filters.
                                  </TableCell>
                                </TableRow>
                              ) : (
                                rows.map((row) => {
                                  const { key, ...rowProps } = getRowProps({
                                    row,
                                  });
                                  const statusVal = row.cells[4]
                                    ?.value as string;
                                  return (
                                    <TableRow key={key} {...rowProps}>
                                      <TableCell>{row.cells[0]?.value}</TableCell>
                                      <TableCell>
                                        <strong>{row.cells[1]?.value}</strong>
                                      </TableCell>
                                      <TableCell>{row.cells[2]?.value}</TableCell>
                                      <TableCell>{row.cells[3]?.value}</TableCell>
                                      <TableCell>
                                        <Tag
                                          type={
                                            statusVal === "Present"
                                              ? "green"
                                              : "red"
                                          }
                                          size="sm"
                                        >
                                          {statusVal}
                                        </Tag>
                                      </TableCell>
                                    </TableRow>
                                  );
                                })
                              )}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      )}
                    </DataTable>

                    <Pagination
                      page={historyPage}
                      pageSize={historyPageSize}
                      pageSizes={[10, 20, 50]}
                      totalItems={filteredHistory.length}
                      onChange={({ page, pageSize }) => {
                        setHistoryPage(page);
                        setHistoryPageSize(pageSize);
                      }}
                    />
                  </>
                )}
              </Stack>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Column>

      {/* Subject Daily Attendance Detail Modal */}
      <SubjectDetailModal
        open={selectedSubjectId !== null}
        onClose={() => setSelectedSubjectId(null)}
        detail={subjectDetail}
        isLoading={isDetailLoading}
        errorMessage={detailError}
        statusFilter={detailFilter}
        onStatusFilterChange={handleDetailFilterChange}
      />
    </Grid>
  );
}
