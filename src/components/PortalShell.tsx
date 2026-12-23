"use client";

import React, { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Button,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderMenuButton,
  HeaderName,
  InlineLoading,
  Select,
  SelectItem,
  SideNav,
  SideNavItems,
  SideNavLink,
  Tag,
  Theme,
  Tile,
} from "@carbon/react";
import {
  ChartLine,
  Dashboard,
  DocumentPdf,
  Education,
  Logout,
  Notification,
  Security,
  Trophy,
} from "@carbon/icons-react";
import { usePortal } from "./PortalContext";

export function PortalShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    wards,
    selectedWard,
    selectedWardId,
    setSelectedWardId,
    unreadCount,
    config,
    loading,
    logout,
  } = usePortal();
  const [isSideNavExpanded, setIsSideNavExpanded] = useState(false);

  if (loading || !user) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
        <InlineLoading description="Loading Proxima Parents Portal..." />
      </div>
    );
  }

  const navItems = [
    { href: "/", label: "Dashboard", icon: Dashboard },
    { href: "/internal-marks", label: "Internal Marks", icon: Education },
    { href: "/results", label: "Examination Results", icon: Trophy },
    { href: "/progress", label: "Academic Progress", icon: ChartLine },
    {
      href: "/notifications",
      label: unreadCount > 0 ? `Notifications (${unreadCount})` : "Notifications",
      icon: Notification,
    },
    { href: "/reports", label: "Reports & PDF", icon: DocumentPdf },
    ...(user.role === "faculty"
      ? [{ href: "/faculty", label: "Publish Marks", icon: Security }]
      : []),
  ];

  const navigate = (href: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setIsSideNavExpanded(false);
    router.push(href);
  };

  return (
    <Theme theme="g10">
      <Header aria-label="Proxima Class ERP Parents Portal" className="no-print">
        <HeaderMenuButton
          aria-label={isSideNavExpanded ? "Close menu" : "Open menu"}
          onClick={() => setIsSideNavExpanded((prev) => !prev)}
          isActive={isSideNavExpanded}
          aria-expanded={isSideNavExpanded}
        />
        <HeaderName
          href="/"
          prefix="Proxima Class ERP"
          onClick={(e: React.MouseEvent<HTMLAnchorElement>) => {
            e.preventDefault();
            router.push("/");
          }}
        >
          Parents Portal
        </HeaderName>

        <HeaderGlobalBar>
          <HeaderGlobalAction
            aria-label={`Notifications (${unreadCount} unread)`}
            tooltipAlignment="end"
            onClick={() => router.push("/notifications")}
          >
            <Notification size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction
            aria-label="Sign out"
            tooltipAlignment="end"
            onClick={() => void logout()}
          >
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>

        <SideNav
          aria-label="Portal navigation"
          expanded={isSideNavExpanded}
          isPersistent={true}
          onOverlayClick={() => setIsSideNavExpanded(false)}
          className="no-print"
        >
          <SideNavItems>
            {selectedWard && (
              <div style={{ padding: "1rem", borderBottom: "1px solid #e0e0e0" }}>
                <div style={{ fontSize: "0.75rem", color: "#525252", fontWeight: 600 }}>
                  ACTIVE WARD
                </div>
                <div style={{ fontSize: "0.95rem", fontWeight: 700, marginTop: "0.25rem" }}>
                  {selectedWard.name}
                </div>
                <div style={{ fontSize: "0.75rem", color: "#525252", fontFamily: "monospace" }}>
                  {selectedWard.usn}
                </div>
                <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                  <Tag type="blue" size="sm">
                    Sem {selectedWard.currentSemester}
                  </Tag>
                  <Tag type="cool-gray" size="sm">
                    Sec {selectedWard.section}
                  </Tag>
                </div>
              </div>
            )}

            {navItems.map((item) => (
              <SideNavLink
                key={item.href}
                href={item.href}
                renderIcon={item.icon}
                isActive={pathname === item.href}
                onClick={navigate(item.href)}
              >
                {item.label}
              </SideNavLink>
            ))}

            <div style={{ padding: "1rem", marginTop: "1rem", borderTop: "1px solid #e0e0e0" }}>
              <div style={{ fontSize: "0.75rem", color: "#525252" }}>Signed in as</div>
              <div style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.75rem" }}>
                {user.name}
              </div>
              <Button
                kind="tertiary"
                size="sm"
                renderIcon={Logout}
                onClick={() => void logout()}
                style={{ width: "100%" }}
              >
                Sign Out
              </Button>
            </div>
          </SideNavItems>
        </SideNav>
      </Header>

      <main className="portal-main portal-main--with-sidenav">
        <div style={{ maxWidth: "1280px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {/* Page Header & Ward Selector */}
          <Tile className="no-print" style={{ backgroundColor: "#ffffff" }}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "flex-end",
                gap: "1rem",
              }}
            >
              <div>
                <div style={{ fontSize: "0.75rem", color: "#0f62fe", fontWeight: 600 }}>
                  {config?.institutionName ?? "Proxima Institute of Technology"}
                </div>
                <h1 style={{ fontSize: "1.75rem", fontWeight: 600, margin: "0.2rem 0" }}>
                  {title}
                </h1>
                {subtitle && (
                  <p style={{ fontSize: "0.875rem", color: "#525252", margin: 0 }}>{subtitle}</p>
                )}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "0.75rem" }}>
                {wards.length > 0 && (
                  <div style={{ minWidth: "250px" }}>
                    <Select
                      id="global-ward-selector"
                      labelText="Selected Ward"
                      size="sm"
                      value={selectedWardId}
                      onChange={(e) => setSelectedWardId(e.target.value)}
                    >
                      {wards.map((ward) => (
                        <SelectItem
                          key={ward.id}
                          value={ward.id}
                          text={`${ward.name} (${ward.usn}) — Sem ${ward.currentSemester}`}
                        />
                      ))}
                    </Select>
                  </div>
                )}
                {actions}
              </div>
            </div>
          </Tile>

          {children}
        </div>
      </main>
    </Theme>
  );
}

