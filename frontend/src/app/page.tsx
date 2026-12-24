import Link from "next/link";
import { HomeSignIn } from "@/modules/notes/components/HomeSignIn";

const portals = [
  {
    title: "Teacher Portal",
    description: "Manage classes, attendance, assignments, and grades.",
    href: "/teacher",
  },
  {
    title: "Student Portal",
    description: "View timetable, assignments, attendance, and grades.",
    href: "/student",
  },
  {
    title: "Parent Portal",
    description: "Track student progress, attendance, and announcements.",
    href: "/parent",
  },
  {
    title: "Student Notes",
    description: "Upload, search, bookmark and download shared study materials.",
    href: "/notes",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-6 py-16">
      <div className="absolute top-6 right-6">
        <HomeSignIn />
      </div>
      <h1 className="text-4xl font-bold tracking-tight">Proxima Class ERP</h1>
      <p className="mt-3 text-neutral-600 dark:text-neutral-400">
        Select a portal to continue.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {portals.map((portal) => (
          <Link
            key={portal.href}
            href={portal.href}
            className="rounded-xl border border-neutral-200 p-6 transition hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600"
          >
            <h2 className="text-lg font-semibold">{portal.title}</h2>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
              {portal.description}
            </p>
          </Link>
        ))}
      </div>
    </main>
  );
}
