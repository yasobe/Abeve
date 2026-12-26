-- Sample data for a local database. `supabase start` and `supabase db reset` load it by themselves.
-- Sign in as one of these addresses, and read the code in Mailpit: http://localhost:54324
do $$
begin
  if exists (select 1 from auth.users where email is null or email !~ '@([a-z0-9-]+[.])*example[.]com$') then
    raise exception 'seed.sql is for local development only, and this database has real users';
  end if;
end;
$$;

insert into auth.users (
  instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  -- The sign-in server cannot read a user when one of these is empty.
  created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', id::uuid, 'authenticated', 'authenticated', email, now(),
  '{"provider": "email", "providers": ["email"]}', jsonb_build_object('locale', locale),
  now(), now(), '', '', '', ''
from (values
  ('10000000-0000-4000-8000-000000000001', 'user-a@example.com', 'he'),
  ('10000000-0000-4000-8000-000000000002', 'user-b@example.com', 'en'),
  ('10000000-0000-4000-8000-000000000003', 'admin@example.com', 'he')
) as people (id, email, locale)
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id, 'email', email, 'email_verified', true), 'email', now(), now()
from auth.users where email in ('user-a@example.com', 'user-b@example.com', 'admin@example.com')
on conflict do nothing;

update public.profiles set display_name = 'משתמש לדוגמה א'
  where user_id = '10000000-0000-4000-8000-000000000001';
update public.profiles set display_name = 'Sample user B'
  where user_id = '10000000-0000-4000-8000-000000000002';

-- This role has no effect yet, because the account has no second step of sign-in.
insert into public.user_roles (user_id, role)
values ('10000000-0000-4000-8000-000000000003', 'admin') on conflict do nothing;

insert into public.items (id, owner_id, title) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Item ראשון של א'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Item שני של א'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'Item of B')
on conflict (id) do nothing;

insert into public.devices (user_id, installation_id, platform, name) values
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'ios', 'iPhone'),
  ('10000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'web', 'Browser')
on conflict (user_id, installation_id) do nothing;

insert into public.feature_flags (key, is_public, description) values
  ('sample_switch', true, 'Example of a switch') on conflict (key) do nothing;
insert into public.app_settings (key, value, is_public, description) values
  ('sample_setting', '"value"', true, 'Example of a setting') on conflict (key) do nothing;
