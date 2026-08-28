---
description: Generate or update a living BDD feature spec from specs, plans, and tests
allowed-tools: Read, Write, Glob, Grep
argument-hint: "[_specs/slug.md | feature-name | update _features/slug.md]"
---

You are generating (or updating) a **living behavioral specification** — a BDD-style feature doc that describes what a feature does *right now*, using Given/When/Then scenarios. This is the single source of truth for current system behavior, used by QA for regression testing and by developers for onboarding.

User input: $ARGUMENTS

## What This Does

Creates or updates a feature doc in `_features/` that:
- Describes current feature behavior using BDD scenarios (Given/When/Then)
- Groups scenarios under `Rule:` headings (the business rule each cluster proves)
- Maps scenarios to test files in a coverage table
- Uses business language, not technical jargon
- Is ONE file per logical feature, even if the feature spans multiple specs/plans

## Before You Start

1. Read `.claude/skills/BDD.md` for scenario-writing guidance — especially:
   - **Example Mapping**: Rules (blue) → Scenarios/Examples (green)
   - **Specification by Example**: Use concrete values, not abstractions
   - **Ubiquitous Language**: Business terms ("household member", "recipient", "wishlist item"), not technical ("table", "RLS policy", "composable")
2. Read `_features/_template.md` to understand the output format — note its `` ```scenario ``` `` fenced-block convention for each scenario and its `## Increments` section

## Step 0 — Guard: is this even a capability?

`_features/` is living documentation of how the app behaves **right now** — one file per *capability*, named by an area of the app (`wishlist`, `budget-tracking`, `year-rollover`), never after a piece of work. Before creating or updating anything, check the work against the *Work Types* table in CLAUDE.md. **STOP and redirect** (do not create a transition-style file) if either of these is true:

1. **The argument is a change/fix slug.** If the source spec's `**Work type**:` is `change-to <existing-slug>`, do not create a new file — update `_features/<existing-slug>.md` instead (the existing capability's doc), folding in only user-observable behavior. If it's `fix-infra`, create **no** feature doc at all — tell the user the durable record belongs in a runbook under `docs/` and/or a CLAUDE.md section, and stop.

2. **The Rules read as transitions, not standing behavior.** If the scenarios you'd write describe a *change* — "goes from red to green", "leaves no trace after the change ships", "nothing the user sees changes" — rather than a *standing capability* someone can exercise ("a household member can mark a wishlist item purchased", "an owner can share a tracking context with a collaborator"), this is a change or fix masquerading as a capability. Do not create the file. Redirect to the existing capability's doc (fold the observable behavior in) or to a runbook, and tell the user which and why.

Only proceed past this guard when the work is a genuine **new capability** (or an update that adds standing behavior to an existing capability doc). Architecture/migration acceptance criteria ("service is unit-testable", "build is zero-warning", "package leaves no trace") are point-in-time — they never become Rules in a capability doc; they stay in the shipped spec/plan.

## Step 1 — Parse the argument

Determine mode and feature slug from `$ARGUMENTS`:

- **Spec path** (contains `/` or ends in `.md`, starts with `_specs`): Create a new feature doc. Extract slug from filename (e.g., `_specs/shipped/section-navigation.md` → slug `section-navigation`).
- **Feature name** (no path separators, no `.md`): Look for existing `_features/{name}.md`. If found, update it. If not, look for `_specs/{name}.md` and create from that.
- **`update` directive** (starts with `update`): Update the existing feature doc at the path that follows.

## Step 2 — Locate all related artifacts

Search for all artifacts related to this feature:

1. **Spec(s)**: `_specs/{slug}.md` and any sub-specs (e.g., `_specs/{slug}/*.md`)
2. **Plan(s)**: `_plans/{slug}*.md` (may be multiple — e.g., `wishlist.md`, `wishlist-public-sharing.md`)
3. **Test files**: Search `tests/` for files matching the feature name or slug
4. **Source files**: Search `src/` for `.vue`, `.ts`, and `.css` files related to the feature, and `supabase/migrations/` for schema/RLS changes (use the plan's file summary if available)

Read all located artifacts.

## Step 3 — Resolve behavioral truth

When sources disagree about behavior (this happens when features evolve):

1. **Test assertions** are the strongest signal — they describe what the code actually does
2. **Plan descriptions** are second — they reflect the most recent intent
3. **Spec descriptions** are third — they reflect the original intent

If you find a conflict, note it in the output summary. The feature doc should reflect reality (test behavior), not aspiration (spec/plan).

## Step 4 — Derive Rules and write scenarios

For each distinct behavior:

1. **Identify the Rule** — the business rule or acceptance criterion. Frame it from the user's perspective. Good: "Only the wishlist owner can edit their own wishlist." Bad: "The `wishlist_items` table has an RLS policy checking `auth.uid() = owner_id`."
2. **Write scenarios** under that Rule using the template's fenced `` ```scenario ``` `` block (Given/When/Then inside):
   - Use **concrete values** (Specification by Example): "Given Grayce has a $200 budget for Mary" not "Given a recipient with a budget"
   - Use **business language** (Ubiquitous Language): "household member", "recipient", "wishlist item" not "row", "RLS policy", "Vue prop"
   - One scenario per distinct behavior or example
   - Edge cases get their own Rule section under "## Edge Cases", same fenced-block format
3. **Do not include implementation details** — no CSS classes, no file paths, no table/column names, no RLS policy names, no code patterns. Those live in plans.

## Step 5 — Build the test coverage table

For each scenario, find the corresponding test (if any):

| Scenario | Test File | Status |
|----------|-----------|--------|
| Scenario name | `tests/composables/useX.test.ts:L42` | Covered |
| Scenario name | — | Not covered |

Match by behavioral intent, not exact wording. A scenario about "mobile toggle collapses navigation" maps to a test named "click toggle hides nav list" even though the wording differs.

## Step 6 — Assemble and save

Use the template structure from `_features/_template.md`:

- **Feature summary**: 2-3 sentences, user perspective, business language
- **Source spec**: path to the original spec
- **Last verified**: today's date
- **Increments**: this feature's mini-roadmap (see below)
- **Behaviors**: Rule-grouped scenarios, `` ```scenario ``` `` fenced blocks
- **Edge Cases**: Rule-grouped edge case scenarios, same format
- **Test Coverage**: table from Step 5
- **Revision Notes**: "Initial feature doc from spec + implementation" (for new) or describe what changed (for updates)

**Updating Increments**: this call to `/feature` means the source spec's work just shipped — add or update its line under `## Increments`, checked off, dated today, pointing at the spec (move/rename it to `_specs/shipped/{slug}.md` if it isn't already there). Leave any existing planned/parking-lot lines untouched unless this update also resolves one of them.

If this is a **new** feature doc (create mode), save to `_features/{slug}.md`.
If this is an **update**, overwrite the existing file. Add a revision note with today's date.

If the feature doc has a "Draft" banner from `/spec`, remove it — this is the verified version.

## Step 7 — Report

Print a short summary:

```
Feature doc: _features/{slug}.md
Scenarios: {count}
Test coverage: {covered}/{total} scenarios covered
Conflicts resolved: {list any behavioral conflicts found and how they were resolved, or "None"}
Next: /code-review before merge
```

Do not print the full feature doc to chat unless the user asks. The doc lives in the file.
