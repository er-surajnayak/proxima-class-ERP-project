"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Button,
  Column,
  Grid,
  InlineNotification,
  Select,
  SelectItem,
  Stack,
  Tag,
  TextArea,
  TextInput,
  Tile,
} from "@carbon/react";
import { Send } from "@carbon/icons-react";
import { apiJson, getToken, type PortalRole } from "@/lib/api";
import { ModuleShell, ModuleState } from "@/components/PortalModule";

interface Conversation {
  id: string;
  parent_name: string;
  teacher_name: string;
  teacher_email: string;
  student_id: string;
  student_name: string;
  resolved: boolean;
  message_count: number;
  last_message: string | null;
  updated_at: string;
}

interface Message {
  id: string;
  sender_role: string;
  sender_name: string;
  body: string;
  created_at: string;
}

interface Directory {
  teachers: { email: string; name: string; department: string }[];
  students: { id: string; name: string; grade: string; section: string }[];
}

export default function Chatbox({ role }: { role: Extract<PortalRole, "parent" | "teacher"> }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [directory, setDirectory] = useState<Directory>({ teachers: [], students: [] });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadConversations = useCallback(async () => {
    const data = await apiJson<{ conversations: Conversation[] }>(
      "/chatbox/conversations",
      role,
    );
    setConversations(data.conversations);
    return data.conversations;
  }, [role]);

  const openConversation = useCallback(
    async (id: string) => {
      const data = await apiJson<{ messages: Message[] }>(
        `/chatbox/conversations/${id}`,
        role,
      );
      setSelectedId(id);
      setMessages(data.messages);
    },
    [role],
  );

  useEffect(() => {
    if (!getToken(role)) {
      queueMicrotask(() => {
        setError("Please sign in first, then open the chatbox from your portal.");
        setLoading(false);
      });
      return;
    }
    queueMicrotask(() => {
      Promise.all([
        loadConversations(),
      role === "parent"
        ? apiJson<Directory>("/chatbox/directory", role).then((d) => {
            setDirectory(d);
            if (d.students[0]) setStudentId(d.students[0].id);
            if (d.teachers[0]) {
              setTeacherEmail(d.teachers[0].email);
              setTeacherName(d.teachers[0].name);
            }
          })
        : Promise.resolve(),
    ])
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Could not load chatbox."),
      )
        .finally(() => setLoading(false));
    });
  }, [loadConversations, role]);

  async function startConversation() {
    if (!teacherEmail.trim() || !studentId || !draft.trim()) {
      setError("Choose a student, enter the teacher's email, and write a message.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const data = await apiJson<{ conversation: Conversation; messages: Message[] }>(
        "/chatbox/conversations",
        role,
        {
          method: "POST",
          body: JSON.stringify({
            teacher_email: teacherEmail.trim(),
            teacher_name: teacherName.trim(),
            student_id: studentId,
            message: draft.trim(),
          }),
        },
      );
      setDraft("");
      await loadConversations();
      setSelectedId(data.conversation.id);
      setMessages(data.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start conversation.");
    } finally {
      setSending(false);
    }
  }

  async function sendMessage() {
    if (!selectedId || !draft.trim()) return;
    setSending(true);
    setError(null);
    try {
      await apiJson(`/chatbox/conversations/${selectedId}/messages`, role, {
        method: "POST",
        body: JSON.stringify({ body: draft.trim() }),
      });
      setDraft("");
      await openConversation(selectedId);
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  const selected = conversations.find((c) => c.id === selectedId);

  return (
    <ModuleShell
      title={role === "parent" ? "Teacher Chatbox" : "Parent Chatbox"}
      subtitle={
        role === "parent"
          ? "Message your child's teachers directly. Only you and the teacher can see each conversation."
          : "Messages from parents about their children. Only you and the parent can see each conversation."
      }
      backHref={role === "parent" ? "/parent" : "/teacher"}
      backLabel={role === "parent" ? "Back to Parent Portal" : "Back to Teacher Dashboard"}
    >
      <ModuleState loading={loading} error={null} />
      {error && (
        <InlineNotification kind="error" title="Chatbox" subtitle={error} lowContrast hideCloseButton />
      )}
      {!loading && (
        <Grid narrow>
          <Column lg={5} md={8} sm={4}>
            <Stack gap={4}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>Conversations</h2>
              {conversations.length === 0 && (
                <Tile style={{ padding: "1.25rem" }}>
                  No conversations yet.
                  {role === "teacher" &&
                    " When a parent messages you, it will appear here."}
                </Tile>
              )}
              {conversations.map((conv) => (
                <Tile
                  key={conv.id}
                  style={{
                    padding: "1rem",
                    cursor: "pointer",
                    outline: conv.id === selectedId ? "2px solid var(--cds-focus)" : undefined,
                  }}
                  onClick={() => void openConversation(conv.id)}
                >
                  <Stack gap={2}>
                    <strong>
                      {role === "parent" ? conv.teacher_name : conv.parent_name}
                    </strong>
                    <span style={{ color: "var(--cds-text-secondary)", fontSize: "0.875rem" }}>
                      About {conv.student_name}
                      {conv.last_message ? ` · ${conv.last_message}` : ""}
                    </span>
                    {conv.resolved && (
                      <Tag type="green" size="sm">
                        Resolved
                      </Tag>
                    )}
                  </Stack>
                </Tile>
              ))}
            </Stack>
          </Column>
          <Column lg={11} md={8} sm={4}>
            <Stack gap={4}>
              {selected ? (
                <>
                  <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>
                    {role === "parent" ? selected.teacher_name : selected.parent_name} ·{" "}
                    {selected.student_name}
                  </h2>
                  <Stack gap={3}>
                    {messages.map((msg) => (
                      <Tile
                        key={msg.id}
                        style={{
                          padding: "1rem",
                          marginLeft: msg.sender_role === role ? "3rem" : 0,
                          marginRight: msg.sender_role === role ? 0 : "3rem",
                        }}
                      >
                        <Stack gap={1}>
                          <strong style={{ fontSize: "0.875rem" }}>
                            {msg.sender_name}{" "}
                            <Tag type="cool-gray" size="sm">
                              {msg.sender_role}
                            </Tag>
                          </strong>
                          <p>{msg.body}</p>
                          <span style={{ color: "var(--cds-text-secondary)", fontSize: "0.75rem" }}>
                            {new Date(msg.created_at).toLocaleString()}
                          </span>
                        </Stack>
                      </Tile>
                    ))}
                    {messages.length === 0 && <Tile style={{ padding: "1rem" }}>No messages yet.</Tile>}
                  </Stack>
                </>
              ) : role === "parent" ? (
                <>
                  <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>Start a conversation</h2>
                  <Select
                    id="chat-student"
                    labelText="Student"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                  >
                    {directory.students.map((s) => (
                      <SelectItem
                        key={s.id}
                        value={s.id}
                        text={`${s.name} (${s.grade} ${s.section})`}
                      />
                    ))}
                  </Select>
                  {directory.teachers.length > 0 ? (
                    <Select
                      id="chat-teacher"
                      labelText="Teacher"
                      value={teacherEmail}
                      onChange={(e) => {
                        const teacher = directory.teachers.find(
                          (t) => t.email === e.target.value,
                        );
                        setTeacherEmail(e.target.value);
                        setTeacherName(teacher?.name || "");
                      }}
                    >
                      {directory.teachers.map((t) => (
                        <SelectItem
                          key={t.email}
                          value={t.email}
                          text={`${t.name} (${t.department})`}
                        />
                      ))}
                    </Select>
                  ) : (
                    <>
                      <TextInput
                        id="chat-teacher-email"
                        labelText="Teacher email"
                        placeholder="teacher@proximaclass.edu"
                        value={teacherEmail}
                        onChange={(e) => setTeacherEmail(e.target.value)}
                      />
                      <TextInput
                        id="chat-teacher-name"
                        labelText="Teacher name (optional)"
                        value={teacherName}
                        onChange={(e) => setTeacherName(e.target.value)}
                      />
                    </>
                  )}
                </>
              ) : (
                <Tile style={{ padding: "1.5rem" }}>
                  Select a conversation to read and reply.
                </Tile>
              )}
              {(selected || role === "parent") && (
                <>
                  <TextArea
                    id="chat-draft"
                    labelText="Message"
                    placeholder="Write your message…"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    rows={4}
                  />
                  <div>
                    <Button
                      renderIcon={Send}
                      disabled={sending || !draft.trim()}
                      onClick={() => void (selected ? sendMessage() : startConversation())}
                    >
                      {selected ? "Send message" : "Start conversation"}
                    </Button>
                  </div>
                </>
              )}
            </Stack>
          </Column>
        </Grid>
      )}
    </ModuleShell>
  );
}
