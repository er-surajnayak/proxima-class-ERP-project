"use client";
import { Button } from "@carbon/react";
import { Download } from "@carbon/icons-react";
import { MarksViewBody, ModuleShell, ModuleState, usePortalData, type MarksView } from "@/components/PortalModule";
import { downloadFile } from "@/lib/api";
export default function StudentMarksPage() {
  const { data, error, loading } = usePortalData<MarksView>("/students/marks", "student");
  return (
    <ModuleShell title="Marks & Results" subtitle="Only published results are shown. Download your report card as a PDF." backHref="/student" backLabel="Back to Student Portal">
      <ModuleState loading={loading} error={error} />
      {data && (
        <>
          <div>
            <Button renderIcon={Download} onClick={() => void downloadFile("/students/marks/report.pdf", "report-card.pdf", "student")}>
              Download report card (PDF)
            </Button>
          </div>
          <MarksViewBody view={data} />
        </>
      )}
    </ModuleShell>
  );
}
