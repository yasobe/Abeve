-- Three gaps that the review of the core tables found.

-- 1. A token from before the second step stays valid for up to an hour, and its session is upgraded
--    in place. Whoever holds such an old token must not become an admin with it, so the token itself
--    must say that it passed two steps.
-- 2. A person who was blocked or deleted loses the rights at once, and not when the session ends.
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.user_roles r
    join auth.users u on u.id = r.user_id
    join auth.sessions s on s.user_id = r.user_id
    where r.user_id = (select auth.uid())
      and r.role = 'admin'
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and (select auth.jwt() ->> 'aal') = 'aal2'
      and s.id = (select (auth.jwt() ->> 'session_id')::uuid)
      and s.aal = 'aal2'
      and (s.not_after is null or s.not_after > now())
      and exists (
        select 1 from auth.mfa_factors f
        where f.user_id = r.user_id and f.status = 'verified' and f.created_at <= r.granted_at
      )
  );
$$;

-- 3. Supabase lets the API roles change every new sequence. Setting the numbering of the log back
--    would make the next entry fail, and with it the change that it records.
revoke all on sequence public.audit_log_id_seq from anon, authenticated;
