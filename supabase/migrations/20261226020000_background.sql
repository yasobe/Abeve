-- Work that happens without a person waiting: messages, files, scheduled tasks and events from outside.
-- The tables are in the private schema, which the API does not serve. Only the server reaches them,
-- through the functions below, with the secret key.

-- Jobs ------------------------------------------------------------------------------------------------

create table private.jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind ~ '^[a-z_]+[.][a-z_]+$'),
  -- Emptied when the job is done, so personal data does not stay here.
  payload jsonb not null default '{}',
  -- A key is accepted once. An event that arrives twice, or a click that is sent twice, is one job.
  idempotency_key text not null unique check (char_length(idempotency_key) between 1 and 300),
  -- Who it is about. The job disappears with the account.
  user_id uuid references auth.users (id) on delete cascade,
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'dead')),
  attempts int not null default 0,
  max_attempts int not null default 5 check (max_attempts between 1 and 20),
  run_at timestamptz not null default now(),
  -- Who is working on it, and until when. After that another worker may take it.
  lease uuid,
  locked_until timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index jobs_waiting on private.jobs (run_at) where status in ('queued', 'running');
create index jobs_user on private.jobs (user_id);

-- What was already sent for a job, so trying the job again does not send it twice.
create table private.deliveries (
  job_id uuid not null references private.jobs (id) on delete cascade,
  target text not null,
  -- started: we do not know if it arrived. failed: it did not, and may be tried again.
  state text not null default 'started' check (state in ('started', 'sent', 'refused', 'failed')),
  updated_at timestamptz not null default now(),
  primary key (job_id, target)
);

create table private.job_schedules (
  kind text primary key,
  every interval not null check (every >= interval '1 minute'),
  next_run_at timestamptz not null default now()
);

alter table private.jobs enable row level security;
alter table private.deliveries enable row level security;
alter table private.job_schedules enable row level security;
revoke all on private.jobs, private.deliveries, private.job_schedules
  from public, anon, authenticated, service_role;

insert into private.job_schedules (kind, every) values ('jobs.cleanup', interval '1 day');

-- Returns true if the job is new.
create function public.enqueue_job(
  job_kind text,
  job_payload jsonb,
  job_key text,
  for_user uuid default null,
  start_at timestamptz default now()
) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.jobs (kind, payload, idempotency_key, user_id, run_at)
  values (job_kind, job_payload, job_key, for_user, start_at)
  on conflict (idempotency_key) do nothing;
  return found;
end;
$$;

-- Gives the next jobs to one worker. Two workers never get the same job, because each row is locked
-- while it is taken, and the other worker skips it.
create function public.claim_jobs(batch int)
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
  update private.jobs j
  set status = 'running', attempts = j.attempts + 1, lease = gen_random_uuid(),
    locked_until = now() + interval '5 minutes'
  where j.id in (
    select w.id from private.jobs w
    where (w.status = 'queued' and w.run_at <= now())
      or (w.status = 'running' and w.locked_until <= now())
    order by w.run_at
    limit least(greatest(batch, 1), 100)
    for update skip locked
  )
  returning j.id, j.kind, j.payload, j.user_id, j.attempts, j.lease;
end;
$$;

-- Both return false when another worker already took the job.
create function public.finish_job(job_id uuid, job_lease uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.jobs
  set status = 'done', finished_at = now(), lease = null, last_error = null, payload = '{}'
  where id = job_id and lease = job_lease and status = 'running';
  return found;
end;
$$;

-- Waits 1, 2, 4... minutes between attempts, up to an hour. After the last one the job is dead, and stays
-- in the table with its last error.
create function public.fail_job(job_id uuid, job_lease uuid, error text, may_retry boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.jobs
  set status = case when may_retry and attempts < max_attempts then 'queued' else 'dead' end,
    finished_at = case when may_retry and attempts < max_attempts then null else now() end,
    run_at = now() + least(interval '1 minute' * power(2, attempts - 1), interval '1 hour'),
    lease = null,
    last_error = left(error, 500)
  where id = job_id and lease = job_lease and status = 'running';
  return found;
end;
$$;

-- True if this target should be sent to now. repeat_unknown: also when an earlier attempt stopped before
-- we heard the answer. Only right for a provider that ignores a repeated message by itself.
create function public.begin_delivery(for_job uuid, to_target text, repeat_unknown boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.deliveries as d (job_id, target) values (for_job, to_target)
  on conflict (job_id, target) do update set state = 'started', updated_at = now()
    where d.state = 'failed' or (d.state = 'started' and repeat_unknown);
  return found;
end;
$$;

create function public.end_delivery(for_job uuid, to_target text, new_state text) returns void
language sql security definer set search_path = '' as $$
  update private.deliveries set state = new_state, updated_at = now()
  where job_id = for_job and target = to_target;
$$;

create function public.delete_old_jobs() returns void
language sql security definer set search_path = '' as $$
  delete from private.jobs
  where (status = 'done' and finished_at < now() - interval '30 days')
    or (status = 'dead' and finished_at < now() - interval '90 days');
$$;

-- Notifications ---------------------------------------------------------------------------------------

alter table public.devices
  -- The address of one app on one phone. Two accounts never share it.
  add column push_token text unique check (push_token ~ '^ExponentPushToken\[[A-Za-z0-9_-]{1,100}\]$'),
  -- Notifications stop as soon as this session is closed.
  add column session_id uuid;

-- Users cannot write these two columns directly, because the token may have to move from another account:
-- someone signed out, and someone else signed in on the same phone.
create function public.register_device(device_installation_id uuid, device_platform text, device_push_token text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_open_session() then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  update public.devices set push_token = null
  where push_token = device_push_token
    and (user_id, installation_id) is distinct from (auth.uid(), device_installation_id);
  insert into public.devices (user_id, installation_id, platform, push_token, session_id)
  values (
    auth.uid(), device_installation_id, device_platform, device_push_token,
    (auth.jwt() ->> 'session_id')::uuid
  )
  on conflict (user_id, installation_id) do update
  set platform = excluded.platform, push_token = excluded.push_token,
    session_id = excluded.session_id, last_seen_at = now();
end;
$$;

-- Phones where the person is signed in right now, and wants notifications.
create function public.push_targets(for_user uuid) returns table (device_id uuid, push_token text)
language sql stable security definer set search_path = '' as $$
  select d.id, d.push_token
  from public.devices d
  join public.user_settings s on s.user_id = d.user_id and s.push_enabled
  join auth.sessions a on a.id = d.session_id and a.user_id = d.user_id
    and (a.not_after is null or a.not_after > now())
  join auth.users u on u.id = d.user_id and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now())
  where d.user_id = for_user and d.push_token is not null;
$$;

create function public.forget_push_token(gone_token text) returns void
language sql security definer set search_path = '' as $$
  update public.devices set push_token = null where push_token = gone_token;
$$;

-- Mail ------------------------------------------------------------------------------------------------

create function public.email_target(for_user uuid)
returns table (email text, locale text, email_enabled boolean)
language sql stable security definer set search_path = '' as $$
  select u.email::text, s.locale, s.email_enabled
  from auth.users u join public.user_settings s on s.user_id = u.id
  where u.id = for_user and u.email_confirmed_at is not null and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now());
$$;

-- Whoever becomes an admin hears about it, also when someone else did it from their account.
create function private.tell_new_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.enqueue_job(
    'email.send', '{"template": "admin_granted"}',
    format('admin_granted:%s:%s', new.user_id, new.granted_at), new.user_id
  );
  return null;
end;
$$;
create trigger tell_new_admin after insert or update of granted_at on public.user_roles
  for each row execute function private.tell_new_admin();

-- Files -----------------------------------------------------------------------------------------------

-- The same limits are in packages/shared/src/files.ts, so the app can say no before sending.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'user-files', 'user-files', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
);

-- A file is at <user id>/<file name>, with no folders below. There is no policy for changing a file:
-- people add and remove.
create policy "user reads own files" on storage.objects for select to authenticated using (
  bucket_id = 'user-files'
  and storage.foldername(name) = array[(select auth.uid())::text]
  and (select private.has_open_session())
);
create policy "user adds own files" on storage.objects for insert to authenticated with check (
  bucket_id = 'user-files'
  and storage.foldername(name) = array[(select auth.uid())::text]
  and (select private.has_open_session())
);
create policy "user removes own files" on storage.objects for delete to authenticated using (
  bucket_id = 'user-files'
  and storage.foldername(name) = array[(select auth.uid())::text]
  and (select private.has_open_session())
);

-- The bucket believes the type that the sender declares. This job looks at the content itself.
create function private.check_new_file() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.enqueue_job(
    'files.check', jsonb_build_object('path', new.name), format('files.check:%s', new.id)
  );
  return null;
end;
$$;
create trigger check_new_file after insert on storage.objects
  for each row when (new.bucket_id = 'user-files') execute function private.check_new_file();

-- Files are not rows, so they do not disappear with the account by themselves.
create function private.delete_files_of_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.enqueue_job(
    'files.delete', jsonb_build_object('folder', old.id), format('files.delete:%s', old.id)
  );
  return null;
end;
$$;
create trigger delete_files_of_user after delete on auth.users
  for each row execute function private.delete_files_of_user();

-- Export ----------------------------------------------------------------------------------------------

create or replace function public.export_my_data() returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if not private.has_open_session() then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  -- An admin may read more than their own rows, so every part is limited to one person.
  return private.my_sign_in_data() || jsonb_build_object(
    'account', jsonb_build_object('id', me, 'email', auth.jwt() ->> 'email'),
    'profiles', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.profiles t where t.user_id = me),
    'user_settings', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.user_settings t where t.user_id = me),
    'user_roles', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.user_roles t where t.user_id = me),
    'devices', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.devices t where t.user_id = me),
    'items', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.items t where t.owner_id = me),
    'audit_log', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.audit_log t where t.actor_id = me),
    'files', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', t.name, 'size', t.metadata -> 'size', 'type', t.metadata -> 'mimetype', 'created_at', t.created_at
      )), '[]')
      from storage.objects t
      where t.bucket_id = 'user-files' and storage.foldername(t.name) = array[me::text]
    )
  );
end;
$$;

-- Who may call what -----------------------------------------------------------------------------------

revoke all on function private.tell_new_admin(), private.check_new_file(), private.delete_files_of_user()
  from public, anon, authenticated;
revoke all on function public.register_device(uuid, text, text) from public, anon;
grant execute on function public.register_device(uuid, text, text) to authenticated;

revoke all on function
  public.enqueue_job(text, jsonb, text, uuid, timestamptz), public.claim_jobs(int),
  public.finish_job(uuid, uuid), public.fail_job(uuid, uuid, text, boolean),
  public.begin_delivery(uuid, text, boolean), public.end_delivery(uuid, text, text),
  public.delete_old_jobs(), public.push_targets(uuid), public.forget_push_token(text),
  public.email_target(uuid)
  from public, anon, authenticated;
grant execute on function
  public.enqueue_job(text, jsonb, text, uuid, timestamptz), public.claim_jobs(int),
  public.finish_job(uuid, uuid), public.fail_job(uuid, uuid, text, boolean),
  public.begin_delivery(uuid, text, boolean), public.end_delivery(uuid, text, text),
  public.delete_old_jobs(), public.push_targets(uuid), public.forget_push_token(text),
  public.email_target(uuid)
  to service_role;
