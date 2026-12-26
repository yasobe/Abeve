-- What the dashboard needs: people, blocking, the log and the background jobs. And the consent of a
-- person to measuring how they use the app.
--
-- Every function here checks private.is_admin() itself. The website also checks, but anyone can call the
-- API directly with their own account.

create function private.require_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'permission denied: only an admin' using errcode = '42501';
  end if;
end;
$$;

-- `details` never holds personal data, because a line of the log stays after the account is deleted.
create function private.log_admin(did text, on_type text, on_id text, more jsonb) returns void
language sql set search_path = '' as $$
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), did, on_type, on_id, more);
$$;

-- People ----------------------------------------------------------------------------------------------

-- What an admin may know about a person. Not their items, files, devices or network addresses.
create function private.person_for_admin(person auth.users) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', person.id,
    'email', coalesce(person.email, ''),
    'display_name', (select p.display_name from public.profiles p where p.user_id = person.id),
    'created_at', person.created_at,
    'last_sign_in_at', person.last_sign_in_at,
    'is_blocked', person.banned_until is not null and person.banned_until > now(),
    'is_admin', exists (select 1 from public.user_roles r where r.user_id = person.id and r.role = 'admin')
  );
$$;

-- 20 people, newest first. `search` is part of an address or of a name, or a whole id. It is not written
-- to the log, because it is usually the address of a person.
create function public.admin_list_users(search text default '', page int default 1) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  looking_for text := lower(btrim(coalesce(search, '')));
  page_number int := least(greatest(coalesce(page, 1), 1), 100000);
  result jsonb;
begin
  perform private.require_admin();
  with found as (
    select u as person, u.created_at, u.id
    from auth.users u left join public.profiles p on p.user_id = u.id
    where u.deleted_at is null and (
      looking_for = ''
      or position(looking_for in lower(u.email)) > 0
      or position(looking_for in lower(p.display_name)) > 0
      or u.id::text = looking_for
    )
  ), shown as (
    select * from found order by created_at desc nulls last, id limit 20 offset (page_number - 1) * 20
  )
  select jsonb_build_object(
    'total', (select count(*) from found),
    'users', coalesce((
      select jsonb_agg(private.person_for_admin(s.person) order by s.created_at desc nulls last, s.id) from shown s
    ), '[]')
  ) into result;
  perform private.log_admin('user.list', 'users', null,
    jsonb_build_object('page', page_number, 'searched', looking_for <> ''));
  return result;
end;
$$;

-- `null` if there is no such person.
create function public.admin_get_user(target uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  person auth.users;
begin
  perform private.require_admin();
  select * into person from auth.users u where u.id = target and u.deleted_at is null;
  if person.id is null then
    return null;
  end if;
  perform private.log_admin('user.view', 'users', target::text, '{}');
  return private.person_for_admin(person) || jsonb_build_object(
    'locale', (select s.locale from public.user_settings s where s.user_id = target),
    'has_second_step', exists (
      select 1 from auth.mfa_factors f where f.user_id = target and f.status = 'verified'
    ),
    'open_sessions', (
      select count(*) from auth.sessions s
      where s.user_id = target and (s.not_after is null or s.not_after > now())
    )
  );
end;
$$;

-- An admin sees people through the two functions above, which write to the log. Reading the table itself
-- would leave no line.
drop policy "user reads own profile, admin reads all" on public.profiles;
create policy "user reads own profile" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));

-- Blocks or releases an account. The reason comes from a short list and is not free text, so nobody writes
-- personal details into a log that stays.
-- Answers: done, unchanged (someone else already did it), missing, self, admin.
create function public.admin_set_blocked(target uuid, blocked boolean, reason text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  person auth.users;
  is_blocked boolean;
begin
  perform private.require_admin();
  if blocked is null or reason is null or not reason = any (case
    when blocked then array['spam', 'abuse', 'security', 'owner_request']
    else array['resolved', 'mistake', 'owner_request']
  end) then
    raise exception 'unknown reason' using errcode = '22023';
  end if;
  -- An admin who locks themselves out, or another admin, may leave nobody who can open it again.
  -- The role is removed first, by the owner of the database: private.revoke_admin.
  if target = auth.uid() then
    return 'self';
  end if;
  select * into person from auth.users u where u.id = target and u.deleted_at is null for update;
  if person.id is null then
    return 'missing';
  end if;
  if blocked and exists (select 1 from public.user_roles r where r.user_id = target and r.role = 'admin') then
    return 'admin';
  end if;
  is_blocked := person.banned_until is not null and person.banned_until > now();
  if is_blocked = blocked then
    return 'unchanged';
  end if;
  -- The sign-in server cannot read 'infinity'.
  update auth.users set banned_until = case when blocked then now() + interval '100 years' end
  where id = target;
  if blocked then
    -- Access is closed already by the line above. This also stops the session from being renewed later.
    delete from auth.sessions where user_id = target;
  end if;
  perform private.log_admin(
    case when blocked then 'user.block' else 'user.unblock' end,
    'users', target::text, jsonb_build_object('reason', reason)
  );
  return 'done';
end;
$$;

-- The log ---------------------------------------------------------------------------------------------

-- Nobody writes to the log through the API, and that includes the secret key of the server.
revoke all on public.audit_log from service_role;
create index audit_log_action_idx on public.audit_log (action, created_at desc);

-- 20 lines, newest first. Days are in UTC, and both ends are included.
create function public.admin_read_log(
  only_action text default null, only_target text default null,
  from_day date default null, until_day date default null, page int default 1
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  page_number int := least(greatest(coalesce(page, 1), 1), 100000);
begin
  perform private.require_admin();
  return (
    with found as (
      select l.* from public.audit_log l
      where (only_action is null or l.action = only_action)
        and (only_target is null or l.target_type = only_target)
        and (from_day is null or l.created_at >= from_day::timestamp at time zone 'UTC')
        and (until_day is null or l.created_at < (until_day + 1)::timestamp at time zone 'UTC')
    ), shown as (
      select f.*, u.email as actor_email from found f left join auth.users u on u.id = f.actor_id
      order by f.created_at desc, f.id desc limit 20 offset (page_number - 1) * 20
    )
    select jsonb_build_object(
      'total', (select count(*) from found),
      'entries', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', s.id, 'created_at', s.created_at, 'action', s.action, 'actor_email', s.actor_email,
          'target_type', s.target_type, 'target_id', s.target_id, 'details', s.details
        ) order by s.created_at desc, s.id desc) from shown s
      ), '[]')
    )
  );
end;
$$;

-- As before, but not for someone with a role. The log forgets who acted when that account is deleted, so
-- an admin could erase their name from everything they did. Any open session is refused, also with one
-- step. The owner of the database removes the role first: private.revoke_admin.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_open_session() then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if exists (select 1 from public.user_roles r where r.user_id = auth.uid()) then
    raise exception 'an account with a role is not deleted' using errcode = '42501';
  end if;
  delete from auth.audit_log_entries where payload ->> 'actor_id' = auth.uid()::text;
  -- Everything else that belongs to the person is removed with this row.
  delete from auth.users where id = auth.uid();
  insert into public.audit_log (action) values ('account.deleted');
end;
$$;

-- A public setting is known to everyone, so the log also says what it was and what it became. The value of
-- another setting is left out, because people read their own lines without the second step.
alter table public.app_settings
  add constraint app_settings_value_size check (char_length(value::text) <= 2000);

create or replace function private.log_change() returns trigger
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
      when 'app_settings' then case when (changed ->> 'is_public')::boolean
        then jsonb_build_object('from', to_jsonb(old) -> 'value', 'to', changed -> 'value')
        else '{}'
      end
      else '{}'
    end
  );
  return null;
end;
$$;

-- Background jobs -------------------------------------------------------------------------------------

-- 20 jobs, newest first. Without what is inside a job, and without whose it is.
create function public.admin_list_jobs(only_status text default null, page int default 1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  page_number int := least(greatest(coalesce(page, 1), 1), 100000);
begin
  perform private.require_admin();
  return (
    with shown as (
      select * from private.jobs j where only_status is null or j.status = only_status
      order by j.created_at desc, j.id limit 20 offset (page_number - 1) * 20
    )
    select jsonb_build_object(
      'counts', (
        select jsonb_object_agg(s.name, (select count(*) from private.jobs j where j.status = s.name))
        from (values ('queued'), ('running'), ('done'), ('dead')) s (name)
      ),
      'jobs', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', s.id, 'kind', s.kind, 'status', s.status, 'attempts', s.attempts,
          'last_error', s.last_error, 'created_at', s.created_at, 'run_at', s.run_at,
          'finished_at', s.finished_at
        ) order by s.created_at desc, s.id) from shown s
      ), '[]')
    )
  );
end;
$$;

-- Three more attempts for a job that stopped. The same job goes back to the queue, with everything it
-- already sent, so nothing is sent again. False if it is not stopped: a second click does nothing.
create function public.admin_retry_job(job_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  job_kind text;
begin
  perform private.require_admin();
  update private.jobs j
  -- `attempts` keeps counting. Handlers build keys from it, and an old number would be ignored.
  set status = 'queued', run_at = now(), finished_at = null, lease = null, locked_until = null,
    max_attempts = j.attempts + 3
  where j.id = job_id and j.status = 'dead'
  returning j.kind into job_kind;
  if job_kind is null then
    return false;
  end if;
  perform private.log_admin('job.retry', 'jobs', job_id::text, jsonb_build_object('kind', job_kind));
  return true;
end;
$$;

alter table private.jobs
  drop constraint jobs_max_attempts_check,
  add constraint jobs_max_attempts_check check (max_attempts >= 1);

-- As before, but the wait stops growing after 7 attempts. A job that is tried again by hand has many, and
-- the number would become too large to calculate.
create or replace function public.fail_job(job_id uuid, job_lease uuid, error text, may_retry boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.jobs
  set status = case when may_retry and attempts < max_attempts then 'queued' else 'dead' end,
    finished_at = case when may_retry and attempts < max_attempts then null else now() end,
    run_at = now() + least(interval '1 minute' * power(2, least(attempts, 7) - 1), interval '1 hour'),
    lease = null,
    last_error = left(error, 500)
  where id = job_id and lease = job_lease and status = 'running';
  return found;
end;
$$;

-- As before, but the jobs are picked once. With `where id in (select ... limit ... skip locked)` Postgres may
-- run the inner query again for every row. Then a worker takes many jobs and does only the first, and the
-- others wait until their lock is over.
create or replace function public.claim_jobs(batch int)
returns table (id uuid, kind text, payload jsonb, user_id uuid, attempt int, lease uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  -- A schedule that was missed for a while runs once, not once for every time that was missed.
  with due as (
    update private.job_schedules s set next_run_at = now() + s.every
    where s.next_run_at <= now()
    returning s.kind, s.next_run_at
  )
  insert into private.jobs (kind, idempotency_key)
  select due.kind, format('schedule:%s:%s', due.kind, due.next_run_at) from due
  on conflict (idempotency_key) do nothing;

  -- The worker stopped in the middle, again and again. Something in the job itself stops it.
  update private.jobs j
  set status = 'dead', finished_at = now(), lease = null, last_error = 'The worker stopped in the middle'
  where j.status = 'running' and j.locked_until <= now() and j.attempts >= j.max_attempts;

  return query
  with picked as materialized (
    select w.id from private.jobs w
    where (w.status = 'queued' and w.run_at <= now())
      or (w.status = 'running' and w.locked_until <= now())
    order by w.run_at
    limit least(greatest(batch, 1), 100)
    for update skip locked
  )
  update private.jobs j
  set status = 'running', attempts = j.attempts + 1, lease = gen_random_uuid(),
    locked_until = now() + interval '5 minutes'
  from picked where j.id = picked.id
  returning j.id, j.kind, j.payload, j.user_id, j.attempts, j.lease;
end;
$$;

-- A mail provider remembers a message for 24 hours, and ignores it when it comes again. After that it would
-- send it twice. So a message without an answer is repeated only within 23 hours of its first attempt.
alter table private.deliveries add column created_at timestamptz not null default now();

create or replace function public.begin_delivery(for_job uuid, to_target text, repeat_unknown boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.deliveries as d (job_id, target) values (for_job, to_target)
  on conflict (job_id, target) do update set state = 'started', updated_at = now()
    where d.state = 'failed'
      or (d.state = 'started' and repeat_unknown and d.created_at > now() - interval '23 hours');
  return found;
end;
$$;

-- Consent ---------------------------------------------------------------------------------------------

alter table public.user_settings
  -- Nothing is measured until the person says yes. They can take it back at any time.
  add column usage_consent boolean not null default false;
grant update (usage_consent) on public.user_settings to authenticated;

-- Two services outside. Off until the accounts exist, and an admin turns them on.
insert into public.feature_flags (key, is_public, description) values
  ('send_problems_to_sentry', true, 'Report problems to Sentry, without personal data'),
  ('send_usage_to_posthog', true, 'Send usage to PostHog, only of people who agreed');

-- Who may call what -----------------------------------------------------------------------------------

revoke all on function
  private.require_admin(), private.log_admin(text, text, text, jsonb), private.person_for_admin(auth.users)
  from public, anon, authenticated;
revoke all on function
  public.admin_list_users(text, int), public.admin_get_user(uuid),
  public.admin_set_blocked(uuid, boolean, text), public.admin_read_log(text, text, date, date, int),
  public.admin_list_jobs(text, int), public.admin_retry_job(uuid)
  from public, anon, service_role;
grant execute on function
  public.admin_list_users(text, int), public.admin_get_user(uuid),
  public.admin_set_blocked(uuid, boolean, text), public.admin_read_log(text, text, date, date, int),
  public.admin_list_jobs(text, int), public.admin_retry_job(uuid)
  to authenticated;
