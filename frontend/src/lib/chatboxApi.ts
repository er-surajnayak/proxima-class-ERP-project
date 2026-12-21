export type SenderRole = "parent" | "teacher" | "system";
export type ConversationStatus = "open" | "resolved";
export type MessagePriority = "normal" | "urgent";

export interface AttachmentMeta {
  id: string;
  name: string;
  file_type: string;
  size_label: string;
}

export interface StudentInfo {
  id: string;
  name: string;
  grade: string;
  section: string;
  roll_number: string;
}

export interface TeacherInfo {
  id: string;
  name: string;
  subject: string;
  role_title: string;
  department: string;
  email: string;
  availability: string;
  is_online: boolean;
  avg_response_time: string;
  assigned_grades: string[];
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_role: SenderRole;
  sender_id: string;
  sender_name: string;
  content: string;
  priority: MessagePriority;
  attachments: AttachmentMeta[];
  created_at: string;
  edited_at?: string | null;
  is_read: boolean;
  is_deleted: boolean;
  reaction?: string | null;
}

export interface ConversationSummary {
  id: string;
  parent_id: string;
  parent_name: string;
  student: StudentInfo;
  teacher: TeacherInfo;
  topic: string;
  subject_line: string;
  status: ConversationStatus;
  is_pinned: boolean;
  unread_count: number;
  last_message_preview: string;
  last_message_sender: SenderRole;
  last_message_at: string;
  message_count: number;
}

export interface ConversationDetail extends ConversationSummary {
  messages: ChatMessage[];
}

export interface DirectoryResponse {
  parent_id: string;
  parent_name: string;
  students: StudentInfo[];
  teachers: TeacherInfo[];
  topics: string[];
}

export interface ChatboxStats {
  total_conversations: number;
  open_conversations: number;
  unread_messages: number;
  pinned_conversations: number;
  online_teachers: number;
}

export interface CreateConversationPayload {
  student_id: string;
  teacher_id: string;
  topic: string;
  subject_line: string;
  initial_message: string;
  priority: MessagePriority;
  attachments?: AttachmentMeta[];
  simulate_teacher_reply: boolean;
}

export interface SendMessagePayload {
  content: string;
  sender_role: SenderRole;
  priority: MessagePriority;
  attachments?: AttachmentMeta[];
  simulate_teacher_reply: boolean;
}

export interface SendMessageResponse {
  message: ChatMessage;
  auto_reply?: ChatMessage | null;
  conversation: ConversationSummary;
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

const CHATBOX_BASE = `${API_BASE}/api/v1/chatbox`;

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: string };
      if (data?.detail) message = data.detail;
    } catch {
      // keep default status message
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export function getWebSocketUrl(conversationId: string): string {
  const wsBase = API_BASE.replace(/^http/i, "ws");
  return `${wsBase}/api/v1/chatbox/ws/${conversationId}`;
}

export const chatboxApi = {
  getDirectory(): Promise<DirectoryResponse> {
    return requestJson<DirectoryResponse>(`${CHATBOX_BASE}/directory`);
  },

  getStats(): Promise<ChatboxStats> {
    return requestJson<ChatboxStats>(`${CHATBOX_BASE}/stats`);
  },

  listConversations(params?: {
    student_id?: string;
    status?: ConversationStatus;
    unread_only?: boolean;
    pinned_only?: boolean;
    search?: string;
  }): Promise<ConversationSummary[]> {
    const query = new URLSearchParams();
    if (params?.student_id) query.set("student_id", params.student_id);
    if (params?.status) query.set("status", params.status);
    if (params?.unread_only) query.set("unread_only", "true");
    if (params?.pinned_only) query.set("pinned_only", "true");
    if (params?.search?.trim()) query.set("search", params.search.trim());
    const qs = query.toString();
    return requestJson<ConversationSummary[]>(
      `${CHATBOX_BASE}/conversations${qs ? `?${qs}` : ""}`
    );
  },

  getConversation(
    conversationId: string,
    markRead = true
  ): Promise<ConversationDetail> {
    return requestJson<ConversationDetail>(
      `${CHATBOX_BASE}/conversations/${conversationId}?mark_read=${markRead}`
    );
  },

  createConversation(
    payload: CreateConversationPayload
  ): Promise<ConversationDetail> {
    return requestJson<ConversationDetail>(`${CHATBOX_BASE}/conversations`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateConversation(
    conversationId: string,
    payload: {
      status?: ConversationStatus;
      is_pinned?: boolean;
      mark_read?: boolean;
    }
  ): Promise<ConversationSummary> {
    return requestJson<ConversationSummary>(
      `${CHATBOX_BASE}/conversations/${conversationId}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );
  },

  sendMessage(
    conversationId: string,
    payload: SendMessagePayload
  ): Promise<SendMessageResponse> {
    return requestJson<SendMessageResponse>(
      `${CHATBOX_BASE}/conversations/${conversationId}/messages`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  updateMessage(
    conversationId: string,
    messageId: string,
    payload: { content?: string; reaction?: string; is_read?: boolean }
  ): Promise<ChatMessage> {
    return requestJson<ChatMessage>(
      `${CHATBOX_BASE}/conversations/${conversationId}/messages/${messageId}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );
  },

  deleteMessage(
    conversationId: string,
    messageId: string
  ): Promise<ChatMessage> {
    return requestJson<ChatMessage>(
      `${CHATBOX_BASE}/conversations/${conversationId}/messages/${messageId}`,
      {
        method: "DELETE",
      }
    );
  },
};
