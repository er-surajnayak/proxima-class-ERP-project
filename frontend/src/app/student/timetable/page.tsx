"use client";
import { useMemo, useState } from "react";
import { Button, Stack } from "@carbon/react";
import { Download } from "@carbon/icons-react";
import { ModuleShell, ModuleState, SimpleTable, usePortalData } from "@/components/PortalModule";

interface Slot { id: string; day: string; start_time: string; end_time: string; course_code: string; course_name: string; faculty: string; room: string; session_type: string; status: string }
interface TimetableView { source: string; slots: Slot[] }
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function StudentTimetablePage() {
  const { data, error, loading } = usePortalData<TimetableView>("/students/timetable", "student");
  const [day, setDay] = useState<string>("All");
  const slots = useMemo(() => (data?.slots || []).filter((s) => day === "All" || s.day === day), [data, day]);
  function exportCsv() {
    const rows = [["Day", "Start", "End", "Course", "Faculty", "Room", "Type"], ...slots.map((s) => [s.day, s.start_time, s.end_time, `${s.course_code} ${s.course_name}`.trim(), s.faculty, s.room, s.session_type])];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "timetable.csv"; a.click(); URL.revokeObjectURL(url);
  }
  return (
    <ModuleShell title="My Timetable" subtitle="Your weekly class schedule. Filter by day or export it as CSV." backHref="/student" backLabel="Back to Student Portal">
      <ModuleState loading={loading} error={error} empty={!!data && data.slots.length === 0} emptyText="No timetable has been published for your class yet." />
      {data && data.slots.length > 0 && (
        <Stack gap={4}>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {["All", ...DAYS].map((d) => (
              <Button key={d} size="sm" kind={day === d ? "primary" : "tertiary"} onClick={() => setDay(d)}>{d}</Button>
            ))}
            <Button size="sm" kind="secondary" renderIcon={Download} onClick={exportCsv}>Export CSV</Button>
            <Button size="sm" kind="ghost" onClick={() => window.print()}>Print</Button>
          </div>
          <SimpleTable headers={["Day", "Time", "Course", "Faculty", "Room", "Type"]} rows={slots.map((s) => [s.day, `${s.start_time} – ${s.end_time}`, `${s.course_code} ${s.course_name}`.trim(), s.faculty, s.room, s.session_type])} />
        </Stack>
      )}
    </ModuleShell>
  );
}
