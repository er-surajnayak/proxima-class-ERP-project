import "@carbon/styles/css/styles.css";
import { StudentNotePageClient } from "@/modules/student-notes/components/StudentNotePageClient";

/**
 * The note id only exists at runtime, so this segment renders per-request
 * (blocking) instead of being prerendered. `instant` is a route segment
 * config, which Next only accepts from a Server Component module — hence the
 * split between this file and `StudentNotePageClient`.
 */
export const instant = false;

export default function StudentNotePage() {
  return <StudentNotePageClient />;
}
