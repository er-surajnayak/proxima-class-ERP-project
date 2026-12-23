"use client";

import { useStudentAuth } from "@/modules/student-notes/auth";
import { StudentNotesBrowser } from "@/modules/student-notes/components/StudentNotesBrowser";
import { CarbonNotesPortal } from "./CarbonNotesPortal";

/**
 * The single Notes section for the ERP, shared by `/notes` and
 * `/student/notes`:
 *
 *  - students / guests get the read-only, class-scoped browser (no
 *    create, edit, delete or upload actions are rendered),
 *  - faculty / administrators get the full management portal
 *    (upload, edit, delete, approve/reject, reports).
 *
 * Both views read the same session, so signing in as admin swaps the
 * view in place.
 */
export function MergedNotes() {
  const auth = useStudentAuth();

  if (auth?.user?.role === "admin") {
    return <CarbonNotesPortal />;
  }

  return <StudentNotesBrowser />;
}
