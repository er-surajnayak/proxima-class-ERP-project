"use client";

import { notFound, useParams } from "next/navigation";
import { StudentNoteViewer } from "./NoteViewer";

/**
 * Reads the segment synchronously so a malformed id throws `notFound()`
 * during the initial render — a real 404 — instead of after the shell has
 * already streamed with a 200.
 */
export function StudentNotePageClient() {
  const { id } = useParams<{ id: string }>();
  const noteId = Number(id);

  if (!Number.isInteger(noteId) || noteId <= 0) {
    notFound();
  }

  return <StudentNoteViewer noteId={noteId} />;
}
