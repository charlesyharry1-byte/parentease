-- ParentEase live schema matching the current Supabase tables.
-- Browser clients must not read or write these tables directly.
-- The Next.js server uses SUPABASE_SERVICE_ROLE_KEY and filters by school_id.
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
  uses_school_bus boolean not null default false,
  subscription_tier text not null default 'Standard (₦5,000/term)',
  subscription_fee numeric(12, 2) not null default 5000,
  subscription_paid boolean not null default false,
  school_id uuid,
  created_at timestamptz not null default now()
);

alter table public.students add column if not exists custody_status text not null default 'At Home';
alter table public.students add column if not exists last_custody_holder text;
alter table public.students add column if not exists last_custody_at timestamptz;
alter table public.students add column if not exists active_pickup_pass jsonb;
alter table public.students add column if not exists can_self_dismiss boolean default false;
alter table public.students add column if not exists school_id uuid;
alter table public.students add column if not exists alert_channel_preference text default 'in_app_and_sms';
alter table public.students add column if not exists uses_school_bus boolean not null default false;
alter table public.students add column if not exists subscription_tier text not null default 'Standard (₦5,000/term)';
alter table public.students add column if not exists subscription_fee numeric(12, 2) not null default 5000;
alter table public.students add column if not exists subscription_paid boolean not null default false;
-- ALTER TABLE students ADD COLUMN IF NOT EXISTS can_self_dismiss BOOLEAN DEFAULT FALSE;
-- ALTER TABLE students ADD COLUMN IF NOT EXISTS alert_channel_preference TEXT DEFAULT 'in_app_and_sms';

update public.students
set uses_school_bus = true,
    subscription_tier = 'Bus + Full Care (₦8,000/term)',
    subscription_fee = 8000
where coalesce(nullif(trim(bus_route), ''), '') <> ''
  and coalesce(uses_school_bus, false) = false
  and coalesce(subscription_fee, 5000) = 5000;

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
  school_id uuid,
  parent_acknowledged boolean not null default false,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.scan_logs add column if not exists school_id uuid;
alter table public.scan_logs add column if not exists parent_acknowledged boolean default false;
alter table public.scan_logs add column if not exists acknowledged_at timestamptz;
-- ALTER TABLE scan_logs ADD COLUMN IF NOT EXISTS parent_acknowledged BOOLEAN DEFAULT FALSE, ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMPTZ;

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
  school_id uuid,
  alert_status text default 'In-App Alert',
  parent_acknowledged boolean not null default false,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.care_logs add column if not exists school_id uuid;
alter table public.care_logs add column if not exists alert_status text default 'In-App Alert';
alter table public.care_logs add column if not exists parent_acknowledged boolean default false;
alter table public.care_logs add column if not exists acknowledged_at timestamptz;
-- ALTER TABLE care_logs ADD COLUMN IF NOT EXISTS parent_acknowledged BOOLEAN DEFAULT FALSE, ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMPTZ;

create index if not exists care_logs_student_id_idx
  on public.care_logs (student_id);

create index if not exists care_logs_created_at_idx
  on public.care_logs (created_at desc);

create table if not exists public.staff_accounts (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  role text not null,
  phone_or_email text not null,
  access_pin text not null,
  assigned_route_or_class text,
  school_id uuid,
  created_at timestamptz not null default now()
);

alter table public.staff_accounts add column if not exists phone_or_email text;
alter table public.staff_accounts add column if not exists access_pin text;
alter table public.staff_accounts add column if not exists assigned_route_or_class text;
alter table public.staff_accounts add column if not exists school_id uuid;

create table if not exists public.bus_trips (
  id uuid primary key default gen_random_uuid(),
  route_name text,
  driver_name text,
  is_active boolean not null default false,
  latitude double precision,
  longitude double precision,
  speed_kmh double precision,
  last_updated timestamptz,
  school_id uuid
);

alter table public.bus_trips add column if not exists school_id uuid;

alter table public.students add column if not exists last_custody_time timestamptz;

create table if not exists public.schools (
  id uuid primary key,
  name text not null default 'Fortland International Academy, Abuja',
  address text not null default '',
  plan_tier text,
  log_retention_days integer not null default 14,
  last_subscription_payment_ref text,
  last_subscription_paid_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.schools add column if not exists log_retention_days integer not null default 14;
alter table public.schools add column if not exists last_subscription_payment_ref text;
alter table public.schools add column if not exists last_subscription_paid_at timestamptz;

create table if not exists public.school_profile (
  id text primary key default 'default',
  school_name text not null default 'Fortland International Academy, Abuja',
  neighborhood text not null default '',
  log_retention_days integer not null default 14,
  updated_at timestamptz not null default now()
);

alter table public.school_profile add column if not exists log_retention_days integer not null default 14;

create table if not exists public.bus_gps_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid,
  route_name text,
  driver_name text,
  latitude double precision,
  longitude double precision,
  speed_kmh double precision,
  created_at timestamptz not null default now()
);

create index if not exists bus_gps_logs_school_id_idx
  on public.bus_gps_logs (school_id);

create index if not exists bus_gps_logs_created_at_idx
  on public.bus_gps_logs (created_at desc);

create table if not exists public.subscription_invoices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid,
  reference text not null,
  amount numeric(12, 2) not null default 0,
  standard_count integer not null default 0,
  bus_count integer not null default 0,
  payment_mode text not null default 'test',
  status text not null default 'paid',
  receipt_html text,
  created_at timestamptz not null default now()
);

create index if not exists subscription_invoices_school_id_idx
  on public.subscription_invoices (school_id, created_at desc);

insert into public.school_profile (id, school_name, neighborhood)
values ('default', 'Fortland International Academy, Abuja', '')
on conflict (id) do nothing;

update public.school_profile
set school_name = 'Fortland International Academy, Abuja',
    updated_at = now()
where lower(trim(school_name)) in ('parentease partner school', 'school portal');

create unique index if not exists staff_accounts_phone_or_email_idx
  on public.staff_accounts (school_id, lower(phone_or_email));

create index if not exists students_school_id_idx
  on public.students (school_id);

create index if not exists scan_logs_school_id_idx
  on public.scan_logs (school_id);

create index if not exists care_logs_school_id_idx
  on public.care_logs (school_id);

create index if not exists staff_accounts_school_id_idx
  on public.staff_accounts (school_id);

create index if not exists bus_trips_school_id_idx
  on public.bus_trips (school_id);

alter table public.students enable row level security;
alter table public.scan_logs enable row level security;
alter table public.care_logs enable row level security;
alter table public.staff_accounts enable row level security;
alter table public.school_profile enable row level security;
alter table public.bus_trips enable row level security;
alter table public.bus_gps_logs enable row level security;
alter table public.subscription_invoices enable row level security;

drop policy if exists "Public read students" on public.students;
drop policy if exists "Public insert students" on public.students;
drop policy if exists "Public update students" on public.students;
drop policy if exists "Public delete students" on public.students;
drop policy if exists "Public read scan_logs" on public.scan_logs;
drop policy if exists "Public insert scan_logs" on public.scan_logs;
drop policy if exists "Public update scan_logs" on public.scan_logs;
drop policy if exists "Public delete scan_logs" on public.scan_logs;
drop policy if exists "Public read care_logs" on public.care_logs;
drop policy if exists "Public insert care_logs" on public.care_logs;
drop policy if exists "Public update care_logs" on public.care_logs;
drop policy if exists "Public delete care_logs" on public.care_logs;
drop policy if exists "Public read staff_accounts" on public.staff_accounts;
drop policy if exists "Public insert staff_accounts" on public.staff_accounts;
drop policy if exists "Public update staff_accounts" on public.staff_accounts;
drop policy if exists "Public delete staff_accounts" on public.staff_accounts;
drop policy if exists "Public read school_profile" on public.school_profile;
drop policy if exists "Public insert school_profile" on public.school_profile;
drop policy if exists "Public update school_profile" on public.school_profile;
drop policy if exists "Public delete school_profile" on public.school_profile;
drop policy if exists "Public read bus_trips" on public.bus_trips;
drop policy if exists "Public insert bus_trips" on public.bus_trips;
drop policy if exists "Public update bus_trips" on public.bus_trips;
drop policy if exists "Public delete bus_trips" on public.bus_trips;
drop policy if exists "Public read bus_gps_logs" on public.bus_gps_logs;
drop policy if exists "Public insert bus_gps_logs" on public.bus_gps_logs;
drop policy if exists "Public update bus_gps_logs" on public.bus_gps_logs;
drop policy if exists "Public delete bus_gps_logs" on public.bus_gps_logs;
drop policy if exists "Public read subscription_invoices" on public.subscription_invoices;
drop policy if exists "Public insert subscription_invoices" on public.subscription_invoices;
drop policy if exists "Public update subscription_invoices" on public.subscription_invoices;
drop policy if exists "Public delete subscription_invoices" on public.subscription_invoices;

revoke all on public.students from anon, authenticated;
revoke all on public.scan_logs from anon, authenticated;
revoke all on public.care_logs from anon, authenticated;
revoke all on public.staff_accounts from anon, authenticated;
revoke all on public.school_profile from anon, authenticated;
revoke all on public.bus_trips from anon, authenticated;
revoke all on public.bus_gps_logs from anon, authenticated;
revoke all on public.subscription_invoices from anon, authenticated;

insert into public.staff_accounts (full_name, phone_or_email, access_pin, role, assigned_route_or_class, school_id)
select 'School Proprietor', 'admin@parentease.ng', '1111', 'admin', 'All School', '11111111-1111-1111-1111-111111111111'
where not exists (
  select 1 from public.staff_accounts where lower(phone_or_email) = 'admin@parentease.ng'
);

insert into public.staff_accounts (full_name, phone_or_email, access_pin, role, assigned_route_or_class, school_id)
select 'Gate Security', 'gate@parentease.ng', '2222', 'security', 'Main Gate', '11111111-1111-1111-1111-111111111111'
where not exists (
  select 1 from public.staff_accounts where lower(phone_or_email) = 'gate@parentease.ng'
);

insert into public.staff_accounts (full_name, phone_or_email, access_pin, role, assigned_route_or_class, school_id)
select 'School Bus Driver', 'driver@parentease.ng', '3333', 'driver', 'Bus Route A', '11111111-1111-1111-1111-111111111111'
where not exists (
  select 1 from public.staff_accounts where lower(phone_or_email) = 'driver@parentease.ng'
);

insert into public.staff_accounts (full_name, phone_or_email, access_pin, role, assigned_route_or_class, school_id)
select 'Creche Teacher', 'creche@parentease.ng', '4444', 'teacher', 'Crèche & Nursery', '11111111-1111-1111-1111-111111111111'
where not exists (
  select 1 from public.staff_accounts where lower(phone_or_email) = 'creche@parentease.ng'
);
