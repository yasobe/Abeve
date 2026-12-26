-- Signing in and out, exporting data, deleting an account, and the admin role.

-- Signing out works at once ---------------------------------------------------------------------------

-- An access token stays valid until it expires, up to an hour after signing out. So private tables also
-- check that the session behind the token is still open, and that the person was not blocked or deleted.
create function private.has_open_session() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.sessions s join auth.users u on u.id = s.user_id
    where s.id = (select (auth.jwt() ->> 'session_id')::uuid)
      and s.user_id = (select auth.uid())
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and (s.not_after is null or s.not_after > now())
  );
$$;
revoke all on function private.has_open_session() from public, anon;
grant execute on function private.has_open_session() to authenticated;

-- Restrictive: it has to pass in addition to the other policies, and never opens anything by itself.
create policy "session is open" on public.items
  as restrictive for all to authenticated using ((select private.has_open_session()));
create policy "session is open" on public.profiles
  as restrictive for all to authenticated using ((select private.has_open_session()));
create policy "session is open" on public.user_settings
  as restrictive for all to authenticated using ((select private.has_open_session()));
create policy "session is open" on public.user_roles
  as restrictive for all to authenticated using ((select private.has_open_session()));
create policy "session is open" on public.devices
  as restrictive for all to authenticated using ((select private.has_open_session()));
create policy "session is open" on public.audit_log
  as restrictive for all to authenticated using ((select private.has_open_session()));

-- No passwords ----------------------------------------------------------------------------------------

-- People sign in with a code from their mailbox. The sign-in server still accepts passwords, so someone
-- could sign up with your address and a password, wait until you confirm the address with a code, and
-- then enter with the password. A password that is never stored cannot open anything.
create function private.drop_password() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.encrypted_password := '';
  return new;
end;
$$;
revoke all on function private.drop_password() from public, anon, authenticated;
create trigger drop_password before insert or update of encrypted_password on auth.users
  for each row execute function private.drop_password();
update auth.users set encrypted_password = '' where encrypted_password <> '';

-- Export ----------------------------------------------------------------------------------------------

-- Runs with the rights of the person who asks, so it cannot return more than they may read.
-- A new table with personal data fails supabase/tests/accounts.test.ts until it is added here.
create function public.export_my_data() returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if not private.has_open_session() then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  -- An admin may read more than their own rows, so every part is limited to one person.
  return jsonb_build_object(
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
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- Deleting an account -----------------------------------------------------------------------------------

-- Needs more rights than the person has, so it takes no input and touches only the person who asks.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_open_session() then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  -- Everything that belongs to the person is removed with this row.
  delete from auth.users where id = auth.uid();
  insert into public.audit_log (action) values ('account.deleted');
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Admin -----------------------------------------------------------------------------------------------

-- Lets the website ask the database. The answer comes from the same rule that protects the tables.
create function public.is_admin() returns boolean
language sql stable set search_path = '' as $$ select private.is_admin() $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Run by the owner of the database only, in the SQL editor: select private.grant_admin('name@example.com');
create function private.grant_admin(admin_email text) returns void
language plpgsql set search_path = '' as $$
declare
  account uuid := (select id from auth.users where lower(email) = lower(admin_email));
begin
  if account is null then
    raise exception 'No account with this address. Sign in once first.';
  end if;
  if not exists (select 1 from auth.mfa_factors where user_id = account and status = 'verified') then
    raise exception 'This account has no second step of sign-in. Add it first, on the website.';
  end if;
  insert into public.user_roles (user_id, role) values (account, 'admin')
  on conflict (user_id, role) do update set granted_at = now();
end;
$$;

create function private.revoke_admin(admin_email text) returns void
language sql set search_path = '' as $$
  delete from public.user_roles
  where role = 'admin'
    and user_id = (select id from auth.users where lower(email) = lower(admin_email));
$$;
revoke all on function private.grant_admin(text), private.revoke_admin(text)
  from public, anon, authenticated;

-- Switches --------------------------------------------------------------------------------------------

-- Off until the accounts at Google and Apple exist. The sign-in server refuses them too.
insert into public.feature_flags (key, is_public, description) values
  ('sign_in_google', true, 'Sign in with Google'),
  ('sign_in_apple', true, 'Sign in with Apple');
