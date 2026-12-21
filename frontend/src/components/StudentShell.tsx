"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Header,
  HeaderName,
  HeaderNavigation,
  HeaderMenuItem,
  Theme,
  Content,
} from "@carbon/react";
import { LOGGED_IN_STUDENT_ID } from "@/lib/attendanceApi";

export default function StudentShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <Theme theme="g10">
      <div className="min-h-screen flex flex-col">
        <Header aria-label="Proxima Class ERP - Student Portal">
          <HeaderName as={Link} href="/student" prefix="Proxima">
            Student ERP
          </HeaderName>
          <HeaderNavigation aria-label="Student Navigation">
            <HeaderMenuItem as={Link} href="/student" isActive={pathname === "/student"}>
              Dashboard
            </HeaderMenuItem>
            <HeaderMenuItem
              as={Link}
              href="/student/attendance"
              isActive={pathname?.startsWith("/student/attendance")}
            >
              My Attendance
            </HeaderMenuItem>
          </HeaderNavigation>
          <div className="ml-auto pr-4 text-xs text-neutral-300 hidden sm:block">
            Student ID: {LOGGED_IN_STUDENT_ID}
          </div>
        </Header>
        <Content className="flex-1 pt-16 pb-12 px-4 md:px-8 max-w-7xl w-full mx-auto">
          {children}
        </Content>
      </div>
    </Theme>
  );
}
