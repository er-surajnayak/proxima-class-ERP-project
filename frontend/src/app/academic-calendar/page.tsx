"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Button,
  DataTable,
  Header,
  HeaderGlobalBar,
  HeaderName,
  InlineNotification,
  Modal,
  NumberInput,
  Select,
  SelectItem,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
  TableToolbarContent,
  Tabs,
  Tag,
  TextArea,
  TextInput,
  Tile,
} from "@carbon/react";
import { Add, Calendar, Checkmark, Delete, Edit, Notification, Time } from "@carbon/icons-react";
import {
  calendarApi,
  CalendarEvent,
  CalendarEventInput,
  EventCategory,
  EventScope,
  EventVisibility,
  ReminderItem,
  TimetableSlot,
  UserRole,
} from "@/lib/calendarApi";

const CATEGORY_TAG_TYPE: Record<EventCategory, "blue" | "green" | "purple" | "red" | "teal" | "warm-gray"> = {
  term: "purple",
  holiday: "green",
  exam: "red",
  event: "blue",
  test: "teal",
  due_date: "warm-gray",
};

const EMPTY_FORM: CalendarEventInput = {
  title: "",
  description: "",
  category: "test",
  scope: "class",
  start_date: "2026-12-23",
  end_date: "",
  start_time: "09:00",
  class_id: "10A",
  class_name: "Grade 10 - Section A",
  remind_before_hours: 24,
  visibility: "all",
  target_teacher_email: "",
};

export default function AcademicCalendarPage() {
  const [mounted, setMounted] = useState(false);
  const [role, setRole] = useState<UserRole>("teacher");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);

  const [scopeFilter, setScopeFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [dayFilter, setDayFilter] = useState<string>("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CalendarEventInput>(EMPTY_FORM);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [ev, tt, rem] = await Promise.all([
        calendarApi.listEvents({
          scope: scopeFilter || undefined,
          category: categoryFilter || undefined,
        }),
        calendarApi.listTimetable(dayFilter || undefined),
        calendarApi.listReminders(),
      ]);
      setEvents(ev);
      setTimetable(tt);
      setReminders(rem);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load calendar data");
    }
  }, [scopeFilter, categoryFilter, dayFilter]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) {
      loadAll();
    }
  }, [loadAll, mounted]);

  if (!mounted) {
    return null;
  }

  const canModifyEvent = (_ev?: CalendarEvent) => {
    return role === "teacher" || role === "admin" || role === "principal";
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      scope: role === "admin" || role === "principal" ? "institution" : "class",
    });
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      description: ev.description,
      category: ev.category,
      scope: ev.scope,
      start_date: ev.start_date,
      end_date: ev.end_date || "",
      start_time: ev.start_time || "",
      class_id: ev.class_id || "10A",
      class_name: ev.class_name || "Grade 10 - Section A",
      remind_before_hours: ev.remind_before_hours,
      visibility: ev.visibility || "all",
      target_teacher_email: ev.target_teacher_email || "",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    setErrorMsg(null);
    try {
      const payload: CalendarEventInput = {
        ...form,
        end_date: form.end_date || null,
        start_time: form.start_time || null,
        class_id: form.scope === "class" ? form.class_id : null,
        class_name: form.scope === "class" ? form.class_name : null,
      };
      if (editingId) {
        await calendarApi.updateEvent(editingId, payload, role);
        setSuccessMsg("Calendar event updated.");
      } else {
        await calendarApi.createEvent(payload, role);
        setSuccessMsg("Calendar event created and visible to students & parents.");
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save event");
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      await calendarApi.deleteEvent(id, role);
      setSuccessMsg("Calendar event deleted.");
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete event");
    }
  };

  const handleAcknowledge = async (id: string) => {
    await calendarApi.acknowledgeReminder(id);
    await loadAll();
  };

  const unacknowledgedCount = reminders.filter((r) => !r.acknowledged).length;

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f4f4f4" }}>
      <Header aria-label="Proxima Class ERP">
        <HeaderName href="/" prefix="Proxima">
          Class ERP — Academic Calendar
        </HeaderName>
        <HeaderGlobalBar>
          <div style={{ display: "flex", alignItems: "center", paddingRight: "1rem", gap: "0.5rem" }}>
            <span style={{ color: "#fff", fontSize: "0.75rem" }}>Active Role:</span>
            <Select
              id="role-switcher"
              labelText=""
              hideLabel
              size="sm"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
            >
              <SelectItem value="teacher" text="Teacher" />
              <SelectItem value="admin" text="Admin" />
              <SelectItem value="principal" text="Principal" />
              <SelectItem value="student" text="Student" />
              <SelectItem value="parent" text="Parent" />
            </Select>
          </div>
        </HeaderGlobalBar>
      </Header>

      <main style={{ padding: "4.5rem 2rem 2rem", maxWidth: "1280px", margin: "0 auto" }}>
        {errorMsg && (
          <InlineNotification
            kind="error"
            title="Action blocked"
            subtitle={errorMsg}
            onCloseButtonClick={() => setErrorMsg(null)}
            style={{ marginBottom: "1rem", maxWidth: "100%" }}
          />
        )}
        {successMsg && (
          <InlineNotification
            kind="success"
            title="Success"
            subtitle={successMsg}
            onCloseButtonClick={() => setSuccessMsg(null)}
            style={{ marginBottom: "1rem", maxWidth: "100%" }}
          />
        )}

        <Tabs>
          <TabList aria-label="Academic Calendar Sections">
            <Tab renderIcon={Calendar}>Academic Calendar</Tab>
            <Tab renderIcon={Time}>My Timetable</Tab>
            <Tab renderIcon={Notification}>
              Reminders ({unacknowledgedCount} pending)
            </Tab>
          </TabList>

          <TabPanels>
            {/* TAB 1: ACADEMIC CALENDAR */}
            <TabPanel>
              <div style={{ display: "flex", gap: "1rem", marginBottom: "1rem", flexWrap: "wrap" }}>
                <Select
                  id="scope-filter"
                  labelText="Scope"
                  value={scopeFilter}
                  onChange={(e) => setScopeFilter(e.target.value)}
                >
                  <SelectItem value="" text="All Scopes" />
                  <SelectItem value="institution" text="Institution-wide" />
                  <SelectItem value="class" text="Class-level" />
                </Select>

                <Select
                  id="category-filter"
                  labelText="Category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <SelectItem value="" text="All Categories" />
                  <SelectItem value="term" text="Term" />
                  <SelectItem value="holiday" text="Holiday" />
                  <SelectItem value="exam" text="Exam" />
                  <SelectItem value="event" text="Event" />
                  <SelectItem value="test" text="Class Test" />
                  <SelectItem value="due_date" text="Due Date" />
                </Select>
              </div>

              <DataTable
                rows={events.map((e) => ({ ...e }))}
                headers={[
                  { key: "title", header: "Title" },
                  { key: "category", header: "Category" },
                  { key: "scope", header: "Scope" },
                  { key: "class_name", header: "Class" },
                  { key: "start_date", header: "Date" },
                  { key: "actions", header: "Actions" },
                ]}
              >
                {({ getTableProps, getHeaderProps }) => (
                  <TableContainer
                    title="Academic Calendar"
                    description="Terms, holidays, exams, institution events, and class-level tests & due dates."
                  >
                    <TableToolbar>
                      <TableToolbarContent>
                        {(role === "teacher" || role === "admin" || role === "principal") && (
                          <Button renderIcon={Add} onClick={openCreateModal}>
                            Add Event
                          </Button>
                        )}
                      </TableToolbarContent>
                    </TableToolbar>
                    <Table {...getTableProps()}>
                      <TableHead>
                        <TableRow>
                          {[
                            { key: "title", header: "Title" },
                            { key: "category", header: "Category" },
                            { key: "scope", header: "Scope" },
                            { key: "class_name", header: "Class" },
                            { key: "start_date", header: "Date" },
                            { key: "actions", header: "Actions" },
                          ].map((header) => (
                            <TableHeader {...getHeaderProps({ header })} key={header.key}>
                              {header.header}
                            </TableHeader>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {events.map((ev) => (
                          <TableRow key={ev.id}>
                            <TableCell>
                              <strong>{ev.title}</strong>
                              {ev.description && (
                                <div style={{ fontSize: "0.75rem", color: "#525252" }}>
                                  {ev.description}
                                </div>
                              )}
                            </TableCell>
                            <TableCell>
                              <Tag type={CATEGORY_TAG_TYPE[ev.category]}>{ev.category}</Tag>
                            </TableCell>
                            <TableCell>
                              <Tag type={ev.scope === "institution" ? "cool-gray" : "cyan"}>
                                {ev.scope}
                              </Tag>
                            </TableCell>
                            <TableCell>{ev.class_name || "All Classes"}</TableCell>
                            <TableCell>
                              {ev.start_date}
                              {ev.end_date ? ` → ${ev.end_date}` : ""}
                              {ev.start_time ? ` (${ev.start_time})` : ""}
                            </TableCell>
                            <TableCell>
                              {canModifyEvent(ev) ? (
                                <div style={{ display: "flex", gap: "0.25rem" }}>
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    hasIconOnly
                                    renderIcon={Edit}
                                    iconDescription="Edit event"
                                    onClick={() => openEditModal(ev)}
                                  />
                                  <Button
                                    kind="danger--ghost"
                                    size="sm"
                                    hasIconOnly
                                    renderIcon={Delete}
                                    iconDescription="Delete event"
                                    onClick={() => handleDelete(ev.id)}
                                  />
                                </div>
                              ) : (
                                <span style={{ fontSize: "0.75rem", color: "#6f6f6f" }}>
                                  Read-only
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            </TabPanel>

            {/* TAB 2: MY TIMETABLE */}
            <TabPanel>
              <div style={{ marginBottom: "1rem", maxWidth: "240px" }}>
                <Select
                  id="day-filter"
                  labelText="Filter by Day"
                  value={dayFilter}
                  onChange={(e) => setDayFilter(e.target.value)}
                >
                  <SelectItem value="" text="All Days" />
                  <SelectItem value="Monday" text="Monday" />
                  <SelectItem value="Tuesday" text="Tuesday" />
                  <SelectItem value="Wednesday" text="Wednesday" />
                  <SelectItem value="Thursday" text="Thursday" />
                  <SelectItem value="Friday" text="Friday" />
                </Select>
              </div>

              <TableContainer
                title="Assigned Timetable & Scheduled Classes"
                description="Weekly teaching schedule for Teacher (teacher-1)."
              >
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>Day</TableHeader>
                      <TableHeader>Time</TableHeader>
                      <TableHeader>Class</TableHeader>
                      <TableHeader>Subject</TableHeader>
                      <TableHeader>Room</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {timetable.map((slot) => (
                      <TableRow key={slot.id}>
                        <TableCell>
                          <Tag type="blue">{slot.day_of_week}</Tag>
                        </TableCell>
                        <TableCell>
                          {slot.start_time} – {slot.end_time}
                        </TableCell>
                        <TableCell>{slot.class_name}</TableCell>
                        <TableCell>{slot.subject}</TableCell>
                        <TableCell>{slot.room}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </TabPanel>

            {/* TAB 3: REMINDERS */}
            <TabPanel>
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {reminders.map((rem) => (
                  <Tile
                    key={rem.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      opacity: rem.acknowledged ? 0.6 : 1,
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginBottom: "0.25rem" }}>
                        <Tag type={CATEGORY_TAG_TYPE[rem.category]}>{rem.category}</Tag>
                        <strong>{rem.title}</strong>
                      </div>
                      <p style={{ fontSize: "0.875rem", color: "#525252", margin: 0 }}>
                        {rem.message}
                      </p>
                    </div>
                    {!rem.acknowledged ? (
                      <Button
                        kind="tertiary"
                        size="sm"
                        renderIcon={Checkmark}
                        onClick={() => handleAcknowledge(rem.id)}
                      >
                        Acknowledge
                      </Button>
                    ) : (
                      <Tag type="green">Acknowledged</Tag>
                    )}
                  </Tile>
                ))}
              </div>
            </TabPanel>
          </TabPanels>
        </Tabs>

        <Modal
          open={modalOpen}
          modalHeading={editingId ? "Edit Calendar Event" : "Add Calendar Event"}
          primaryButtonText={editingId ? "Save Changes" : "Create Event"}
          secondaryButtonText="Cancel"
          onRequestClose={() => setModalOpen(false)}
          onRequestSubmit={handleSave}
        >
          <div style={{ display: "grid", gap: "1rem" }}>
            <TextInput
              id="ev-title"
              labelText="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Chapter 5 Algebra Test"
            />
            <TextArea
              id="ev-desc"
              labelText="Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <Select
                id="ev-scope"
                labelText="Scope"
                value={form.scope}
                disabled={!!editingId || (role !== "teacher" && role !== "admin" && role !== "principal")}
                onChange={(e) => setForm({ ...form, scope: e.target.value as EventScope })}
              >
                <SelectItem value="class" text="Class-level" />
                <SelectItem value="institution" text="Institution-wide" />
              </Select>
              <Select
                id="ev-category"
                labelText="Category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as EventCategory })}
              >
                <SelectItem value="test" text="Class Test" />
                <SelectItem value="due_date" text="Due Date" />
                <SelectItem value="event" text="Event" />
                <SelectItem value="exam" text="Exam" />
                <SelectItem value="holiday" text="Holiday" />
                <SelectItem value="term" text="Term" />
              </Select>
            </div>
            {form.scope === "class" && (
              <Select
                id="ev-class"
                labelText="Class"
                value={form.class_id || "10A"}
                onChange={(e) => {
                  const id = e.target.value;
                  const map: Record<string, string> = {
                    "10A": "Grade 10 - Section A",
                    "10B": "Grade 10 - Section B",
                    "11A": "Grade 11 - Section A",
                  };
                  setForm({ ...form, class_id: id, class_name: map[id] || id });
                }}
              >
                <SelectItem value="10A" text="Grade 10 - Section A" />
                <SelectItem value="10B" text="Grade 10 - Section B" />
                <SelectItem value="11A" text="Grade 11 - Section A" />
              </Select>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <TextInput
                id="ev-start-date"
                labelText="Start Date (YYYY-MM-DD)"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
              <TextInput
                id="ev-start-time"
                labelText="Time (HH:MM)"
                value={form.start_time || ""}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              />
            </div>
            <NumberInput
              id="ev-remind"
              label="Remind Before (hours)"
              min={1}
              max={168}
              value={form.remind_before_hours}
              onChange={(_, { value }) =>
                setForm({ ...form, remind_before_hours: Number(value) || 24 })
              }
            />
            <div style={{ display: "grid", gridTemplateColumns: form.visibility === "specific" ? "1fr 1fr" : "1fr", gap: "1rem" }}>
              <Select
                id="ev-visibility"
                labelText="Reflect on Dashboard For"
                value={form.visibility || "all"}
                onChange={(e) =>
                  setForm({
                    ...form,
                    visibility: e.target.value as EventVisibility,
                  })
                }
              >
                <SelectItem value="all" text="All Teachers" />
                <SelectItem value="specific" text="Specific Teacher" />
                <SelectItem value="self" text="Only Me (Private)" />
              </Select>
              {form.visibility === "specific" && (
                <TextInput
                  id="ev-target-teacher"
                  labelText="Target Teacher Email"
                  placeholder="teacher@proximaclass.edu"
                  type="email"
                  value={form.target_teacher_email || ""}
                  onChange={(e) =>
                    setForm({ ...form, target_teacher_email: e.target.value })
                  }
                />
              )}
            </div>
          </div>
        </Modal>
      </main>
    </div>
  );
}
