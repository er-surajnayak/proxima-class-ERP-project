-- Parent <-> ward linkage, parent-teacher chat, student notifications and
-- timetable slots. The FastAPI backend accesses these with the service
-- key; RLS is enabled with no public policies so anon clients cannot
-- read other families' data directly.

create table if not exists public.parent_students (
  id uuid primary key default gen_random_uuid(),
  parent_id text not null,
  parent_email text,
  student_id text not null,
  student_name text not null default '',
  grade text not null default '',
  section text not null default '',
  roll_number text not null default '',
  created_at timestamptz not null default now(),
  unique (parent_id, student_id)
);

create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  parent_id text not null,
  parent_name text not null default '',
  parent_email text not null default '',
  teacher_email text not null,
  teacher_name text not null default '',
  student_id text not null,
  student_name text not null default '',
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (parent_id, teacher_email, student_id)
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  sender_role text not null check (sender_role in ('parent', 'teacher')),
  sender_name text not null default '',
  sender_email text not null default '',
  body text not null,
  read_by_parent boolean not null default false,
  read_by_teacher boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.student_notifications (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  category text not null,
  title text not null,
  message text not null default '',
  priority text not null default 'normal',
  source text not null default '',
  read_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  class_id text not null,
  class_name text not null default '',
  subject text not null,
  teacher_email text not null default '',
  day_of_week text not null,
  start_time text not null,
  end_time text not null,
  room text not null default '',
  created_at timestamptz not null default now()
);

alter table public.parent_students enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.student_notifications enable row level security;
alter table public.timetable_slots enable row level security;
