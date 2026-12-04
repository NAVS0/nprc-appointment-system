-- =====================================================================
-- NPRC Laboratory Appointment System
-- Database schema for Supabase (PostgreSQL)
--
-- Run this whole file ONCE in Supabase > SQL Editor, then run seed.sql.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enum types ----------
do $$ begin
  create type public.user_role as enum ('admin', 'staff', 'researcher', 'client');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.appt_status as enum ('pending', 'approved', 'declined', 'cancelled', 'completed', 'no_show');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.appt_category as enum ('lab', 'consult', 'research');
exception when duplicate_object then null; end $$;

-- =====================================================================
-- TABLES
-- =====================================================================

-- One profile per Supabase Auth user (created automatically on sign-up)
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  email           text not null,
  first_name      text not null default '',
  middle_name     text not null default '',
  last_name       text not null default '',
  phone           text not null default '',
  institution     text not null default '',
  client_category text not null default '',
  role            public.user_role not null default 'client',
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);

-- Services offered by the laboratory
create table if not exists public.services (
  id          text primary key,
  category    public.appt_category not null,
  code        text not null,
  name        text not null,
  description text not null default '',
  is_active   boolean not null default true,
  sort_order  int not null default 0,
  -- how many people (or equipment units) can use it in the same hour,
  -- e.g. 4 for four food dehydrators
  capacity    int not null default 1 check (capacity between 1 and 50)
);

-- Days the lab is closed (holidays, maintenance, events)
create table if not exists public.closed_dates (
  day        date primary key,
  reason     text not null default 'Closed',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Appointments. Time is stored as a start hour (8-16) and a duration in hours.
-- Whole-day equipment bookings use all_day = true (8:00-17:00) and can run
-- from appt_date to end_date (several days).
-- Lab hours: 8:00-12:00 and 13:00-17:00, Monday to Friday.
create table if not exists public.appointments (
  id             uuid primary key default gen_random_uuid(),
  ref_no         text unique,
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category       public.appt_category not null,
  service_id     text not null references public.services (id),
  purpose        text not null,
  project_title  text not null default '',
  adviser        text not null default '',
  samples        int  not null default 0 check (samples between 0 and 50),
  sample_type    text not null default '',
  sample_source  text not null default '',
  remarks        text not null default '',
  appt_date      date not null,
  start_hour     int  not null,
  duration       int  not null default 1,
  all_day        boolean not null default false,
  end_date       date,
  units          int  not null default 1 check (units between 1 and 50),
  status         public.appt_status not null default 'pending',
  staff_note     text not null default '',
  decided_by     uuid references public.profiles (id) on delete set null,
  decided_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
  -- valid_hours and valid_days are added below the table
  -- overlapping bookings are limited per service by services.capacity
  -- (see check_capacity below)
);

-- Upgrade databases created with the first version of this file
alter table public.services     add column if not exists capacity int not null default 1 check (capacity between 1 and 50);
alter table public.appointments add column if not exists units    int not null default 1 check (units between 1 and 50);
alter table public.appointments drop constraint if exists no_overlap;
alter table public.appointments add column if not exists all_day  boolean not null default false;
alter table public.appointments add column if not exists end_date date;
update public.appointments set end_date = appt_date where end_date is null;
alter table public.appointments alter column end_date set not null;

-- Hourly bookings: 1-4 hours inside lab hours, never across the 12:00-13:00 lunch break.
-- Whole-day bookings: 8:00 to 17:00 on every day from appt_date to end_date.
alter table public.appointments drop constraint if exists appointments_duration_check;
alter table public.appointments drop constraint if exists valid_hours;
alter table public.appointments add constraint valid_hours check (
  (all_day and start_hour = 8 and duration = 9)
  or (not all_day and duration between 1 and 4
      and start_hour between 8 and 16 and start_hour <> 12
      and start_hour + duration <= 17
      and (start_hour + duration <= 12 or start_hour >= 13)
      and end_date = appt_date)
);
alter table public.appointments drop constraint if exists valid_days;
alter table public.appointments add constraint valid_days check (
  end_date >= appt_date and end_date - appt_date <= 30
);

create index if not exists appointments_date_idx on public.appointments (appt_date);
create index if not exists appointments_user_idx on public.appointments (user_id);

-- Status history of each appointment (audit trail)
create table if not exists public.appointment_logs (
  id             bigserial primary key,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  old_status     public.appt_status,
  new_status     public.appt_status not null,
  note           text,
  changed_by     uuid references public.profiles (id) on delete set null,
  changed_at     timestamptz not null default now()
);
create index if not exists appointment_logs_appt_idx on public.appointment_logs (appointment_id);

-- In-app notifications
create table if not exists public.notifications (
  id             bigserial primary key,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  title          text not null,
  body           text not null default '',
  appointment_id uuid references public.appointments (id) on delete cascade,
  is_read        boolean not null default false,
  created_at     timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- =====================================================================
-- ROLE HELPERS
-- =====================================================================

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('staff', 'admin') from public.profiles
                   where id = auth.uid() and is_active), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles
                   where id = auth.uid() and is_active), false)
$$;

-- Manila local time, used for "past" checks
create or replace function public.manila_now() returns timestamp
language sql stable as $$ select (now() at time zone 'Asia/Manila') $$;

-- =====================================================================
-- TRIGGERS
-- =====================================================================

-- Create a profile when someone signs up. Sign-up can only choose
-- researcher or client; staff and admin are assigned by an administrator.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, first_name, middle_name, last_name, phone,
                               institution, client_category, role)
  values (new.id, new.email,
          coalesce(m ->> 'first_name', ''), coalesce(m ->> 'middle_name', ''),
          coalesce(m ->> 'last_name', ''), coalesce(m ->> 'phone', ''),
          coalesce(m ->> 'institution', ''), coalesce(m ->> 'client_category', ''),
          case when m ->> 'account_type' = 'researcher'
               then 'researcher'::public.user_role else 'client'::public.user_role end)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only administrators may change a role, account status or email.
-- (Changes made from the SQL Editor, where auth.uid() is null, are allowed.)
create or replace function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.email is distinct from old.email then
      raise exception 'Only an administrator can change roles or account status.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile();

-- Capacity check: on every lab day and hour of the booking, the units already
-- taken for the same service plus the new units must not exceed services.capacity.
-- Locking the service row makes simultaneous bookings wait their turn.
drop function if exists public.check_capacity(uuid, text, date, int, int, int);
create or replace function public.check_capacity(
  p_id uuid, p_service text, p_date date, p_end date, p_start int, p_duration int, p_units int
) returns void
language plpgsql security definer set search_path = public as $$
declare
  cap  int;
  svc  text;
  used int;
  h    int;
  d    date;
  at   text;
begin
  select capacity, name into cap, svc from public.services where id = p_service for update;
  if p_units > cap then
    raise exception using errcode = '23P01',
      message = format('%s has only %s unit(s). Book %s or fewer.', svc, cap, cap);
  end if;
  d := p_date;
  while d <= p_end loop
    if extract(isodow from d) < 6 then
      for h in p_start .. p_start + p_duration - 1 loop
        continue when h = 12;
        select coalesce(sum(a.units), 0) into used
        from public.appointments a
        where a.service_id = p_service
          and a.status in ('pending', 'approved') and a.id <> p_id
          and a.appt_date <= d and a.end_date >= d
          and a.start_hour <= h and a.start_hour + a.duration > h;
        if used + p_units > cap then
          at := to_char(d, 'Mon DD') || ', ' || to_char(make_time(h, 0, 0), 'FMHH12:MI AM');
          raise exception using errcode = '23P01',
            message = case when used >= cap
              then format('%s is fully booked on %s. Pick another time.', svc, at)
              else format('Only %s of %s %s left on %s. Pick another time or fewer units.',
                          cap - used, cap, svc, at) end;
        end if;
      end loop;
    end if;
    d := d + 1;
  end loop;
end $$;

-- Validate a new appointment and give it a reference number
create or replace function public.appointments_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  privileged boolean := auth.uid() is null or public.is_staff();
begin
  if not privileged then
    new.user_id    := auth.uid();
    new.status     := 'pending';
    new.staff_note := '';
    new.decided_by := null;
    new.decided_at := null;
    if new.appt_date + make_time(new.start_hour, 0, 0) < public.manila_now() then
      raise exception 'That time has already passed. Pick a later slot.';
    end if;
    if new.appt_date > public.manila_now()::date + 60 then
      raise exception 'Appointments can be booked up to 60 days ahead.';
    end if;
  end if;

  -- lab tests and equipment can be booked for whole days; consultations are hourly
  if new.category = 'consult' then
    new.all_day := false;
  end if;
  if new.all_day then
    new.start_hour := 8;
    new.duration   := 9;
    new.end_date   := coalesce(new.end_date, new.appt_date);
  else
    new.end_date   := new.appt_date;
  end if;

  if new.end_date < new.appt_date or new.end_date - new.appt_date > 30 then
    raise exception 'Equipment can be reserved for up to 30 days in one booking.';
  end if;
  if extract(isodow from new.appt_date) in (6, 7) or extract(isodow from new.end_date) in (6, 7) then
    raise exception 'Bookings must start and end on a weekday.';
  end if;
  if exists (select 1 from public.closed_dates where day in (new.appt_date, new.end_date)) then
    raise exception 'The laboratory is closed on that date.';
  end if;
  if not exists (select 1 from public.services
                 where id = new.service_id and category = new.category and is_active) then
    raise exception 'That service is not available.';
  end if;
  -- only equipment (research activities) can be booked by number of units
  if new.category <> 'research' then
    new.units := 1;
  end if;

  if new.status in ('pending', 'approved') then
    perform public.check_capacity(new.id, new.service_id, new.appt_date, new.end_date,
                                  new.start_hour, new.duration, new.units);
  end if;

  new.ref_no := 'NPRC-' || to_char(new.appt_date, 'YYMMDD') || '-'
                || upper(substr(replace(new.id::text, '-', ''), 1, 5));
  return new;
end $$;

drop trigger if exists appointments_bi on public.appointments;
create trigger appointments_bi
  before insert on public.appointments
  for each row execute function public.appointments_before_insert();

-- Staff can change anything; clients can only cancel their own upcoming request
create or replace function public.appointments_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();

  if auth.uid() is null or public.is_staff() then
    if new.status is distinct from old.status then
      new.decided_by := auth.uid();
      new.decided_at := now();
    end if;
    -- re-check capacity when staff reopen a booking or move it
    if new.status in ('pending', 'approved')
       and (old.status not in ('pending', 'approved')
            or (new.appt_date, new.end_date, new.start_hour, new.duration, new.units, new.service_id)
               is distinct from (old.appt_date, old.end_date, old.start_hour, old.duration, old.units, old.service_id)) then
      perform public.check_capacity(new.id, new.service_id, new.appt_date, new.end_date,
                                    new.start_hour, new.duration, new.units);
    end if;
    return new;
  end if;

  if (to_jsonb(new) - 'status' - 'updated_at') is distinct from (to_jsonb(old) - 'status' - 'updated_at') then
    raise exception 'You can only cancel a request. Contact the laboratory to change other details.';
  end if;
  if not (old.status in ('pending', 'approved') and new.status = 'cancelled') then
    raise exception 'This request can no longer be changed.';
  end if;
  if old.appt_date + make_time(old.start_hour, 0, 0) < public.manila_now() then
    raise exception 'This appointment has already started.';
  end if;
  return new;
end $$;

drop trigger if exists appointments_bu on public.appointments;
create trigger appointments_bu
  before update on public.appointments
  for each row execute function public.appointments_before_update();

-- Record history and send notifications
create or replace function public.appointments_after_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  svc  text;
  head text;
  whn  text;
begin
  select name into svc from public.services where id = new.service_id;
  whn := to_char(new.appt_date, 'Mon DD, YYYY')
         || case when new.end_date > new.appt_date
                 then ' to ' || to_char(new.end_date, 'Mon DD, YYYY') else '' end;

  if tg_op = 'INSERT' then
    insert into public.appointment_logs (appointment_id, old_status, new_status, note, changed_by)
    values (new.id, null, new.status, 'Request submitted', auth.uid());

    insert into public.notifications (user_id, title, body, appointment_id)
    values (new.user_id, 'Request received: ' || new.ref_no,
            svc || ' on ' || whn || ' is on hold until lab staff review it.', new.id);

    -- tell lab staff there is something new to review
    insert into public.notifications (user_id, title, body, appointment_id)
    select p.id, 'New request: ' || new.ref_no, svc || ' on ' || whn, new.id
    from public.profiles p
    where p.role in ('staff', 'admin') and p.is_active and p.id <> new.user_id;

  elsif new.status is distinct from old.status then
    insert into public.appointment_logs (appointment_id, old_status, new_status, note, changed_by)
    values (new.id, old.status, new.status,
            case when auth.uid() = new.user_id and not public.is_staff()
                 then 'Cancelled by the client' else nullif(new.staff_note, '') end,
            auth.uid());

    if auth.uid() is distinct from new.user_id then
      head := case new.status
                when 'approved'  then 'Approved'
                when 'declined'  then 'Declined'
                when 'cancelled' then 'Cancelled by the lab'
                when 'completed' then 'Completed'
                when 'no_show'   then 'Marked as no-show'
                else 'Updated' end;
      insert into public.notifications (user_id, title, body, appointment_id)
      values (new.user_id, head || ': ' || new.ref_no,
              svc || ' on ' || whn || coalesce('. Lab note: ' || nullif(new.staff_note, ''), ''),
              new.id);
    end if;
  end if;
  return new;
end $$;

drop trigger if exists appointments_ai on public.appointments;
create trigger appointments_ai
  after insert or update on public.appointments
  for each row execute function public.appointments_after_change();

-- =====================================================================
-- AVAILABILITY (clients cannot read other people's bookings,
-- so this returns only the taken time blocks, no personal data)
-- =====================================================================
drop function if exists public.booked_slots(date, date);
create or replace function public.booked_slots(from_date date, to_date date)
returns table (appt_date date, end_date date, all_day boolean, start_hour int, duration int,
               status public.appt_status, service_id text, units int)
language sql stable security definer set search_path = public as $$
  select a.appt_date, a.end_date, a.all_day, a.start_hour, a.duration, a.status, a.service_id, a.units
  from public.appointments a
  where a.appt_date <= to_date and a.end_date >= from_date
    and a.status in ('pending', 'approved')
$$;
grant execute on function public.booked_slots(date, date) to authenticated;

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table public.profiles         enable row level security;
alter table public.services         enable row level security;
alter table public.closed_dates     enable row level security;
alter table public.appointments     enable row level security;
alter table public.appointment_logs enable row level security;
alter table public.notifications    enable row level security;

-- profiles
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
drop policy if exists "profiles update" on public.profiles;
create policy "profiles update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- services
drop policy if exists "services read" on public.services;
create policy "services read" on public.services for select to anon, authenticated using (true);
drop policy if exists "services admin" on public.services;
create policy "services admin" on public.services for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- closed dates
drop policy if exists "closed read" on public.closed_dates;
create policy "closed read" on public.closed_dates for select to anon, authenticated using (true);
drop policy if exists "closed staff" on public.closed_dates;
create policy "closed staff" on public.closed_dates for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- appointments
drop policy if exists "appointments read" on public.appointments;
create policy "appointments read" on public.appointments for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
drop policy if exists "appointments insert" on public.appointments;
create policy "appointments insert" on public.appointments for insert to authenticated
  with check (user_id = auth.uid() or public.is_staff());
drop policy if exists "appointments update" on public.appointments;
create policy "appointments update" on public.appointments for update to authenticated
  using (user_id = auth.uid() or public.is_staff())
  with check (user_id = auth.uid() or public.is_staff());
drop policy if exists "appointments delete" on public.appointments;
create policy "appointments delete" on public.appointments for delete to authenticated
  using (public.is_admin());

-- logs
drop policy if exists "logs read" on public.appointment_logs;
create policy "logs read" on public.appointment_logs for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.appointments a where a.id = appointment_id and a.user_id = auth.uid()));

-- notifications
drop policy if exists "notifications read" on public.notifications;
create policy "notifications read" on public.notifications for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "notifications update" on public.notifications;
create policy "notifications update" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =====================================================================
-- REALTIME (live updates for the staff queue and the notification bell)
-- =====================================================================
do $$ begin
  alter publication supabase_realtime add table public.appointments;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when others then null; end $$;
