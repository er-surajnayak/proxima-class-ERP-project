import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@carbon/styles/css/styles.min.css";
import "./student-carbon.scss";
import "./student-carbon.css";

export const metadata: Metadata = {
  title: "Student Portal | Proxima Class ERP",
  description:
    "IBM Carbon Student Login, Academic ERP Dashboard & Student Notification System for Proxima Class.",
};

export default function StudentLayout({ children }: { children: ReactNode }) {
  return <div className="student-carbon-root">{children}</div>;
}
