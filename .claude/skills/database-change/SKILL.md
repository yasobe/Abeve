---
name: database-change
description: Change the database safely with a new migration, access rules and tests. Use when a table, column, index, policy, grant or database function has to be added, changed or removed.
---

# Database change

A migration that ran anywhere is never edited. To fix one, write a new one.

## 1. Plan

Answer these before writing SQL:

- Who may read, create, change and delete each row?
- Can an app version that is already installed keep working after the change? Phones update slowly.
- Does the change lose data? If so, split it: add the new structure, copy the data, and remove the old structure in a later release.

## 2. Write the migration

Create `supabase/migrations/<YYYYMMDDHHMMSS>_<what_it_does>.sql`, dated later than every existing file.
Use `20261225000000_create_items.sql` as the example. Every new table needs:

1. `enable row level security`.
2. `revoke all ... from anon, authenticated`, then grants for exactly what is needed.
3. One policy per action, for `authenticated`, with `(select auth.uid())`. An update policy needs both `using` and `with check`.
4. Limits in the database itself (`not null`, `check`, foreign keys), matching the zod rules in `packages/shared`.
5. An index on every column that a policy or a common query filters by.

`service_role` also gets nothing by itself. Grant it exactly what the server code needs.

A `security definer` function is a last resort. It needs `set search_path = ''` and its own permission check.
Postgres lets everyone call a new function, so close it: `revoke all on function ... from public, anon, authenticated`.
Helpers go in the `private` schema, which the API does not serve.

## 3. Test it

Add the table to one of the lists in `supabase/tests/access.test.ts`. The build fails until you do, and
the four kinds of people (visitor, user A, user B, admin) are then tested on it.
In `supabase/tests`, prove what is **refused**, not only what works:

- a visitor cannot read or write;
- a user cannot read, change or delete another user's row, or create a row in their name;
- invalid data is refused.

Run `pnpm --filter @repo/db test`. If Docker is available, run `pnpm db:types` and `pnpm check:stack`, which repeats the tests on the real Supabase.
Then update both repositories in `packages/shared`.

## 4. After it ran

The moment a migration ran on any shared or real database, record it:

```bash
pnpm db:mark-applied <file name>
```

From then on editing it is blocked. If you find a mistake, go back to step 1 with a new file.

Never run a change against staging or production yourself. Write the steps for the user in `docs/HUMAN-TASKS.md`, including a backup first and how to go back.
