"use client";

import { Button, Tag, Tile } from "@carbon/react";
import {
  Archive,
  Calendar,
  CheckmarkFilled,
  DocumentTasks,
  Education,
  EmailNew,
  EventSchedule,
  Renew,
  Time,
  WarningAlt,
} from "@carbon/icons-react";

import type {
  NotificationCategory,
  NotificationItem,
} from "@/lib/notificationsApi";

interface NotificationCardProps {
  item: NotificationItem;
  busy?: boolean;
  onOpenDetail: (item: NotificationItem) => void;
  onToggleRead: (item: NotificationItem) => void;
  onToggleArchive: (item: NotificationItem) => void;
}

const CATEGORY_TAG_TYPE: Record<
  NotificationCategory,
  "purple" | "red" | "cyan" | "green"
> = {
  Assignment: "purple",
  Attendance: "red",
  Examination: "cyan",
  Event: "green",
};

function CategoryIcon({ category }: { category: NotificationCategory }) {
  switch (category) {
    case "Assignment":
      return <DocumentTasks size={16} />;
    case "Attendance":
      return <WarningAlt size={16} />;
    case "Examination":
      return <Education size={16} />;
    case "Event":
      return <EventSchedule size={16} />;
  }
}

function formatDate(isoString: string | null): string {
  if (!isoString) return "—";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NotificationCard({
  item,
  busy = false,
  onOpenDetail,
  onToggleRead,
  onToggleArchive,
}: NotificationCardProps) {
  const statusClass = item.is_read
    ? "student-notification-card student-notification-card--read"
    : "student-notification-card student-notification-card--unread";

  return (
    <Tile className={statusClass} style={{ marginBottom: "0.75rem" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "0.75rem",
        }}
      >
        <div style={{ flex: "1 1 20rem" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "0.5rem",
              marginBottom: "0.5rem",
            }}
          >
            <Tag type={CATEGORY_TAG_TYPE[item.category]} size="sm">
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                <CategoryIcon category={item.category} />
                {item.category}
              </span>
            </Tag>

            {item.is_read ? (
              <Tag type="cool-gray" size="sm">
                Read
              </Tag>
            ) : (
              <Tag type="blue" size="sm">
                Unread
              </Tag>
            )}

            {item.priority === "high" && (
              <Tag type="magenta" size="sm">
                High Priority
              </Tag>
            )}

            {item.is_archived && (
              <Tag type="outline" size="sm">
                Archived History
              </Tag>
            )}

            <span
              style={{
                fontSize: "0.75rem",
                color: "var(--cds-text-secondary, #525252)",
              }}
            >
              {item.source_module}
            </span>
          </div>

          <h3
            style={{
              fontSize: "1.0625rem",
              fontWeight: item.is_read ? 400 : 600,
              marginBottom: "0.35rem",
              cursor: "pointer",
            }}
            onClick={() => onOpenDetail(item)}
          >
            {item.title}
          </h3>

          <p
            style={{
              fontSize: "0.875rem",
              lineHeight: 1.5,
              color: "var(--cds-text-secondary, #525252)",
            }}
          >
            {item.message}
          </p>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "1rem",
              marginTop: "0.75rem",
              fontSize: "0.75rem",
              color: "var(--cds-text-secondary, #525252)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
              <Time size={14} />
              Received: {formatDate(item.created_at)}
            </span>
            {item.due_or_event_date && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                <Calendar size={14} />
                Schedule / Deadline: {formatDate(item.due_or_event_date)}
              </span>
            )}
            {item.read_at && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                <CheckmarkFilled size={14} />
                Read: {formatDate(item.read_at)}
              </span>
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.5rem",
            alignItems: "center",
          }}
        >
          <Button
            kind="tertiary"
            size="sm"
            disabled={busy}
            onClick={() => onOpenDetail(item)}
          >
            {item.action_label}
          </Button>

          <Button
            kind="ghost"
            size="sm"
            disabled={busy}
            renderIcon={item.is_read ? EmailNew : CheckmarkFilled}
            onClick={() => onToggleRead(item)}
          >
            {item.is_read ? "Mark Unread" : "Mark Read"}
          </Button>

          <Button
            kind="ghost"
            size="sm"
            disabled={busy}
            renderIcon={item.is_archived ? Renew : Archive}
            onClick={() => onToggleArchive(item)}
          >
            {item.is_archived ? "Restore" : "Archive"}
          </Button>
        </div>
      </div>
    </Tile>
  );
}
