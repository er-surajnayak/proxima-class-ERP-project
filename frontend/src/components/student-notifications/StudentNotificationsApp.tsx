"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
  Column,
  Grid,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderMenuButton,
  HeaderName,
  HeaderNavigation,
  HeaderMenuItem,
  InlineLoading,
  InlineNotification,
  Modal,
  NumberInput,
  Search,
  Select,
  SelectItem,
  SideNav,
  SideNavDivider,
  SideNavItems,
  SideNavLink,
  SkipToContent,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tag,
  TextInput,
  Theme,
  Tile,
  ToastNotification,
} from "@carbon/react";
import {
  Archive,
  BrightnessContrast,
  ChartLine,
  CheckmarkOutline,
  DocumentTasks,
  Education,
  EventSchedule,
  Logout,
  Notification,
  NotificationNew,
  SendAlt,
  Task,
  WarningAlt,
} from "@carbon/icons-react";

import {
  ApiError,
  checkAttendanceAndAlert,
  fetchCurrentStudent,
  fetchNotifications,
  getNotificationStreamUrl,
  logoutStudent,
  markAllNotificationsRead,
  setNotificationArchived,
  setNotificationRead,
  simulateNotification,
  type LoginResponse,
  type NotificationCategory,
  type NotificationItem,
  type NotificationListResponse,
  type NotificationStatusFilter,
  type NotificationViewFilter,
  type StudentProfile,
} from "@/lib/notificationsApi";
import { NotificationCard } from "./NotificationCard";
import { StudentLoginPanel } from "./StudentLoginPanel";

const TOKEN_STORAGE_KEY = "proxima_student_notif_token";

interface AlertToast {
  toastId: string;
  title: string;
  subtitle: string;
  kind: "info" | "warning" | "error" | "success";
  timestamp: string;
}

export function StudentNotificationsApp() {
  const [token, setToken] = useState<string | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [theme, setTheme] = useState<"g10" | "g90">("g10");
  const [sideNavExpanded, setSideNavExpanded] = useState(false);

  // Filters & view state
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<NotificationStatusFilter>("all");
  const [viewFilter, setViewFilter] = useState<NotificationViewFilter>("active");
  const [searchTerm, setSearchTerm] = useState("");

  // Notification feed state
  const [feed, setFeed] = useState<NotificationListResponse | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [busyNotificationId, setBusyNotificationId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Real-time alert toasts (Requirement #7: New Notification Alert)
  const [toasts, setToasts] = useState<AlertToast[]>([]);
  const [streamConnected, setStreamConnected] = useState(false);
  const [hasNewPulse, setHasNewPulse] = useState(false);

  // Modals: Detail, Simulate Alert, Attendance Check
  const [detailItem, setDetailItem] = useState<NotificationItem | null>(null);
  const [simulateOpen, setSimulateOpen] = useState(false);
  const [simCategory, setSimCategory] = useState<NotificationCategory>("Assignment");
  const [simTitle, setSimTitle] = useState("");
  const [simMessage, setSimMessage] = useState("");
  const [simBusy, setSimBusy] = useState(false);

  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [attendanceInput, setAttendanceInput] = useState(72);
  const [attendanceCourse, setAttendanceCourse] = useState("Overall Semester Attendance");
  const [attendanceBusy, setAttendanceBusy] = useState(false);

  const loadFeedRef = useRef<() => Promise<void>>(async () => {});

  const pushToast = useCallback(
    (title: string, subtitle: string, kind: AlertToast["kind"] = "info") => {
      const toastId = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setToasts((prev) => [{ toastId, title, subtitle, kind, timestamp }, ...prev].slice(0, 4));
      setHasNewPulse(true);
      setTimeout(() => setHasNewPulse(false), 4000);
    },
    []
  );

  const handleUnauthorized = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setStudent(null);
    setFeed(null);
    setStreamConnected(false);
    setSessionNotice("Your session expired or was logged out. Please sign in again.");
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!token) return;
    setLoadingFeed(true);
    setErrorBanner(null);
    try {
      const data = await fetchNotifications(token, {
        category: selectedCategory,
        status: statusFilter,
        view: viewFilter,
        search: searchTerm,
      });
      setFeed(data);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleUnauthorized();
        return;
      }
      setErrorBanner(
        error instanceof Error ? error.message : "Failed to load notifications."
      );
    } finally {
      setLoadingFeed(false);
    }
  }, [token, selectedCategory, statusFilter, viewFilter, searchTerm, handleUnauthorized]);

  useEffect(() => {
    loadFeedRef.current = loadNotifications;
  }, [loadNotifications]);

  // Restore saved session on load
  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      const saved = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!saved) {
        if (active) setBootstrapping(false);
        return;
      }
      try {
        const profile = await fetchCurrentStudent(saved);
        if (!active) return;
        setToken(saved);
        setStudent(profile);
        setAttendanceInput(profile.attendance_percentage);
      } catch {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      } finally {
        if (active) setBootstrapping(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Load notifications whenever filters or auth change
  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void loadNotifications();
      }
    });
    return () => {
      active = false;
    };
  }, [token, loadNotifications]);

  // Connect Server-Sent Events stream for instant New Notification Alerts
  useEffect(() => {
    if (!token) return;

    const eventSource = new EventSource(getNotificationStreamUrl(token));

    eventSource.addEventListener("connected", () => {
      setStreamConnected(true);
    });

    eventSource.addEventListener("new_notification", (event) => {
      try {
        const incoming = JSON.parse((event as MessageEvent).data) as NotificationItem;
        const kind: AlertToast["kind"] =
          incoming.category === "Attendance" && incoming.priority === "high"
            ? "error"
            : incoming.priority === "high"
            ? "warning"
            : "info";

        pushToast(
          `New ${incoming.category} Alert`,
          `${incoming.title} — ${incoming.message}`,
          kind
        );
        void loadFeedRef.current();
      } catch {
        // Ignore malformed SSE payload
      }
    });

    eventSource.onerror = () => {
      setStreamConnected(false);
    };

    return () => {
      eventSource.close();
      setStreamConnected(false);
    };
  }, [token, pushToast]);

  function handleLoginSuccess(session: LoginResponse) {
    localStorage.setItem(TOKEN_STORAGE_KEY, session.access_token);
    setToken(session.access_token);
    setStudent(session.student);
    setAttendanceInput(session.student.attendance_percentage);
    setSessionNotice(null);
    pushToast(
      `Welcome, ${session.student.full_name}`,
      session.student.is_attendance_low
        ? `Attendance is ${session.student.attendance_percentage.toFixed(1)}% (below 75% threshold). Check alerts.`
        : "Connected to live Student Notification System.",
      session.student.is_attendance_low ? "warning" : "success"
    );
  }

  async function handleLogout() {
    if (token) {
      try {
        await logoutStudent(token);
      } catch {
        // Clear local session even if token was already invalidated
      }
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setStudent(null);
    setFeed(null);
    setToasts([]);
    setStreamConnected(false);
    setSessionNotice("You have securely logged out of the Student Notification System.");
  }

  async function handleToggleRead(item: NotificationItem) {
    if (!token) return;
    setBusyNotificationId(item.id);
    try {
      await setNotificationRead(token, item.id, !item.is_read);
      await loadNotifications();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleUnauthorized();
        return;
      }
      setErrorBanner(error instanceof Error ? error.message : "Update failed.");
    } finally {
      setBusyNotificationId(null);
    }
  }

  async function handleToggleArchive(item: NotificationItem) {
    if (!token) return;
    setBusyNotificationId(item.id);
    try {
      await setNotificationArchived(token, item.id, !item.is_archived);
      await loadNotifications();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleUnauthorized();
        return;
      }
      setErrorBanner(error instanceof Error ? error.message : "Archive failed.");
    } finally {
      setBusyNotificationId(null);
    }
  }

  async function handleOpenDetail(item: NotificationItem) {
    setDetailItem(item);
    if (!item.is_read && token) {
      try {
        const updated = await setNotificationRead(token, item.id, true);
        setDetailItem(updated);
        await loadNotifications();
      } catch {
        // Keep modal open even if background read sync fails
      }
    }
  }

  async function handleMarkAllRead() {
    if (!token) return;
    try {
      const categoryArg =
        selectedCategory !== "all"
          ? (selectedCategory as NotificationCategory)
          : undefined;
      const res = await markAllNotificationsRead(token, categoryArg);
      pushToast(
        "Notifications Updated",
        `Marked ${res.updated_count} notification(s) as read.`,
        "success"
      );
      await loadNotifications();
    } catch (error) {
      setErrorBanner(error instanceof Error ? error.message : "Unable to mark all read.");
    }
  }

  async function handleSimulateSubmit() {
    if (!token) return;
    setSimBusy(true);
    try {
      await simulateNotification(token, {
        category: simCategory,
        title: simTitle.trim() || undefined,
        message: simMessage.trim() || undefined,
      });
      setSimulateOpen(false);
      setSimTitle("");
      setSimMessage("");
      // Fallback refresh in case SSE is mid-reconnect
      await loadNotifications();
    } catch (error) {
      setErrorBanner(error instanceof Error ? error.message : "Failed to dispatch alert.");
    } finally {
      setSimBusy(false);
    }
  }

  async function handleAttendanceCheckSubmit() {
    if (!token) return;
    setAttendanceBusy(true);
    try {
      const res = await checkAttendanceAndAlert(token, {
        attendance_percentage: attendanceInput,
        course_name: attendanceCourse.trim() || "Overall Semester Attendance",
      });
      setStudent(res.student);
      setAttendanceModalOpen(false);
      if (!res.alert_triggered) {
        pushToast(
          "Attendance Updated",
          `Attendance set to ${res.student.attendance_percentage.toFixed(1)}% (above 75% threshold).`,
          "success"
        );
      }
      await loadNotifications();
    } catch (error) {
      setErrorBanner(error instanceof Error ? error.message : "Attendance check failed.");
    } finally {
      setAttendanceBusy(false);
    }
  }

  if (bootstrapping) {
    return (
      <Theme theme={theme}>
        <div className="student-login-wrapper">
          <InlineLoading description="Restoring student session..." />
        </div>
      </Theme>
    );
  }

  if (!token || !student) {
    return (
      <Theme theme={theme}>
        <StudentLoginPanel
          onLoginSuccess={handleLoginSuccess}
          sessionNotice={sessionNotice}
        />
      </Theme>
    );
  }

  const unreadCount = feed?.unread_count ?? 0;
  const attendancePct = feed?.attendance_summary.percentage ?? student.attendance_percentage;
  const isAttendanceLow =
    feed?.attendance_summary.is_below_threshold ?? student.is_attendance_low;

  const activeCategoryTabIndex = viewFilter === "history" ? 1 : 0;

  return (
    <Theme theme={theme}>
      <div className="student-carbon-shell">
        <Header aria-label="Proxima Class ERP Student Portal">
          <SkipToContent />
          <HeaderMenuButton
            aria-label="Open category navigation"
            onClick={() => setSideNavExpanded((prev) => !prev)}
            isActive={sideNavExpanded}
          />
          <HeaderName href="/student" prefix="Proxima ERP">
            Student Notifications
          </HeaderName>

          <HeaderNavigation aria-label="Portal sections">
            <HeaderMenuItem
              isCurrentPage={viewFilter === "active" && selectedCategory === "all"}
              onClick={() => {
                setViewFilter("active");
                setSelectedCategory("all");
              }}
            >
              Dashboard
            </HeaderMenuItem>
            <HeaderMenuItem
              isCurrentPage={selectedCategory === "Assignment"}
              onClick={() => {
                setViewFilter("active");
                setSelectedCategory("Assignment");
              }}
            >
              Assignments
            </HeaderMenuItem>
            <HeaderMenuItem
              isCurrentPage={selectedCategory === "Attendance"}
              onClick={() => {
                setViewFilter("active");
                setSelectedCategory("Attendance");
              }}
            >
              Attendance
            </HeaderMenuItem>
            <HeaderMenuItem
              isCurrentPage={selectedCategory === "Examination"}
              onClick={() => {
                setViewFilter("active");
                setSelectedCategory("Examination");
              }}
            >
              Examinations
            </HeaderMenuItem>
            <HeaderMenuItem
              isCurrentPage={selectedCategory === "Event"}
              onClick={() => {
                setViewFilter("active");
                setSelectedCategory("Event");
              }}
            >
              Events
            </HeaderMenuItem>
            <HeaderMenuItem
              isCurrentPage={viewFilter === "history"}
              onClick={() => {
                setViewFilter("history");
                setSelectedCategory("all");
              }}
            >
              History
            </HeaderMenuItem>
          </HeaderNavigation>

          <HeaderGlobalBar>
            <HeaderGlobalAction
              aria-label="Unread notifications"
              tooltipAlignment="end"
              onClick={() => {
                setViewFilter("active");
                setStatusFilter("unread");
              }}
            >
              <span className="student-bell-wrapper">
                {hasNewPulse || unreadCount > 0 ? (
                  <NotificationNew size={20} />
                ) : (
                  <Notification size={20} />
                )}
                {unreadCount > 0 && (
                  <span className="student-bell-badge">{unreadCount}</span>
                )}
              </span>
            </HeaderGlobalAction>

            <HeaderGlobalAction
              aria-label="Toggle Carbon light or dark theme"
              tooltipAlignment="end"
              onClick={() => setTheme((prev) => (prev === "g10" ? "g90" : "g10"))}
            >
              <BrightnessContrast size={20} />
            </HeaderGlobalAction>

            <HeaderGlobalAction
              aria-label="Log out securely"
              tooltipAlignment="end"
              onClick={handleLogout}
            >
              <Logout size={20} />
            </HeaderGlobalAction>
          </HeaderGlobalBar>

          <SideNav
            aria-label="Notification Categories"
            expanded={sideNavExpanded}
            isPersistent
            onOverlayClick={() => setSideNavExpanded(false)}
          >
            <SideNavItems>
              <SideNavLink
                renderIcon={Notification}
                isActive={viewFilter === "active" && selectedCategory === "all"}
                onClick={() => {
                  setViewFilter("active");
                  setSelectedCategory("all");
                  setSideNavExpanded(false);
                }}
              >
                <span>All Notifications</span>
                {unreadCount > 0 && (
                  <span className="student-sidenav-badge">{unreadCount}</span>
                )}
              </SideNavLink>

              <SideNavDivider />

              <SideNavLink
                renderIcon={DocumentTasks}
                isActive={viewFilter === "active" && selectedCategory === "Assignment"}
                onClick={() => {
                  setViewFilter("active");
                  setSelectedCategory("Assignment");
                  setSideNavExpanded(false);
                }}
              >
                <span>Assignment</span>
                {(feed?.unread_by_category.Assignment ?? 0) > 0 && (
                  <span className="student-sidenav-badge">
                    {feed?.unread_by_category.Assignment}
                  </span>
                )}
              </SideNavLink>

              <SideNavLink
                renderIcon={WarningAlt}
                isActive={viewFilter === "active" && selectedCategory === "Attendance"}
                onClick={() => {
                  setViewFilter("active");
                  setSelectedCategory("Attendance");
                  setSideNavExpanded(false);
                }}
              >
                <span>Attendance</span>
                {(feed?.unread_by_category.Attendance ?? 0) > 0 && (
                  <span className="student-sidenav-badge">
                    {feed?.unread_by_category.Attendance}
                  </span>
                )}
              </SideNavLink>

              <SideNavLink
                renderIcon={Education}
                isActive={viewFilter === "active" && selectedCategory === "Examination"}
                onClick={() => {
                  setViewFilter("active");
                  setSelectedCategory("Examination");
                  setSideNavExpanded(false);
                }}
              >
                <span>Examination</span>
                {(feed?.unread_by_category.Examination ?? 0) > 0 && (
                  <span className="student-sidenav-badge">
                    {feed?.unread_by_category.Examination}
                  </span>
                )}
              </SideNavLink>

              <SideNavLink
                renderIcon={EventSchedule}
                isActive={viewFilter === "active" && selectedCategory === "Event"}
                onClick={() => {
                  setViewFilter("active");
                  setSelectedCategory("Event");
                  setSideNavExpanded(false);
                }}
              >
                <span>Event</span>
                {(feed?.unread_by_category.Event ?? 0) > 0 && (
                  <span className="student-sidenav-badge">
                    {feed?.unread_by_category.Event}
                  </span>
                )}
              </SideNavLink>

              <SideNavDivider />

              <SideNavLink
                renderIcon={Archive}
                isActive={viewFilter === "history"}
                onClick={() => {
                  setViewFilter("history");
                  setSelectedCategory("all");
                  setSideNavExpanded(false);
                }}
              >
                <span>Notification History</span>
              </SideNavLink>

              <SideNavLink renderIcon={Logout} onClick={handleLogout}>
                <span>Logout ({student.student_id})</span>
              </SideNavLink>
            </SideNavItems>
          </SideNav>
        </Header>

        {/* Live Toast Stack for New Notification Alerts */}
        {toasts.length > 0 && (
          <div className="student-toast-stack" aria-live="polite">
            {toasts.map((toast) => (
              <ToastNotification
                key={toast.toastId}
                kind={toast.kind}
                title={toast.title}
                subtitle={toast.subtitle}
                caption={toast.timestamp}
                lowContrast={false}
                onCloseButtonClick={() =>
                  setToasts((prev) => prev.filter((t) => t.toastId !== toast.toastId))
                }
              />
            ))}
          </div>
        )}

        <main className="student-carbon-main student-carbon-main--with-sidenav">
          <div className="student-carbon-content">
            {/* Student Header & Action Toolbar */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "1rem",
                marginBottom: "1.25rem",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                  <h1 style={{ fontSize: "1.75rem", fontWeight: 400 }}>
                    Welcome back, {student.full_name}
                  </h1>
                  <Tag type="blue" size="sm">
                    {student.student_id}
                  </Tag>
                  <Tag type="cool-gray" size="sm">
                    {student.department} · Sem {student.semester} ({student.section})
                  </Tag>
                  <Tag type={streamConnected ? "green" : "gray"} size="sm">
                    {streamConnected ? "Live Alerts Active" : "Syncing Stream"}
                  </Tag>
                </div>
                <p
                  style={{
                    marginTop: "0.35rem",
                    fontSize: "0.875rem",
                    color: "var(--cds-text-secondary, #525252)",
                  }}
                >
                  Track assignment deadlines, below-75% attendance alerts,
                  examination timetables, and campus event circulars.
                </p>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                <Button
                  kind="secondary"
                  size="sm"
                  renderIcon={ChartLine}
                  onClick={() => setAttendanceModalOpen(true)}
                >
                  Check Attendance (&lt;75%)
                </Button>
                <Button
                  kind="primary"
                  size="sm"
                  renderIcon={SendAlt}
                  onClick={() => setSimulateOpen(true)}
                >
                  Simulate New Alert
                </Button>
                <Button
                  kind="ghost"
                  size="sm"
                  renderIcon={Logout}
                  onClick={handleLogout}
                >
                  Logout
                </Button>
              </div>
            </div>

            {/* Automatic <75% Attendance Warning Banner */}
            {isAttendanceLow && (
              <InlineNotification
                kind="error"
                title="Attendance Alert: Below 75% Requirement"
                subtitle={`Your current attendance is ${attendancePct.toFixed(
                  1
                )}%, which is below the mandatory 75.0% threshold. Check your attendance status and resolve pending shortages.`}
                lowContrast
                hideCloseButton
                style={{ marginBottom: "1.25rem", maxWidth: "none" }}
              />
            )}

            {errorBanner && (
              <InlineNotification
                kind="error"
                title="Error"
                subtitle={errorBanner}
                lowContrast
                onCloseButtonClick={() => setErrorBanner(null)}
                style={{ marginBottom: "1.25rem", maxWidth: "none" }}
              />
            )}

            {/* Carbon KPI Summary Strip */}
            <Grid fullWidth narrow style={{ marginBottom: "1.5rem" }}>
              <Column lg={4} md={4} sm={4} style={{ marginBottom: "0.75rem" }}>
                <Tile className="student-kpi-tile student-kpi-tile--info">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "0.875rem", color: "var(--cds-text-secondary, #525252)" }}>
                      Unread Notifications
                    </span>
                    <NotificationNew size={18} />
                  </div>
                  <div className="student-kpi-value">{unreadCount}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary, #525252)", marginTop: "0.25rem" }}>
                    Requires your attention
                  </div>
                </Tile>
              </Column>

              <Column lg={4} md={4} sm={4} style={{ marginBottom: "0.75rem" }}>
                <Tile
                  className={`student-kpi-tile ${
                    isAttendanceLow ? "student-kpi-tile--alert" : "student-kpi-tile--success"
                  }`}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "0.875rem", color: "var(--cds-text-secondary, #525252)" }}>
                      Attendance Status
                    </span>
                    <WarningAlt size={18} />
                  </div>
                  <div className="student-kpi-value">{attendancePct.toFixed(1)}%</div>
                  <div style={{ marginTop: "0.25rem" }}>
                    <Tag type={isAttendanceLow ? "red" : "green"} size="sm">
                      {isAttendanceLow ? "Below 75% Alert" : "Good Standing (>=75%)"}
                    </Tag>
                  </div>
                </Tile>
              </Column>

              <Column lg={4} md={4} sm={4} style={{ marginBottom: "0.75rem" }}>
                <Tile className="student-kpi-tile">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "0.875rem", color: "var(--cds-text-secondary, #525252)" }}>
                      Assignments &amp; Exams
                    </span>
                    <Task size={18} />
                  </div>
                  <div className="student-kpi-value">
                    {(feed?.category_counts.Assignment ?? 0) +
                      (feed?.category_counts.Examination ?? 0)}
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary, #525252)", marginTop: "0.25rem" }}>
                    {feed?.category_counts.Assignment ?? 0} Assignments ·{" "}
                    {feed?.category_counts.Examination ?? 0} Exams
                  </div>
                </Tile>
              </Column>

              <Column lg={4} md={4} sm={4} style={{ marginBottom: "0.75rem" }}>
                <Tile className="student-kpi-tile">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "0.875rem", color: "var(--cds-text-secondary, #525252)" }}>
                      Notification History
                    </span>
                    <Archive size={18} />
                  </div>
                  <div className="student-kpi-value">{feed?.history_count ?? 0}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary, #525252)", marginTop: "0.25rem" }}>
                    Previous &amp; read records
                  </div>
                </Tile>
              </Column>
            </Grid>

            {/* Tabs: Active Dashboard vs Notification History */}
            <Tile style={{ padding: "1.25rem" }}>
              <Tabs
                selectedIndex={activeCategoryTabIndex}
                onChange={({ selectedIndex }) => {
                  setViewFilter(selectedIndex === 1 ? "history" : "active");
                }}
              >
                <TabList aria-label="Notification Views">
                  <Tab>Active Notifications</Tab>
                  <Tab>Notification History ({feed?.history_count ?? 0})</Tab>
                </TabList>
                <TabPanels>
                  <TabPanel style={{ padding: "1rem 0 0" }}>
                    <NotificationControls
                      selectedCategory={selectedCategory}
                      onCategoryChange={setSelectedCategory}
                      statusFilter={statusFilter}
                      onStatusChange={setStatusFilter}
                      searchTerm={searchTerm}
                      onSearchChange={setSearchTerm}
                      unreadCount={unreadCount}
                      onMarkAllRead={handleMarkAllRead}
                    />
                  </TabPanel>
                  <TabPanel style={{ padding: "1rem 0 0" }}>
                    <NotificationControls
                      selectedCategory={selectedCategory}
                      onCategoryChange={setSelectedCategory}
                      statusFilter={statusFilter}
                      onStatusChange={setStatusFilter}
                      searchTerm={searchTerm}
                      onSearchChange={setSearchTerm}
                      unreadCount={unreadCount}
                      onMarkAllRead={handleMarkAllRead}
                      isHistory
                    />
                  </TabPanel>
                </TabPanels>
              </Tabs>

              {/* Notification Feed List */}
              <div style={{ marginTop: "1rem" }}>
                {loadingFeed ? (
                  <InlineLoading description="Loading student notifications..." />
                ) : feed && feed.items.length > 0 ? (
                  feed.items.map((item) => (
                    <NotificationCard
                      key={item.id}
                      item={item}
                      busy={busyNotificationId === item.id}
                      onOpenDetail={handleOpenDetail}
                      onToggleRead={handleToggleRead}
                      onToggleArchive={handleToggleArchive}
                    />
                  ))
                ) : (
                  <Tile style={{ textAlign: "center", padding: "2.5rem 1rem" }}>
                    <p style={{ fontSize: "1rem", fontWeight: 500 }}>
                      No notifications match the current filters.
                    </p>
                    <p
                      style={{
                        marginTop: "0.35rem",
                        fontSize: "0.875rem",
                        color: "var(--cds-text-secondary, #525252)",
                      }}
                    >
                      Try clearing your search or switching category/read-status filters.
                    </p>
                  </Tile>
                )}
              </div>
            </Tile>
          </div>
        </main>

        {/* Notification Details Modal */}
        <Modal
          open={Boolean(detailItem)}
          modalHeading={detailItem?.title ?? "Notification Details"}
          modalLabel={detailItem ? `${detailItem.category} · ${detailItem.source_module}` : ""}
          primaryButtonText={
            detailItem?.is_archived ? "Restore to Active" : "Move to History"
          }
          secondaryButtonText="Close"
          onRequestClose={() => setDetailItem(null)}
          onRequestSubmit={async () => {
            if (!detailItem) return;
            await handleToggleArchive(detailItem);
            setDetailItem(null);
          }}
        >
          {detailItem && (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <Tag type="blue" size="sm">
                  {detailItem.category}
                </Tag>
                <Tag type={detailItem.is_read ? "cool-gray" : "purple"} size="sm">
                  {detailItem.is_read ? "Read" : "Unread"}
                </Tag>
                <Tag type={detailItem.priority === "high" ? "red" : "teal"} size="sm">
                  Priority: {detailItem.priority}
                </Tag>
              </div>
              <p style={{ lineHeight: 1.6, fontSize: "0.9375rem" }}>
                {detailItem.message}
              </p>
              <div
                style={{
                  fontSize: "0.8125rem",
                  color: "var(--cds-text-secondary, #525252)",
                }}
              >
                <div>Created: {new Date(detailItem.created_at).toLocaleString()}</div>
                {detailItem.due_or_event_date && (
                  <div>
                    Schedule / Deadline:{" "}
                    {new Date(detailItem.due_or_event_date).toLocaleString()}
                  </div>
                )}
                {detailItem.read_at && (
                  <div>Read at: {new Date(detailItem.read_at).toLocaleString()}</div>
                )}
              </div>
            </div>
          )}
        </Modal>

        {/* Simulate Real-Time Notification Modal */}
        <Modal
          open={simulateOpen}
          modalHeading="Simulate Incoming Notification Alert"
          modalLabel="Live SSE Real-Time Alert Test"
          primaryButtonText={simBusy ? "Dispatching..." : "Send Alert"}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={simBusy}
          onRequestClose={() => setSimulateOpen(false)}
          onRequestSubmit={handleSimulateSubmit}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <Select
              id="sim-category-select"
              labelText="Notification Category"
              value={simCategory}
              onChange={(e) => setSimCategory(e.target.value as NotificationCategory)}
            >
              <SelectItem value="Assignment" text="Assignment (Deadlines & Submissions)" />
              <SelectItem value="Attendance" text="Attendance (<75% Warnings)" />
              <SelectItem value="Examination" text="Examination (Timetable & Results)" />
              <SelectItem value="Event" text="Event (Fest, Seminar, Holiday)" />
            </Select>
            <TextInput
              id="sim-title-input"
              labelText="Custom Title (optional)"
              placeholder="Leave blank to use standard category alert"
              value={simTitle}
              onChange={(e) => setSimTitle(e.target.value)}
            />
            <TextInput
              id="sim-message-input"
              labelText="Custom Message (optional)"
              placeholder="e.g., Submit your assignment by Monday."
              value={simMessage}
              onChange={(e) => setSimMessage(e.target.value)}
            />
          </div>
        </Modal>

        {/* Attendance Threshold Check Modal */}
        <Modal
          open={attendanceModalOpen}
          modalHeading="Attendance Threshold Check (75% Policy)"
          modalLabel="Automatic Attendance Alert Trigger"
          primaryButtonText={attendanceBusy ? "Updating..." : "Update & Check"}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={attendanceBusy}
          onRequestClose={() => setAttendanceModalOpen(false)}
          onRequestSubmit={handleAttendanceCheckSubmit}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <p style={{ fontSize: "0.875rem", color: "var(--cds-text-secondary, #525252)" }}>
              Setting attendance below <strong>75%</strong> automatically generates a
              high-priority Attendance Notification and fires a real-time alert.
            </p>
            <TextInput
              id="attendance-course-input"
              labelText="Subject / Scope"
              value={attendanceCourse}
              onChange={(e) => setAttendanceCourse(e.target.value)}
            />
            <NumberInput
              id="attendance-percent-input"
              label="Attendance Percentage (%)"
              min={0}
              max={100}
              step={0.5}
              value={attendanceInput}
              onChange={(_event, state) => {
                if (typeof state.value === "number") {
                  setAttendanceInput(state.value);
                }
              }}
            />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}

interface NotificationControlsProps {
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  statusFilter: NotificationStatusFilter;
  onStatusChange: (status: NotificationStatusFilter) => void;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  unreadCount: number;
  onMarkAllRead: () => void;
  isHistory?: boolean;
}

function NotificationControls({
  selectedCategory,
  onCategoryChange,
  statusFilter,
  onStatusChange,
  searchTerm,
  onSearchChange,
  unreadCount,
  onMarkAllRead,
  isHistory = false,
}: NotificationControlsProps) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "0.75rem",
        alignItems: "flex-end",
        justifyContent: "space-between",
      }}
    >
      <div style={{ flex: "1 1 16rem", minWidth: "14rem" }}>
        <Search
          size="md"
          labelText="Search notifications"
          placeholder="Search assignments, attendance, exams, events..."
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          onClear={() => onSearchChange("")}
        />
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "flex-end" }}>
        <Select
          id={isHistory ? "history-category-filter" : "active-category-filter"}
          labelText="Category"
          size="md"
          value={selectedCategory}
          onChange={(e) => onCategoryChange(e.target.value)}
        >
          <SelectItem value="all" text="All Categories" />
          <SelectItem value="Assignment" text="Assignment" />
          <SelectItem value="Attendance" text="Attendance" />
          <SelectItem value="Examination" text="Examination" />
          <SelectItem value="Event" text="Event" />
        </Select>

        {!isHistory && (
          <Select
            id="active-status-filter"
            labelText="Read Status"
            size="md"
            value={statusFilter}
            onChange={(e) =>
              onStatusChange(e.target.value as NotificationStatusFilter)
            }
          >
            <SelectItem value="all" text="All (Read & Unread)" />
            <SelectItem value="unread" text="Unread Only" />
            <SelectItem value="read" text="Read Only" />
          </Select>
        )}

        {!isHistory && unreadCount > 0 && (
          <Button
            kind="tertiary"
            size="md"
            renderIcon={CheckmarkOutline}
            onClick={onMarkAllRead}
          >
            Mark All Read
          </Button>
        )}
      </div>
    </div>
  );
}
