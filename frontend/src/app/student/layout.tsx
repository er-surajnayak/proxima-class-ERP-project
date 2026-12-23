import "@carbon/styles/css/styles.min.css";
import "./student-carbon.css";

import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Student Notification System | Proxima Class ERP",
  description:
    "IBM Carbon Student Notification System for assignments, attendance (<75% alerts), examinations, and college events.",
};

export default function StudentLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
