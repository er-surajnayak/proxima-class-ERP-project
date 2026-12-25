"use client";

import MaterialsManager from "@/components/MaterialsManager";
import { ModuleShell } from "@/components/PortalModule";

export default function MaterialsPage() {
  return (
    <ModuleShell
      title="Notes & Study Material Manager"
      subtitle="Upload, edit, publish or hide study materials for your students."
      backHref="/teacher"
      backLabel="Back to Teacher Dashboard"
    >
      <MaterialsManager mode="teacher" embedded />
    </ModuleShell>
  );
}
