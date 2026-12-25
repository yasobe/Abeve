---
name: release-version
description: Prepare a release of the app and website for the user to approve. Prepares only, never deploys to production.
disable-model-invocation: true
argument-hint: '[version, for example 0.2.0]'
---

# Release a version

You prepare. The user deploys to production. Hooks and permissions enforce this.
Read `docs/environments.md` first.

## 1. Check that it can be released

1. The working tree is clean, on a new branch created from the latest `claude/tick-futures-app`.
2. `pnpm verify` passes. Show the real output.
3. `docs/STATUS.md` has nothing blocking.
4. List migrations that are not yet in `supabase/migrations/applied.json`. They run before the code that needs them.

If something fails, stop and explain it. Do not release around it.

## 2. Prepare

1. Choose the version: fixes only `0.0.x`, new capability `0.x.0`. Set it in `apps/mobile/app.json` under `expo.version`.
2. Add an entry at the top of `CHANGELOG.md`, in Hebrew, written for the people who use the app: what is new and what was fixed.
3. Decide how the app is delivered. Changes in JavaScript only can go out as an update. A new native package, permission, icon or Expo SDK needs a new build.
4. Open a pull request named `release: <version>`.

## 3. Write the steps for the user

Add a section to `docs/HUMAN-TASKS.md` with one action per line, in this order:

1. Back up the database.
2. Run the migrations on staging, try the main flow there, then run them on production.
3. Deploy the website: promote the preview of **this** release branch. Another preview may lack work that was already merged.
4. Build or update the app.
5. Check: open the website and the app, and watch the error monitor for an hour.
6. **How to go back**, for each step above. A database change is undone with a new migration, not by restoring an old file.

Include the exact command or button for each step. Never include a secret.
End with a summary from the `explain-in-hebrew` skill.
