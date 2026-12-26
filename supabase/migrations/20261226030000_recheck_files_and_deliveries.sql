-- Two gaps that the review of the background services found.

-- Files -----------------------------------------------------------------------------------------------

-- A signed upload link is checked when it is made, and not when it is used: after signing out, after the
-- account was deleted, or to replace a file that was already checked. So people add files only by a
-- direct upload. If Storage ever renames this operation, uploads stop. Nothing opens.
drop policy "user adds own files" on storage.objects;
create policy "user adds own files" on storage.objects for insert to authenticated with check (
  bucket_id = 'user-files'
  and storage.foldername(name) = array[(select auth.uid())::text]
  and (select private.has_open_session())
  and (select storage.operation()) = 'storage.object.upload'
);

-- About half a day of attempts instead of a quarter of an hour. Nobody is left to notice that files stayed.
create function private.remove_files_of(gone_user uuid, job_key text) returns void
language sql security definer set search_path = '' as $$
  insert into private.jobs (kind, payload, idempotency_key, max_attempts)
  values ('files.delete', jsonb_build_object('folder', gone_user), job_key, 20)
  on conflict (idempotency_key) do nothing;
$$;

create or replace function private.delete_files_of_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.remove_files_of(old.id, format('files.delete:%s', old.id));
  return null;
end;
$$;

-- The server itself can still add or replace a file, so every new content is checked, and a file that
-- arrives after its owner was deleted is removed.
create or replace function private.check_new_file() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  folder text := (storage.foldername(new.name))[1];
  file_owner uuid := case
    when folder ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then folder::uuid
  end;
begin
  if file_owner is not null then
    -- The lock makes a deletion that happens at the same moment wait, or makes us see it.
    perform 1 from auth.users where id = file_owner for key share;
    if not found then
      perform private.remove_files_of(
        file_owner, format('files.delete:%s:%s:%s', file_owner, new.id, new.version)
      );
      return null;
    end if;
  end if;
  perform public.enqueue_job(
    'files.check', jsonb_build_object('path', new.name),
    format('files.check:%s:%s', new.id, new.version), file_owner
  );
  return null;
end;
$$;
create or replace trigger check_new_file after insert or update of version on storage.objects
  for each row when (new.bucket_id = 'user-files') execute function private.check_new_file();

revoke all on function private.remove_files_of(uuid, text) from public, anon, authenticated;

-- Deliveries ------------------------------------------------------------------------------------------

-- A message that was refused is not sent again, so the next attempt of the job found nothing to do and
-- finished as if everything was sent. Now the job asks what is still open before it finishes.
alter table private.deliveries
  -- What the provider said.
  add column reason text,
  drop constraint deliveries_state_check,
  -- gone: the app was removed from that phone. Nothing is wrong, and nothing is left to send.
  add constraint deliveries_state_check
    check (state in ('started', 'sent', 'refused', 'failed', 'gone'));

drop function public.end_delivery(uuid, text, text);
create function public.end_delivery(
  for_job uuid, to_target text, new_state text, why text default null
) returns void
language sql security definer set search_path = '' as $$
  update private.deliveries set state = new_state, reason = left(why, 200), updated_at = now()
  where job_id = for_job and target = to_target;
$$;

create function public.open_deliveries(for_job uuid) returns table (state text, reason text)
language sql stable security definer set search_path = '' as $$
  select d.state, d.reason from private.deliveries d
  where d.job_id = for_job and d.state not in ('sent', 'gone')
  order by d.updated_at;
$$;

revoke all on function
  public.end_delivery(uuid, text, text, text), public.open_deliveries(uuid)
  from public, anon, authenticated;
grant execute on function
  public.end_delivery(uuid, text, text, text), public.open_deliveries(uuid)
  to service_role;
