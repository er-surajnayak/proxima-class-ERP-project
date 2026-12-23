create table if not exists public.academic_calendar_events (
  id text primary key,
  title text not null,
  description text not null default '',
  category text not null,
  scope text not null,
  start_date text not null,
  end_date text,
  start_time text,
  class_id text,
  class_name text,
  remind_before_hours integer not null default 24,
  created_by_role text not null default 'teacher',
  visible_to_students_parents boolean not null default true,
  updated_at timestamptz not null default now()
);
