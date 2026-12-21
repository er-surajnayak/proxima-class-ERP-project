"use client";

import "@carbon/styles/css/styles.css";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Button,
  Checkbox,
  Column,
  Content,
  ContentSwitcher,
  Grid,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderMenuItem,
  HeaderName,
  HeaderNavigation,
  InlineLoading,
  InlineNotification,
  Modal,
  Search,
  Select,
  SelectItem,
  Switch,
  Tag,
  TextArea,
  TextInput,
  Theme,
  Tile,
  Toggle,
} from "@carbon/react";
import {
  Add,
  Asleep,
  Attachment,
  Chat,
  CheckmarkFilled,
  CheckmarkOutline,
  Document,
  Edit,
  Light,
  Pin,
  PinFilled,
  Renew,
  Reset,
  Send,
  ThumbsUp,
  TrashCan,
} from "@carbon/icons-react";
import {
  AttachmentMeta,
  ChatboxStats,
  ChatMessage,
  ConversationDetail,
  ConversationStatus,
  ConversationSummary,
  DirectoryResponse,
  MessagePriority,
  SenderRole,
  chatboxApi,
  getWebSocketUrl,
} from "@/lib/chatboxApi";

type FilterTab = "all" | "unread" | "pinned" | "resolved";

const QUICK_REPLIES = [
  "Could we schedule a 15-minute PTM slot this week?",
  "Notifying planned absence — please share homework to cover.",
  "Could you share the revision worksheet for this topic?",
  "Thank you for the prompt update!",
];

const SAMPLE_ATTACHMENTS: AttachmentMeta[] = [
  {
    id: "sample_leave",
    name: "Parent_Leave_Note.pdf",
    file_type: "pdf",
    size_label: "96 KB",
  },
  {
    id: "sample_hw",
    name: "Homework_Question_Ref.png",
    file_type: "png",
    size_label: "218 KB",
  },
];

function getInitials(name: string): string {
  const parts = name
    .replace(/^(Dr\.|Prof\.|Mr\.|Mrs\.|Ms\.)\s+/i, "")
    .trim()
    .split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "Yesterday";
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

function formatDateHeading(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function topicTagType(
  topic: string
): "blue" | "teal" | "purple" | "cyan" | "magenta" | "gray" {
  switch (topic) {
    case "Attendance":
      return "purple";
    case "Academics & Marks":
      return "blue";
    case "Homework & Notes":
      return "teal";
    case "PTM Request":
      return "cyan";
    case "Fees & Transport":
      return "magenta";
    default:
      return "gray";
  }
}

export default function ParentChatboxApp() {
  const [darkMode, setDarkMode] = useState(false);
  const [directory, setDirectory] = useState<DirectoryResponse | null>(null);
  const [stats, setStats] = useState<ChatboxStats | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeThread, setActiveThread] = useState<ConversationDetail | null>(null);

  const [studentFilter, setStudentFilter] = useState<string>("all");
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [searchText, setSearchText] = useState<string>("");

  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [loadingThread, setLoadingThread] = useState<boolean>(false);
  const [sending, setSending] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Composer state
  const [draft, setDraft] = useState<string>("");
  const [isUrgent, setIsUrgent] = useState<boolean>(false);
  const [attachments, setAttachments] = useState<AttachmentMeta[]>([]);
  const [autoReply, setAutoReply] = useState<boolean>(true);
  const [actingRole, setActingRole] = useState<SenderRole>("parent");

  // Edit message state
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState<string>("");

  // New conversation modal state
  const [isNewModalOpen, setIsNewModalOpen] = useState<boolean>(false);
  const [newStudentId, setNewStudentId] = useState<string>("");
  const [newTeacherId, setNewTeacherId] = useState<string>("");
  const [newTopic, setNewTopic] = useState<string>("General");
  const [newSubject, setNewSubject] = useState<string>("");
  const [newInitialMessage, setNewInitialMessage] = useState<string>("");
  const [newPriority, setNewPriority] = useState<MessagePriority>("normal");
  const [creatingConv, setCreatingConv] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const refreshDirectoryAndStats = useCallback(async () => {
    const [dir, st] = await Promise.all([
      chatboxApi.getDirectory(),
      chatboxApi.getStats(),
    ]);
    setDirectory(dir);
    setStats(st);
    setNewStudentId((prev) => prev || dir.students[0]?.id || "");
    setNewTeacherId((prev) => prev || dir.teachers[0]?.id || "");
  }, []);

  const refreshConversations = useCallback(async () => {
    const list = await chatboxApi.listConversations({
      student_id: studentFilter === "all" ? undefined : studentFilter,
      status: filterTab === "resolved" ? "resolved" : undefined,
      unread_only: filterTab === "unread",
      pinned_only: filterTab === "pinned",
      search: searchText || undefined,
    });
    setConversations(list);
    setSelectedId((prev) => {
      const next =
        prev && list.some((c) => c.id === prev)
          ? prev
          : list.length > 0
            ? list[0].id
            : null;
      if (!next) setActiveThread(null);
      return next;
    });
    setErrorMsg(null);
    setLoadingList(false);
  }, [studentFilter, filterTab, searchText]);

  const refreshThread = useCallback(async (conversationId: string) => {
    const detail = await chatboxApi.getConversation(conversationId, true);
    setActiveThread(detail);
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId ? { ...c, unread_count: 0 } : c
      )
    );
    const st = await chatboxApi.getStats();
    setStats(st);
    setLoadingThread(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([chatboxApi.getDirectory(), chatboxApi.getStats()])
      .then(([dir, st]) => {
        if (!active) return;
        setDirectory(dir);
        setStats(st);
        setNewStudentId((prev) => prev || dir.students[0]?.id || "");
        setNewTeacherId((prev) => prev || dir.teachers[0]?.id || "");
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? `${err.message}. Make sure the FastAPI backend is running on http://localhost:8000.`
            : "Failed to initialize chatbox directory."
        );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    chatboxApi
      .listConversations({
        student_id: studentFilter === "all" ? undefined : studentFilter,
        status: filterTab === "resolved" ? "resolved" : undefined,
        unread_only: filterTab === "unread",
        pinned_only: filterTab === "pinned",
        search: searchText || undefined,
      })
      .then((list) => {
        if (!active) return;
        setConversations(list);
        setSelectedId((prev) => {
          const next =
            prev && list.some((c) => c.id === prev)
              ? prev
              : list.length > 0
                ? list[0].id
                : null;
          if (!next) setActiveThread(null);
          return next;
        });
        setErrorMsg(null);
        setLoadingList(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? `${err.message}. Ensure the FastAPI server is running on localhost:8000.`
            : "Unable to load conversations."
        );
        setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [studentFilter, filterTab, searchText]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    chatboxApi
      .getConversation(selectedId, true)
      .then(async (detail) => {
        if (!active) return;
        setActiveThread(detail);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === selectedId ? { ...c, unread_count: 0 } : c
          )
        );
        const st = await chatboxApi.getStats();
        if (active) setStats(st);
        setLoadingThread(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to load conversation."
        );
        setLoadingThread(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  // WebSocket subscription for live updates on the active conversation
  useEffect(() => {
    if (!selectedId) return;

    try {
      const ws = new WebSocket(getWebSocketUrl(selectedId));
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data as string) as {
            event?: string;
            message?: ChatMessage;
            auto_reply?: ChatMessage | null;
            conversation?: ConversationSummary;
          };

          if (payload.event === "message_created" && payload.message) {
            const incoming = [payload.message];
            if (payload.auto_reply) incoming.push(payload.auto_reply);

            setActiveThread((prev) => {
              if (!prev || prev.id !== selectedId) return prev;
              const existingIds = new Set(prev.messages.map((m) => m.id));
              const fresh = incoming.filter((m) => !existingIds.has(m.id));
              if (fresh.length === 0) return prev;
              return {
                ...prev,
                ...(payload.conversation ?? {}),
                messages: [...prev.messages, ...fresh],
              };
            });
          } else if (
            (payload.event === "message_updated" ||
              payload.event === "message_deleted") &&
            payload.message
          ) {
            const updatedMsg = payload.message;
            setActiveThread((prev) => {
              if (!prev || prev.id !== selectedId) return prev;
              return {
                ...prev,
                messages: prev.messages.map((m) =>
                  m.id === updatedMsg.id ? updatedMsg : m
                ),
              };
            });
          } else if (
            payload.event === "conversation_updated" &&
            payload.conversation
          ) {
            const updatedConv = payload.conversation;
            setActiveThread((prev) =>
              prev && prev.id === updatedConv.id ? { ...prev, ...updatedConv } : prev
            );
          }
        } catch {
          // ignore malformed WS frames
        }
      };

      ws.onerror = () => {
        // Fallback to REST responses smoothly without disrupting UX
      };

      return () => {
        ws.close();
        wsRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, [selectedId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length]);

  async function handleRefreshAll() {
    setLoadingList(true);
    try {
      await Promise.all([refreshDirectoryAndStats(), refreshConversations()]);
      if (selectedId) {
        setLoadingThread(true);
        await refreshThread(selectedId);
      }
      setStatusMsg("Synced latest conversations with FastAPI backend.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to refresh conversations."
      );
      setLoadingList(false);
      setLoadingThread(false);
    }
  }

  async function handleSendMessage(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!activeThread || !draft.trim() || sending) return;

    setSending(true);
    setErrorMsg(null);
    try {
      const res = await chatboxApi.sendMessage(activeThread.id, {
        content: draft.trim(),
        sender_role: actingRole,
        priority: isUrgent ? "urgent" : "normal",
        attachments,
        simulate_teacher_reply: actingRole === "parent" ? autoReply : false,
      });

      setActiveThread((prev) => {
        if (!prev || prev.id !== activeThread.id) return prev;
        const ids = new Set(prev.messages.map((m) => m.id));
        const nextMsgs = [...prev.messages];
        if (!ids.has(res.message.id)) nextMsgs.push(res.message);
        if (res.auto_reply && !ids.has(res.auto_reply.id)) {
          nextMsgs.push(res.auto_reply);
        }
        return {
          ...prev,
          ...res.conversation,
          messages: nextMsgs,
        };
      });

      setDraft("");
      setIsUrgent(false);
      setAttachments([]);
      await Promise.all([refreshConversations(), refreshDirectoryAndStats()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  }

  async function handleTogglePin(conv: ConversationSummary) {
    try {
      const updated = await chatboxApi.updateConversation(conv.id, {
        is_pinned: !conv.is_pinned,
      });
      setConversations((prev) =>
        prev
          .map((c) => (c.id === conv.id ? updated : c))
          .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
      );
      if (activeThread?.id === conv.id) {
        setActiveThread((prev) => (prev ? { ...prev, ...updated } : prev));
      }
      const st = await chatboxApi.getStats();
      setStats(st);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update pin.");
    }
  }

  async function handleToggleStatus(conv: ConversationSummary) {
    const nextStatus: ConversationStatus =
      conv.status === "open" ? "resolved" : "open";
    try {
      const updated = await chatboxApi.updateConversation(conv.id, {
        status: nextStatus,
      });
      if (activeThread?.id === conv.id) {
        setActiveThread((prev) => (prev ? { ...prev, ...updated } : prev));
      }
      await Promise.all([refreshConversations(), refreshDirectoryAndStats()]);
      setStatusMsg(
        nextStatus === "resolved"
          ? "Thread marked as resolved."
          : "Thread reopened."
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update thread status."
      );
    }
  }

  async function handleAcknowledgeMessage(msg: ChatMessage) {
    if (!activeThread) return;
    const nextReaction = msg.reaction ? "" : "Acknowledged";
    try {
      const updated = await chatboxApi.updateMessage(activeThread.id, msg.id, {
        reaction: nextReaction,
      });
      setActiveThread((prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.map((m) =>
                m.id === updated.id ? updated : m
              ),
            }
          : prev
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update reaction."
      );
    }
  }

  async function handleSaveEdit(msgId: string) {
    if (!activeThread || !editingContent.trim()) return;
    try {
      const updated = await chatboxApi.updateMessage(activeThread.id, msgId, {
        content: editingContent.trim(),
      });
      setActiveThread((prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.map((m) =>
                m.id === updated.id ? updated : m
              ),
            }
          : prev
      );
      setEditingMsgId(null);
      setEditingContent("");
      await refreshConversations();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to edit message.");
    }
  }

  async function handleDeleteMessage(msgId: string) {
    if (!activeThread) return;
    try {
      const deleted = await chatboxApi.deleteMessage(activeThread.id, msgId);
      setActiveThread((prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.map((m) =>
                m.id === deleted.id ? deleted : m
              ),
            }
          : prev
      );
      await refreshConversations();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to delete message."
      );
    }
  }

  async function handleCreateConversation() {
    if (
      !newStudentId ||
      !newTeacherId ||
      !newSubject.trim() ||
      !newInitialMessage.trim()
    ) {
      return;
    }
    setCreatingConv(true);
    setErrorMsg(null);
    try {
      const created = await chatboxApi.createConversation({
        student_id: newStudentId,
        teacher_id: newTeacherId,
        topic: newTopic,
        subject_line: newSubject.trim(),
        initial_message: newInitialMessage.trim(),
        priority: newPriority,
        simulate_teacher_reply: autoReply,
      });
      setIsNewModalOpen(false);
      setNewSubject("");
      setNewInitialMessage("");
      setNewPriority("normal");
      setFilterTab("all");
      setStudentFilter("all");
      await Promise.all([refreshConversations(), refreshDirectoryAndStats()]);
      setSelectedId(created.id);
      setActiveThread(created);
      setStatusMsg(`Started conversation with ${created.teacher.name}.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to start conversation."
      );
    } finally {
      setCreatingConv(false);
    }
  }

  function addSampleAttachment() {
    const next =
      SAMPLE_ATTACHMENTS[attachments.length % SAMPLE_ATTACHMENTS.length];
    if (attachments.some((a) => a.id === next.id)) return;
    setAttachments((prev) => [...prev, next]);
  }

  const groupedMessages = useMemo(() => {
    if (!activeThread) return [];
    const groups: { heading: string; items: ChatMessage[] }[] = [];
    for (const msg of activeThread.messages) {
      const heading = formatDateHeading(msg.created_at);
      const lastGroup = groups[groups.length - 1];
      if (!lastGroup || lastGroup.heading !== heading) {
        groups.push({ heading, items: [msg] });
      } else {
        lastGroup.items.push(msg);
      }
    }
    return groups;
  }, [activeThread]);

  const filterIndexMap: Record<FilterTab, number> = {
    all: 0,
    unread: 1,
    pinned: 2,
    resolved: 3,
  };
  const indexToFilter: FilterTab[] = ["all", "unread", "pinned", "resolved"];

  return (
    <Theme theme={darkMode ? "g90" : "g10"}>
      <div
        style={{
          minHeight: "100vh",
          backgroundColor: "var(--cds-background)",
          color: "var(--cds-text-primary)",
        }}
      >
        <Theme theme="g100">
          <Header aria-label="Proxima Class Parent Chatbox">
            <HeaderName href="/parent" prefix="Proxima Class">
              Parent Teacher Chatbox
            </HeaderName>
            <HeaderNavigation aria-label="Portal Navigation">
              <HeaderMenuItem as={Link} href="/">
                Home
              </HeaderMenuItem>
              <HeaderMenuItem as={Link} href="/parent">
                Parent Portal
              </HeaderMenuItem>
              <HeaderMenuItem as={Link} href="/parent/chatbox" isActive>
                Chatbox
              </HeaderMenuItem>
            </HeaderNavigation>
            <HeaderGlobalBar>
              <HeaderGlobalAction
                aria-label="Refresh conversations"
                tooltipAlignment="end"
                onClick={handleRefreshAll}
              >
                <Renew size={20} />
              </HeaderGlobalAction>
              <HeaderGlobalAction
                aria-label={darkMode ? "Switch to light theme" : "Switch to dark theme"}
                tooltipAlignment="end"
                onClick={() => setDarkMode((prev) => !prev)}
              >
                {darkMode ? <Light size={20} /> : <Asleep size={20} />}
              </HeaderGlobalAction>
            </HeaderGlobalBar>
          </Header>
        </Theme>

        <Content
          style={{
            paddingTop: "4.25rem",
            paddingBottom: "2rem",
            backgroundColor: "var(--cds-background)",
          }}
        >
          <Grid fullWidth>
            {/* Title & Parent Context Bar */}
            <Column lg={16} md={8} sm={4} style={{ marginBottom: "1rem" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "1rem",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Chat size={24} />
                    <h1 style={{ fontSize: "1.75rem", fontWeight: 400, margin: 0 }}>
                      Teacher Chatbox
                    </h1>
                    <Tag type="blue" size="sm">
                      P-Chatbox
                    </Tag>
                  </div>
                  <p
                    style={{
                      marginTop: "0.25rem",
                      fontSize: "0.875rem",
                      color: "var(--cds-text-secondary)",
                    }}
                  >
                    {directory
                      ? `Signed in as ${directory.parent_name} · Direct messaging with class & subject teachers`
                      : "Connecting to FastAPI chatbox service..."}
                  </p>
                </div>

                <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                  <Button
                    kind="primary"
                    size="md"
                    renderIcon={Add}
                    onClick={() => setIsNewModalOpen(true)}
                  >
                    New Conversation
                  </Button>
                </div>
              </div>
            </Column>

            {/* Notifications */}
            {errorMsg && (
              <Column lg={16} md={8} sm={4} style={{ marginBottom: "1rem" }}>
                <InlineNotification
                  kind="error"
                  title="Backend Connection Issue"
                  subtitle={errorMsg}
                  onCloseButtonClick={() => setErrorMsg(null)}
                />
              </Column>
            )}

            {statusMsg && (
              <Column lg={16} md={8} sm={4} style={{ marginBottom: "1rem" }}>
                <InlineNotification
                  kind="success"
                  title="Updated"
                  subtitle={statusMsg}
                  onCloseButtonClick={() => setStatusMsg(null)}
                />
              </Column>
            )}

            {/* Carbon KPI Summary Tiles */}
            <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile>
                <div style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary)" }}>
                  ACTIVE THREADS
                </div>
                <div style={{ fontSize: "1.75rem", fontWeight: 600, marginTop: "0.25rem" }}>
                  {stats ? stats.open_conversations : "—"}
                  <span
                    style={{
                      fontSize: "0.875rem",
                      fontWeight: 400,
                      color: "var(--cds-text-secondary)",
                      marginLeft: "0.35rem",
                    }}
                  >
                    / {stats ? stats.total_conversations : "—"} total
                  </span>
                </div>
              </Tile>
            </Column>
            <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile>
                <div style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary)" }}>
                  UNREAD REPLIES
                </div>
                <div
                  style={{
                    fontSize: "1.75rem",
                    fontWeight: 600,
                    marginTop: "0.25rem",
                    color:
                      stats && stats.unread_messages > 0
                        ? "var(--cds-link-primary)"
                        : "inherit",
                  }}
                >
                  {stats ? stats.unread_messages : "—"}
                </div>
              </Tile>
            </Column>
            <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile>
                <div style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary)" }}>
                  PINNED CONVERSATIONS
                </div>
                <div style={{ fontSize: "1.75rem", fontWeight: 600, marginTop: "0.25rem" }}>
                  {stats ? stats.pinned_conversations : "—"}
                </div>
              </Tile>
            </Column>
            <Column lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile>
                <div style={{ fontSize: "0.75rem", color: "var(--cds-text-secondary)" }}>
                  TEACHERS ONLINE
                </div>
                <div
                  style={{
                    fontSize: "1.75rem",
                    fontWeight: 600,
                    marginTop: "0.25rem",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  <span>{stats ? stats.online_teachers : "—"}</span>
                  <Tag type="green" size="sm">
                    Available
                  </Tag>
                </div>
              </Tile>
            </Column>

            {/* Left Sidebar: Filters & Thread List */}
            <Column lg={5} md={8} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile style={{ padding: "1rem", height: "100%" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  <Select
                    id="student-filter"
                    labelText="Filter by Student"
                    size="sm"
                    value={studentFilter}
                    onChange={(e) => setStudentFilter(e.target.value)}
                  >
                    <SelectItem value="all" text="All Children" />
                    {(directory?.students ?? []).map((s) => (
                      <SelectItem
                        key={s.id}
                        value={s.id}
                        text={`${s.name} (${s.grade}-${s.section})`}
                      />
                    ))}
                  </Select>

                  <Search
                    id="chatbox-search"
                    labelText="Search conversations"
                    placeholder="Search teacher, topic, or text..."
                    size="sm"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onClear={() => setSearchText("")}
                  />

                  <ContentSwitcher
                    size="sm"
                    selectedIndex={filterIndexMap[filterTab]}
                    onChange={(e) => {
                      if (typeof e.index === "number") {
                        setFilterTab(indexToFilter[e.index]);
                      }
                    }}
                  >
                    <Switch name="all" text="All" />
                    <Switch name="unread" text="Unread" />
                    <Switch name="pinned" text="Pinned" />
                    <Switch name="resolved" text="Resolved" />
                  </ContentSwitcher>
                </div>

                <div
                  style={{
                    marginTop: "1rem",
                    maxHeight: "540px",
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                  }}
                >
                  {loadingList ? (
                    <div style={{ padding: "1.5rem 0" }}>
                      <InlineLoading description="Loading threads..." />
                    </div>
                  ) : conversations.length === 0 ? (
                    <div
                      style={{
                        padding: "2rem 1rem",
                        textAlign: "center",
                        border: "1px dashed var(--cds-border-subtle)",
                      }}
                    >
                      <p style={{ fontSize: "0.875rem", color: "var(--cds-text-secondary)" }}>
                        No matching conversations found.
                      </p>
                      <Button
                        kind="tertiary"
                        size="sm"
                        style={{ marginTop: "0.75rem" }}
                        onClick={() => setIsNewModalOpen(true)}
                      >
                        Start a new thread
                      </Button>
                    </div>
                  ) : (
                    conversations.map((conv) => {
                      const isSelected = conv.id === selectedId;
                      return (
                        <div
                          key={conv.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedId(conv.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedId(conv.id);
                            }
                          }}
                          style={{
                            cursor: "pointer",
                            padding: "0.875rem",
                            backgroundColor: isSelected
                              ? "var(--cds-layer-selected-01)"
                              : "var(--cds-layer-02)",
                            borderLeft: isSelected
                              ? "3px solid var(--cds-border-interactive)"
                              : "3px solid transparent",
                            borderBottom: "1px solid var(--cds-border-subtle)",
                            transition: "background-color 120ms ease",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-start",
                              gap: "0.5rem",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                              <div
                                style={{
                                  position: "relative",
                                  width: "36px",
                                  height: "36px",
                                  backgroundColor: "#0f62fe",
                                  color: "#ffffff",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontSize: "0.75rem",
                                  fontWeight: 600,
                                  flexShrink: 0,
                                }}
                              >
                                {getInitials(conv.teacher.name)}
                                <span
                                  title={conv.teacher.is_online ? "Online" : "Offline"}
                                  style={{
                                    position: "absolute",
                                    bottom: "-2px",
                                    right: "-2px",
                                    width: "10px",
                                    height: "10px",
                                    borderRadius: "50%",
                                    backgroundColor: conv.teacher.is_online
                                      ? "#24a148"
                                      : "#8d8d8d",
                                    border: "2px solid var(--cds-layer-01)",
                                  }}
                                />
                              </div>

                              <div>
                                <div
                                  style={{
                                    fontSize: "0.875rem",
                                    fontWeight: 600,
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "0.35rem",
                                  }}
                                >
                                  <span>{conv.teacher.name}</span>
                                  {conv.is_pinned && (
                                    <PinFilled
                                      size={14}
                                      style={{ color: "var(--cds-link-primary)" }}
                                    />
                                  )}
                                </div>
                                <div
                                  style={{
                                    fontSize: "0.75rem",
                                    color: "var(--cds-text-secondary)",
                                  }}
                                >
                                  {conv.teacher.subject}
                                </div>
                              </div>
                            </div>

                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "flex-end",
                                gap: "0.25rem",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "0.7rem",
                                  color: "var(--cds-text-secondary)",
                                }}
                              >
                                {formatRelative(conv.last_message_at)}
                              </span>
                              {conv.unread_count > 0 && (
                                <Tag type="blue" size="sm">
                                  {conv.unread_count} new
                                </Tag>
                              )}
                            </div>
                          </div>

                          <div
                            style={{
                              marginTop: "0.5rem",
                              fontSize: "0.8125rem",
                              fontWeight: 500,
                            }}
                          >
                            {conv.subject_line}
                          </div>

                          <div
                            style={{
                              marginTop: "0.25rem",
                              fontSize: "0.75rem",
                              color: "var(--cds-text-secondary)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {conv.last_message_sender === "parent" ? "You: " : ""}
                            {conv.last_message_preview}
                          </div>

                          <div
                            style={{
                              marginTop: "0.5rem",
                              display: "flex",
                              flexWrap: "wrap",
                              gap: "0.35rem",
                            }}
                          >
                            <Tag type={topicTagType(conv.topic)} size="sm">
                              {conv.topic}
                            </Tag>
                            <Tag type="cool-gray" size="sm">
                              {conv.student.name.split(" ")[0]} · {conv.student.roll_number}
                            </Tag>
                            {conv.status === "resolved" && (
                              <Tag type="green" size="sm">
                                Resolved
                              </Tag>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </Tile>
            </Column>

            {/* Right Main Workspace: Active Conversation */}
            <Column lg={11} md={8} sm={4} style={{ marginBottom: "1rem" }}>
              <Tile
                style={{
                  padding: 0,
                  display: "flex",
                  flexDirection: "column",
                  minHeight: "680px",
                  maxHeight: "760px",
                }}
              >
                {loadingThread && !activeThread ? (
                  <div style={{ padding: "2rem" }}>
                    <InlineLoading description="Opening thread..." />
                  </div>
                ) : !activeThread ? (
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "3rem",
                      textAlign: "center",
                    }}
                  >
                    <Chat size={48} style={{ color: "var(--cds-text-secondary)" }} />
                    <h2 style={{ marginTop: "1rem", fontSize: "1.25rem", fontWeight: 400 }}>
                      Select a teacher conversation
                    </h2>
                    <p
                      style={{
                        marginTop: "0.5rem",
                        maxWidth: "360px",
                        fontSize: "0.875rem",
                        color: "var(--cds-text-secondary)",
                      }}
                    >
                      Choose a thread from the directory on the left or start a new
                      inquiry with your child&apos;s class or subject teacher.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Thread Header */}
                    <div
                      style={{
                        padding: "1rem 1.25rem",
                        borderBottom: "1px solid var(--cds-border-subtle)",
                        backgroundColor: "var(--cds-layer-02)",
                        display: "flex",
                        flexWrap: "wrap",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "0.75rem",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "0.5rem",
                          }}
                        >
                          <h2 style={{ fontSize: "1.125rem", fontWeight: 600, margin: 0 }}>
                            {activeThread.teacher.name}
                          </h2>
                          <Tag
                            type={activeThread.teacher.is_online ? "green" : "gray"}
                            size="sm"
                          >
                            {activeThread.teacher.is_online
                              ? `Online · ${activeThread.teacher.avg_response_time}`
                              : "Offline"}
                          </Tag>
                          <Tag type={topicTagType(activeThread.topic)} size="sm">
                            {activeThread.topic}
                          </Tag>
                          <Tag type="cool-gray" size="sm">
                            {activeThread.student.name} ({activeThread.student.grade}-
                            {activeThread.student.section})
                          </Tag>
                          {activeThread.status === "resolved" && (
                            <Tag type="green" size="sm">
                              Resolved
                            </Tag>
                          )}
                        </div>
                        <div
                          style={{
                            marginTop: "0.25rem",
                            fontSize: "0.8125rem",
                            color: "var(--cds-text-secondary)",
                          }}
                        >
                          {activeThread.teacher.role_title} ·{" "}
                          <strong>{activeThread.subject_line}</strong>
                        </div>
                        <div
                          style={{
                            marginTop: "0.15rem",
                            fontSize: "0.75rem",
                            color: "var(--cds-text-secondary)",
                          }}
                        >
                          Office Hours: {activeThread.teacher.availability}
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          gap: "0.5rem",
                        }}
                      >
                        <Toggle
                          id="auto-reply-toggle"
                          size="sm"
                          labelText=""
                          labelA="Auto-Reply Off"
                          labelB="Auto-Reply On"
                          toggled={autoReply}
                          onToggle={(checked) => setAutoReply(checked)}
                        />
                        <Button
                          kind="ghost"
                          size="sm"
                          renderIcon={activeThread.is_pinned ? PinFilled : Pin}
                          onClick={() => handleTogglePin(activeThread)}
                        >
                          {activeThread.is_pinned ? "Pinned" : "Pin"}
                        </Button>
                        <Button
                          kind="tertiary"
                          size="sm"
                          renderIcon={
                            activeThread.status === "open" ? CheckmarkOutline : Reset
                          }
                          onClick={() => handleToggleStatus(activeThread)}
                        >
                          {activeThread.status === "open" ? "Mark Resolved" : "Reopen"}
                        </Button>
                      </div>
                    </div>

                    {/* Message Timeline */}
                    <div
                      style={{
                        flex: 1,
                        overflowY: "auto",
                        padding: "1.25rem",
                        display: "flex",
                        flexDirection: "column",
                        gap: "1rem",
                        backgroundColor: "var(--cds-layer-01)",
                      }}
                    >
                      {groupedMessages.map((group) => (
                        <div
                          key={group.heading}
                          style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "0.75rem",
                              margin: "0.25rem 0",
                            }}
                          >
                            <div
                              style={{
                                flex: 1,
                                height: "1px",
                                backgroundColor: "var(--cds-border-subtle)",
                              }}
                            />
                            <span
                              style={{
                                fontSize: "0.75rem",
                                fontWeight: 500,
                                color: "var(--cds-text-secondary)",
                              }}
                            >
                              {group.heading}
                            </span>
                            <div
                              style={{
                                flex: 1,
                                height: "1px",
                                backgroundColor: "var(--cds-border-subtle)",
                              }}
                            />
                          </div>

                          {group.items.map((msg) => {
                            const isParent = msg.sender_role === "parent";
                            const isEditing = editingMsgId === msg.id;

                            return (
                              <div
                                key={msg.id}
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: isParent ? "flex-end" : "flex-start",
                                }}
                              >
                                <div
                                  style={{
                                    maxWidth: "78%",
                                    minWidth: "240px",
                                    padding: "0.875rem 1rem",
                                    backgroundColor: isParent
                                      ? darkMode
                                        ? "#0043ce"
                                        : "#edf5ff"
                                      : "var(--cds-layer-02)",
                                    color: isParent
                                      ? darkMode
                                        ? "#ffffff"
                                        : "#161616"
                                      : "var(--cds-text-primary)",
                                    border:
                                      msg.priority === "urgent"
                                        ? "1px solid #da1e28"
                                        : "1px solid var(--cds-border-subtle)",
                                    borderLeft: isParent
                                      ? undefined
                                      : "3px solid #0f62fe",
                                    borderRight: isParent
                                      ? "3px solid #0f62fe"
                                      : undefined,
                                  }}
                                >
                                  <div
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                      gap: "0.75rem",
                                      marginBottom: "0.35rem",
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "0.4rem",
                                        fontSize: "0.75rem",
                                        fontWeight: 600,
                                      }}
                                    >
                                      <span>{msg.sender_name}</span>
                                      <Tag
                                        type={isParent ? "blue" : "teal"}
                                        size="sm"
                                      >
                                        {isParent ? "Parent" : "Teacher"}
                                      </Tag>
                                      {msg.priority === "urgent" && (
                                        <Tag type="red" size="sm">
                                          Urgent
                                        </Tag>
                                      )}
                                    </div>
                                    <span
                                      style={{
                                        fontSize: "0.7rem",
                                        opacity: 0.75,
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "0.25rem",
                                      }}
                                    >
                                      {formatTime(msg.created_at)}
                                      {msg.is_read && isParent && (
                                        <CheckmarkFilled size={12} />
                                      )}
                                    </span>
                                  </div>

                                  {isEditing ? (
                                    <div style={{ marginTop: "0.35rem" }}>
                                      <TextArea
                                        id={`edit-${msg.id}`}
                                        labelText="Edit message"
                                        hideLabel
                                        rows={2}
                                        value={editingContent}
                                        onChange={(e) =>
                                          setEditingContent(e.target.value)
                                        }
                                      />
                                      <div
                                        style={{
                                          display: "flex",
                                          gap: "0.5rem",
                                          marginTop: "0.5rem",
                                        }}
                                      >
                                        <Button
                                          size="sm"
                                          kind="primary"
                                          onClick={() => handleSaveEdit(msg.id)}
                                        >
                                          Save
                                        </Button>
                                        <Button
                                          size="sm"
                                          kind="ghost"
                                          onClick={() => {
                                            setEditingMsgId(null);
                                            setEditingContent("");
                                          }}
                                        >
                                          Cancel
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <p
                                      style={{
                                        margin: 0,
                                        fontSize: "0.875rem",
                                        lineHeight: 1.45,
                                        fontStyle: msg.is_deleted ? "italic" : "normal",
                                        opacity: msg.is_deleted ? 0.65 : 1,
                                        whiteSpace: "pre-wrap",
                                      }}
                                    >
                                      {msg.content}
                                    </p>
                                  )}

                                  {msg.attachments.length > 0 && (
                                    <div
                                      style={{
                                        marginTop: "0.6rem",
                                        display: "flex",
                                        flexWrap: "wrap",
                                        gap: "0.4rem",
                                      }}
                                    >
                                      {msg.attachments.map((att) => (
                                        <div
                                          key={att.id}
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "0.35rem",
                                            padding: "0.25rem 0.5rem",
                                            fontSize: "0.75rem",
                                            backgroundColor: "var(--cds-layer-01)",
                                            border: "1px solid var(--cds-border-subtle)",
                                          }}
                                        >
                                          <Document size={14} />
                                          <span>{att.name}</span>
                                          <span style={{ opacity: 0.7 }}>
                                            ({att.size_label})
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {!msg.is_deleted && !isEditing && (
                                    <div
                                      style={{
                                        marginTop: "0.5rem",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: "0.5rem",
                                      }}
                                    >
                                      <div
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: "0.25rem",
                                        }}
                                      >
                                        {msg.reaction && (
                                          <Tag type="green" size="sm">
                                            {msg.reaction}
                                          </Tag>
                                        )}
                                        {msg.edited_at && (
                                          <span
                                            style={{
                                              fontSize: "0.7rem",
                                              opacity: 0.7,
                                            }}
                                          >
                                            (edited)
                                          </span>
                                        )}
                                      </div>

                                      <div style={{ display: "flex", gap: "0.15rem" }}>
                                        <Button
                                          kind="ghost"
                                          size="sm"
                                          hasIconOnly
                                          iconDescription={
                                            msg.reaction
                                              ? "Remove acknowledgment"
                                              : "Acknowledge"
                                          }
                                          renderIcon={ThumbsUp}
                                          onClick={() =>
                                            handleAcknowledgeMessage(msg)
                                          }
                                        />
                                        {isParent && (
                                          <>
                                            <Button
                                              kind="ghost"
                                              size="sm"
                                              hasIconOnly
                                              iconDescription="Edit message"
                                              renderIcon={Edit}
                                              onClick={() => {
                                                setEditingMsgId(msg.id);
                                                setEditingContent(msg.content);
                                              }}
                                            />
                                            <Button
                                              kind="ghost"
                                              size="sm"
                                              hasIconOnly
                                              iconDescription="Remove message"
                                              renderIcon={TrashCan}
                                              onClick={() =>
                                                handleDeleteMessage(msg.id)
                                              }
                                            />
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                      <div ref={messagesEndRef} />
                    </div>

                    {/* Quick Replies + Composer */}
                    <div
                      style={{
                        padding: "0.875rem 1.25rem 1.15rem",
                        borderTop: "1px solid var(--cds-border-subtle)",
                        backgroundColor: "var(--cds-layer-02)",
                      }}
                    >
                      {/* Quick Templates */}
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          gap: "0.35rem",
                          marginBottom: "0.6rem",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.75rem",
                            color: "var(--cds-text-secondary)",
                            marginRight: "0.25rem",
                          }}
                        >
                          Quick replies:
                        </span>
                        {QUICK_REPLIES.map((qr) => (
                          <Button
                            key={qr}
                            kind="ghost"
                            size="sm"
                            onClick={() => setDraft(qr)}
                            style={{ padding: "0.15rem 0.5rem", minHeight: "1.5rem" }}
                          >
                            {qr.length > 36 ? `${qr.slice(0, 36)}…` : qr}
                          </Button>
                        ))}
                      </div>

                      {attachments.length > 0 && (
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "0.4rem",
                            marginBottom: "0.6rem",
                          }}
                        >
                          {attachments.map((att) => (
                            <Tag
                              key={att.id}
                              type="cool-gray"
                              size="sm"
                              filter
                              onClose={() =>
                                setAttachments((prev) =>
                                  prev.filter((a) => a.id !== att.id)
                                )
                              }
                            >
                              {att.name} ({att.size_label})
                            </Tag>
                          ))}
                        </div>
                      )}

                      <form onSubmit={handleSendMessage}>
                        <TextArea
                          id="chatbox-composer"
                          labelText="Message"
                          hideLabel
                          rows={2}
                          placeholder={
                            actingRole === "parent"
                              ? `Write a message to ${activeThread.teacher.name} (Enter to send, Shift+Enter for new line)...`
                              : `Simulate reply as ${activeThread.teacher.name}...`
                          }
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              handleSendMessage();
                            }
                          }}
                        />

                        <div
                          style={{
                            marginTop: "0.65rem",
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "0.75rem",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              gap: "0.75rem",
                            }}
                          >
                            <Button
                              kind="ghost"
                              size="sm"
                              renderIcon={Attachment}
                              onClick={addSampleAttachment}
                            >
                              Attach Document
                            </Button>
                            <Checkbox
                              id="urgent-checkbox"
                              labelText="Mark Urgent"
                              checked={isUrgent}
                              onChange={(_, { checked }) => setIsUrgent(checked)}
                            />
                            <Select
                              id="acting-role-select"
                              labelText="Send as"
                              inline
                              size="sm"
                              value={actingRole}
                              onChange={(e) =>
                                setActingRole(e.target.value as SenderRole)
                              }
                            >
                              <SelectItem value="parent" text="Parent (Live)" />
                              <SelectItem
                                value="teacher"
                                text="Teacher (Test Mode)"
                              />
                            </Select>
                          </div>

                          <Button
                            type="submit"
                            kind="primary"
                            size="md"
                            renderIcon={Send}
                            disabled={!draft.trim() || sending}
                          >
                            {sending ? "Sending..." : "Send Message"}
                          </Button>
                        </div>
                      </form>
                    </div>
                  </>
                )}
              </Tile>
            </Column>
          </Grid>
        </Content>

        {/* New Conversation Modal */}
        <Modal
          open={isNewModalOpen}
          modalHeading="Start a Parent–Teacher Conversation"
          primaryButtonText={creatingConv ? "Creating..." : "Send & Start Thread"}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={
            creatingConv ||
            !newStudentId ||
            !newTeacherId ||
            !newSubject.trim() ||
            !newInitialMessage.trim()
          }
          onRequestClose={() => setIsNewModalOpen(false)}
          onRequestSubmit={handleCreateConversation}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <Select
              id="new-student-select"
              labelText="Student"
              value={newStudentId}
              onChange={(e) => setNewStudentId(e.target.value)}
            >
              {(directory?.students ?? []).map((s) => (
                <SelectItem
                  key={s.id}
                  value={s.id}
                  text={`${s.name} — ${s.grade} (${s.section})`}
                />
              ))}
            </Select>

            <Select
              id="new-teacher-select"
              labelText="Teacher"
              value={newTeacherId}
              onChange={(e) => setNewTeacherId(e.target.value)}
            >
              {(directory?.teachers ?? []).map((t) => (
                <SelectItem
                  key={t.id}
                  value={t.id}
                  text={`${t.name} (${t.subject}) · ${t.is_online ? "Online" : "Offline"}`}
                />
              ))}
            </Select>

            <Select
              id="new-topic-select"
              labelText="Topic Category"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
            >
              {(directory?.topics ?? ["General"]).map((topic) => (
                <SelectItem key={topic} value={topic} text={topic} />
              ))}
            </Select>

            <TextInput
              id="new-subject-input"
              labelText="Subject Line"
              placeholder="e.g., Request for PTM slot or Math assignment query"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
            />

            <TextArea
              id="new-message-textarea"
              labelText="Message"
              rows={3}
              placeholder="Write your message to the teacher..."
              value={newInitialMessage}
              onChange={(e) => setNewInitialMessage(e.target.value)}
            />

            <Checkbox
              id="new-urgent-checkbox"
              labelText="Mark initial message as Urgent"
              checked={newPriority === "urgent"}
              onChange={(_, { checked }) =>
                setNewPriority(checked ? "urgent" : "normal")
              }
            />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
