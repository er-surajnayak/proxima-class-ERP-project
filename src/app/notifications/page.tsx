"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button, Checkbox, Tab, TabList, Tabs, Tag, Tile } from "@carbon/react";
import { Bullhorn, Checkmark } from "@carbon/icons-react";
import { usePortal } from "@/components/PortalContext";
import { PortalShell } from "@/components/PortalShell";
import type { AnnouncementItem, NotificationItem } from "@/lib/types";

interface NotificationsResponse {
  notifications: Array<NotificationItem & { isRead: boolean }>;
  unreadCount: number;
  announcements: AnnouncementItem[];
}

export default function NotificationsPage() {
  const { selectedWard, selectedWardId, setUnreadCount } = usePortal();
  const [data, setData] = useState<NotificationsResponse | null>(null);
  const [tabIndex, setTabIndex] = useState(0);
  const [scopeAllWards, setScopeAllWards] = useState(false);

  const loadNotifications = useCallback(async () => {
    const query = !scopeAllWards && selectedWardId ? `?wardId=${selectedWardId}` : "";
    const res = await fetch(`/api/notifications${query}`, { cache: "no-store" });
    if (!res.ok) return;
    const payload = (await res.json()) as NotificationsResponse;
    setData(payload);

    const allRes = await fetch("/api/notifications", { cache: "no-store" });
    if (allRes.ok) {
      const allPayload = (await allRes.json()) as NotificationsResponse;
      setUnreadCount(allPayload.unreadCount);
    }
  }, [scopeAllWards, selectedWardId, setUnreadCount]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  async function markRead(notificationId: string) {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        notificationId,
        wardId: !scopeAllWards && selectedWardId ? selectedWardId : undefined,
      }),
    });
    await loadNotifications();
  }

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        markAll: true,
        wardId: !scopeAllWards && selectedWardId ? selectedWardId : undefined,
      }),
    });
    await loadNotifications();
  }

  const notifications = (data?.notifications ?? []).filter((n) => {
    if (tabIndex === 1) return !n.isRead;
    if (tabIndex === 2) return n.type === "low_score_alert" || n.type === "mark_updated";
    return true;
  });

  return (
    <PortalShell
      title="Notifications & Announcements"
      subtitle={
        scopeAllWards
          ? "Showing updates across all linked wards"
          : selectedWard
            ? `Alerts and updates for ${selectedWard.name} (${selectedWard.usn})`
            : "Academic alerts and portal announcements"
      }
      actions={
        <Button
          kind="secondary"
          size="sm"
          renderIcon={Checkmark}
          onClick={() => void markAllRead()}
        >
          Mark All Read
        </Button>
      }
    >
      <div className="portal-two-col">
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <Tile style={{ backgroundColor: "#ffffff", paddingBottom: "0.75rem" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
              <Tabs
                selectedIndex={tabIndex}
                onChange={({ selectedIndex }) => setTabIndex(selectedIndex)}
              >
                <TabList aria-label="Notification filter">
                  <Tab>All</Tab>
                  <Tab>Unread</Tab>
                  <Tab>Alerts &amp; Corrections</Tab>
                </TabList>
              </Tabs>

              <Checkbox
                id="scope-all-wards"
                labelText="Show all wards"
                checked={scopeAllWards}
                onChange={(_e, { checked }) => setScopeAllWards(checked)}
              />
            </div>
          </Tile>

          {notifications.length === 0 ? (
            <Tile style={{ backgroundColor: "#ffffff", padding: "2rem", textAlign: "center" }}>
              No notifications match this filter.
            </Tile>
          ) : (
            notifications.map((notif) => (
              <Tile
                key={notif.id}
                style={{
                  backgroundColor: notif.severity === "alert" ? "#fff1f1" : "#ffffff",
                  borderLeft: `4px solid ${
                    notif.severity === "alert"
                      ? "#da1e28"
                      : notif.severity === "warning"
                        ? "#f1c21b"
                        : notif.isRead
                          ? "#c6c6c6"
                          : "#0f62fe"
                  }`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
                      <span style={{ fontWeight: 600, fontSize: "0.95rem" }}>{notif.title}</span>
                      {!notif.isRead && (
                        <Tag type="blue" size="sm">
                          Unread
                        </Tag>
                      )}
                    </div>
                    <p style={{ fontSize: "0.825rem", color: "#525252", marginTop: "0.4rem" }}>
                      {notif.message}
                    </p>
                    <p style={{ fontSize: "0.75rem", color: "#6f6f6f", marginTop: "0.5rem", marginBottom: 0 }}>
                      {new Date(notif.createdAt).toLocaleString()}
                    </p>
                  </div>

                  {!notif.isRead && (
                    <Button kind="ghost" size="sm" onClick={() => void markRead(notif.id)}>
                      Mark read
                    </Button>
                  )}
                </div>
              </Tile>
            ))
          )}
        </div>

        <Tile style={{ backgroundColor: "#ffffff", alignSelf: "start" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
            <Bullhorn size={18} color="#0f62fe" />
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>
              Examination &amp; Result Announcements
            </h2>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {(data?.announcements ?? []).map((ann) => (
              <div
                key={ann.id}
                style={{ padding: "0.875rem", background: "#f4f4f4", border: "1px solid #e0e0e0" }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Tag type="blue" size="sm">
                    {ann.category}
                  </Tag>
                  <span style={{ fontSize: "0.75rem", color: "#6f6f6f" }}>
                    {new Date(ann.publishedAt).toLocaleDateString()}
                  </span>
                </div>
                <div style={{ fontWeight: 600, fontSize: "0.875rem", marginTop: "0.5rem" }}>
                  {ann.title}
                </div>
                <p style={{ fontSize: "0.8rem", color: "#525252", marginTop: "0.35rem", marginBottom: 0 }}>
                  {ann.body}
                </p>
              </div>
            ))}
          </div>
        </Tile>
      </div>
    </PortalShell>
  );
}

