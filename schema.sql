-- ParentEase live schema matching the current Supabase tables.
-- Public read/write RLS is enabled for MVP testing only.

create extension if not exists "pgcrypto";

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  class_section text not null,
  bus_route text,
  parent_name text not null,
  parent_whatsapp text not null,
  term_fee numeric(12, 2) not null default 0,
  fee_balance numeric(12, 2) not null default 0,
  authorized_pickups jsonb not null default '[]'::jsonb,
  pickup_otp text,
  created_at timestamptz not null default now()
);

create index if not exists students_parent_whatsapp_idx
  on public.students (parent_whatsapp);

create index if not exists students_class_section_idx
  on public.students (class_section);

create table if not exists public.scan_logs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  event_type text not null,
  picked_up_by text,
  alert_status text default 'WhatsApp Sent',
  created_at timestamptz not null default now()
);

create index if not exists scan_logs_student_id_idx
  on public.scan_logs (student_id);

create index if not exists scan_logs_created_at_idx
  on public.scan_logs (created_at desc);

create table if not exists public.care_logs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  category text not null,
  status text not null,
  notes text,
  logged_by text default 'Class Teacher',
  created_at timestamptz not null default now()
);

create index if not exists care_logs_student_id_idx
  on public.care_logs (student_id);

create index if not exists care_logs_created_at_idx
  on public.care_logs (created_at desc);

alter table public.students enable row level security;
alter table public.scan_logs enable row level security;
alter table public.care_logs enable row level security;

drop policy if exists "Public read students" on public.students;
drop policy if exists "Public insert students" on public.students;
drop policy if exists "Public update students" on public.students;
drop policy if exists "Public delete students" on public.students;

create policy "Public read students" on public.students for select using (true);
create policy "Public insert students" on public.students for insert with check (true);
create policy "Public update students" on public.students for update using (true) with check (true);
create policy "Public delete students" on public.students for delete using (true);

drop policy if exists "Public read scan_logs" on public.scan_logs;
drop policy if exists "Public insert scan_logs" on public.scan_logs;
drop policy if exists "Public update scan_logs" on public.scan_logs;
drop policy if exists "Public delete scan_logs" on public.scan_logs;

create policy "Public read scan_logs" on public.scan_logs for select using (true);
create policy "Public insert scan_logs" on public.scan_logs for insert with check (true);
create policy "Public update scan_logs" on public.scan_logs for update using (true) with check (true);
create policy "Public delete scan_logs" on public.scan_logs for delete using (true);

drop policy if exists "Public read care_logs" on public.care_logs;
drop policy if exists "Public insert care_logs" on public.care_logs;
drop policy if exists "Public update care_logs" on public.care_logs;
drop policy if exists "Public delete care_logs" on public.care_logs;

create policy "Public read care_logs" on public.care_logs for select using (true);
create policy "Public insert care_logs" on public.care_logs for insert with check (true);
create policy "Public update care_logs" on public.care_logs for update using (true) with check (true);
create policy "Public delete care_logs" on public.care_logs for delete using (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.students to anon, authenticated;
grant select, insert, update, delete on public.scan_logs to anon, authenticated;
grant select, insert, update, delete on public.care_logs to anon, authenticated;
