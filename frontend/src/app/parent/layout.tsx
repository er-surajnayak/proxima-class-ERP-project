import type { Metadata } from "next";
import "@carbon/styles/css/styles.css";
import "./carbon-parent.scss";

export const metadata: Metadata = {
  title: "Parent Attendance Portal | Proxima Class ERP",
  description:
    "Read-only subject-wise attendance portal for parents built with IBM Carbon.",
};

export default function ParentPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
