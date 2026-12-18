"use client";

import React from "react";
import { InlineNotification, Tag } from "@carbon/react";
import { Locked, View } from "@carbon/icons-react";

interface ReadOnlyAccessBannerProps {
  studentName: string;
  classNameLabel: string;
}

export function ReadOnlyAccessBanner({
  studentName,
  classNameLabel,
}: ReadOnlyAccessBannerProps) {
  return (
    <div style={{ marginBottom: "1.25rem" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.5rem",
          marginBottom: "0.75rem",
        }}
      >
        <Tag type="purple" renderIcon={View}>
          View-Only Portal
        </Tag>
        <Tag type="cool-gray" renderIcon={Locked}>
          Mutations Disabled (GET Only)
        </Tag>
        <Tag type="blue">
          Viewing: {studentName} · {classNameLabel}
        </Tag>
      </div>

      <InlineNotification
        kind="info"
        lowContrast
        hideCloseButton
        title="Strict View-Only Access Active"
        subtitle="Parent accounts can inspect linked student profiles, attendance, marks, timetable, announcements, and fee records. Creating, editing, or deleting records is blocked by both the UI and FastAPI backend."
      />
    </div>
  );
}
