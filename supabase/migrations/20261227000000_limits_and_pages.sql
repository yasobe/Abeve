-- A limit on how many items and devices one person has, and lists that arrive in parts.
-- What was measured, and why these indexes: docs/specs/13-server.md.

-- Items -----------------------------------------------------------------------------------------------

-- 1,000 items for each person. Keep in sync with MAX_ITEMS in packages/shared/src/item.ts.
-- It is also the most rows that the API returns at once, so an installed app, which asks for the whole
-- list, never loses items without noticing.
--
-- It runs after the insert, so saving again with the same id is still answered with "already exists", also
-- when the list is full. The code is the one that the API answers with 403.
create function private.limit_items() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  person uuid;
begin
  for person in select distinct a.owner_id from added a order by 1 loop
    -- Two requests at the same moment wait for each other. Otherwise both would see one free place.
    perform pg_advisory_xact_lock(hashtextextended('items:' || person, 0));
    if (select count(*) from public.items i where i.owner_id = person) > 1000 then
      raise exception 'too many items' using errcode = '42501';
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function private.limit_items() from public, anon, authenticated;
create trigger limit_items after insert on public.items
  referencing new table as added for each statement execute function private.limit_items();

-- `id` decides between items of the same moment, so a page never repeats or skips one.
drop index public.items_owner_created_idx;
create index items_owner_created_idx on public.items (owner_id, created_at desc, id desc);

-- One part of the list, newest first. `before_created_at` and `before_id` are those of the last item that
-- was already shown, so an item that is added or deleted meanwhile moves nothing. `has_more` says if there
-- are older ones. `search` is part of a title, and has no special characters.
-- With the rights of whoever asks, so never about someone else.
create function public.list_items(
  search text default '', before_created_at timestamptz default null, before_id uuid default null,
  page_size int default 20
) returns jsonb
language sql stable set search_path = '' as $$
  with found as (
    select i.id, i.title, i.created_at,
      row_number() over (order by i.created_at desc, i.id desc) as place
    from public.items i
    where i.owner_id = (select auth.uid())
      and (i.created_at, i.id) < (
        coalesce(before_created_at, 'infinity'),
        coalesce(before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff')
      )
      and position(lower(btrim(coalesce(search, ''))) in lower(i.title)) > 0
    order by i.created_at desc, i.id desc
    limit least(greatest(coalesce(page_size, 20), 1), 100) + 1
  )
  select jsonb_build_object(
    'items', coalesce(jsonb_agg(
      jsonb_build_object('id', f.id, 'title', f.title, 'created_at', f.created_at) order by f.place
    ) filter (where f.place <= least(greatest(coalesce(page_size, 20), 1), 100)), '[]'),
    'has_more', count(*) > least(greatest(coalesce(page_size, 20), 1), 100)
  )
  from found f;
$$;
revoke all on function public.list_items(text, timestamptz, uuid, int) from public, anon;
grant execute on function public.list_items(text, timestamptz, uuid, int) to authenticated;

-- Devices ---------------------------------------------------------------------------------------------

-- 20 devices for each person.
create function private.limit_devices() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  person uuid;
begin
  for person in select distinct a.user_id from added a order by 1 loop
    perform pg_advisory_xact_lock(hashtextextended('devices:' || person, 0));
    if (select count(*) from public.devices d where d.user_id = person) > 20 then
      raise exception 'too many devices' using errcode = '42501';
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function private.limit_devices() from public, anon, authenticated;
create trigger limit_devices after insert on public.devices
  referencing new table as added for each statement execute function private.limit_devices();

-- As before, but a new device takes the place of the one that was not seen for the longest time. Every
-- installation of the app is a new device, so otherwise someone who installed it often would stop getting
-- notifications, with nothing they can do about it.
create or replace function public.register_device(device_installation_id uuid, device_platform text, device_push_token text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_open_session() then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  -- The same lock as private.limit_devices(), before counting.
  perform pg_advisory_xact_lock(hashtextextended('devices:' || auth.uid(), 0));
  delete from public.devices d where d.id in (
    select o.id from public.devices o
    where o.user_id = auth.uid() and o.installation_id <> device_installation_id
    order by o.last_seen_at desc, o.id
    offset 19
  );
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

-- The log ---------------------------------------------------------------------------------------------

-- The same answer as before. `not materialized` lets the page be read from the index, instead of copying
-- the whole log first: 83 ms became 7 ms with 200,000 lines.
create or replace function public.admin_read_log(
  only_action text default null, only_target text default null,
  from_day date default null, until_day date default null, page int default 1
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  page_number int := least(greatest(coalesce(page, 1), 1), 100000);
begin
  perform private.require_admin();
  return (
    with found as not materialized (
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
