-- General tables that any product needs: profiles, roles, devices, audit log, switches and settings.
-- Every table starts closed. What is open is written next to it.

-- Helpers for access rules and triggers. The API does not serve this schema.
create schema private;
revoke all on schema private from public;
-- Policies run as the person who asks, so that person must be able to call the helpers they use.
grant usage on schema private to authenticated;

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Roles ---------------------------------------------------------------------------------------------

-- Nobody can write here through the API, not even an admin. Roles are given on the server only.
create table public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('admin')),
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- An admin is a person with the role, in an open session that passed the second step of sign-in.
-- It reads the live session and not only the token, so signing out or removing the role works at once.
-- The second step must be older than the role: whoever takes over a mailbox cannot add their own.
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.user_roles r
    join auth.sessions s on s.user_id = r.user_id
    where r.user_id = (select auth.uid())
      and r.role = 'admin'
      and s.id = (select (auth.jwt() ->> 'session_id')::uuid)
      and s.aal = 'aal2'
      and (s.not_after is null or s.not_after > now())
      and exists (
        select 1 from auth.mfa_factors f
        where f.user_id = r.user_id and f.status = 'verified' and f.created_at <= r.granted_at
      )
  );
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

alter table public.user_roles enable row level security;
revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;
create policy "user reads own roles, admin reads all" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- Profiles ------------------------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- At least one visible character, like the title of an Item.
  display_name text check (
    char_length(display_name) <= 80
    and display_name ~ '[^\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]'
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, update (display_name) on public.profiles to authenticated;
create policy "user reads own profile, admin reads all" on public.profiles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "user updates own profile" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create trigger set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- Personal settings ---------------------------------------------------------------------------------

create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  locale text not null default 'he' check (locale in ('he', 'en')),
  push_enabled boolean not null default true,
  email_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;
revoke all on public.user_settings from anon, authenticated;
grant select, update (locale, push_enabled, email_enabled) on public.user_settings to authenticated;
create policy "user reads own settings" on public.user_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "user updates own settings" on public.user_settings
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create trigger set_updated_at before update on public.user_settings
  for each row execute function private.set_updated_at();

-- Every new user gets both rows. A bad value must never stop someone from signing up.
create function private.create_user_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  insert into public.user_settings (user_id, locale)
  values (new.id, case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'he' end)
  on conflict do nothing;
  return new;
end;
$$;
create trigger create_user_rows after insert on auth.users
  for each row execute function private.create_user_rows();

-- People who signed up before this migration.
insert into public.profiles (user_id) select id from auth.users;
insert into public.user_settings (user_id) select id from auth.users;

-- Devices -------------------------------------------------------------------------------------------

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- A random id that the app creates once per installation. It says nothing about the phone itself.
  installation_id uuid not null,
  platform text not null check (platform in ('ios', 'android', 'web')),
  name text check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (user_id, installation_id)
);

alter table public.devices enable row level security;
revoke all on public.devices from anon, authenticated;
grant select, delete, insert (installation_id, platform, name), update (name)
  on public.devices to authenticated;
create policy "user reads own devices" on public.devices
  for select to authenticated using (user_id = (select auth.uid()));
create policy "user adds own devices" on public.devices
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "user updates own devices" on public.devices
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "user removes own devices" on public.devices
  for delete to authenticated using (user_id = (select auth.uid()));

-- Audit log -----------------------------------------------------------------------------------------

-- Who did what. Only triggers and the server write here, and nobody changes a line that was written.
-- Never put personal details in `details`: the line stays after the account is deleted.
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action ~ '^[a-z][a-z_.]{1,60}$'),
  target_type text,
  target_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_actor_idx on public.audit_log (actor_id);
create index audit_log_created_idx on public.audit_log (created_at desc);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
create policy "user reads own actions, admin reads all" on public.audit_log
  for select to authenticated
  using (actor_id = (select auth.uid()) or (select private.is_admin()));

-- Switches and system settings ----------------------------------------------------------------------

-- A switch turns a capability on or off without a new version of the app.
-- Hiding something with a switch is not protection. The server has to refuse it too.
create table public.feature_flags (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,60}$'),
  enabled boolean not null default false,
  -- True only if the app has to read it, also before sign-in.
  is_public boolean not null default false,
  description text,
  updated_at timestamptz not null default now()
);

create table public.app_settings (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,60}$'),
  -- Never a secret: secrets live in the environment of the server.
  value jsonb not null,
  is_public boolean not null default false,
  description text,
  updated_at timestamptz not null default now()
);

alter table public.feature_flags enable row level security;
alter table public.app_settings enable row level security;
revoke all on public.feature_flags, public.app_settings from anon, authenticated;
-- Rows are added and removed by migrations. An admin only changes the value.
grant select on public.feature_flags, public.app_settings to anon, authenticated;
grant update (enabled) on public.feature_flags to authenticated;
grant update (value) on public.app_settings to authenticated;

create policy "visitor reads public switches" on public.feature_flags
  for select to anon using (is_public);
create policy "user reads public switches, admin reads all" on public.feature_flags
  for select to authenticated using (is_public or (select private.is_admin()));
create policy "admin changes switches" on public.feature_flags
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "visitor reads public settings" on public.app_settings
  for select to anon using (is_public);
create policy "user reads public settings, admin reads all" on public.app_settings
  for select to authenticated using (is_public or (select private.is_admin()));
create policy "admin changes settings" on public.app_settings
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create trigger set_updated_at before update on public.feature_flags
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.app_settings
  for each row execute function private.set_updated_at();

-- What the log records by itself ----------------------------------------------------------------------

create function private.log_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  changed jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (
    -- When an account is deleted, its roles go too, and the person who asked no longer exists.
    (select u.id from auth.users u where u.id = (select auth.uid())),
    lower(tg_op),
    tg_table_name,
    coalesce(changed ->> 'key', changed ->> 'user_id'),
    case tg_table_name
      when 'user_roles' then jsonb_build_object('role', changed -> 'role')
      when 'feature_flags' then jsonb_build_object('enabled', changed -> 'enabled')
      else '{}'
    end
  );
  return null;
end;
$$;

create trigger log_change after insert or update or delete on public.user_roles
  for each row execute function private.log_change();
create trigger log_change after update on public.feature_flags
  for each row execute function private.log_change();
create trigger log_change after update on public.app_settings
  for each row execute function private.log_change();

-- Postgres lets everyone call a new function. These are for triggers only.
revoke all on function
  private.set_updated_at(), private.create_user_rows(), private.log_change()
  from public, anon, authenticated;
