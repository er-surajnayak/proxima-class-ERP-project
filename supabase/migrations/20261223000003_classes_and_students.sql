create table if not exists public.classes (
  id text primary key,
  name text not null,
  subject text not null,
  schedule text not null default '',
  teacher_email text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.class_students (
  id text primary key,
  class_id text not null references public.classes(id) on delete cascade,
  name text not null,
  roll_number text not null default '',
  email text,
  attendance text not null default '0%',
  created_at timestamptz not null default now()
);
