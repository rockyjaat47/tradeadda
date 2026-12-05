-- =====================================================================
-- TradeAdda – Supabase schema
-- Run this whole file once in Supabase Dashboard → SQL Editor → New query → Run.
-- Safe to re-run: it drops and recreates policies/triggers.
-- =====================================================================

-- ---------- Tables ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  phone       text,
  role        text not null default 'user'   check (role in ('user', 'admin')),
  status      text not null default 'active' check (status in ('active', 'blocked')),
  plan        text,
  plan_end    timestamptz,
  -- admin-granted limits: { "ditto_max_child": 2, "ditto_max_multiplier": 4, "ditto_end": ..., "ips": [...] }
  entitlements jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  last_login  timestamptz
);
alter table public.profiles add column if not exists entitlements jsonb not null default '{}'::jsonb;

-- Per-user app data (favourite settings, brokers, ditto, static IPs, demo trades)
create table if not exists public.user_state (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- Purchase requests: users create them as 'pending', admins approve / reject
create table if not exists public.subscriptions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null default 'plan' check (kind in ('plan', 'ditto', 'static_ip')),
  plan_name   text not null,
  months      int  not null default 1,
  quantity    int  not null default 1,
  amount      numeric(12, 2) not null default 0,
  promo_code  text,
  payment_ref text,
  status      text not null default 'pending' check (status in ('pending', 'active', 'rejected', 'expired')),
  starts_at   timestamptz,
  ends_at     timestamptz,
  note        text,
  created_at  timestamptz not null default now()
);

-- Site-wide content editable by admins (plans, promos, brokers, notice ...)
create table if not exists public.app_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

create table if not exists public.announcements (
  id          bigint generated always as identity primary key,
  title       text not null,
  body        text,
  level       text not null default 'info' check (level in ('info', 'success', 'warning', 'danger')),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.admin_logs (
  id          bigint generated always as identity primary key,
  admin_id    uuid references public.profiles(id) on delete set null,
  admin_email text,
  action      text not null,
  target      text,
  details     jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists subscriptions_user_idx   on public.subscriptions(user_id);
create index if not exists subscriptions_status_idx on public.subscriptions(status);
create index if not exists admin_logs_created_idx   on public.admin_logs(created_at desc);

-- ---------- Helpers ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and status = 'active');
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active');
$$;

-- New auth user → profile + empty state
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'phone')
  on conflict (id) do nothing;
  insert into public.user_state (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Non-admins cannot change their own role, status, plan or entitlements.
-- (auth.uid() is null in the SQL editor, so you can still promote the first admin there.)
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role     := old.role;
    new.status   := old.status;
    new.plan     := old.plan;
    new.plan_end := old.plan_end;
    new.email    := old.email;
    new.entitlements := old.entitlements;
  end if;
  return new;
end $$;

drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- ---------- API access (RLS below decides which rows) ----------
grant usage on schema public to anon, authenticated;
grant select on public.app_settings, public.announcements to anon;
grant select, insert, update, delete on public.profiles, public.user_state, public.subscriptions,
  public.app_settings, public.announcements, public.admin_logs to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_admin(), public.is_active_user() to anon, authenticated;

-- ---------- Row Level Security ----------
alter table public.profiles      enable row level security;
alter table public.user_state    enable row level security;
alter table public.subscriptions enable row level security;
alter table public.app_settings  enable row level security;
alter table public.announcements enable row level security;
alter table public.admin_logs    enable row level security;

-- profiles
drop policy if exists "profiles: read own or admin"   on public.profiles;
drop policy if exists "profiles: update own or admin" on public.profiles;
drop policy if exists "profiles: admin delete"        on public.profiles;
create policy "profiles: read own or admin"   on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles: update own or admin" on public.profiles for update using (id = auth.uid() or public.is_admin());
create policy "profiles: admin delete"        on public.profiles for delete using (public.is_admin());

-- user_state
drop policy if exists "state: read own or admin"   on public.user_state;
drop policy if exists "state: insert own"          on public.user_state;
drop policy if exists "state: update own or admin" on public.user_state;
create policy "state: read own or admin"   on public.user_state for select using (user_id = auth.uid() or public.is_admin());
create policy "state: insert own"          on public.user_state for insert with check (user_id = auth.uid() and public.is_active_user());
create policy "state: update own or admin" on public.user_state for update
  using ((user_id = auth.uid() and public.is_active_user()) or public.is_admin());

-- subscriptions
drop policy if exists "subs: read own or admin"   on public.subscriptions;
drop policy if exists "subs: user creates pending" on public.subscriptions;
drop policy if exists "subs: admin insert"        on public.subscriptions;
drop policy if exists "subs: admin update"        on public.subscriptions;
drop policy if exists "subs: admin delete"        on public.subscriptions;
create policy "subs: read own or admin"    on public.subscriptions for select using (user_id = auth.uid() or public.is_admin());
create policy "subs: user creates pending" on public.subscriptions for insert
  with check (user_id = auth.uid() and status = 'pending' and public.is_active_user());
create policy "subs: admin insert" on public.subscriptions for insert with check (public.is_admin());
create policy "subs: admin update" on public.subscriptions for update using (public.is_admin());
create policy "subs: admin delete" on public.subscriptions for delete using (public.is_admin());

-- app_settings & announcements: everyone can read, admins write
drop policy if exists "settings: public read" on public.app_settings;
drop policy if exists "settings: admin write" on public.app_settings;
create policy "settings: public read" on public.app_settings for select using (true);
create policy "settings: admin write" on public.app_settings for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ann: public read" on public.announcements;
drop policy if exists "ann: admin write" on public.announcements;
create policy "ann: public read" on public.announcements for select using (active or public.is_admin());
create policy "ann: admin write" on public.announcements for all using (public.is_admin()) with check (public.is_admin());

-- admin_logs
drop policy if exists "logs: admin read"   on public.admin_logs;
drop policy if exists "logs: admin insert" on public.admin_logs;
create policy "logs: admin read"   on public.admin_logs for select using (public.is_admin());
create policy "logs: admin insert" on public.admin_logs for insert with check (public.is_admin() and admin_id = auth.uid());

-- =====================================================================
-- AFTER you sign up on the website, make yourself admin by running:
--   update public.profiles set role = 'admin' where email = 'YOUR_EMAIL_HERE';
-- =====================================================================
