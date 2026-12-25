"use client";
import { AttendanceViewBody, ModuleShell, ModuleState, usePortalData, type AttendanceView } from "@/components/PortalModule";
export default function StudentAttendancePage() {
  const { data, error, loading } = usePortalData<AttendanceView>("/students/attendance", "student");
  return (
    <ModuleShell title="My Attendance" subtitle="Your attendance as recorded by your teachers, against the school requirement." backHref="/student" backLabel="Back to Student Portal">
      <ModuleState loading={loading} error={error} />
      {data && <AttendanceViewBody view={data} />}
    </ModuleShell>
  );
}
