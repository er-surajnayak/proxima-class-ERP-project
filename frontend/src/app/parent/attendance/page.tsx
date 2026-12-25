"use client";
import { useEffect, useState } from "react";
import { Select, SelectItem, Stack } from "@carbon/react";
import { AttendanceViewBody, ModuleShell, ModuleState, usePortalData, type AttendanceView } from "@/components/PortalModule";
import { apiJson, getToken } from "@/lib/api";

interface ParentProfile { students: { id: string; name: string; grade: string; section: string }[] }

export default function ParentAttendancePage() {
  const [wards, setWards] = useState<ParentProfile["students"]>([]);
  const [wardId, setWardId] = useState("");
  const [profileError, setProfileError] = useState<string | null>(null);
  useEffect(() => {
    if (!getToken("parent")) { queueMicrotask(() => setProfileError("Please sign in first, then open this module from your portal.")); return; }
    apiJson<ParentProfile>("/parents/me", "parent")
      .then((p) => { setWards(p.students); if (p.students[0]) setWardId(p.students[0].id); })
      .catch((e: unknown) => setProfileError(e instanceof Error ? e.message : "Could not load your profile."));
  }, []);
  const { data, error, loading } = usePortalData<AttendanceView>(wardId ? `/parents/wards/${wardId}/attendance` : "/parents/me", "parent", [wardId]);
  const view = wardId && data && "summary" in data || wardId && data && "subjects" in data ? (data as AttendanceView) : null;
  return (
    <ModuleShell title="Ward Attendance" subtitle="SUBWard Attendance" backHref="/parent" backLabel="Back to Parent Portal">
      <ModuleState loading={!wardId && !profileError} error={profileError} empty={wards.length === 0 && !profileError && !!wardId === false && false} />
      {wards.length > 1 && (
        <Select id="ward" labelText="Student" value={wardId} onChange={(e) => setWardId(e.target.value)}>
          {wards.map((w) => <SelectItem key={w.id} value={w.id} text={`${w.name} (${w.grade} ${w.section})`} />)}
        </Select>
      )}
      {wardId && <ModuleState loading={loading} error={error} />}
      {view && <Stack gap={4}><AttendanceViewBody view={view} /></Stack>}
    </ModuleShell>
  );
}
