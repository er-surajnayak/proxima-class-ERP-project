"use client";
import { useState } from "react";
import { Button, Stack, Tag, Tile } from "@carbon/react";
import { ModuleShell, ModuleState, usePortalData } from "@/components/PortalModule";
import { apiJson } from "@/lib/api";

interface NotificationItem { id: string; category: string; title: string; message: string; created_at: string; priority: string; read: boolean; archived: boolean }
interface NotificationsView { notifications: NotificationItem[]; unread_count: number }
const FILTERS = ["All", "Assignment", "Attendance", "Examination", "Event", "Announcement", "Archived"];

export default function StudentNotificationsPage() {
  const { data, error, loading, reload } = usePortalData<NotificationsView>("/students/notifications", "student");
  const [filter, setFilter] = useState("All");
  const items = (data?.notifications || []).filter((n) =>
    filter === "Archived" ? n.archived : !n.archived && (filter === "All" || n.category === filter));
  async function act(path: string) { await apiJson(path, "student", { method: "POST" }).catch(() => apiJson(path, "student", { method: "PATCH" })); reload(); }
  return (
    <ModuleShell title="Notifications" subtitle={data ? `${data.unread_count} unread · announcements, assignments, results, events and attendance alerts in one place.` : "Announcements, assignments, results, events and attendance alerts in one place."} backHref="/student" backLabel="Back to Student Portal">
      <ModuleState loading={loading} error={error} />
      {data && (
        <Stack gap={4}>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {FILTERS.map((f) => <Button key={f} size="sm" kind={filter === f ? "primary" : "tertiary"} onClick={() => setFilter(f)}>{f}</Button>)}
            <Button size="sm" kind="ghost" onClick={() => void act("/students/notifications/mark-all-read")}>Mark all read</Button>
          </div>
          {items.length === 0 && <Tile style={{ padding: "1.5rem" }}>Nothing here yet.</Tile>}
          {items.map((n) => (
            <Tile key={n.id} style={{ padding: "1.25rem", opacity: n.read ? 0.75 : 1 }}>
              <Stack gap={2}>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                  <Tag type={n.priority === "high" ? "red" : "blue"} size="sm">{n.category}</Tag>
                  {!n.read && <Tag type="green" size="sm">New</Tag>}
                  <span style={{ color: "var(--cds-text-secondary)", fontSize: "0.75rem" }}>{n.created_at.slice(0, 10)}</span>
                </div>
                <strong>{n.title}</strong>
                <p style={{ color: "var(--cds-text-secondary)" }}>{n.message}</p>
                {!n.archived && (
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    {!n.read && <Button size="sm" kind="ghost" onClick={() => void act(`/students/notifications/${n.id}/read`)}>Mark read</Button>}
                    <Button size="sm" kind="ghost" onClick={() => void act(`/students/notifications/${n.id}/archive`)}>Archive</Button>
                  </div>
                )}
              </Stack>
            </Tile>
          ))}
        </Stack>
      )}
    </ModuleShell>
  );
}
