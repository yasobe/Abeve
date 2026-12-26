-- What the launch needs: a limit on what one person may store, and two ways to stop an app that is
-- already on a phone: ask it to update, or show that the service is being repaired.

-- Files -----------------------------------------------------------------------------------------------

-- 100 files and 100 MB for each person. Keep in sync with packages/shared/src/files.ts, which asks before
-- sending. This is the rule itself: it also holds for whoever calls Storage without the app.
--
-- Storage writes the row twice: once before the content arrives, to ask if it may, and once after, with the
-- real size. So a full folder is refused before the upload, and the last file that does not fit after it.
-- The code is the one that Storage answers with 403, and not with a failure of the server.
create function private.limit_files() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  folder text := (storage.foldername(new.name))[1];
  files bigint;
  bytes bigint;
begin
  -- Two uploads at the same moment wait for each other. Otherwise both would see one free place.
  perform pg_advisory_xact_lock(hashtextextended('user-files:' || coalesce(folder, ''), 0));
  select count(*), coalesce(sum((o.metadata ->> 'size')::bigint), 0) into files, bytes
  from storage.objects o
  -- Not by id: a file that is written again arrives with a new one.
  where o.bucket_id = new.bucket_id and starts_with(o.name, folder || '/') and o.name <> new.name;
  if files >= 100 then
    raise exception 'too many files' using errcode = '42501';
  end if;
  if bytes >= 104857600 or bytes + coalesce((new.metadata ->> 'size')::bigint, 0) > 104857600 then
    raise exception 'storage is full' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.limit_files() from public, anon, authenticated;
create trigger limit_files before insert or update of bucket_id, name, metadata on storage.objects
  for each row when (new.bucket_id = 'user-files') execute function private.limit_files();

-- How much the person who asks already stores. With their own rights, so never about someone else.
create function public.my_file_use() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'files', count(*), 'bytes', coalesce(sum((o.metadata ->> 'size')::bigint), 0)
  )
  from storage.objects o
  where o.bucket_id = 'user-files' and storage.foldername(o.name) = array[(select auth.uid())::text];
$$;
revoke all on function public.my_file_use() from public, anon;
grant execute on function public.my_file_use() to authenticated;

-- Old versions and repairs ----------------------------------------------------------------------------

insert into public.feature_flags (key, is_public, description) values
  ('maintenance', true, 'The app shows only that the service is being repaired');

insert into public.app_settings (key, value, is_public, description) values
  ('minimum_app_version', '"0.0.0"', true, 'An older app asks the person to update, and does nothing else'),
  ('app_store_url', '""', true, 'Where an iPhone goes to update'),
  ('play_store_url', '""', true, 'Where an Android phone goes to update');

-- Every phone follows these, so a mistake or a stolen admin account must not lead people to another site.
-- An empty value means none. Keep in sync with fitsSetting in packages/shared.
alter table public.app_settings add constraint app_settings_known_format check (
  case key
    when 'minimum_app_version' then
      jsonb_typeof(value) = 'string' and value #>> '{}' ~ '^(\d{1,4}\.\d{1,4}\.\d{1,4})?$'
    when 'app_store_url' then
      jsonb_typeof(value) = 'string' and value #>> '{}' ~ '^(https://apps\.apple\.com/[\w/.?=&%-]+)?$'
    when 'play_store_url' then
      jsonb_typeof(value) = 'string'
      and value #>> '{}' ~ '^(https://play\.google\.com/store/apps/[\w/.?=&%-]+)?$'
    else true
  end
);
