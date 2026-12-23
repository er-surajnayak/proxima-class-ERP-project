alter table public.academic_calendar_events
  add column if not exists visibility text not null default 'all',
  add column if not exists target_teacher_email text,
  add column if not exists created_by_email text;
