"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Button,
  InlineLoading,
  InlineNotification,
  Modal,
  Select,
  SelectItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  TextInput,
  Tile,
} from "@carbon/react";
import { ModuleShell, StatTiles } from "@/components/PortalModule";
import { apiJson, getToken } from "@/lib/api";

interface TrackedStudent {
  id: string;
  name: string;
  class_id: string;
  roll_number?: string;
  email?: string;
  attendance_percent: number | null;
  attendance_sessions: number;
  marks_percent: number | null;
  published_results: number;
  grade: string;
}

interface ClassDetail {
  class: { id: string; name: string; subject: string; schedule: string };
  students: TrackedStudent[];
  stats: {
    student_count: number;
    average_attendance_percent: number | null;
    average_marks_percent: number | null;
    students_below_75_attendance: number;
  };
}

interface TeacherClass {
  id: string;
  name: string;
  subject: string;
  schedule: string;
}

function pct(value: number | null) {
  return value === null ? "No data yet" : `${value}%`;
}

function ClassAdmin() {
  const router = useRouter();
  const classId = useSearchParams().get("id") || "";
  const [detail, setDetail] = useState<ClassDetail | null>(null);
  const [classes, setClasses] = useState<TeacherClass[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [className, setClassName] = useState("");
  const [classSubject, setClassSubject] = useState("");
  const [classSchedule, setClassSchedule] = useState("");

  const [newName, setNewName] = useState("");
  const [newRoll, setNewRoll] = useState("");
  const [newEmail, setNewEmail] = useState("");

  const [editing, setEditing] = useState<TrackedStudent | null>(null);
  const [editClassId, setEditClassId] = useState("");
  const [editName, setEditName] = useState("");
  const [editRoll, setEditRoll] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [removing, setRemoving] = useState<TrackedStudent | null>(null);
  const [deletingClass, setDeletingClass] = useState(false);

  const load = useCallback(async () => {
    if (!getToken("teacher")) {
      router.replace("/login");
      return;
    }
    try {
      const [d, c] = await Promise.all([
        apiJson<ClassDetail>(`/teachers/classes/${classId}`, "teacher"),
        apiJson<{ classes: TeacherClass[] }>("/teachers/classes", "teacher"),
      ]);
      setDetail(d);
      setClasses(c.classes);
      setClassName(d.class.name);
      setClassSubject(d.class.subject);
      setClassSchedule(d.class.schedule || "");
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this class.");
    }
  }, [classId, router]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function act(fn: () => Promise<unknown>, success: string) {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(success);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    }
  }

  if (!detail) {
    return (
      <ModuleShell
        title="Manage Class"
        subtitle="Complete admin access over your class."
        backHref="/teacher"
        backLabel="Back to Teacher Dashboard"
      >
        {error ? (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast />
        ) : (
          <InlineLoading description="Loading your class..." />
        )}
      </ModuleShell>
    );
  }

  const cls = detail.class;

  return (
    <ModuleShell
      title={`Manage Class — ${cls.name}`}
      subtitle={`${cls.subject}${cls.schedule ? ` · ${cls.schedule}` : ""} · You have complete admin access over this class.`}
      backHref="/teacher"
      backLabel="Back to Teacher Dashboard"
    >
      <Stack gap={6}>
        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast />
        )}
        {notice && (
          <InlineNotification kind="success" title="Done" subtitle={notice} lowContrast />
        )}

        <StatTiles
          stats={[
            { label: "Students", value: String(detail.stats.student_count) },
            {
              label: "Average attendance",
              value: pct(detail.stats.average_attendance_percent),
            },
            {
              label: "Average marks (published)",
              value: pct(detail.stats.average_marks_percent),
            },
            {
              label: "Below 75% attendance",
              value: String(detail.stats.students_below_75_attendance),
            },
          ]}
        />

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <Button size="sm" href="/attendance">Mark Attendance</Button>
          <Button size="sm" kind="secondary" href="/marks">Marks &amp; Results</Button>
          <Button size="sm" kind="secondary" href="/materials">Materials</Button>
          <Button size="sm" kind="secondary" href="/teacher-hub">Announcements &amp; Hub</Button>
          <Button size="sm" kind="secondary" href="/academic-calendar">Calendar</Button>
          <Button size="sm" kind="secondary" href="/teacher/chatbox">Parent Chatbox</Button>
        </div>

        <Tile style={{ padding: "1.25rem" }}>
          <h3 style={{ marginBottom: "1rem" }}>Track Students</h3>
          {detail.students.length === 0 ? (
            <p style={{ color: "#525252" }}>
              No students in this class yet. Add your first student below.
            </p>
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Student</TableHeader>
                  <TableHeader>Roll No.</TableHeader>
                  <TableHeader>Attendance</TableHeader>
                  <TableHeader>Marks (published)</TableHeader>
                  <TableHeader>Grade</TableHeader>
                  <TableHeader>Actions</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {detail.students.map((stu) => (
                  <TableRow key={stu.id}>
                    <TableCell>
                      <strong>{stu.name}</strong>
                      {stu.email ? (
                        <div style={{ fontSize: "0.8125rem", color: "#525252" }}>
                          {stu.email}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>{stu.roll_number || "—"}</TableCell>
                    <TableCell>
                      {stu.attendance_percent === null ? (
                        "No data yet"
                      ) : (
                        <>
                          {stu.attendance_percent}% ({stu.attendance_sessions}{" "}
                          sessions){" "}
                          {stu.attendance_percent < 75 && (
                            <Tag type="red" size="sm">Below 75%</Tag>
                          )}
                        </>
                      )}
                    </TableCell>
                    <TableCell>
                      {stu.marks_percent === null
                        ? "No published results"
                        : `${stu.marks_percent}% · ${stu.published_results} result(s)`}
                    </TableCell>
                    <TableCell>{stu.grade || "—"}</TableCell>
                    <TableCell>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <Button
                          size="sm"
                          kind="secondary"
                          onClick={() => {
                            setEditing(stu);
                            setEditClassId(stu.class_id);
                            setEditName(stu.name);
                            setEditRoll(stu.roll_number || "");
                            setEditEmail(stu.email || "");
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          kind="danger--tertiary"
                          onClick={() => setRemoving(stu)}
                        >
                          Remove
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Tile>

        <Tile style={{ padding: "1.25rem" }}>
          <h3 style={{ marginBottom: "1rem" }}>Add Student to {cls.name}</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "1rem",
              alignItems: "end",
            }}
          >
            <TextInput
              id="add-name"
              labelText="Student Name"
              placeholder="e.g. Aarav Sharma"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <TextInput
              id="add-roll"
              labelText="Roll Number (optional)"
              value={newRoll}
              onChange={(e) => setNewRoll(e.target.value)}
            />
            <TextInput
              id="add-email"
              labelText="Student Email (optional)"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
            <Button
              disabled={!newName.trim()}
              onClick={() =>
                void act(async () => {
                  await apiJson("/teachers/students", "teacher", {
                    method: "POST",
                    body: JSON.stringify({
                      class_id: cls.id,
                      name: newName.trim(),
                      roll_number: newRoll.trim(),
                      email: newEmail.trim() || null,
                    }),
                  });
                  setNewName("");
                  setNewRoll("");
                  setNewEmail("");
                }, "Student added to the class.")
              }
            >
              + Add Student
            </Button>
          </div>
        </Tile>

        <Tile style={{ padding: "1.25rem" }}>
          <h3 style={{ marginBottom: "1rem" }}>Edit Class</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "1rem",
              alignItems: "end",
            }}
          >
            <TextInput
              id="edit-class-name"
              labelText="Class Name"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
            />
            <TextInput
              id="edit-class-subject"
              labelText="Subject"
              value={classSubject}
              onChange={(e) => setClassSubject(e.target.value)}
            />
            <TextInput
              id="edit-class-schedule"
              labelText="Schedule (optional)"
              value={classSchedule}
              onChange={(e) => setClassSchedule(e.target.value)}
            />
            <Button
              disabled={!className.trim() || !classSubject.trim()}
              onClick={() =>
                void act(
                  () =>
                    apiJson(`/teachers/classes/${cls.id}`, "teacher", {
                      method: "PUT",
                      body: JSON.stringify({
                        name: className.trim(),
                        subject: classSubject.trim(),
                        schedule: classSchedule.trim(),
                      }),
                    }),
                  "Class updated."
                )
              }
            >
              Save Changes
            </Button>
          </div>
          <div style={{ marginTop: "1.5rem" }}>
            <Button kind="danger--tertiary" onClick={() => setDeletingClass(true)}>
              Delete this class
            </Button>
          </div>
        </Tile>
      </Stack>

      <Modal
        open={!!editing}
        modalHeading={editing ? `Edit Student — ${editing.name}` : "Edit Student"}
        primaryButtonText="Save Changes"
        secondaryButtonText="Cancel"
        onRequestClose={() => setEditing(null)}
        onRequestSubmit={() => {
          if (!editing) return;
          const stu = editing;
          setEditing(null);
          void act(
            () =>
              apiJson(`/teachers/students/${stu.id}`, "teacher", {
                method: "PUT",
                body: JSON.stringify({
                  class_id: editClassId,
                  name: editName.trim(),
                  roll_number: editRoll.trim(),
                  email: editEmail.trim() || null,
                }),
              }),
            "Student updated."
          );
        }}
      >
        <div style={{ display: "grid", gap: "1rem" }}>
          <Select
            id="edit-student-class"
            labelText="Class (change to move the student)"
            value={editClassId}
            onChange={(e) => setEditClassId(e.target.value)}
          >
            {classes.map((c) => (
              <SelectItem key={c.id} value={c.id} text={`${c.name} (${c.subject})`} />
            ))}
          </Select>
          <TextInput id="edit-student-name" labelText="Student Name" value={editName} onChange={(e) => setEditName(e.target.value)} />
          <TextInput id="edit-student-roll" labelText="Roll Number (optional)" value={editRoll} onChange={(e) => setEditRoll(e.target.value)} />
          <TextInput id="edit-student-email" labelText="Student Email (optional)" type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
        </div>
      </Modal>

      <Modal
        open={!!removing}
        danger
        modalHeading={removing ? `Remove ${removing.name}?` : "Remove Student"}
        primaryButtonText="Remove Student"
        secondaryButtonText="Cancel"
        onRequestClose={() => setRemoving(null)}
        onRequestSubmit={() => {
          if (!removing) return;
          const stu = removing;
          setRemoving(null);
          void act(
            () =>
              apiJson(`/teachers/students/${stu.id}`, "teacher", {
                method: "DELETE",
              }),
            "Student removed from the class."
          );
        }}
      >
        <p>This removes the student from {cls.name}. This cannot be undone.</p>
      </Modal>

      <Modal
        open={deletingClass}
        danger
        modalHeading={`Delete ${cls.name}?`}
        primaryButtonText="Delete Class"
        secondaryButtonText="Cancel"
        onRequestClose={() => setDeletingClass(false)}
        onRequestSubmit={() => {
          setDeletingClass(false);
          void act(async () => {
            await apiJson(`/teachers/classes/${cls.id}`, "teacher", {
              method: "DELETE",
            });
            router.replace("/teacher");
          }, "Class deleted.");
        }}
      >
        <p>
          This permanently deletes the class and its student roster. This
          cannot be undone.
        </p>
      </Modal>
    </ModuleShell>
  );
}

export default function TeacherClassAdminPage() {
  return (
    <Suspense fallback={<InlineLoading description="Loading your class..." />}>
      <ClassAdmin />
    </Suspense>
  );
}
