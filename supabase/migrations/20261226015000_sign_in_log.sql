-- The sign-in server writes a log with addresses, and keeps where every session was opened. The log is
-- not connected to the user, so deleting an account left the address there.

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_open_session() then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from auth.audit_log_entries where payload ->> 'actor_id' = auth.uid()::text;
  -- Everything else that belongs to the person is removed with this row.
  delete from auth.users where id = auth.uid();
  insert into public.audit_log (action) values ('account.deleted');
end;
$$;

-- People cannot read the tables of the sign-in server, so this returns their own part of them.
create function private.my_sign_in_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'sessions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'created_at', s.created_at, 'ip', host(s.ip), 'user_agent', s.user_agent
      ) order by s.created_at), '[]')
      from auth.sessions s where s.user_id = auth.uid()
    ),
    'sign_in_log', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'created_at', l.created_at, 'action', l.payload ->> 'action', 'ip', l.ip_address
      ) order by l.created_at), '[]')
      from auth.audit_log_entries l where l.payload ->> 'actor_id' = auth.uid()::text
    )
  );
$$;
revoke all on function private.my_sign_in_data() from public, anon;
grant execute on function private.my_sign_in_data() to authenticated;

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
    'audit_log', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.audit_log t where t.actor_id = me)
  );
end;
$$;
