export type UserRole = "teacher" | "admin" | "principal" | "student" | "parent";
export type EventScope = "institution" | "class";
export type EventCategory = "term" | "holiday" | "exam" | "event" | "test" | "due_date";
export type EventVisibility = "all" | "specific" | "self";

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  category: EventCategory;
  scope: EventScope;
  start_date: string;
  end_date?: string | null;
  start_time?: string | null;
  class_id?: string | null;
  class_name?: string | null;
  remind_before_hours: number;
  visibility: EventVisibility;
  target_teacher_email?: string | null;
  created_by_email?: string | null;
  created_by_role: UserRole;
  visible_to_students_parents: boolean;
  updated_at: string;
}

export interface CalendarEventInput {
  title: string;
  description: string;
  category: EventCategory;
  scope: EventScope;
  start_date: string;
  end_date?: string | null;
  start_time?: string | null;
  class_id?: string | null;
  class_name?: string | null;
  remind_before_hours: number;
  visibility?: EventVisibility;
  target_teacher_email?: string | null;
}

export interface TimetableSlot {
  id: string;
  class_id: string;
  class_name: string;
  subject: string;
  teacher_id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string;
}

export interface ReminderItem {
  id: string;
  event_id: string;
  title: string;
  category: EventCategory;
  scope: EventScope;
  class_name?: string | null;
  event_date: string;
  start_time?: string | null;
  remind_before_hours: number;
  message: string;
  acknowledged: boolean;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token =
    typeof window !== "undefined"
      ? window.localStorage.getItem("teacher_token")
      : null;
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const calendarApi = {
  listEvents: (params?: { scope?: string; category?: string; class_id?: string }) => {
    const qs = new URLSearchParams();
    if (params?.scope) qs.set("scope", params.scope);
    if (params?.category) qs.set("category", params.category);
    if (params?.class_id) qs.set("class_id", params.class_id);
    const query = qs.toString() ? `?${qs.toString()}` : "";
    return request<CalendarEvent[]>(`/calendar/events${query}`);
  },

  createEvent: (payload: CalendarEventInput, role: UserRole) =>
    request<CalendarEvent>("/calendar/events", {
      method: "POST",
      headers: { "X-User-Role": role },
      body: JSON.stringify(payload),
    }),

  updateEvent: (id: string, payload: Partial<CalendarEventInput>, role: UserRole) =>
    request<CalendarEvent>(`/calendar/events/${id}`, {
      method: "PATCH",
      headers: { "X-User-Role": role },
      body: JSON.stringify(payload),
    }),

  deleteEvent: (id: string, role: UserRole) =>
    request<void>(`/calendar/events/${id}`, {
      method: "DELETE",
      headers: { "X-User-Role": role },
    }),

  listTimetable: (dayOfWeek?: string) => {
    const query = dayOfWeek ? `?day_of_week=${encodeURIComponent(dayOfWeek)}` : "";
    return request<TimetableSlot[]>(`/calendar/timetable${query}`);
  },

  listReminders: () => request<ReminderItem[]>("/calendar/reminders"),

  acknowledgeReminder: (id: string) =>
    request<{ acknowledged: boolean }>(`/calendar/reminders/${id}/acknowledge`, {
      method: "POST",
    }),
};
