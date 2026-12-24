import Link from "next/link";

export default function StudentPortalPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Student Portal</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        View timetable, assignments, attendance, and grades.
      </p>
      <div className="mt-6">
        <Link
          href="/student/timetable"
          className="inline-block rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Open Student Timetable
        </Link>
      </div>
    </main>
  );
}
