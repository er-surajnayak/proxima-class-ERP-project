"use client";

import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Button,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderName,
  HeaderNavigation,
  HeaderMenuItem,
  InlineNotification,
  Modal,
  Search,
  Select,
  SelectItem,
  Tag,
  TextArea,
  TextInput,
} from "@carbon/react";
import {
  Add,
  Bookmark,
  BookmarkFilled,
  Checkmark,
  Close,
  DocumentView,
  Download,
  Edit,
  Flag,
  Login,
  Logout,
  Star,
  StarFilled,
  ThumbsUp,
  ThumbsUpFilled,
  TrashCan,
  Catalog,
  Chemistry,
  Calendar,
  Enterprise,
  UserAvatar,
  Upload,
  UserAdmin,
  Search as SearchIcon,
} from "@carbon/icons-react";
import {
  approveOrRejectNote,
  deleteNote,
  fetchNotes,
  fetchReports,
  getDownloadUrl,
  getViewUrl,
  loginUser,
  rateNote,
  reportNote,
  toggleBookmark,
  toggleLike,
  updateNote,
  uploadNote,
} from "../api";
import type { NoteItem, ReportItem, RoleType, UserInfo } from "../types";

/* ─── constants ──────────────────────────────────────────── */

const SUBJECTS = [
  "Data Structures & Algorithms",
  "Database Management Systems",
  "Operating Systems",
  "Computer Networks",
  "Software Engineering",
  "Artificial Intelligence",
];

const DEPARTMENTS = ["CSE", "IT", "ECE", "EEE", "MECH", "CIVIL", "AI&DS"];

const STORAGE_KEY = "proxima_carbon_notes_auth";
const AUTH_EVENT = "proxima_carbon_notes_auth_change";

const FILE_EXT_COLORS: Record<string, string> = {
  ".pdf": "#da1e28",
  ".ppt": "#0f62fe",
  ".pptx": "#0f62fe",
  ".doc": "#0043ce",
  ".docx": "#0043ce",
};

const STATUS_TAG: Record<string, "green" | "warm-gray" | "red"> = {
  approved: "green",
  pending: "warm-gray",
  rejected: "red",
};

/* ─── single-page view chips ─────────────────────────────── */

type ViewKey = "all" | "bookmarked" | "my" | "admin";

interface ViewChip {
  key: ViewKey;
  label: string;
  icon: React.ElementType;
  accent: string;
  auth?: boolean;
  admin?: boolean;
}

const VIEW_CHIPS: ViewChip[] = [
  { key: "all", label: "All Notes", icon: Catalog, accent: "#0f62fe" },
  { key: "bookmarked", label: "Bookmarked", icon: Bookmark, accent: "#8a3ffc", auth: true },
  { key: "my", label: "My Uploads", icon: Upload, accent: "#198038", auth: true },
  { key: "admin", label: "Admin Review", icon: UserAdmin, accent: "#da1e28", admin: true },
];

const VIEW_META: Record<ViewKey, { title: string; subtitle: string; icon: React.ElementType; accent: string }> = {
  all: {
    title: "All Notes",
    subtitle: "Browse every approved study material shared by your batch",
    icon: Catalog,
    accent: "#0f62fe",
  },
  bookmarked: {
    title: "Bookmarked Notes",
    subtitle: "Notes you saved for quick revision later",
    icon: Bookmark,
    accent: "#8a3ffc",
  },
  my: {
    title: "My Uploads",
    subtitle: "Notes you uploaded — edit or remove them anytime",
    icon: Upload,
    accent: "#198038",
  },
  admin: {
    title: "Admin Review Queue",
    subtitle: "Approve pending uploads and review reported materials",
    icon: UserAdmin,
    accent: "#da1e28",
  },
};

/* ─── auth store (local) ─────────────────────────────────── */

let cachedRaw: string | null = null;
let cachedAuth: { token: string; user: UserInfo } | null = null;

function subscribeAuth(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(AUTH_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(AUTH_EVENT, cb);
  };
}

function getAuthSnapshot(): { token: string; user: UserInfo } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedAuth;
    cachedRaw = raw;
    cachedAuth = raw ? (JSON.parse(raw) as { token: string; user: UserInfo }) : null;
    return cachedAuth;
  } catch {
    return null;
  }
}

/* ─── helpers ────────────────────────────────────────────── */

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

/* ─── section heading ────────────────────────────────────── */

function SectionHeading({
  icon,
  title,
  subtitle,
  count,
  accent,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  count?: number;
  accent: string;
}) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "0.875rem", marginBottom: "1.25rem" }}>
      <div className="np-section-icon" style={{ background: `${accent}14`, color: accent }}>
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#161616", lineHeight: 1.25 }}>{title}</h2>
        <p style={{ fontSize: "0.8125rem", color: "#6f6f6f", marginTop: "0.125rem" }}>{subtitle}</p>
      </div>
      {count !== undefined && (
        <span
          style={{
            fontSize: "0.75rem",
            fontWeight: 700,
            color: accent,
            background: `${accent}14`,
            padding: "0.3125rem 0.875rem",
            borderRadius: "999px",
            flexShrink: 0,
          }}
        >
          {count} {count === 1 ? "note" : "notes"}
        </span>
      )}
    </div>
  );
}

/* ─── stat card ──────────────────────────────────────────── */

function StatCard({
  icon,
  label,
  value,
  accent,
  delay,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  accent: string;
  delay: string;
}) {
  return (
    <div
      className={`np-stat-card np-fade-up ${delay}`}
      style={{
        background: "#fff",
        borderRadius: "8px",
        padding: "1.25rem 1.5rem",
        display: "flex",
        alignItems: "center",
        gap: "1rem",
        boxShadow: "0 1px 4px rgba(0,0,0,.06)",
        borderTop: `3px solid ${accent}`,
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: "10px",
          background: `${accent}14`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: accent,
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div>
        <p style={{ fontSize: "1.5rem", fontWeight: 700, lineHeight: 1.1, color: "#161616" }}>{value}</p>
        <p style={{ fontSize: "0.75rem", color: "#525252", marginTop: "2px" }}>{label}</p>
      </div>
    </div>
  );
}

/* ─── note card ──────────────────────────────────────────── */

function NoteCard({
  note,
  user,
  onPreview,
  onEdit,
  onDelete,
  onLike,
  onBookmark,
  onRate,
  onReport,
  onLoginRequired,
}: {
  note: NoteItem;
  user: UserInfo | null;
  onPreview: (n: NoteItem) => void;
  onEdit: (n: NoteItem) => void;
  onDelete: (n: NoteItem) => void;
  onLike: (n: NoteItem) => void;
  onBookmark: (n: NoteItem) => void;
  onRate: (n: NoteItem, r: number) => void;
  onReport: (n: NoteItem) => void;
  onLoginRequired: () => void;
}) {
  const isOwner = user?.id === note.uploader_id;
  const isAdmin = user?.role === "admin";
  const extColor = FILE_EXT_COLORS[note.file_ext] || "#525252";

  return (
    <div
      className={`np-note-card status-${note.status}`}
      style={{
        background: "#fff",
        borderRadius: "8px",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
        boxShadow: "0 1px 4px rgba(0,0,0,.06)",
      }}
    >
      {/* Top row: subject + status */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
          <Tag type="blue">{note.subject}</Tag>
          <Tag type="teal">Sem {note.semester}</Tag>
          <Tag type="purple">{note.department}</Tag>
        </div>
        <Tag type={STATUS_TAG[note.status] || "cool-gray"}>{note.status.toUpperCase()}</Tag>
      </div>

      {/* Title + description */}
      <div>
        <h3 style={{ fontSize: "1.0625rem", fontWeight: 600, color: "#161616", lineHeight: 1.35 }}>
          {note.topic_name}
        </h3>
        <p
          style={{
            fontSize: "0.8125rem",
            color: "#525252",
            marginTop: "0.375rem",
            lineHeight: 1.55,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {note.description}
        </p>
      </div>

      {/* File info bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          padding: "0.5rem 0.75rem",
          background: "#f4f4f4",
          borderRadius: "6px",
          fontSize: "0.75rem",
          color: "#525252",
        }}
      >
        <span
          style={{
            fontWeight: 700,
            color: extColor,
            fontSize: "0.6875rem",
            letterSpacing: "0.5px",
            background: `${extColor}12`,
            padding: "2px 6px",
            borderRadius: "4px",
            flexShrink: 0,
          }}
        >
          {note.file_ext.replace(".", "").toUpperCase()}
        </span>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
          {note.file_name}
        </span>
        <span style={{ flexShrink: 0 }}>{formatBytes(note.file_size)}</span>
      </div>

      {/* Uploader + date */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.75rem", color: "#6f6f6f" }}>
        <UserAvatar size={16} />
        <span>
          <strong style={{ color: "#393939" }}>{note.uploader_name}</strong>
        </span>
        <span style={{ color: "#c6c6c6" }}>•</span>
        <span title={new Date(note.upload_date).toLocaleString()}>{timeAgo(note.upload_date)}</span>
      </div>

      {/* Rating & social row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.375rem",
          flexWrap: "wrap",
          paddingTop: "0.5rem",
          borderTop: "1px solid #e0e0e0",
        }}
      >
        <Button
          size="sm"
          kind="ghost"
          renderIcon={note.is_liked ? ThumbsUpFilled : ThumbsUp}
          iconDescription={`Like note, ${note.likes_count} likes`}
          onClick={() => (user ? onLike(note) : onLoginRequired())}
        >
          {String(note.likes_count)}
        </Button>
        <Button
          size="sm"
          kind="ghost"
          renderIcon={note.is_bookmarked ? BookmarkFilled : Bookmark}
          iconDescription={note.is_bookmarked ? "Remove bookmark" : "Bookmark note"}
          onClick={() => (user ? onBookmark(note) : onLoginRequired())}
        >
          {note.is_bookmarked ? "Saved" : "Save"}
        </Button>

        <div style={{ display: "flex", alignItems: "center", gap: "0.125rem", marginLeft: "auto" }}>
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = (note.user_rating ?? Math.round(note.avg_rating)) >= star;
            return (
              <button
                key={star}
                type="button"
                aria-label={`Rate ${star} stars`}
                className="np-star-btn"
                onClick={() => (user ? onRate(note, star) : onLoginRequired())}
                style={{ color: filled ? "#f1c21b" : "#c6c6c6" }}
              >
                {filled ? <StarFilled size={15} /> : <Star size={15} />}
              </button>
            );
          })}
          <span style={{ fontSize: "0.6875rem", color: "#6f6f6f", marginLeft: "0.25rem" }}>
            {note.avg_rating > 0 ? note.avg_rating.toFixed(1) : "—"}
            {note.ratings_count > 0 && ` (${note.ratings_count})`}
          </span>
        </div>
      </div>

      {/* Action buttons */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
        {note.file_ext === ".pdf" && (
          <Button
            size="sm"
            kind="tertiary"
            renderIcon={DocumentView}
            iconDescription="Preview PDF"
            onClick={() => onPreview(note)}
          >
            Preview
          </Button>
        )}
        <Button
          size="sm"
          kind="primary"
          renderIcon={Download}
          iconDescription="Download file"
          href={getDownloadUrl(note.id)}
        >
          Download
        </Button>
        <Button
          size="sm"
          kind="ghost"
          renderIcon={Flag}
          iconDescription="Report note"
          onClick={() => (user ? onReport(note) : onLoginRequired())}
        >
          Report
        </Button>
        {(isOwner || isAdmin) && (
          <>
            <Button
              size="sm"
              kind="ghost"
              renderIcon={Edit}
              iconDescription="Edit note"
              onClick={() => onEdit(note)}
            >
              Edit
            </Button>
            <Button
              size="sm"
              kind="danger--ghost"
              renderIcon={TrashCan}
              iconDescription="Delete note"
              onClick={() => onDelete(note)}
            >
              Delete
            </Button>
          </>
        )}
      </div>

      {/* Admin approval bar */}
      {isAdmin && note.status !== "approved" && (
        <div
          style={{
            display: "flex",
            gap: "0.5rem",
            borderTop: "1px solid #e0e0e0",
            paddingTop: "0.75rem",
            marginTop: "0.125rem",
          }}
        >
          <ApproveRejectButton note={note} action="approved" />
          <ApproveRejectButton note={note} action="rejected" />
        </div>
      )}
    </div>
  );
}

/* ─── admin inline approve / reject ──────────────────────── */

let adminActionHandler: ((noteId: number, status: "approved" | "rejected") => void) | null = null;

function ApproveRejectButton({ note, action }: { note: NoteItem; action: "approved" | "rejected" }) {
  const isApprove = action === "approved";
  return (
    <Button
      size="sm"
      kind={isApprove ? "primary" : "danger"}
      renderIcon={isApprove ? Checkmark : Close}
      iconDescription={isApprove ? "Approve note" : "Reject note"}
      onClick={() => adminActionHandler?.(note.id, action)}
    >
      {isApprove ? "Approve" : "Reject"}
    </Button>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN PORTAL — SINGLE PAGE
   ═══════════════════════════════════════════════════════════ */

export function CarbonNotesPortal() {
  const auth = useSyncExternalStore(subscribeAuth, getAuthSnapshot, () => null);
  const user = auth?.user ?? null;
  const token = auth?.token ?? null;

  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ kind: "success" | "error" | "info"; title: string } | null>(null);

  // Single-page view chips (replace old tabs)
  const [view, setView] = useState<ViewKey>("all");
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [semesterFilter, setSemesterFilter] = useState("All");
  const [departmentFilter, setDepartmentFilter] = useState("All");

  // Login modal
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginRole, setLoginRole] = useState<RoleType>("student");
  const [loginEmail, setLoginEmail] = useState("ramyashree@college.edu");
  const [loginPassword, setLoginPassword] = useState("student123");

  // Upload modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [upTopic, setUpTopic] = useState("");
  const [upSubject, setUpSubject] = useState(SUBJECTS[0]);
  const [upSemester, setUpSemester] = useState(3);
  const [upDepartment, setUpDepartment] = useState("CSE");
  const [upDesc, setUpDesc] = useState("");
  const [upFile, setUpFile] = useState<File | null>(null);

  // Edit modal
  const [editNoteTarget, setEditNoteTarget] = useState<NoteItem | null>(null);
  const [edTopic, setEdTopic] = useState("");
  const [edSubject, setEdSubject] = useState(SUBJECTS[0]);
  const [edSemester, setEdSemester] = useState(3);
  const [edDepartment, setEdDepartment] = useState("CSE");
  const [edDesc, setEdDesc] = useState("");

  // Preview / Report modals
  const [previewNote, setPreviewNote] = useState<NoteItem | null>(null);
  const [reportTarget, setReportTarget] = useState<NoteItem | null>(null);
  const [reportReason, setReportReason] = useState("");

  /* ── data loading ──────────────────────────────────────── */

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const isAdminView = view === "admin" && user?.role === "admin";

      const data = await fetchNotes(token, {
        search,
        subject: subjectFilter,
        semester: semesterFilter === "All" ? null : Number(semesterFilter),
        department: departmentFilter,
        bookmarked_only: view === "bookmarked",
        my_uploads_only: view === "my",
        status_filter: isAdminView ? "all" : undefined,
      });
      setNotes(data);

      if (isAdminView && token) {
        const repData = await fetchReports(token);
        setReports(repData);
      } else {
        setReports([]);
      }
    } catch (err) {
      setNotice({
        kind: "error",
        title: err instanceof Error ? err.message : "Failed to load notes.",
      });
    } finally {
      setLoading(false);
    }
  }, [departmentFilter, search, semesterFilter, subjectFilter, token, user, view]);

  useEffect(() => {
    const t = setTimeout(() => void loadData(), 180);
    return () => clearTimeout(t);
  }, [loadData]);

  /* ── actions ───────────────────────────────────────────── */

  const handleLogin = async () => {
    try {
      const res = await loginUser(loginEmail, loginPassword, loginRole);
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: res.access_token, user: res.user }));
      window.dispatchEvent(new Event(AUTH_EVENT));
      setLoginOpen(false);
      setNotice({ kind: "success", title: `Welcome back, ${res.user.name}! (${res.user.role})` });
    } catch (err) {
      setNotice({ kind: "error", title: err instanceof Error ? err.message : "Login failed" });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(AUTH_EVENT));
    setView("all");
    setNotice({ kind: "info", title: "Logged out successfully." });
  };

  const handleUpload = async () => {
    if (!token || !upFile) {
      setNotice({ kind: "error", title: "Please select a PDF, PPT, PPTX, DOC, or DOCX file." });
      return;
    }
    try {
      await uploadNote(token, {
        topic_name: upTopic,
        subject: upSubject,
        semester: upSemester,
        department: upDepartment,
        description: upDesc,
        file: upFile,
      });
      setUploadOpen(false);
      setUpTopic("");
      setUpDesc("");
      setUpFile(null);
      setNotice({
        kind: "success",
        title:
          user?.role === "admin"
            ? "Note uploaded and published successfully!"
            : "Note uploaded! Waiting for Admin approval before publishing.",
      });
      await loadData();
    } catch (err) {
      setNotice({ kind: "error", title: err instanceof Error ? err.message : "Upload failed" });
    }
  };

  const openEdit = (note: NoteItem) => {
    setEditNoteTarget(note);
    setEdTopic(note.topic_name);
    setEdSubject(note.subject);
    setEdSemester(note.semester);
    setEdDepartment(note.department);
    setEdDesc(note.description);
  };

  const handleEditSave = async () => {
    if (!token || !editNoteTarget) return;
    try {
      await updateNote(token, editNoteTarget.id, {
        topic_name: edTopic,
        subject: edSubject,
        semester: edSemester,
        department: edDepartment,
        description: edDesc,
      });
      setEditNoteTarget(null);
      setNotice({ kind: "success", title: "Note updated successfully." });
      await loadData();
    } catch (err) {
      setNotice({ kind: "error", title: err instanceof Error ? err.message : "Update failed" });
    }
  };

  const handleDelete = async (note: NoteItem) => {
    if (!token) return;
    if (!window.confirm(`Delete "${note.topic_name}"? This cannot be undone.`)) return;
    try {
      await deleteNote(token, note.id);
      setNotice({ kind: "success", title: "Note deleted." });
      await loadData();
    } catch (err) {
      setNotice({ kind: "error", title: err instanceof Error ? err.message : "Delete failed" });
    }
  };

  const runAuthAction = useCallback(
    async (fn: () => Promise<void>) => {
      if (!token) {
        setLoginOpen(true);
        return;
      }
      try {
        await fn();
        await loadData();
      } catch (err) {
        setNotice({ kind: "error", title: err instanceof Error ? err.message : "Action failed" });
      }
    },
    [token, loadData]
  );

  // Chip selection with auth guards
  const selectView = (chip: ViewChip) => {
    if (chip.admin && user?.role !== "admin") return;
    if (chip.auth && !user) {
      setLoginOpen(true);
      return;
    }
    setView(chip.key);
  };

  // Wire up admin approve/reject
  useEffect(() => {
    adminActionHandler = (noteId, status) => {
      if (!token) return;
      void runAuthAction(async () => {
        await approveOrRejectNote(token, noteId, status);
        setNotice({
          kind: "success",
          title: `Note ${status === "approved" ? "approved" : "rejected"} successfully.`,
        });
      });
    };
    return () => {
      adminActionHandler = null;
    };
  }, [token, runAuthAction]);

  /* ── derived ───────────────────────────────────────────── */

  const recentNotes = useMemo(() => notes.slice(0, 4), [notes]);

  const stats = useMemo(() => {
    const approved = notes.filter((n) => n.status === "approved").length;
    const subjects = new Set(notes.map((n) => n.subject)).size;
    const depts = new Set(notes.map((n) => n.department)).size;
    const pending = notes.filter((n) => n.status === "pending").length;
    return { total: notes.length, approved, subjects, depts, pending };
  }, [notes]);

  const hasFilters =
    search.trim() !== "" || subjectFilter !== "All" || semesterFilter !== "All" || departmentFilter !== "All";

  const meta = VIEW_META[view];
  const MetaIcon = meta.icon;
  const isAdminView = view === "admin" && user?.role === "admin";

  const emptyMessage =
    view === "bookmarked"
      ? "You haven't bookmarked any notes yet — tap “Save” on any note to keep it here."
      : view === "my"
        ? "You haven't uploaded any notes yet — share your first set of notes with your batch!"
        : view === "admin"
          ? "Nothing to review right now — all uploads have been handled."
          : hasFilters
            ? "Try adjusting your search or clearing the filters."
            : "Be the first to upload study materials for your batch!";

  /* ── render ────────────────────────────────────────────── */

  return (
    <div style={{ minHeight: "100vh", background: "#f4f4f4" }}>
      {/* ═══ Carbon Header ═══ */}
      <Header aria-label="Proxima Class ERP">
        <HeaderName href="/" prefix="Proxima ERP">
          Student Notes
        </HeaderName>
        <HeaderNavigation aria-label="ERP Modules">
          <HeaderMenuItem href="/">ERP Home</HeaderMenuItem>
          <HeaderMenuItem isCurrentPage href="/notes">
            Student Notes
          </HeaderMenuItem>
        </HeaderNavigation>
        <HeaderGlobalBar>
          {user ? (
            <>
              <HeaderGlobalAction
                aria-label="Upload Notes"
                tooltipAlignment="end"
                onClick={() => setUploadOpen(true)}
              >
                <Add size={20} />
              </HeaderGlobalAction>
              <HeaderGlobalAction
                aria-label={`Logout (${user.name})`}
                tooltipAlignment="end"
                onClick={handleLogout}
              >
                <Logout size={20} />
              </HeaderGlobalAction>
            </>
          ) : (
            <HeaderGlobalAction aria-label="Login" tooltipAlignment="end" onClick={() => setLoginOpen(true)}>
              <Login size={20} />
            </HeaderGlobalAction>
          )}
        </HeaderGlobalBar>
      </Header>

      <main style={{ maxWidth: "1360px", margin: "0 auto", padding: "0 1.5rem 4rem" }}>
        {/* ═══ 1. Hero Banner ═══ */}
        <section
          className="np-hero-gradient"
          style={{
            position: "relative",
            borderRadius: "0 0 16px 16px",
            padding: "3.5rem 2.5rem 3rem",
            color: "#fff",
            marginBottom: "1.75rem",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "relative",
              zIndex: 1,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "1.5rem",
            }}
          >
            <div style={{ maxWidth: 640 }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  background: "rgba(255,255,255,.15)",
                  borderRadius: "999px",
                  padding: "0.25rem 0.875rem",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  letterSpacing: "0.4px",
                  marginBottom: "1rem",
                }}
              >
                <span
                  className="np-pulse"
                  style={{ width: 7, height: 7, borderRadius: "50%", background: "#42be65" }}
                />
                {user ? `Signed in as ${user.name}` : "Browse • Upload • Collaborate"}
              </div>
              <h1 style={{ fontSize: "2.25rem", fontWeight: 700, lineHeight: 1.15, marginBottom: "0.75rem" }}>
                Student Notes <span style={{ opacity: 0.75 }}>Management System</span>
              </h1>
              <p style={{ fontSize: "1rem", opacity: 0.85, lineHeight: 1.6, maxWidth: 520 }}>
                A shared library of approved study materials — upload lecture notes, search by subject,
                bookmark favourites, and help your batch succeed.
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.75rem", flexShrink: 0 }}>
              {user ? (
                <Button kind="secondary" renderIcon={Add} iconDescription="Upload notes" onClick={() => setUploadOpen(true)} size="lg">
                  Upload Notes
                </Button>
              ) : (
                <Button kind="secondary" renderIcon={Login} iconDescription="Sign in" onClick={() => setLoginOpen(true)} size="lg">
                  Sign In to Upload
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* ═══ 2. Stats Row ═══ */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "1rem",
            marginBottom: "2rem",
          }}
        >
          <StatCard icon={<Catalog size={22} />} label="Total Notes" value={stats.total} accent="#0f62fe" delay="np-fade-up-delay-1" />
          <StatCard icon={<Checkmark size={22} />} label="Approved" value={stats.approved} accent="#198038" delay="np-fade-up-delay-2" />
          <StatCard icon={<Chemistry size={22} />} label="Subjects Covered" value={stats.subjects} accent="#8a3ffc" delay="np-fade-up-delay-3" />
          <StatCard icon={<Enterprise size={22} />} label="Departments" value={stats.depts} accent="#ff7eb6" delay="np-fade-up-delay-4" />
        </section>

        {/* ═══ 3. Search + Filters + View Chips ═══ */}
        <section
          style={{
            background: "#fff",
            borderRadius: "12px",
            boxShadow: "0 1px 4px rgba(0,0,0,.06)",
            padding: "1.25rem 1.5rem",
            marginBottom: "2rem",
          }}
        >
          {/* Search & filters row */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "1rem",
              alignItems: "flex-end",
            }}
          >
            <div style={{ flex: "2 1 260px", minWidth: 0 }}>
              <Search
                id="notes-search"
                labelText="Search notes"
                placeholder="Search by subject or topic…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                size="lg"
              />
            </div>
            <div style={{ flex: "1 1 170px", minWidth: 0 }}>
              <Select id="filter-subject" labelText="Subject" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
                <SelectItem value="All" text="All Subjects" />
                {SUBJECTS.map((s) => (
                  <SelectItem key={s} value={s} text={s} />
                ))}
              </Select>
            </div>
            <div style={{ flex: "1 1 150px", minWidth: 0 }}>
              <Select id="filter-semester" labelText="Semester" value={semesterFilter} onChange={(e) => setSemesterFilter(e.target.value)}>
                <SelectItem value="All" text="All Semesters" />
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <SelectItem key={s} value={String(s)} text={`Semester ${s}`} />
                ))}
              </Select>
            </div>
            <div style={{ flex: "1 1 150px", minWidth: 0 }}>
              <Select id="filter-dept" labelText="Department" value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)}>
                <SelectItem value="All" text="All Departments" />
                {DEPARTMENTS.map((d) => (
                  <SelectItem key={d} value={d} text={d} />
                ))}
              </Select>
            </div>
            {hasFilters && (
              <Button
                size="sm"
                kind="ghost"
                renderIcon={Close}
                iconDescription="Clear filters"
                onClick={() => {
                  setSearch("");
                  setSubjectFilter("All");
                  setSemesterFilter("All");
                  setDepartmentFilter("All");
                }}
              >
                Clear
              </Button>
            )}
          </div>

          {/* Divider */}
          <div style={{ height: 1, background: "#e0e0e0", margin: "1.125rem 0" }} />

          {/* View chips row */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "0.625rem",
            }}
          >
            {VIEW_CHIPS.filter((chip) => !chip.admin || user?.role === "admin").map((chip) => {
              const ChipIcon = chip.icon;
              const active = view === chip.key;
              const locked = Boolean(chip.auth && !user);
              return (
                <button
                  key={chip.key}
                  type="button"
                  className={`np-chip${active ? " active" : ""}`}
                  onClick={() => selectView(chip)}
                  title={
                    locked
                      ? "Sign in to view this section"
                      : chip.admin
                        ? "Admin only"
                        : undefined
                  }
                >
                  <ChipIcon size={16} />
                  {chip.label}
                </button>
              );
            })}

            <span style={{ marginLeft: "auto", fontSize: "0.8125rem", color: "#6f6f6f" }}>
              {loading ? (
                "Loading…"
              ) : (
                <>
                  Showing <strong style={{ color: "#161616" }}>{notes.length}</strong>{" "}
                  {notes.length === 1 ? "note" : "notes"}
                </>
              )}
            </span>
          </div>
        </section>

        {/* ═══ 4. Recently Uploaded ═══ */}
        {view === "all" && !loading && recentNotes.length > 0 && (
          <section style={{ marginBottom: "2rem" }}>
            <SectionHeading
              icon={<Calendar size={20} />}
              title="Recently Uploaded"
              subtitle="The latest study materials shared by your batch"
              accent="#0f62fe"
            />
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                gap: "1rem",
              }}
            >
              {recentNotes.map((n, i) => (
                <div
                  key={`recent-${n.id}`}
                  className={`np-stat-card np-fade-up np-fade-up-delay-${i + 1}`}
                  style={{
                    background: "#fff",
                    borderRadius: "8px",
                    padding: "1rem 1.25rem",
                    boxShadow: "0 1px 4px rgba(0,0,0,.06)",
                    cursor: "pointer",
                    borderLeft: `3px solid ${FILE_EXT_COLORS[n.file_ext] || "#0f62fe"}`,
                  }}
                  onClick={() => setPreviewNote(n)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setPreviewNote(n);
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                    <Tag type="blue">{n.subject}</Tag>
                    <Tag type="cool-gray">{n.file_ext.replace(".", "").toUpperCase()}</Tag>
                  </div>
                  <p style={{ fontWeight: 600, fontSize: "0.9375rem", marginBottom: "0.25rem" }}>{n.topic_name}</p>
                  <p style={{ fontSize: "0.75rem", color: "#6f6f6f" }}>
                    {n.uploader_name} • {timeAgo(n.upload_date)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ═══ 5. Notes Grid (per selected view) ═══ */}
        <section>
          <SectionHeading
            icon={<MetaIcon size={20} />}
            title={meta.title}
            subtitle={meta.subtitle}
            count={loading ? undefined : notes.length}
            accent={meta.accent}
          />

          <div
            style={{
              background: "#fff",
              borderRadius: "12px",
              boxShadow: "0 1px 4px rgba(0,0,0,.06)",
              padding: "1.5rem",
            }}
          >
            {loading ? (
              <div style={{ textAlign: "center", padding: "3rem 0", color: "#6f6f6f" }}>
                <span
                  className="np-pulse"
                  style={{
                    display: "inline-block",
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background: "#0f62fe",
                    marginRight: "0.5rem",
                  }}
                />
                <p style={{ fontSize: "0.9375rem", display: "inline" }}>Loading notes…</p>
              </div>
            ) : notes.length === 0 ? (
              <div style={{ textAlign: "center", padding: "3.5rem 1.5rem" }}>
                <SearchIcon size={40} color="#c6c6c6" style={{ marginBottom: "1rem" }} />
                <h3 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>No notes found</h3>
                <p style={{ fontSize: "0.875rem", color: "#6f6f6f", maxWidth: 420, margin: "0 auto", lineHeight: 1.6 }}>
                  {emptyMessage}
                </p>
                {user && view === "all" && !hasFilters && (
                  <div style={{ marginTop: "1.25rem" }}>
                    <Button renderIcon={Add} iconDescription="Upload notes" onClick={() => setUploadOpen(true)}>
                      Upload Notes
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                  gap: "1.25rem",
                }}
              >
                {notes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    user={user}
                    onPreview={setPreviewNote}
                    onEdit={openEdit}
                    onDelete={(n) => void handleDelete(n)}
                    onLike={(n) =>
                      void runAuthAction(async () => {
                        await toggleLike(token!, n.id);
                      })
                    }
                    onBookmark={(n) =>
                      void runAuthAction(async () => {
                        await toggleBookmark(token!, n.id);
                      })
                    }
                    onRate={(n, r) =>
                      void runAuthAction(async () => {
                        await rateNote(token!, n.id, r);
                      })
                    }
                    onReport={(n) => setReportTarget(n)}
                    onLoginRequired={() => setLoginOpen(true)}
                  />
                ))}
              </div>
            )}

            {/* ── Admin: pending badge ── */}
            {isAdminView && stats.pending > 0 && (
              <div
                style={{
                  marginTop: "1.5rem",
                  padding: "1rem 1.25rem",
                  background: "#fff8e1",
                  borderRadius: "8px",
                  border: "1px solid #f1c21b44",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <span
                  className="np-pulse"
                  style={{ width: 8, height: 8, borderRadius: "50%", background: "#f1c21b", flexShrink: 0 }}
                />
                <p style={{ fontSize: "0.875rem", color: "#393939" }}>
                  <strong>{stats.pending}</strong> note{stats.pending > 1 ? "s are" : " is"} awaiting your approval —
                  use the Approve / Reject buttons on the cards above.
                </p>
              </div>
            )}

            {/* ── Admin: reported notes ── */}
            {isAdminView && (
              <div style={{ marginTop: "2rem", paddingTop: "1.5rem", borderTop: "1px solid #e0e0e0" }}>
                <h3
                  style={{
                    fontSize: "1.0625rem",
                    fontWeight: 600,
                    marginBottom: "1rem",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  <Flag size={18} color="#da1e28" />
                  Reported Notes ({reports.length})
                </h3>
                {reports.length === 0 ? (
                  <p style={{ fontSize: "0.875rem", color: "#6f6f6f" }}>
                    🎉 No reports — everything looks good.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: "0.75rem" }}>
                    {reports.map((r) => (
                      <div
                        key={r.id}
                        style={{
                          background: "#f4f4f4",
                          borderRadius: "6px",
                          padding: "0.875rem 1rem",
                          borderLeft: "3px solid #da1e28",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                          <strong style={{ fontSize: "0.9375rem" }}>{r.topic_name}</strong>
                          <Tag type="red">{r.subject}</Tag>
                        </div>
                        <p style={{ fontSize: "0.8125rem", color: "#525252", marginTop: "0.375rem" }}>
                          Reported by <strong>{r.reporter_name}</strong>: &ldquo;{r.reason}&rdquo;
                        </p>
                        <p style={{ fontSize: "0.6875rem", color: "#8d8d8d", marginTop: "0.25rem" }}>
                          {timeAgo(r.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ═══ Footer ═══ */}
        <footer
          style={{
            marginTop: "3rem",
            paddingTop: "1.5rem",
            borderTop: "1px solid #e0e0e0",
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "0.75rem",
            fontSize: "0.75rem",
            color: "#8d8d8d",
          }}
        >
          <span>Proxima Class ERP — Student Notes Module</span>
          <span>Built with IBM Carbon Design System &amp; FastAPI</span>
        </footer>
      </main>

      {/* ═══════════════ MODALS ═══════════════ */}

      {/* Login */}
      <Modal
        open={loginOpen}
        modalHeading="Sign in to Student Notes Portal"
        primaryButtonText="Sign in"
        secondaryButtonText="Cancel"
        onRequestClose={() => setLoginOpen(false)}
        onRequestSubmit={() => void handleLogin()}
      >
        <div style={{ display: "grid", gap: "1rem" }}>
          <Select
            id="login-role"
            labelText="Role"
            value={loginRole}
            onChange={(e) => {
              const r = e.target.value as RoleType;
              setLoginRole(r);
              if (r === "admin") {
                setLoginEmail("admin@college.edu");
                setLoginPassword("admin123");
              } else {
                setLoginEmail("ramyashree@college.edu");
                setLoginPassword("student123");
              }
            }}
          >
            <SelectItem value="student" text="Student" />
            <SelectItem value="admin" text="Admin" />
          </Select>
          <TextInput id="login-email" labelText="Email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} />
          <TextInput
            id="login-password"
            type="password"
            labelText="Password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
          />
          <div
            style={{
              background: "#f4f4f4",
              borderRadius: "6px",
              padding: "0.75rem 1rem",
              fontSize: "0.75rem",
              color: "#525252",
              lineHeight: 1.7,
            }}
          >
            <strong>Demo credentials</strong>
            <br />
            Student: ramyashree@college.edu / student123
            <br />
            Student: aarav@college.edu / student123
            <br />
            Admin: admin@college.edu / admin123
          </div>
        </div>
      </Modal>

      {/* Upload */}
      <Modal
        open={uploadOpen}
        modalHeading="Upload Study Notes"
        primaryButtonText="Upload"
        secondaryButtonText="Cancel"
        onRequestClose={() => setUploadOpen(false)}
        onRequestSubmit={() => void handleUpload()}
      >
        <div style={{ display: "grid", gap: "1rem" }}>
          <Select id="up-subject" labelText="Subject" value={upSubject} onChange={(e) => setUpSubject(e.target.value)}>
            {SUBJECTS.map((s) => (
              <SelectItem key={s} value={s} text={s} />
            ))}
          </Select>
          <TextInput
            id="up-topic"
            labelText="Topic / Chapter Name"
            value={upTopic}
            onChange={(e) => setUpTopic(e.target.value)}
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <Select id="up-sem" labelText="Semester" value={String(upSemester)} onChange={(e) => setUpSemester(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <SelectItem key={s} value={String(s)} text={`Semester ${s}`} />
              ))}
            </Select>
            <Select id="up-dept" labelText="Department" value={upDepartment} onChange={(e) => setUpDepartment(e.target.value)}>
              {DEPARTMENTS.map((d) => (
                <SelectItem key={d} value={d} text={d} />
              ))}
            </Select>
          </div>
          <TextArea
            id="up-desc"
            labelText="Notes Description"
            placeholder="Briefly describe what these notes cover…"
            value={upDesc}
            onChange={(e) => setUpDesc(e.target.value)}
          />
          <div>
            <label
              htmlFor="up-file"
              style={{ display: "block", fontSize: "0.75rem", marginBottom: "0.375rem", color: "#393939" }}
            >
              Select File{" "}
              <span style={{ color: "#525252" }}>(PDF, PPT, PPTX, DOC, DOCX — max 25 MB)</span>
            </label>
            <input
              id="up-file"
              type="file"
              accept=".pdf,.ppt,.pptx,.doc,.docx"
              onChange={(e) => setUpFile(e.target.files?.[0] || null)}
              style={{
                width: "100%",
                padding: "0.625rem 0.75rem",
                border: "1px dashed #c6c6c6",
                borderRadius: "8px",
                fontSize: "0.875rem",
                background: "#f4f4f4",
              }}
            />
            {upFile && (
              <p style={{ fontSize: "0.75rem", color: "#198038", marginTop: "0.375rem" }}>
                ✓ {upFile.name} ({formatBytes(upFile.size)})
              </p>
            )}
            {user?.role !== "admin" && (
              <p style={{ fontSize: "0.6875rem", color: "#8d8d8d", marginTop: "0.5rem" }}>
                ℹ Your note will be reviewed and approved by an Admin before it appears in the library.
              </p>
            )}
          </div>
        </div>
      </Modal>

      {/* Edit */}
      <Modal
        open={Boolean(editNoteTarget)}
        modalHeading="Edit Notes"
        primaryButtonText="Save Changes"
        secondaryButtonText="Cancel"
        onRequestClose={() => setEditNoteTarget(null)}
        onRequestSubmit={() => void handleEditSave()}
      >
        <div style={{ display: "grid", gap: "1rem" }}>
          <Select id="ed-subject" labelText="Subject" value={edSubject} onChange={(e) => setEdSubject(e.target.value)}>
            {SUBJECTS.map((s) => (
              <SelectItem key={s} value={s} text={s} />
            ))}
          </Select>
          <TextInput id="ed-topic" labelText="Topic Name" value={edTopic} onChange={(e) => setEdTopic(e.target.value)} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <Select id="ed-sem" labelText="Semester" value={String(edSemester)} onChange={(e) => setEdSemester(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <SelectItem key={s} value={String(s)} text={`Semester ${s}`} />
              ))}
            </Select>
            <Select id="ed-dept" labelText="Department" value={edDepartment} onChange={(e) => setEdDepartment(e.target.value)}>
              {DEPARTMENTS.map((d) => (
                <SelectItem key={d} value={d} text={d} />
              ))}
            </Select>
          </div>
          <TextArea id="ed-desc" labelText="Description" value={edDesc} onChange={(e) => setEdDesc(e.target.value)} />
        </div>
      </Modal>

      {/* PDF Preview */}
      <Modal
        open={Boolean(previewNote)}
        passiveModal
        size="lg"
        modalHeading={previewNote ? `Preview — ${previewNote.topic_name}` : "Preview"}
        onRequestClose={() => setPreviewNote(null)}
      >
        {previewNote && (
          <iframe
            src={getViewUrl(previewNote.id)}
            title={previewNote.topic_name}
            style={{ width: "100%", height: "70vh", border: "1px solid #e0e0e0", borderRadius: "6px" }}
          />
        )}
      </Modal>

      {/* Report */}
      <Modal
        open={Boolean(reportTarget)}
        modalHeading="Report Study Material"
        primaryButtonText="Submit Report"
        secondaryButtonText="Cancel"
        onRequestClose={() => setReportTarget(null)}
        onRequestSubmit={() => {
          if (!reportTarget) return;
          void runAuthAction(async () => {
            await reportNote(token!, reportTarget.id, reportReason);
            setReportTarget(null);
            setReportReason("");
            setNotice({ kind: "success", title: "Report submitted to Admin for review." });
          });
        }}
      >
        <TextArea
          id="report-reason"
          labelText="Reason for reporting"
          placeholder="Describe what is incorrect or inappropriate…"
          value={reportReason}
          onChange={(e) => setReportReason(e.target.value)}
        />
      </Modal>

      {/* Notifications */}
      {notice && (
        <div style={{ position: "fixed", bottom: "1.5rem", right: "1.5rem", zIndex: 9999, maxWidth: 420 }}>
          <InlineNotification
            kind={notice.kind}
            title={notice.title}
            onCloseButtonClick={() => setNotice(null)}
            lowContrast={false}
          />
        </div>
      )}
    </div>
  );
}
