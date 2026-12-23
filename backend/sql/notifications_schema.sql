-- Supabase / PostgreSQL schema reference for Student Notification System
-- Mirrors the local SQLite schema used for zero-config localhost runs.

CREATE TABLE IF NOT EXISTS public.student_notification_accounts (
    student_id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    department TEXT NOT NULL,
    semester INTEGER NOT NULL,
    section TEXT NOT NULL,
    attendance_percentage NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.student_notifications (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES public.student_notification_accounts(student_id) ON DELETE CASCADE,
    category TEXT NOT NULL CHECK (category IN ('Assignment', 'Attendance', 'Examination', 'Event')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    priority TEXT NOT NULL CHECK (priority IN ('high', 'medium', 'low')),
    source_module TEXT NOT NULL,
    action_label TEXT NOT NULL,
    due_or_event_date TIMESTAMPTZ,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    is_archived BOOLEAN NOT NULL DEFAULT FALSE,
    archived_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_notifications_student_created
ON public.student_notifications (student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.revoked_student_tokens (
    jti TEXT PRIMARY KEY,
    revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
