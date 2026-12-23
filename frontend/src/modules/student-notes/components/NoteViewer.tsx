"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ActionableNotification,
  Breadcrumb,
  BreadcrumbItem,
  InlineNotification,
  SkeletonText,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tag,
  Tile,
} from "@carbon/react";
import { ArrowLeft, Document, Download, View } from "@carbon/icons-react";
import {
  fetchAuthorizedNote,
  formatFileSize,
  formatDate,
  getDownloadUrl,
  getViewUrl,
  PREVIEWABLE_EXTENSIONS,
} from "../api";
import { useStudentAuth } from "../auth";
import type { StudentNote } from "../types";
import { SignInModal } from "./SignInModal";
import { StudentNotesHeader } from "./StudentNotesHeader";

const SUBJECT_TAG_KIND: Record<string, "cyan" | "teal" | "purple" | "green" | "gray"> = {
  "Data Structures & Algorithms": "cyan",
  "Database Management Systems": "purple",
  "Operating Systems": "teal",
};

interface StudentNoteViewerProps {
  noteId: number;
}

export function StudentNoteViewer({ noteId }: StudentNoteViewerProps) {
  const auth = useStudentAuth();
  const token = auth?.token ?? null;

  const [note, setNote] = useState<StudentNote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signInDismissed, setSignInDismissed] = useState(false);

  // Opens itself whenever there is no session, unless dismissed by the user.
  const signInOpen = !token && !signInDismissed;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Yield once so no state update runs synchronously inside this effect.
      await Promise.resolve();
      if (cancelled) return;

      if (!token) {
        setNote(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const data = await fetchAuthorizedNote(token, noteId);
        if (cancelled) return;
        setNote(data);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setNote(null);
        setError(err instanceof Error ? err.message : "Failed to load this note.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, noteId]);

  const backHref = "/student/notes";
  const notFound = Boolean(error && /not found/i.test(error));
  const previewable = note ? PREVIEWABLE_EXTENSIONS.has(note.file_ext.toLowerCase()) : false;

  return (
    <div className="min-h-screen bg-[#f4f4f4]">
      <StudentNotesHeader
        onSignInClick={() => setSignInDismissed(false)}
        onSignOutClick={() => setSignInDismissed(false)}
      />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <Breadcrumb>
          <BreadcrumbItem href="/">Home</BreadcrumbItem>
          <BreadcrumbItem href="/student">Student Portal</BreadcrumbItem>
          <BreadcrumbItem href={backHref}>Notes</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>{note?.topic_name ?? "Note"}</BreadcrumbItem>
        </Breadcrumb>

        <Link
          href={backHref}
          className="cds--btn cds--btn--tertiary cds--btn--sm mt-4 inline-flex"
        >
          <span className="cds--btn__icon">
            <ArrowLeft size={16} />
          </span>
          Back to notes
        </Link>

        {loading && (
          <Tile className="mt-4 !p-6" aria-live="polite">
            <SkeletonText paragraph lineCount={6} />
          </Tile>
        )}

        {!loading && !token && (
          <div className="mt-4">
            <ActionableNotification
              kind="info"
              title="Sign in required"
              subtitle="Use your student account to read notes approved for your class."
              lowContrast
              hideCloseButton
              actionButtonLabel="Sign in"
              onActionButtonClick={() => setSignInDismissed(false)}
            />
          </div>
        )}

        {!loading && token && error && (
          <div className="mt-4">
            <InlineNotification
              kind={notFound ? "warning" : "error"}
              title={notFound ? "Note unavailable" : "Could not load this note"}
              subtitle={
                notFound
                  ? "This note does not exist, is not approved yet, or is not shared with your class."
                  : error
              }
              lowContrast
              hideCloseButton
            />
          </div>
        )}

        {!loading && token && note && (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Tag type={SUBJECT_TAG_KIND[note.subject] ?? "gray"}>{note.subject}</Tag>
              <Tag type="gray">Semester {note.semester}</Tag>
              <Tag type="gray">{note.department}</Tag>
            </div>

            <h1 className="mt-3 text-3xl font-semibold tracking-tight">{note.topic_name}</h1>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={getDownloadUrl(note.id, token)}
                className="cds--btn cds--btn--primary"
                download
              >
                <span className="cds--btn__icon">
                  <Download size={16} />
                </span>
                Download file
              </a>
              {previewable && (
                <a
                  href={getViewUrl(note.id, token)}
                  target="_blank"
                  rel="noreferrer"
                  className="cds--btn cds--btn--tertiary"
                >
                  <span className="cds--btn__icon">
                    <View size={16} />
                  </span>
                  Open in new tab
                </a>
              )}
            </div>

            <div className="mt-6">
              <Tabs>
              <TabList aria-label="Note content">
                <Tab>Read</Tab>
                <Tab disabled={!previewable}>Open file</Tab>
              </TabList>
              <TabPanels>
                <TabPanel>
                  <Tile className="!p-6">
                    <h2 className="text-lg font-semibold">About this note</h2>
                    <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#393939]">
                      {note.description}
                    </p>

                    <dl className="mt-6 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
                      <div className="flex justify-between gap-4 border-b border-[#e0e0e0] pb-2">
                        <dt className="text-[#525252]">Subject</dt>
                        <dd className="font-medium">{note.subject}</dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#e0e0e0] pb-2">
                        <dt className="text-[#525252]">Semester</dt>
                        <dd className="font-medium">{note.semester}</dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#e0e0e0] pb-2">
                        <dt className="text-[#525252]">Class / course</dt>
                        <dd className="font-medium">{note.department}</dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#e0e0e0] pb-2">
                        <dt className="text-[#525252]">Uploaded by</dt>
                        <dd className="font-medium">{note.uploader_name}</dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#e0e0e0] pb-2">
                        <dt className="text-[#525252]">Uploaded on</dt>
                        <dd className="font-medium">{formatDate(note.upload_date)}</dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#e0e0e0] pb-2">
                        <dt className="text-[#525252]">File</dt>
                        <dd className="flex items-center gap-1 font-medium">
                          <Document size={14} />
                          {note.file_name} ({formatFileSize(note.file_size)})
                        </dd>
                      </div>
                    </dl>

                    <p className="mt-6 text-xs text-[#8d8d8d]">
                      This section is read-only. Notes are uploaded and managed by faculty or
                      authorized administrators.
                    </p>
                  </Tile>
                </TabPanel>

                <TabPanel>
                  <Tile className="!p-4">
                    {previewable ? (
                      <>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[#393939]">{note.file_name}</span>
                          <span className="text-xs text-[#525252]">
                            {formatFileSize(note.file_size)} · PDF
                          </span>
                        </div>
                        <iframe
                          src={getViewUrl(note.id, token)}
                          title={`Preview of ${note.file_name}`}
                          className="h-[70vh] w-full border border-[#e0e0e0] bg-white"
                        />
                      </>
                    ) : (
                      <div className="py-10 text-center">
                        <Document size={32} className="mx-auto text-[#0f62fe]" />
                        <h2 className="mt-3 text-lg font-semibold">Preview not available</h2>
                        <p className="mx-auto mt-2 max-w-md text-sm text-[#525252]">
                          {note.file_ext.replace(".", "").toUpperCase()} files cannot be displayed
                          in the browser. Download the file to open it.
                        </p>
                        <a
                          href={getDownloadUrl(note.id, token)}
                          className="cds--btn cds--btn--primary mt-4 inline-flex"
                          download
                        >
                          <span className="cds--btn__icon">
                            <Download size={16} />
                          </span>
                          Download {note.file_name}
                        </a>
                      </div>
                    )}
                  </Tile>
                </TabPanel>
              </TabPanels>
              </Tabs>
            </div>
          </>
        )}
      </main>

      <SignInModal open={signInOpen} onClose={() => setSignInDismissed(true)} />
    </div>
  );
}
