"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Button,
  Column,
  DataTable,
  Grid,
  InlineLoading,
  InlineNotification,
  NumberInput,
  ProgressBar,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  TextInput,
  Tile,
} from "@carbon/react";
import { ChevronLeft, ChevronRight, Reset } from "@carbon/icons-react";
import StudentShell from "@/components/StudentShell";
import {
  AttendanceOverviewResponse,
  AttendanceStatus,
  CalendarDay,
  DayDetailResponse,
  fetchAttendanceOverview,
  fetchDayDetail,
  updateAttendanceSettings,
} from "@/lib/attendanceApi";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const STATUS_STYLE: Record<
  AttendanceStatus,
  { bg: string; border: string; text: string; short: string; tagType: "green" | "red" | "purple" | "cyan" | "gray" }
> = {
  present: {
    bg: "bg-emerald-50 hover:bg-emerald-100",
    border: "border-emerald-400",
    text: "text-emerald-900",
    short: "P",
    tagType: "green",
  },
  absent: {
    bg: "bg-red-50 hover:bg-red-100",
    border: "border-red-400",
    text: "text-red-900",
    short: "A",
    tagType: "red",
  },
  leave: {
    bg: "bg-amber-50 hover:bg-amber-100",
    border: "border-amber-400",
    text: "text-amber-900",
    short: "L",
    tagType: "purple",
  },
  holiday: {
    bg: "bg-sky-50 hover:bg-sky-100",
    border: "border-sky-400",
    text: "text-sky-900",
    short: "H",
    tagType: "cyan",
  },
  neutral: {
    bg: "bg-neutral-50 hover:bg-neutral-100",
    border: "border-neutral-200",
    text: "text-neutral-500",
    short: "—",
    tagType: "gray",
  },
};

function AttendancePageContent() {
  const searchParams = useSearchParams();
  const requestedStudentId = searchParams.get("student_id");

  const [month, setMonth] = useState<number>(12);
  const [year, setYear] = useState<number>(2026);
  const [subjectId, setSubjectId] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const [overview, setOverview] = useState<AttendanceOverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);
  const [dayDetail, setDayDetail] = useState<DayDetailResponse | null>(null);
  const [dayLoading, setDayLoading] = useState<boolean>(false);

  const [minPctInput, setMinPctInput] = useState<number>(75);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAttendanceOverview({
        month,
        year,
        subject_id: subjectId || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        student_id: requestedStudentId,
      });
      setOverview(data);
      setMinPctInput(data.summary.minimum_percentage);
    } catch (err) {
      setOverview(null);
      setError(err instanceof Error ? err.message : "Failed to load attendance");
    } finally {
      setLoading(false);
    }
  }, [month, year, subjectId, startDate, endDate, requestedStudentId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSelectDay = async (day: CalendarDay) => {
    setSelectedDay(day);
    setDayLoading(true);
    try {
      const detail = await fetchDayDetail(day.date);
      setDayDetail(detail);
    } catch {
      setDayDetail(null);
    } finally {
      setDayLoading(false);
    }
  };

  const handlePrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleCurrentMonth = () => {
    setMonth(12);
    setYear(2026);
  };

  const handleUpdateMinimum = async () => {
    setSavingSettings(true);
    try {
      await updateAttendanceSettings({ minimum_percentage: minPctInput });
      await loadOverview();
    } finally {
      setSavingSettings(false);
    }
  };

  const leadingEmptyDays = useMemo(() => {
    if (!overview?.calendar.length) return 0;
    const firstDate = new Date(`${overview.calendar[0].date}T00:00:00`);
    return firstDate.getDay();
  }, [overview]);

  const subjectRows = useMemo(() => {
    if (!overview) return [];
    return overview.subjects.map((s) => ({
      id: s.subject_id,
      subject: `${s.subject_code} — ${s.subject_name}`,
      attended: String(s.attended),
      held: String(s.held),
      percentage: s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "—",
      status: s.below_minimum ? "Below Minimum" : "On Track",
      below_minimum: s.below_minimum,
      classes_needed: s.below_minimum ? `${s.classes_needed} class(es)` : "0",
    }));
  }, [overview]);

  const tableHeaders = [
    { key: "subject", header: "Subject" },
    { key: "attended", header: "Attended" },
    { key: "held", header: "Held" },
    { key: "percentage", header: "Percentage" },
    { key: "status", header: "Status" },
    { key: "classes_needed", header: "Classes Needed" },
  ];

  return (
    <StudentShell>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">My Attendance</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Monthly calendar, subject-wise breakdown, and period-wise history.
          </p>
        </div>
        {overview?.summary.last_updated && (
          <div className="text-xs text-neutral-600">
            Last updated:{" "}
            <span className="font-medium">
              {new Date(overview.summary.last_updated).toLocaleString()}
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-6">
          <InlineNotification
            kind="error"
            title="Access Refused / Error"
            subtitle={error}
            lowContrast
            hideCloseButton
          />
        </div>
      )}

      {loading && (
        <div className="py-8">
          <InlineLoading description="Loading attendance records..." />
        </div>
      )}

      {!loading && overview && (
        <Grid narrow>
          {/* Overall Summary */}
          <Column lg={16} md={8} sm={4} className="mb-4">
            <Tile className="p-6 border border-neutral-200">
              {!overview.summary.has_records ? (
                <InlineNotification
                  kind="info"
                  title="No attendance recorded yet"
                  subtitle="There are no attendance records for the selected filters."
                  lowContrast
                  hideCloseButton
                />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-neutral-500">
                      Overall Attendance
                    </div>
                    <div className="flex items-baseline gap-3 mt-1">
                      <span className="text-4xl font-bold">
                        {overview.summary.overall_percentage?.toFixed(1)}%
                      </span>
                      <span className="text-sm text-neutral-600">
                        {overview.summary.total_attended} / {overview.summary.total_held} classes
                      </span>
                    </div>
                  </div>

                  <div>
                    <ProgressBar
                      label={`Minimum required: ${overview.summary.minimum_percentage.toFixed(1)}%`}
                      value={overview.summary.overall_percentage ?? 0}
                      max={100}
                      status={overview.summary.below_minimum ? "error" : "finished"}
                      helperText={
                        overview.summary.below_minimum
                          ? `Attend ${overview.summary.classes_needed} more consecutive class(es) to reach ${overview.summary.minimum_percentage.toFixed(1)}%.`
                          : "Meets minimum attendance requirement."
                      }
                    />
                  </div>

                  <div>
                    {overview.summary.below_minimum ? (
                      <InlineNotification
                        kind="warning"
                        title="Low Attendance Warning"
                        subtitle={`Below ${overview.summary.minimum_percentage.toFixed(1)}% minimum.`}
                        lowContrast
                        hideCloseButton
                      />
                    ) : (
                      <Tag type="green" size="md">
                        Attendance On Track
                      </Tag>
                    )}
                  </div>
                </div>
              )}
            </Tile>
          </Column>

          {/* Filters & Settings */}
          <Column lg={16} md={8} sm={4} className="mb-4">
            <Tile className="p-4 border border-neutral-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                <Select
                  id="subject-filter"
                  labelText="Subject"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                >
                  <SelectItem value="" text="All Subjects" />
                  {overview.available_subjects.map((sub) => (
                    <SelectItem
                      key={sub.subject_id}
                      value={sub.subject_id}
                      text={`${sub.subject_code} — ${sub.subject_name}`}
                    />
                  ))}
                </Select>

                <TextInput
                  id="start-date"
                  type="date"
                  labelText="Start Date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />

                <TextInput
                  id="end-date"
                  type="date"
                  labelText="End Date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />

                <NumberInput
                  id="min-pct-setting"
                  label="Minimum % (Admin Setting)"
                  min={0}
                  max={100}
                  step={1}
                  value={minPctInput}
                  onChange={(_, { value }) => {
                    if (typeof value === "number") setMinPctInput(value);
                  }}
                />

                <div className="flex gap-2">
                  <Button
                    kind="secondary"
                    size="md"
                    onClick={handleUpdateMinimum}
                    disabled={savingSettings}
                  >
                    {savingSettings ? "Saving..." : "Apply Min %"}
                  </Button>
                  <Button
                    kind="ghost"
                    size="md"
                    renderIcon={Reset}
                    onClick={() => {
                      setSubjectId("");
                      setStartDate("");
                      setEndDate("");
                    }}
                  >
                    Clear
                  </Button>
                </div>
              </div>
            </Tile>
          </Column>

          {/* Monthly Calendar */}
          <Column lg={10} md={8} sm={4} className="mb-4">
            <Tile className="p-6 border border-neutral-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="text-lg font-semibold">
                  {MONTH_NAMES[month - 1]} {year}
                </h2>
                <div className="flex items-center gap-2">
                  <Button
                    kind="ghost"
                    size="sm"
                    hasIconOnly
                    renderIcon={ChevronLeft}
                    iconDescription="Previous month"
                    onClick={handlePrevMonth}
                  />
                  <Button kind="tertiary" size="sm" onClick={handleCurrentMonth}>
                    Current Month
                  </Button>
                  <Button
                    kind="ghost"
                    size="sm"
                    hasIconOnly
                    renderIcon={ChevronRight}
                    iconDescription="Next month"
                    onClick={handleNextMonth}
                  />
                </div>
              </div>

              {/* Legend (ATT-07, ATT-NF5) */}
              <div className="flex flex-wrap gap-2 mb-4 text-xs">
                <Tag type="green" size="sm">P = Present</Tag>
                <Tag type="red" size="sm">A = Absent</Tag>
                <Tag type="purple" size="sm">L = Leave</Tag>
                <Tag type="cyan" size="sm">H = Holiday</Tag>
                <Tag type="gray" size="sm">— = No Record</Tag>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-neutral-500 mb-1">
                {WEEKDAYS.map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: leadingEmptyDays }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="h-16" />
                ))}
                {overview.calendar.map((day) => {
                  const st = STATUS_STYLE[day.status];
                  const dayNum = Number(day.date.split("-")[2]);
                  const isSelected = selectedDay?.date === day.date;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => handleSelectDay(day)}
                      className={`h-16 p-1.5 rounded border text-left flex flex-col justify-between transition ${st.bg} ${st.border} ${st.text} ${
                        isSelected ? "ring-2 ring-blue-600" : ""
                      }`}
                    >
                      <span className="text-xs font-semibold">{dayNum}</span>
                      <span className="text-[11px] font-bold self-end">{st.short}</span>
                    </button>
                  );
                })}
              </div>
            </Tile>
          </Column>

          {/* Day Detail Panel (ATT-08) */}
          <Column lg={6} md={8} sm={4} className="mb-4">
            <Tile className="p-6 border border-neutral-200 h-full">
              <h2 className="text-lg font-semibold mb-3">Day Detail</h2>
              {!selectedDay && (
                <p className="text-sm text-neutral-600">
                  Select a day on the calendar to view period-wise attendance.
                </p>
              )}
              {selectedDay && dayLoading && (
                <InlineLoading description="Loading day detail..." />
              )}
              {selectedDay && !dayLoading && dayDetail && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{dayDetail.date}</span>
                    <Tag type={STATUS_STYLE[dayDetail.status].tagType} size="sm">
                      {dayDetail.holiday_name || dayDetail.status.toUpperCase()}
                    </Tag>
                  </div>

                  {dayDetail.periods.length === 0 ? (
                    <p className="text-sm text-neutral-600">
                      {dayDetail.status === "holiday"
                        ? `Holiday: ${dayDetail.holiday_name}`
                        : "No classes recorded for this day."}
                    </p>
                  ) : (
                    <div className="divide-y divide-neutral-200">
                      {dayDetail.periods.map((p) => (
                        <div key={p.period} className="py-2 flex items-center justify-between">
                          <div>
                            <div className="text-sm font-medium">
                              Period {p.period}: {p.subject_code}
                            </div>
                            <div className="text-xs text-neutral-500">{p.subject_name}</div>
                          </div>
                          <Tag type={STATUS_STYLE[p.status].tagType} size="sm">
                            {p.status.toUpperCase()}
                          </Tag>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Tile>
          </Column>

          {/* Subject-wise Table (ATT-11, ATT-12, ATT-13, ATT-16) */}
          <Column lg={16} md={8} sm={4}>
            <Tile className="p-6 border border-neutral-200 overflow-x-auto">
              <h2 className="text-lg font-semibold mb-4">Subject-wise Attendance</h2>
              <DataTable rows={subjectRows} headers={tableHeaders}>
                {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                  <Table {...getTableProps()} size="md">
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
                      {rows.map((row) => {
                        const raw = subjectRows.find((r) => r.id === row.id);
                        return (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map((cell) => {
                              if (cell.info.header === "status") {
                                return (
                                  <TableCell key={cell.id}>
                                    <Tag type={raw?.below_minimum ? "red" : "green"} size="sm">
                                      {cell.value}
                                    </Tag>
                                  </TableCell>
                                );
                              }
                              return <TableCell key={cell.id}>{cell.value}</TableCell>;
                            })}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </DataTable>
            </Tile>
          </Column>
        </Grid>
      )}
    </StudentShell>
  );
}

export default function StudentAttendancePage() {
  return (
    <Suspense fallback={<div className="p-8">Loading...</div>}>
      <AttendancePageContent />
    </Suspense>
  );
}
