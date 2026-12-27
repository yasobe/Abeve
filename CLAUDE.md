# Working in this repository

A foundation for a mobile app with a website, a dashboard and a database.
The product is **not decided yet**. Do not guess it. Examples use a neutral entity called `Item`.
If `docs/PLAN.md` exists, read it before planning anything.

## Commands

| Command              | What it does                                                        |
| -------------------- | ------------------------------------------------------------------- |
| `pnpm dev`           | Website on :3000, app on :8081                                      |
| `pnpm verify`        | Every check. Must pass before a pull request                        |
| `pnpm check:quick`   | Secrets, migrations, format, lint, types. Runs before you finish    |
| `pnpm format`        | Fixes formatting                                                    |
| `pnpm db:check`      | Checks that migrations that already ran were not changed            |
| `pnpm check:stack`   | Checks against the real Supabase on this computer. Needs Docker     |
| `pnpm db:types`      | Writes the TypeScript types of the database, after a migration      |
| `pnpm db:reset`      | Empties the local database and loads the sample data                |
| `pnpm check:size`    | Size of the built app against `scripts/budgets.json`                |
| `pnpm check:load`    | Load test of the main queries, on this computer. Needs Docker       |
| `pnpm check:restore` | Restore drill of `docs/backup.md`, on this computer. Needs Docker   |
| `pnpm mutation`      | Changes the rules one by one: a test must notice. On demand         |
| `pnpm screens 09`    | Takes a picture of every screen into `e2e/screens/09`. Needs Docker |

CI runs the same groups on every pull request: `pnpm verify quality`, `types`, `tests`, `build`, `stack`.
Without Docker, `pnpm verify` skips `stack` and says so in its last lines.
One package only: `pnpm --filter @repo/shared test`.

## Structure

- `apps/mobile`: Expo app. Screens are in `src/app` (Expo Router).
- `apps/web`: Next.js website and dashboard. `/dashboard` answers 404 to anyone who is not an admin with two steps.
  `/project` and `/learn` show the documents of `docs`. A document that does not fit, or contradicts another, fails the tests.
- `packages/shared`: rules, types, environment checks and data access. No React, no platform code.
- `packages/server`: background jobs, mail, notifications, files and webhooks. Runs only on the server, through `apps/web/src/app/api`.
- `packages/ui`: design tokens and components. `x.tsx` is for web (`@repo/ui`), `x.native.tsx` is for mobile (`@repo/ui/native`).
- `supabase`: migrations, access rules, mail templates and their tests.
- `e2e`: tests in a real browser. `e2e/stack` needs the local Supabase and runs in `pnpm check:stack`.
- `.github`: CI and dependency updates. `.githooks`: local checks before a commit and a push.
- `docs/SYSTEM-MAP.md`: what exists and how the parts are connected. `docs/LESSONS.md`: mistakes not to repeat.
- `docs/backup.md`, `docs/incident.md`, `docs/security-review.md`, `docs/store-*.md`: preparation for the launch.
- `docs/environments.md`: how development, staging and production are kept apart.
- `.claude`: skills, agents, hooks and permissions. `scripts/lib` holds the logic the hooks share.

A business rule is written once in `packages/shared` and used by both apps.

## Language

- Code, comments, commit messages and pull request titles: English.
- Text on screen and every document for the user: simple Hebrew. The user is not a developer.
- Every text on screen comes from `packages/shared/src/i18n`, in `he.ts` and `en.ts`. Text in a screen fails lint.
- Hebrew is right to left. Use `start` and `end`, never `left` and `right`.

## Rules

- TypeScript is strict. No `any`, no `@ts-ignore`, no turning off a lint rule to get past an error.
- Never delete, skip or weaken a test to make it pass. Fix the cause.
- Validate everything that comes from outside (network, storage, environment) with zod, at the edge.
- Every table has row level security and explicit grants, and tests that another user is refused.
  A new table fails `supabase/tests/access.test.ts` until it is listed there.
- Admin rights come only from `private.is_admin()`. Never check the role in an app and trust it.
- A new table gets a line in `docs/store-privacy.md`. If it holds personal data, the privacy text in i18n changes too.
- A table with personal data has the "session is open" policy and is part of `export_my_data()`.
- A screen gets its colors, fonts and shapes from `packages/ui/src/tokens.ts`, and follows `docs/design-rules.md`.
- A new screen calls `expectAccessible` with a name in `e2e`, in both languages. It checks and takes the picture.
- Problems and usage go through `packages/shared/src/telemetry`, which removes personal data. No `console.error` in the apps.
- An admin action is a database function that starts with `private.require_admin()` and writes to the log.
  Switches and settings are the exception: a policy with `private.is_admin()`, and a trigger that writes to the log.
- Work that may fail or repeat is a job: `enqueueJob` with a key built from what happened. Every handler must be safe to run twice.
- `EXPO_PUBLIC_*` and `NEXT_PUBLIC_*` values are visible to everyone. Never put a secret in them.
- Check versions, limits and prices in official documentation. Never state them from memory.
- After 3 failed attempts at one problem: write down what you tried and move to independent work.

## Only the user

Merging, production deploys, purchases, opening accounts, handling secrets and deleting data.
When a task needs one of these:

1. Add step by step instructions in Hebrew to `docs/HUMAN-TASKS.md`, with the reason.
2. Continue with a local replacement that is clearly marked as one.

Hooks and permissions block these actions. When something is blocked, do not look for a way around it.
If every command is refused after a merge, a hook file has conflict markers. Fix it first, with the Edit tool.

## How work happens

1. New capability: use the `new-capability` skill. The spec goes in `docs/specs`.
2. Database change: use the `database-change` skill. A migration that ran is never edited.
3. Work on a branch, one pull request per topic. Never push to `claude/tick-futures-app`.
4. Before opening the pull request run `pnpm verify`, then the `spec-reviewer` and `security-reviewer` agents.
5. Update `docs/STATUS.md`: what is done, what is blocked, what the user has to do.
   Update `docs/SYSTEM-MAP.md` when a part was added, and `docs/LESSONS.md` when something surprised you.

## Other apps live here. Do not touch them

Tick, Shaar and Tzalul are live products in the same repository:
`src`, `tools`, `tests`, `build.py`, `supabase*.sql`, `supabase/shaar.sql`, `supabase/functions`,
`HANDOFF.md`, `SHAAR.md`, `.github/workflows/update-symbols.yml` and everything in `docs` that is not Markdown.

- The default branch is `claude/tick-futures-app`. GitHub Pages serves `docs/` from it.
- **This repository and everything in `docs/` are public.** No private details, not even in documents.
- Never use the Supabase project of Tick or Shaar for the foundation.
