"use client";
import MaterialsManager from "@/components/MaterialsManager";
import { ModuleShell } from "@/components/PortalModule";
export default function StudentMaterialsPage() {
  return (
    <ModuleShell title="Study Materials" subtitle="Notes and resources published by your teachers. Read-only." backHref="/student" backLabel="Back to Student Portal">
      <MaterialsManager mode="student" embedded />
    </ModuleShell>
  );
}
