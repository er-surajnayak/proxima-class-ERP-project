"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Button,
  Column,
  Grid,
  InlineLoading,
  InlineNotification,
  ProgressBar,
  Tag,
  Tile,
} from "@carbon/react";
import { ArrowRight, Calendar, WarningAlt } from "@carbon/icons-react";
import StudentShell from "@/components/StudentShell";
import { AttendanceSummary, fetchAttendanceSummary } from "@/lib/attendanceApi";

export default function StudentPortalPage() {
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAttendanceSummary()
      .then(setSummary)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load attendance summary"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <StudentShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight">Student Dashboard</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Overview of your attendance, timetable, assignments, and grades.
        </p>
      </div>

      <Grid narrow>
        <Column lg={8} md={8} sm={4} className="mb-4">
          <Tile className="p-6 h-full flex flex-col justify-between border border-neutral-200">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Calendar size={20} />
                  <h2 className="text-lg font-semibold">Attendance Summary</h2>
                </div>
                {summary?.has_records && (
                  <Tag type={summary.below_minimum ? "red" : "green"} size="sm">
                    {summary.below_minimum ? "Below Minimum" : "On Track"}
                  </Tag>
                )}
              </div>

              {loading && <InlineLoading description="Loading attendance summary..." />}

              {error && (
                <InlineNotification
                  kind="error"
                  title="Error"
                  subtitle={error}
                  lowContrast
                  hideCloseButton
                />
              )}

              {!loading && !error && summary && !summary.has_records && (
                <InlineNotification
                  kind="info"
                  title="No attendance recorded yet"
                  subtitle="Your attendance will appear here once teachers begin marking classes."
                  lowContrast
                  hideCloseButton
                />
              )}

              {!loading && !error && summary && summary.has_records && (
                <div className="space-y-4">
                  <div className="flex items-baseline gap-3">
                    <span className="text-4xl font-bold">
                      {summary.overall_percentage?.toFixed(1)}%
                    </span>
                    <span className="text-sm text-neutral-600">
                      {summary.total_attended} / {summary.total_held} classes attended
                    </span>
                  </div>

                  <ProgressBar
                    label={`Minimum required: ${summary.minimum_percentage.toFixed(1)}%`}
                    value={summary.overall_percentage ?? 0}
                    max={100}
                    status={summary.below_minimum ? "error" : "finished"}
                    helperText={
                      summary.below_minimum
                        ? `Attend ${summary.classes_needed} more consecutive class(es) to reach ${summary.minimum_percentage.toFixed(1)}%.`
                        : "You meet the minimum attendance requirement."
                    }
                  />

                  {summary.below_minimum && (
                    <InlineNotification
                      kind="warning"
                      title="Low Attendance Warning"
                      subtitle={`Your overall attendance (${summary.overall_percentage?.toFixed(1)}%) is below the required ${summary.minimum_percentage.toFixed(1)}%.`}
                      lowContrast
                      hideCloseButton
                    />
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-neutral-200 flex justify-end">
              <Button as={Link} href="/student/attendance" renderIcon={ArrowRight} size="md">
                My Attendance
              </Button>
            </div>
          </Tile>
        </Column>

        <Column lg={8} md={8} sm={4} className="mb-4">
          <Tile className="p-6 h-full border border-neutral-200">
            <h2 className="text-lg font-semibold mb-4">Quick Links</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button as={Link} href="/student/attendance" kind="tertiary" renderIcon={Calendar}>
                My Attendance
              </Button>
              <Button kind="ghost" disabled>
                Timetable (Coming Soon)
              </Button>
              <Button kind="ghost" disabled>
                Marks &amp; Grades (Coming Soon)
              </Button>
              <Button kind="ghost" disabled renderIcon={WarningAlt}>
                Notifications (Coming Soon)
              </Button>
            </div>
          </Tile>
        </Column>
      </Grid>
    </StudentShell>
  );
}
