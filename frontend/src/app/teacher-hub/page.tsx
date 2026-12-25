"use client";

import React, { useEffect, useState } from "react";
import "@carbon/styles/css/styles.css";
import {
  Button,
  Checkbox,
  Form,
  Header,
  HeaderName,
  InlineNotification,
  Modal,
  Select,
  SelectItem,
  Stack,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tag,
  TextArea,
  TextInput,
  Theme,
  Tile,
} from "@carbon/react";
import {
  Add,
  Bullhorn,
  CheckmarkFilled,
  DocumentTasks,
  Notification as NotificationIcon,
  Send,
} from "@carbon/icons-react";

import { API_BASE as ROOT_API_BASE, authFetch } from "@/lib/api";

const API_BASE = `${ROOT_API_BASE}/teacher-hub`;

const CLASS_GROUPS = [
  "Grade 10-A",
  "Grade 10-B",
  "Grade 11-A",
  "Literature Honors",
  "STEM Club",
];

type Announcement = {
  id: string;
  title: string;
  content: string;
  target_groups: string[];
  status: "published" | "draft";
  created_at: string;
  published_at: string | null;
};

type Assignment = {
  id: string;
  title: string;
  instructions: string;
  subject: string;
  class_name: string;
  due_date: string;
  created_at: string;
};

type Submission = {
  id: string;
  assignment_id: string;
  assignment_title: string;
  student_name: string;
  student_id: string;
  class_name: string;
  submitted_at: string;
  artifact_note: string;
  completion_status: "pending" | "submitted" | "completed" | "needs_revision";
  feedback: string;
};

type TeacherNotification = {
  id: string;
  category: "submission" | "timetable" | "admin_notice";
  title: string;
  message: string;
  created_at: string;
  read: boolean;
};

const STATUS_TAG_TYPE: Record<
  Submission["completion_status"],
  "gray" | "blue" | "green" | "red"
> = {
  pending: "gray",
  submitted: "blue",
  completed: "green",
  needs_revision: "red",
};

const NOTIF_TAG_TYPE: Record<
  TeacherNotification["category"],
  "blue" | "purple" | "teal"
> = {
  submission: "blue",
  timetable: "purple",
  admin_notice: "teal",
};

export default function TeacherHubPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [notifications, setNotifications] = useState<TeacherNotification[]>([]);
  const [toast, setToast] = useState<{
    kind: "success" | "error";
    title: string;
    subtitle: string;
  } | null>(null);

  // FR-25: Announcement form
  const [annTitle, setAnnTitle] = useState("");
  const [annContent, setAnnContent] = useState("");
  const [annGroups, setAnnGroups] = useState<string[]>(["Grade 10-A"]);
  const [annPublishNow, setAnnPublishNow] = useState(true);

  // FR-26: Assignment form
  const [asgTitle, setAsgTitle] = useState("");
  const [asgSubject, setAsgSubject] = useState("Mathematics");
  const [asgClass, setAsgClass] = useState("Grade 10-A");
  const [asgDueDate, setAsgDueDate] = useState("2026-12-24");
  const [asgInstructions, setAsgInstructions] = useState("");

  // FR-27: Submission review modal
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [reviewStatus, setReviewStatus] =
    useState<Submission["completion_status"]>("completed");
  const [reviewFeedback, setReviewFeedback] = useState("");

  // FR-28: Notification filter
  const [notifFilter, setNotifFilter] = useState<string>("all");

  async function loadAll() {
    try {
      const [annRes, asgRes, subRes, notRes] = await Promise.all([
        authFetch(`${API_BASE}/announcements`),
        authFetch(`${API_BASE}/assignments`),
        authFetch(`${API_BASE}/submissions`),
        authFetch(`${API_BASE}/notifications`),
      ]);
      if (annRes.ok) setAnnouncements(await annRes.json());
      if (asgRes.ok) setAssignments(await asgRes.json());
      if (subRes.ok) setSubmissions(await subRes.json());
      if (notRes.ok) setNotifications(await notRes.json());
    } catch {
      setToast({
        kind: "error",
        title: "Backend unreachable",
        subtitle: "Make sure FastAPI is running on http://localhost:8000.",
      });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function toggleGroup(group: string) {
    setAnnGroups((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]
    );
  }

  async function handleCreateAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim() || annGroups.length === 0) {
      setToast({
        kind: "error",
        title: "Missing fields",
        subtitle: "Provide a title, message, and at least one target class/group.",
      });
      return;
    }
    const res = await authFetch(`${API_BASE}/announcements`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: annTitle,
        content: annContent,
        target_groups: annGroups,
        publish_now: annPublishNow,
      }),
    });
    if (res.ok) {
      const created: Announcement = await res.json();
      setAnnouncements((prev) => [created, ...prev]);
      setAnnTitle("");
      setAnnContent("");
      setToast({
        kind: "success",
        title: annPublishNow ? "Announcement published" : "Draft saved",
        subtitle: `"${created.title}" is ready.`,
      });
    }
  }

  async function handlePublishDraft(id: string) {
    const res = await authFetch(`${API_BASE}/announcements/${id}/publish`, {
      method: "POST",
    });
    if (res.ok) {
      const updated: Announcement = await res.json();
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === id ? updated : a))
      );
      setToast({
        kind: "success",
        title: "Announcement published",
        subtitle: `"${updated.title}" is now live.`,
      });
    }
  }

  async function handleCreateAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!asgTitle.trim() || !asgInstructions.trim()) {
      setToast({
        kind: "error",
        title: "Missing fields",
        subtitle: "Provide an assignment title and instructions.",
      });
      return;
    }
    const res = await authFetch(`${API_BASE}/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: asgTitle,
        instructions: asgInstructions,
        subject: asgSubject,
        class_name: asgClass,
        due_date: asgDueDate,
      }),
    });
    if (res.ok) {
      const created: Assignment = await res.json();
      setAssignments((prev) => [created, ...prev]);
      setAsgTitle("");
      setAsgInstructions("");
      setToast({
        kind: "success",
        title: "Assignment created",
        subtitle: `"${created.title}" assigned to ${created.class_name}.`,
      });
    }
  }

  function openReviewModal(sub: Submission) {
    setSelectedSub(sub);
    setReviewStatus(sub.completion_status);
    setReviewFeedback(sub.feedback);
  }

  async function handleSaveReview() {
    if (!selectedSub) return;
    const res = await authFetch(`${API_BASE}/submissions/${selectedSub.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        completion_status: reviewStatus,
        feedback: reviewFeedback,
      }),
    });
    if (res.ok) {
      const updated: Submission = await res.json();
      setSubmissions((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      setSelectedSub(null);
      setToast({
        kind: "success",
        title: "Submission updated",
        subtitle: `Recorded status "${updated.completion_status}" for ${updated.student_name}.`,
      });
    }
  }

  async function handleMarkRead(id: string) {
    const res = await authFetch(`${API_BASE}/notifications/${id}/read`, {
      method: "PATCH",
    });
    if (res.ok) {
      const updated: TeacherNotification = await res.json();
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? updated : n))
      );
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visibleNotifications =
    notifFilter === "all"
      ? notifications
      : notifications.filter((n) => n.category === notifFilter);

  return (
    <Theme theme="g10">
      <div style={{ minHeight: "100vh", backgroundColor: "#f4f4f4" }}>
        <Header aria-label="Proxima Class ERP">
          <HeaderName href="/" prefix="Proxima">
            Teacher Hub — Announcements, Assignments & Notifications
          </HeaderName>
        </Header>

        <main style={{ padding: "5rem 2rem 3rem", maxWidth: "1200px", margin: "0 auto" }}>
          {toast && (
            <div style={{ marginBottom: "1rem" }}>
              <InlineNotification
                kind={toast.kind}
                title={toast.title}
                subtitle={toast.subtitle}
                onCloseButtonClick={() => setToast(null)}
              />
            </div>
          )}

          <Tabs>
            <TabList aria-label="Teacher Hub Sections">
              <Tab renderIcon={Bullhorn}>Announcements</Tab>
              <Tab renderIcon={DocumentTasks}>Assignments</Tab>
              <Tab renderIcon={CheckmarkFilled}>Submissions</Tab>
              <Tab renderIcon={NotificationIcon}>
                Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
              </Tab>
            </TabList>

            <TabPanels>
              {/* FR-25: Announcements */}
              <TabPanel>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: "1.5rem", marginTop: "1rem" }}>
                  <Tile>
                    <h3 style={{ marginBottom: "1rem", fontSize: "1.125rem", fontWeight: 600 }}>
                      Create Announcement
                    </h3>
                    <Form onSubmit={handleCreateAnnouncement}>
                      <Stack gap={5}>
                        <TextInput
                          id="ann-title"
                          labelText="Title"
                          placeholder="e.g., Mid-Term Lab Schedule"
                          value={annTitle}
                          onChange={(e) => setAnnTitle(e.target.value)}
                          required
                        />
                        <TextArea
                          id="ann-content"
                          labelText="Announcement Message"
                          placeholder="Write details for selected classes or groups..."
                          rows={4}
                          value={annContent}
                          onChange={(e) => setAnnContent(e.target.value)}
                          required
                        />
                        <div>
                          <p style={{ fontSize: "0.75rem", marginBottom: "0.5rem", color: "#525252" }}>
                            Target Classes / Groups
                          </p>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
                            {CLASS_GROUPS.map((grp) => (
                              <Checkbox
                                key={grp}
                                id={`grp-${grp}`}
                                labelText={grp}
                                checked={annGroups.includes(grp)}
                                onChange={() => toggleGroup(grp)}
                              />
                            ))}
                          </div>
                        </div>
                        <Checkbox
                          id="ann-publish-now"
                          labelText="Publish immediately"
                          checked={annPublishNow}
                          onChange={(_, { checked }) => setAnnPublishNow(checked)}
                        />
                        <Button type="submit" renderIcon={Send}>
                          {annPublishNow ? "Publish Announcement" : "Save as Draft"}
                        </Button>
                      </Stack>
                    </Form>
                  </Tile>

                  <Stack gap={4}>
                    {announcements.map((ann) => (
                      <Tile key={ann.id}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                          <h4 style={{ fontSize: "1rem", fontWeight: 600 }}>{ann.title}</h4>
                          <Tag type={ann.status === "published" ? "green" : "gray"}>
                            {ann.status.toUpperCase()}
                          </Tag>
                        </div>
                        <p style={{ marginBottom: "0.75rem", color: "#393939" }}>{ann.content}</p>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                          <div style={{ display: "flex", gap: "0.25rem", flexWrap: "wrap" }}>
                            {ann.target_groups.map((g) => (
                              <Tag key={g} type="blue" size="sm">
                                {g}
                              </Tag>
                            ))}
                          </div>
                          {ann.status === "draft" && (
                            <Button
                              size="sm"
                              kind="tertiary"
                              onClick={() => handlePublishDraft(ann.id)}
                            >
                              Publish Now
                            </Button>
                          )}
                        </div>
                      </Tile>
                    ))}
                  </Stack>
                </div>
              </TabPanel>

              {/* FR-26: Assignments */}
              <TabPanel>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: "1.5rem", marginTop: "1rem" }}>
                  <Tile>
                    <h3 style={{ marginBottom: "1rem", fontSize: "1.125rem", fontWeight: 600 }}>
                      Create Assignment
                    </h3>
                    <Form onSubmit={handleCreateAssignment}>
                      <Stack gap={5}>
                        <TextInput
                          id="asg-title"
                          labelText="Assignment Title"
                          placeholder="e.g., Chapter 5 Worksheet"
                          value={asgTitle}
                          onChange={(e) => setAsgTitle(e.target.value)}
                          required
                        />
                        <TextInput
                          id="asg-subject"
                          labelText="Subject"
                          value={asgSubject}
                          onChange={(e) => setAsgSubject(e.target.value)}
                          required
                        />
                        <Select
                          id="asg-class"
                          labelText="Class"
                          value={asgClass}
                          onChange={(e) => setAsgClass(e.target.value)}
                        >
                          {CLASS_GROUPS.map((c) => (
                            <SelectItem key={c} value={c} text={c} />
                          ))}
                        </Select>
                        <TextInput
                          id="asg-due"
                          labelText="Due Date"
                          type="date"
                          value={asgDueDate}
                          onChange={(e) => setAsgDueDate(e.target.value)}
                          required
                        />
                        <TextArea
                          id="asg-instructions"
                          labelText="Instructions"
                          placeholder="Detailed instructions for students..."
                          rows={4}
                          value={asgInstructions}
                          onChange={(e) => setAsgInstructions(e.target.value)}
                          required
                        />
                        <Button type="submit" renderIcon={Add}>
                          Create Assignment
                        </Button>
                      </Stack>
                    </Form>
                  </Tile>

                  <Stack gap={4}>
                    {assignments.map((asg) => (
                      <Tile key={asg.id}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                          <h4 style={{ fontSize: "1rem", fontWeight: 600 }}>{asg.title}</h4>
                          <Tag type="purple">Due: {asg.due_date}</Tag>
                        </div>
                        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.5rem" }}>
                          <Tag type="teal" size="sm">{asg.subject}</Tag>
                          <Tag type="blue" size="sm">{asg.class_name}</Tag>
                        </div>
                        <p style={{ color: "#393939" }}>{asg.instructions}</p>
                      </Tile>
                    ))}
                  </Stack>
                </div>
              </TabPanel>

              {/* FR-27: Student Submissions */}
              <TabPanel>
                <div style={{ marginTop: "1rem" }}>
                  <Stack gap={4}>
                    {submissions.map((sub) => (
                      <Tile key={sub.id}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
                          <div>
                            <h4 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.25rem" }}>
                              {sub.student_name} ({sub.student_id}) — {sub.assignment_title}
                            </h4>
                            <p style={{ fontSize: "0.875rem", color: "#525252", marginBottom: "0.5rem" }}>
                              Class: {sub.class_name} | {sub.artifact_note}
                            </p>
                            {sub.feedback && (
                              <p style={{ fontSize: "0.875rem", color: "#161616" }}>
                                <strong>Feedback:</strong> {sub.feedback}
                              </p>
                            )}
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                            <Tag type={STATUS_TAG_TYPE[sub.completion_status]}>
                              {sub.completion_status.replace("_", " ").toUpperCase()}
                            </Tag>
                            <Button size="sm" kind="secondary" onClick={() => openReviewModal(sub)}>
                              Record Feedback
                            </Button>
                          </div>
                        </div>
                      </Tile>
                    ))}
                  </Stack>
                </div>
              </TabPanel>

              {/* FR-28: Notifications */}
              <TabPanel>
                <div style={{ marginTop: "1rem" }}>
                  <div style={{ maxWidth: "260px", marginBottom: "1rem" }}>
                    <Select
                      id="notif-filter"
                      labelText="Filter by Type"
                      value={notifFilter}
                      onChange={(e) => setNotifFilter(e.target.value)}
                    >
                      <SelectItem value="all" text="All Notifications" />
                      <SelectItem value="submission" text="New Submissions" />
                      <SelectItem value="timetable" text="Timetable Changes" />
                      <SelectItem value="admin_notice" text="Administrative Notices" />
                    </Select>
                  </div>

                  <Stack gap={4}>
                    {visibleNotifications.map((notif) => (
                      <Tile key={notif.id}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                              <Tag type={NOTIF_TAG_TYPE[notif.category]} size="sm">
                                {notif.category.replace("_", " ").toUpperCase()}
                              </Tag>
                              <h4 style={{ fontSize: "1rem", fontWeight: 600 }}>{notif.title}</h4>
                              {!notif.read && <Tag type="red" size="sm">NEW</Tag>}
                            </div>
                            <p style={{ color: "#393939" }}>{notif.message}</p>
                          </div>
                          {!notif.read && (
                            <Button size="sm" kind="ghost" onClick={() => handleMarkRead(notif.id)}>
                              Mark as Read
                            </Button>
                          )}
                        </div>
                      </Tile>
                    ))}
                  </Stack>
                </div>
              </TabPanel>
            </TabPanels>
          </Tabs>

          <Modal
            open={!!selectedSub}
            modalHeading={
              selectedSub
                ? `Review Submission — ${selectedSub.student_name}`
                : "Review Submission"
            }
            primaryButtonText="Save Review"
            secondaryButtonText="Cancel"
            onRequestClose={() => setSelectedSub(null)}
            onRequestSubmit={handleSaveReview}
          >
            <Stack gap={5}>
              <Select
                id="review-status"
                labelText="Completion Status"
                value={reviewStatus}
                onChange={(e) =>
                  setReviewStatus(e.target.value as Submission["completion_status"])
                }
              >
                <SelectItem value="pending" text="Pending" />
                <SelectItem value="submitted" text="Submitted" />
                <SelectItem value="completed" text="Completed" />
                <SelectItem value="needs_revision" text="Needs Revision" />
              </Select>
              <TextArea
                id="review-feedback"
                labelText="Teacher Feedback"
                rows={4}
                value={reviewFeedback}
                onChange={(e) => setReviewFeedback(e.target.value)}
                placeholder="Enter constructive feedback for the student..."
              />
            </Stack>
          </Modal>
        </main>
      </div>
    </Theme>
  );
}
