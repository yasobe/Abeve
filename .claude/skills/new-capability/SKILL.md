---
name: new-capability
description: Build a new capability from idea to pull request. Use when the user asks to add a feature, a screen, a flow or a behaviour to the app, website or dashboard.
---

# New capability

Small and complete beats large and partial. Each step ends with something that can be checked.

## 1. Write the spec

1. Read `docs/PLAN.md` if it exists. If the request needs a product decision that is not written there, choose the smallest option, mark it as an assumption in the spec, and continue.
2. Copy `docs/specs/TEMPLATE.md` to `docs/specs/<short-name>.md` and fill it in, in simple Hebrew.
3. Every requirement gets a number and one way to check it. If it cannot be checked, rewrite it.
4. Fill in what is not included. It keeps the work small.

## 2. Build it in this order

1. **Rule and type** in `packages/shared`, with a test that fails first.
2. **Database**, only if needed: use the `database-change` skill.
3. **Data access** in `packages/shared`: extend the repository interface, then the memory version and the Supabase version. Both pass the same tests.
4. **Components** in `packages/ui`: a web file and a `.native` file with the same props.
5. **Screens** in `apps/mobile` and `apps/web`, only where the spec asks for them.

Every screen that loads data handles four states: loading, error with a retry, empty, and content.
Add at least one test of what a person sees, and extend `e2e/` when there is a new route.

## 3. Check it

1. Run `pnpm verify`.
2. Run `pnpm dev` and use the capability yourself in a browser. Passing tests are not enough.
3. Run the `spec-reviewer` agent with the path of the spec, and the `security-reviewer` agent.
4. Fix only real gaps in correctness, security or requirements. Do not add extras.

## 4. Hand it over

1. Update `docs/STATUS.md`, and `docs/HUMAN-TASKS.md` if only the user can finish something.
2. Explain it with the `explain-in-hebrew` skill.
3. Push a branch and open a pull request. The user merges.
