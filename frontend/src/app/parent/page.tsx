import Link from "next/link";

export default function ParentPortalPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Parent Portal</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        Track student progress, attendance, announcements, and fees.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link
          href="/parent/chatbox"
          className="rounded-xl border border-neutral-200 p-6 transition hover:border-blue-600 dark:border-neutral-800 dark:hover:border-blue-500"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Teacher Chatbox</h2>
            <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-200">
              P-Chatbox
            </span>
          </div>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            Direct messaging with class and subject teachers using IBM Carbon UI.
          </p>
        </Link>
      </div>
    </main>
  );
}
