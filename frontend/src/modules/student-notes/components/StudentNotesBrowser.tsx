"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ActionableNotification,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  Dropdown,
  InlineNotification,
  Search,
  SkeletonText,
  Tag,
  Tile,
} from "@carbon/react";
import {
  Document,
  Download,
  Notebook,
  UserAvatar,
} from "@carbon/icons-react";
import { fetchAvailableSubjects, fetchAuthorizedNotes, formatFileSize, formatDate, getDownloadUrl } from "../api";
import { useStudentAuth } from "../auth";
import type { StudentNote } from "../types";
import { SignInModal } from "./SignInModal";
import { StudentNotesHeader } from "./StudentNotesHeader";

const SUBJECT_TAG_KIND: Record<string, "cyan" | "teal" | "purple" | "green" | "gray"> = {
  "Data Structures & Algorithms": "cyan",
  "Database Management Systems": "purple",
  "Operating Systems": "teal",
};

function subjectKind(subject: string): "cyan" | "teal" | "purple" | "green" | "gray" {
  return SUBJECT_TAG_KIND[subject] ?? "gray";
}

export function StudentNotesBrowser() {
  const auth = useStudentAuth();

  const [notes, setNotes] = useState<StudentNote[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("All");
  const [signInDismissed, setSignInDismissed] = useState(false);

  const token = auth?.token ?? null;
  // The dialog opens itself whenever there is no session, unless the student
  // explicitly dismissed it. Signing out re-opens it.
  const signInOpen = !token && !signInDismissed;

  // Debounce keystrokes before they hit the API.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Load only the notes approved for this student's class/course.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Yield once so no state update runs synchronously inside this effect.
      await Promise.resolve();
      if (cancelled) return;

      if (!token) {
        setNotes([]);
        setSubjects([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [noteRows, subjectRows] = await Promise.all([
          fetchAuthorizedNotes(token, { search, subject }),
          fetchAvailableSubjects(token),
        ]);
        if (cancelled) return;
        setNotes(noteRows);
        setSubjects(subjectRows);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load notes.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, search, subject]);

  const user = auth?.user;
  const classLabel = user?.semester
    ? `${user.department} · Semester ${user.semester}`
    : user?.department;

  return (
    <div className="min-h-screen bg-[#f4f4f4]">
      <StudentNotesHeader
        onSignInClick={() => setSignInDismissed(false)}
        onSignOutClick={() => setSignInDismissed(false)}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <Breadcrumb>
          <BreadcrumbItem href="/">Home</BreadcrumbItem>
          <BreadcrumbItem href="/student">Student Portal</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Notes</BreadcrumbItem>
        </Breadcrumb>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">Notes</h1>
          <Tag type="gray" size="sm">
            Read-only
          </Tag>
        </div>
        <p className="mt-1 text-sm text-[#525252]">
          Academic notes shared by faculty for your class. You can read and download them — notes
          cannot be created, edited or deleted from here.
        </p>

        {user && (
          <div className="mt-4">
            <Tile className="!p-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <span className="flex items-center gap-2">
                  <UserAvatar size={18} className="text-[#0f62fe]" />
                  <strong>{user.name}</strong>
                </span>
                <span className="text-[#525252]">Class / course: {classLabel}</span>
                <span className="text-[#525252]">
                  {notes.length} note{notes.length === 1 ? "" : "s"} available
                </span>
              </div>
            </Tile>
          </div>
        )}

        {/* ── Filters ──────────────────────────────────────── */}
        <div className="mt-6 flex flex-col gap-4 md:flex-row md:items-end">
          <Search
            labelText="Search notes"
            placeholder="Search by topic, subject or uploader"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="md:w-96"
            size="lg"
          />
          <Dropdown
            id="student-notes-subject"
            titleText="Subject"
            label="All subjects"
            items={["All", ...subjects]}
            selectedItem={subject}
            onChange={(event) => setSubject(event.selectedItem as string)}
            className="md:w-80"
          />
        </div>

        {/* ── States ───────────────────────────────────────── */}
        {error && (
          <div className="mt-6">
            <InlineNotification
              kind="error"
              title="Could not load notes"
              subtitle={error}
              hideCloseButton
              lowContrast
            />
          </div>
        )}

        {!token && !error && (
          <div className="mt-6">
            <ActionableNotification
              kind="info"
              title="Sign in required"
              subtitle="Use your student account to see the notes approved for your class."
              lowContrast
              hideCloseButton
              actionButtonLabel="Sign in"
              onActionButtonClick={() => setSignInDismissed(false)}
            />
          </div>
        )}

        {token && loading && (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-live="polite">
            {[0, 1, 2].map((index) => (
              <Tile key={index} className="!p-4">
                <SkeletonText paragraph lineCount={4} />
              </Tile>
            ))}
          </div>
        )}

        {token && !loading && !error && notes.length === 0 && (
          <div className="mt-6">
            <Tile className="!p-8 text-center">
              <Notebook size={32} className="mx-auto text-[#0f62fe]" />
              <h2 className="mt-3 text-lg font-semibold">No notes found</h2>
              <p className="mt-1 text-sm text-[#525252]">
                {search || subject !== "All"
                  ? "Try a different search term or clear the subject filter."
                  : "No notes have been approved for your class yet."}
              </p>
              {(search || subject !== "All") && (
                <Button
                  kind="tertiary"
                  size="sm"
                  className="mt-4"
                  onClick={() => {
                    setSearchInput("");
                    setSearch("");
                    setSubject("All");
                  }}
                >
                  Clear filters
                </Button>
              )}
            </Tile>
          </div>
        )}

        {/* ── Notes list ───────────────────────────────────── */}
        {token && !loading && notes.length > 0 && (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {notes.map((note) => (
              <Tile key={note.id} className="flex h-full flex-col !p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Tag type={subjectKind(note.subject)} size="sm">
                    {note.subject}
                  </Tag>
                  <Tag type="gray" size="sm">
                    Sem {note.semester}
                  </Tag>
                </div>

                <h2 className="mt-3 text-base font-semibold leading-snug">{note.topic_name}</h2>
                <p className="mt-2 line-clamp-3 flex-1 text-sm text-[#525252]">
                  {note.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#525252]">
                  <span className="flex items-center gap-1">
                    <Document size={14} />
                    {note.file_ext.replace(".", "").toUpperCase()} · {formatFileSize(note.file_size)}
                  </span>
                  <span>{formatDate(note.upload_date)}</span>
                </div>
                <div className="mt-1 text-xs text-[#525252]">Uploaded by {note.uploader_name}</div>

                <div className="mt-4 flex gap-2">
                  <Link
                    href={`/student/notes/${note.id}`}
                    className="cds--btn cds--btn--primary cds--btn--sm"
                  >
                    Read note
                  </Link>
                  <a
                    href={getDownloadUrl(note.id, token)}
                    className="cds--btn cds--btn--tertiary cds--btn--sm"
                    download
                  >
                    <span className="cds--btn__icon">
                      <Download size={16} />
                    </span>
                    Download
                  </a>
                </div>
              </Tile>
            ))}
          </div>
        )}
      </main>

      <SignInModal open={signInOpen} onClose={() => setSignInDismissed(true)} />
    </div>
  );
}
