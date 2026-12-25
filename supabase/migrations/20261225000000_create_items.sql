-- Item is a neutral placeholder entity. Each row belongs to the user who created it.
create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Keep in sync with ITEM_TITLE_MAX in packages/shared.
  title text not null check (char_length(btrim(title)) between 1 and 120),
  created_at timestamptz not null default now()
);

create index items_owner_created_idx on public.items (owner_id, created_at desc);

alter table public.items enable row level security;

-- Start from zero: some projects grant new tables to the API roles automatically.
revoke all on public.items from anon, authenticated;
grant select, delete on public.items to authenticated;
-- owner_id and created_at are always set by the database.
grant insert (title), update (title) on public.items to authenticated;

create policy "owner reads items" on public.items
  for select to authenticated using (owner_id = (select auth.uid()));

create policy "owner creates items" on public.items
  for insert to authenticated with check (owner_id = (select auth.uid()));

create policy "owner updates items" on public.items
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "owner deletes items" on public.items
  for delete to authenticated using (owner_id = (select auth.uid()));
