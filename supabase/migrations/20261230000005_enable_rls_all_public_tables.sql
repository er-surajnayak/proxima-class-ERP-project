-- Security fix (Supabase advisor: rls_disabled_in_public, critical).
--
-- Tables created by earlier migrations (academic_calendar_events, classes,
-- class_students) and any tables created manually in the dashboard
-- (teachers/students/parents profile tables) had Row Level Security
-- disabled, so anyone holding the project's anon key could read, edit and
-- delete every row through the public REST API.
--
-- The FastAPI backend is the only intended data path and must connect with
-- the service-role key (SUPABASE_KEY on Render), which bypasses RLS.
-- No policies are created for anon/authenticated roles, so direct REST
-- access with the anon key returns nothing. Auth (sign-in/sign-up) is
-- unaffected: it goes through the Auth API, not table policies.
--
-- The loop covers every current public table so nothing is missed;
-- future tables must enable RLS in their own migration.

do $$
declare
  t record;
begin
  for t in
    select tablename
    from pg_tables
    where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;
