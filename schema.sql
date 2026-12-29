-- ParentEase live schema matching the current Supabase tables.
-- Public read/write RLS is enabled for MVP testing only.
-- Run this in the Supabase SQL editor after pulling the latest app.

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
  custody_status text not null default 'At Home',
  last_custody_holder text,
  last_custody_at timestamptz,
  active_pickup_pass jsonb,
  can_self_dismiss boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.students add column if not exists custody_status text not null default 'At Home';
alter table public.students add column if not exists last_custody_holder text;
alter table public.students add column if not exists last_custody_at timestamptz;
alter table public.students add column if not exists active_pickup_pass jsonb;
alter table public.students add column if not exists can_self_dismiss boolean default false;
-- ALTER TABLE students ADD COLUMN IF NOT EXISTS can_self_dismiss BOOLEAN DEFAULT FALSE;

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

create table if not exists public.staff_accounts (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text,
  pin text not null,
  role text not null,
  bus_route text,
  created_at timestamptz not null default now()
);

create table if not exists public.bus_trips (
  id uuid primary key default gen_random_uuid(),
  route_name text,
  driver_name text,
  is_active boolean not null default false,
  latitude double precision,
  longitude double precision,
  speed_kmh double precision,
  last_updated timestamptz
);

alter table public.students add column if not exists last_custody_time timestamptz;

create table if not exists public.school_profile (
  id text primary key default 'default',
  school_name text not null default 'Fortland International Academy, Abuja',
  neighborhood text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.school_profile (id, school_name, neighborhood)
values ('default', 'Fortland International Academy, Abuja', '')
on conflict (id) do nothing;

update public.school_profile
set school_name = 'Fortland International Academy, Abuja',
    updated_at = now()
where lower(trim(school_name)) in ('parentease partner school', 'school portal');

create unique index if not exists staff_accounts_email_idx
  on public.staff_accounts (lower(email))
  where email is not null;

create index if not exists staff_accounts_phone_idx
  on public.staff_accounts (phone);

alter table public.students enable row level security;
alter table public.scan_logs enable row level security;
alter table public.care_logs enable row level security;
alter table public.staff_accounts enable row level security;
alter table public.school_profile enable row level security;
alter table public.bus_trips enable row level security;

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

drop policy if exists "Public read staff_accounts" on public.staff_accounts;
drop policy if exists "Public insert staff_accounts" on public.staff_accounts;
drop policy if exists "Public update staff_accounts" on public.staff_accounts;
drop policy if exists "Public delete staff_accounts" on public.staff_accounts;

create policy "Public read staff_accounts" on public.staff_accounts for select using (true);
create policy "Public insert staff_accounts" on public.staff_accounts for insert with check (true);
create policy "Public update staff_accounts" on public.staff_accounts for update using (true) with check (true);
create policy "Public delete staff_accounts" on public.staff_accounts for delete using (true);

drop policy if exists "Public read school_profile" on public.school_profile;
drop policy if exists "Public insert school_profile" on public.school_profile;
drop policy if exists "Public update school_profile" on public.school_profile;
drop policy if exists "Public delete school_profile" on public.school_profile;

create policy "Public read school_profile" on public.school_profile for select using (true);
create policy "Public insert school_profile" on public.school_profile for insert with check (true);
create policy "Public update school_profile" on public.school_profile for update using (true) with check (true);
create policy "Public delete school_profile" on public.school_profile for delete using (true);

drop policy if exists "Public read bus_trips" on public.bus_trips;
drop policy if exists "Public insert bus_trips" on public.bus_trips;
drop policy if exists "Public update bus_trips" on public.bus_trips;
drop policy if exists "Public delete bus_trips" on public.bus_trips;

create policy "Public read bus_trips" on public.bus_trips for select using (true);
create policy "Public insert bus_trips" on public.bus_trips for insert with check (true);
create policy "Public update bus_trips" on public.bus_trips for update using (true) with check (true);
create policy "Public delete bus_trips" on public.bus_trips for delete using (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.students to anon, authenticated;
grant select, insert, update, delete on public.scan_logs to anon, authenticated;
grant select, insert, update, delete on public.care_logs to anon, authenticated;
grant select, insert, update, delete on public.staff_accounts to anon, authenticated;
grant select, insert, update, delete on public.school_profile to anon, authenticated;
grant select, insert, update, delete on public.bus_trips to anon, authenticated;

insert into public.staff_accounts (full_name, email, phone, pin, role, bus_route)
select 'School Proprietor', 'admin@parentease.ng', '+2348000001111', '1111', 'admin', null
where not exists (
  select 1 from public.staff_accounts where lower(email) = 'admin@parentease.ng'
);

insert into public.staff_accounts (full_name, email, phone, pin, role, bus_route)
select 'Gate Security', 'gate@parentease.ng', '+2348000002222', '2222', 'gate', null
where not exists (
  select 1 from public.staff_accounts where lower(email) = 'gate@parentease.ng'
);

insert into public.staff_accounts (full_name, email, phone, pin, role, bus_route)
select 'School Bus Driver', 'driver@parentease.ng', '+2348000003333', '3333', 'driver', 'Bus A'
where not exists (
  select 1 from public.staff_accounts where lower(email) = 'driver@parentease.ng'
);

insert into public.staff_accounts (full_name, email, phone, pin, role, bus_route)
select 'Creche Teacher', 'creche@parentease.ng', '+2348000004444', '4444', 'teacher', null
where not exists (
  select 1 from public.staff_accounts where lower(email) = 'creche@parentease.ng'
);
