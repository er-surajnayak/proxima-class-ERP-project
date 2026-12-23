import Link from "next/link";
import "@carbon/styles/css/styles.css";
import { Breadcrumb, BreadcrumbItem, Tag, Tile } from "@carbon/react";
import { Calendar, Document, Education, Notebook, Time } from "@carbon/icons-react";

interface DashboardOption {
  title: string;
  description: string;
  href?: string;
  icon: typeof Notebook;
}

const options: DashboardOption[] = [
  {
    title: "Notes",
    description: "Read academic notes uploaded by faculty for your class.",
    href: "/student/notes",
    icon: Notebook,
  },
  {
    title: "Timetable",
    description: "View your class schedule for the week.",
    icon: Calendar,
  },
  {
    title: "Assignments",
    description: "Track pending and submitted assignments.",
    icon: Document,
  },
  {
    title: "Attendance",
    description: "Check subject-wise attendance records.",
    icon: Time,
  },
  {
    title: "Grades",
    description: "Review marks and continuous assessment results.",
    icon: Education,
  },
];

export default function StudentPortalPage() {
  return (
    <div className="min-h-screen bg-[#f4f4f4]">
      <header className="flex h-12 items-center bg-[#161616] px-4 text-white">
        <span className="text-base font-semibold">Proxima Class ERP</span>
        <span className="ml-3 hidden text-xs text-[#c6c6c6] sm:inline">Student Dashboard</span>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <Breadcrumb>
          <BreadcrumbItem href="/">Home</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Student Portal</BreadcrumbItem>
        </Breadcrumb>

        <h1 className="mt-4 text-3xl font-semibold tracking-tight">Student Portal</h1>
        <p className="mt-2 text-neutral-600 dark:text-neutral-400">
          View timetable, assignments, attendance, and grades.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {options.map((option) => {
            const Icon = option.icon;
            const body = (
              <>
                <div className="flex items-center justify-between">
                  <Icon size={24} className="text-[#0f62fe]" />
                  {!option.href && (
                    <Tag type="gray" size="sm">
                      Coming soon
                    </Tag>
                  )}
                </div>
                <h2 className="mt-4 text-lg font-semibold">{option.title}</h2>
                <p className="mt-2 text-sm text-[#525252]">{option.description}</p>
              </>
            );

            return option.href ? (
              <Link
                key={option.title}
                href={option.href}
                className="cds--tile cds--tile--clickable block h-full !p-5 transition hover:bg-[#e5e5e5]"
              >
                {body}
              </Link>
            ) : (
              <Tile key={option.title} className="h-full !p-5 opacity-70">
                {body}
              </Tile>
            );
          })}
        </div>
      </main>
    </div>
  );
}
