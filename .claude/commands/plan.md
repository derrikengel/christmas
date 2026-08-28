---
description: Create a phased, TDD-first implementation plan from a spec file or feature description
argument-hint: Path to spec file (e.g. _specs/my-feature.md) or a short feature description
allowed-tools: Read, Write, Glob, Bash(git branch*), Bash(git status*)
---

You are creating a detailed implementation plan for this project. Always follow the rules in CLAUDE.md.

User input: $ARGUMENTS

## High-level behavior

Turn the spec (or description) above into a saved plan file in `_plans/` that:
- Breaks the feature into independently-executable steps, each runnable in a fresh context window
- Follows TDD: write the failing test first (Vitest, for composables/data-access logic), confirm RED, then implement to GREEN. UI-only steps with no meaningful unit-testable logic fall back to a concrete manual browser check instead (see Step 3) — but that's the exception, not the default.
- Includes a paste-ready prompt per step
- Records key design decisions so future implementers don't re-derive them

A "feature" here is usually a vertical slice: a Supabase schema/RLS change, a composable for data access, and the Vue component/view that uses it. Plan along that slice.

## Step 1 — Resolve the input

Determine if `$ARGUMENTS` is a path to an existing spec file or a plain description:

- **If it looks like a file path** (contains `/` or ends in `.md`): read the file and use its contents as the feature spec. Extract `feature_title` and `feature_slug` from the filename regardless of its folder (e.g. `_specs/shipped/wishlist.md` → slug `wishlist`).
- **If it is a description**: treat it as the full spec. Derive `feature_slug` (lowercase, kebab-case, max 40 chars) and `feature_title` (Title Case) from it.

Also capture the **work type** — read the `**Work type**:` line from the spec. If the spec predates the field and has none, classify it now using the *Work Types* table in `CLAUDE.md`. Carry this value into the plan header and let it drive the final behavior-recording step (Step 4, rule 5).

## Step 2 — Understand the codebase context

Before planning, read enough of the codebase to answer:
- What existing components, composables, or Supabase tables does this feature extend or resemble? Check:
  - **Components / views**: `src/components/`, `src/views/` (once routing exists)
  - **Composables / data access**: `src/composables/`, `src/lib/` (e.g. `src/lib/supabase.ts`)
  - **UI components**: `src/components/ui/` — generated shadcn-vue (Reka UI) components; check `mcp__shadcnVue__list_items_in_registries` / `search_items_in_registries` for one that already covers what the feature needs before hand-rolling markup
  - **Schema**: `supabase/migrations/*.sql` — the source of truth for tables, columns, and RLS policies. Read the existing migrations before designing new ones; don't assume a table's shape.
  - **Tests**: `tests/`, mirroring `src/` (e.g. `src/composables/useGifts.ts` → `tests/composables/useGifts.test.ts`)
- Are there existing tables, columns, or RLS policies that can be reused rather than duplicated?
- What is the data model term for what you're building (Recipient, Tracking Context, Idea, Gift, Wishlist, Budget) per `CLAUDE.md` — don't invent new vocabulary for a concept that already has a name there.

Do not plan in a vacuum — ground every step in what already exists.

## Step 3 — Identify the feature layers

Classify the work into the layers that apply (not every feature has all of them):

| Layer | Where it lives | Notes |
|-------|----------------|-------|
| **Schema / RLS** | `supabase/migrations/*.sql` | New tables, columns, or Row-Level Security policies. **Schema first** — nothing downstream can query data that doesn't exist yet. Write the migration as a new timestamped file; never edit an already-applied migration. State plainly in the step how the migration gets applied (Supabase CLI `supabase db push`, or pasted into the Supabase SQL editor — whichever this project is using at the time). |
| **Composable / data access** | `src/composables/` (e.g. `useTrackingContexts.ts`) or inline in a component for something simple enough not to warrant one | Wraps `supabase.from(...)` calls. RLS is the access-control boundary — the composable should not re-implement permission checks the database already enforces. |
| **Component / view** | `src/components/`, `src/views/` | Vue 3 `<script setup lang="ts">` SFCs. Build with shadcn-vue components from `src/components/ui/` (add new ones via the shadcn-vue CLI/MCP) plus Tailwind utility classes, rather than hand-rolled primitives. |
| **Tests** | `tests/`, mirroring `src/` | Vitest. Composables and data-access logic should always get a real test written first (RED, then implement to GREEN). Pure-template/visual component changes with no meaningful logic fall back to a manual browser check — no E2E framework is set up yet. |

## Step 4 — Sequence the steps

Order the layers into implementation steps following these rules:

1. **Schema first** — you cannot query or render data against tables/columns that don't exist.
2. **Tests written before the implementation they cover** — for any step introducing composable/data-access logic, write the Vitest file first, confirm it fails (RED), then implement to GREEN. Only steps that are pure UI/template with no meaningful logic to unit-test skip this in favor of a manual browser check.
3. **Manual verification checkpoints** — any step that changes visible/interactive behavior should end with a concrete manual check in the browser (`npm run dev`) against a real (or local) Supabase project, in addition to (not instead of) unit tests where they apply.
4. **Each step must be independently completable** — clear start state and end state.
5. **Record the behavior as the final step — branch on work type:**
   - **`new-capability`** → run `/feature update _features/{slug}.md` (or `/feature _specs/{slug}.md` if the skeleton wasn't created) to verify/update the living behavioral spec against the actual implementation.
   - **`change-to <existing-slug>`** → run `/feature update _features/<existing-slug>.md`. Fold **only** user-observable behavior changes in. Architecture/migration acceptance criteria are point-in-time — they stay in the shipped spec/plan, not the capability doc.
   - **`fix-infra`** → **no feature doc.** The durable record is a runbook under `docs/<slug>.md` and/or a section in `CLAUDE.md`.

Typical step order for most slices:
1. Schema migration (table/column + RLS policy) — apply it, confirm it in the Supabase dashboard/CLI
2. Test file for the composable (Vitest, RED) + composable implementation (GREEN) wrapping the new query/mutation
3. Component/view using the composable (+ `npm run build`)
4. Manual browser check (`npm run dev`) — confirm the behavior end-to-end, including that RLS actually denies access it should deny (test as a non-owner/non-collaborator, not just the happy path)
5. Verify feature behavioral spec (`/feature update`)

## Step 5 — Draft the plan content

Write the plan in the format shown below. Do not skip sections.

```markdown
# Plan: {feature_title}

**Spec**: `_specs/{feature_slug}.md`
**Branch**: `claude/feature/{feature_slug}` (created by `/spec`)
**Work type**: {new-capability | change-to <existing-slug> | fix-infra}  — copy verbatim from the spec's `**Work type**:` line; this decides how the final step records behavior (see Step 4)

## Context

[2–4 sentences: what this feature does and why, what already exists that this builds on, which data-model entities it touches.]

---

## Key Decisions

- **[Decision topic]**: [Chosen approach and why — rule out alternatives briefly if useful]
- (repeat for each non-obvious design choice — include any schema/RLS design choices here)

---

## Steps

Each step is designed to be completed independently in its own context window.
The step heading contains a ready-to-use prompt you can paste into a new chat.

---

### Step N — [Short title]

> **Prompt**: Implement Step N of `_plans/{feature_slug}.md`. [One self-contained paragraph: what file(s) to create/modify, what Supabase objects to create, what the end state should be. Include the exact `npm run build` / `npm run dev` command and, if schema changes are involved, how to apply the migration.]

**What to build**: [Enumerate files, migrations, or Supabase objects. Be specific: file path, table/column names, RLS policy names, composable/function names.]

**Test first** *(for any step introducing composable/data-access logic — the default; omit this subsection only for pure-UI steps)*:
- Write `tests/composables/[name].test.ts` (mirroring the `src/` path of the file it covers)
- The test should [describe what it asserts]
- Run `npm run test`, confirm it fails for the right reason (RED), implement, confirm GREEN

**Validation**:
- [Automated]: `npm run build` and `npm run test` — what a passing result looks like
- [Manual]: what to check in the browser at the local dev URL, including any RLS/visibility check (e.g. "log in as a different user and confirm this is NOT visible")

---

[Repeat for each implementation step]

---

### Step {final} — Record the behavior *(branch on work type)*

Pick the variant that matches the plan header's **Work type**.

**If `new-capability`:**

> **Prompt**: Run `/feature update _features/{feature_slug}.md` to verify the living behavioral spec reflects the actual implementation. Review each scenario against the code and test results. Fill in the test coverage table (or mark target tests as pending if the harness isn't up yet). Remove the "Draft" banner if present. Commit the verified feature doc.

**If `change-to <existing-slug>`:**

> **Prompt**: Run `/feature update _features/<existing-slug>.md`. Fold **only** the user-observable behavior changes from this work into the existing capability doc — do not create a new file. Leave architecture/migration criteria in the shipped spec. Add a revision note dated today.

**If `fix-infra`:**

> **Prompt**: Do **not** create or touch any `_features/` doc. Capture the durable record as a runbook at `docs/{feature_slug}.md` (and/or a section in `CLAUDE.md`). Commit the runbook.

---

## File Summary

| Action | File |
|--------|------|
| Create | `supabase/migrations/{timestamp}_{description}.sql` |
| Create | `tests/composables/....test.ts` |
| Create/Modify | `src/composables/...` |
| Create/Modify | `src/components/...` or `src/views/...` |
| _(work type: `new-capability`)_ Create/Update | `_features/{feature_slug}.md` |
| _(work type: `change-to <existing-slug>`)_ Update | `_features/<existing-slug>.md` (fold observable behavior only; **no new file**) |
| _(work type: `fix-infra`)_ Create/Update | `docs/{feature_slug}.md` runbook and/or a CLAUDE.md section (**no `_features/` file**) |
```

Include **only** the behavior-record row that matches the plan's work type.

## Step 6 — Validate the plan before saving

Check that:
- Every step has a paste-ready prompt that contains enough context to act on without reading the rest of the plan
- TDD steps write the test (or define the manual check) before implementation
- No step depends on a result not established in a prior step
- Manual verification points exist wherever a browser check is natural, and explicitly cover RLS/visibility where the feature touches sharing
- The file summary lists every file that will be created or modified
- Schema steps come before anything that queries the new schema

## Step 7 — Save and report

Save the plan to `_plans/{feature_slug}.md`.

Report to the user in this format:

```
Plan: _plans/{feature_slug}.md
Steps: N
Next: /implement-step _plans/{feature_slug}.md 1 (dispatches the step to a fresh subagent context — keeps your main context clean across the plan)
```

Do not print the full plan to chat — just the summary above. The plan lives in the file.
