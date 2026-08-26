---
description: Retroactively bring code that skipped the spec → plan → feature → build flow back up to standard — reconcile the change against the diff, review it, surface edge cases, and propose tests + docs for confirmation.
argument-hint: A short description of what you changed (what you did and why)
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(git status:*), Bash(git diff:*), Bash(git merge-base:*), Bash(git log:*), Bash(git ls-files:*), Bash(npm run build*), Agent(*)
---

You are **retrofitting** rigor onto a change that was made *outside* the normal `/spec → /plan → /feature → build` flow. Someone edited code directly — a small tweak they verified visually, or an AI assistant that bypassed the flow. Both are legitimate, lean ways to work. Your job is to close the gap they left: reconcile what they *say* they did against what the diff *actually* shows, review it, surface edge cases, and propose the tests and documentation the flow would normally have produced — so the codebase stays documented, testable, and safe to change regardless of how the change got made.

Always follow the rules in `CLAUDE.md`.

User input (the developer's description of what they changed): $ARGUMENTS

## Operating mode — propose, then confirm

This is the non-negotiable spine of the command, and it matches the rest of the flow (plan before execute):

- **You never write changes until the developer confirms.** Not tests, not doc edits, not cleanups. You *draft* everything and present it as a reviewable checklist; you apply only what the developer approves, and only in the final step.
- The one exception is **reading** — read as much of the codebase as you need to ground your proposal in evidence.

If `$ARGUMENTS` is empty, don't stop — the diff is still ground truth. Tell the developer you're proceeding from the diff alone and that a one-line description of *intent* would let you catch description-vs-diff discrepancies. Then continue.

---

## Step 1 — Establish the change set (ground truth)

The description gives you intent; the diff gives you truth. Gather the truth first.

Determine the base branch (usually `main`) and compute the full set of changes — **both committed and uncommitted**, because "already landed" often means the work is already committed and a plain `git diff` would miss it:

- Committed on the branch: `git merge-base HEAD main` to find the fork point, then `git diff <merge-base>...HEAD`
- Uncommitted: `git diff HEAD` (staged + unstaged)
- New untracked files: `git status --porcelain` — read any `??` source files in full. **A brand-new file (a new component, composable, or migration) shows up nowhere in a diff**, so you must read it directly or you'll review half the change.

**Separate source from generated output.** `dist/`, `node_modules/`, and `package-lock.json` churn are output, not authored behavior — list them so nothing looks hidden, but analyze the **source** (`.vue`, `.js`, `.ts`, `.css`, `.sql` migrations), not the build artifacts.

Report the scope back in one or two lines: how many source files changed, spanning which areas (component / view / composable / schema-RLS / config), before going further.

## Step 2 — Reconcile description against diff, and classify

Put intent and truth side by side. Produce a short reconciliation:

- **What the diff shows** — classify each change: schema/RLS migration, composable/data-access change, component/view change, config change.
- **Discrepancies — surface these prominently, they are a primary reason this command exists:**
  - Claims in the description with **no supporting change in the diff**.
  - Changes in the diff the description **never mentioned** — an intentional side effect, a leftover `console.log`, or an accidental edit?
  Don't resolve these yourself; state them plainly so the developer can.

Then classify the **work type** using the *Work Types* table in `CLAUDE.md` — this decides which documentation the change earns (`new-capability` / `change-to <existing-slug>` / `fix-infra`). The *tell*: if the change reads as a *transition* rather than *standing behavior*, it's not a `new-capability`. Carry this classification through Steps 5 and 6.

## Step 3 — Code review (reuse the reviewer agents)

Run the same three reviewers `/code-review` orchestrates, **in parallel**, but feed them the retrofit-scoped diff from Step 1 rather than letting `/code-review` recompute its own staged+unstaged diff — because the change may already be committed, in which case a fresh diff would come up empty.

Launch all three in one turn (Agent tool, concurrently):

- **accessibility-reviewer** — WCAG 2.1/2.2, semantic HTML, focus/ARIA for any component/view markup
- **code-reviewer** — security (especially RLS correctness against the ownership/sharing model in `CLAUDE.md`), conventions, duplication
- **perf-reviewer** — Supabase query/RLS cost, bundle weight, reactivity overhead

Give each the combined diff (and the full text of any new files), brief repo context, and the instruction to be evidence-based (file path + line/snippet, no guessing) and to review only the provided change. Collect their findings by severity — fold them into the proposal in Step 6, tagging each as *retrofit can apply* or *needs human decision*.

*(If every change is still uncommitted, running `/code-review` directly is equivalent — but orchestrating the agents here keeps retrofit correct regardless of commit state.)*

## Step 4 — Surface edge cases

Reason from the actual change about cases it likely doesn't handle. Use these recurring shapes in this app as prompts, not a checklist to emit blindly:

- **New field on an existing table**: What happens when it's null/empty on existing rows? Does the UI handle the empty state, or does it need a migration/backfill? Does the RLS policy already cover the new column, or does it need updating?
- **New or changed RLS policy**: Does a non-owner, non-collaborator genuinely get denied (not just "the UI doesn't show a button" — could they still query it directly)? Does the actual owner/collaborator still have full access after the change?
- **Component/view change**: null/loading/empty states, and whether the sharing model is respected (e.g. a gift purchased for someone shouldn't leak details to that recipient — see `CLAUDE.md`'s data model).
- **Budget/allocation logic**: multiple recipients on one gift, allocations that don't sum to the actual cost, zero/negative costs.
- **Composable/data-access change**: Supabase error handling (network failure, RLS denial surfacing as a generic error), race conditions if two collaborators edit the same tracking context at once.

List the concrete edge cases *this* change raises, each tied to where in the diff it applies.

## Step 5 — Test and documentation gap analysis (draft only)

### Tests

No test harness is standardized in this project yet (see `CLAUDE.md`). Per change, decide:

- **A harness now exists and covers this area** — draft tests to modify or add, following whatever convention was established when the harness was introduced.
- **No harness yet** — say so honestly. Propose, at most, the manual browser check(s) that would have served as RED→GREEN if a harness existed, and note this as pending until a framework is adopted. Don't manufacture a test that has nowhere to live.

**Draft any test code in your proposal for review — do not write the files yet.**

### Documentation

Branch on the work type from Step 2 (mirrors the `/feature` guard exactly, so retrofit doesn't pollute `_features/`):

- **`new-capability`** → draft a new `_features/<area>.md` (BDD Given/When/Then, business language, per `_features/_template.md` and `.claude/skills/BDD.md`).
- **`change-to <existing-slug>`** → draft an update to the existing `_features/<slug>.md`, folding in **only** user-observable behavior. Do not draft a new file. Keep architecture/migration criteria out of the capability doc — they're point-in-time.
- **`fix-infra`** → **no** feature doc. Draft a runbook under `docs/<slug>.md` and/or a `CLAUDE.md` section instead.

Then check **`CLAUDE.md` itself**: did the change introduce a convention, footgun, or wiring that belongs there — a new composable pattern, a new env var, a new RLS pattern worth reusing? If so, draft the addition.

**Draft every doc edit for review — do not apply anything yet.**

## Step 6 — Present the proposal

Assemble one prioritized, actionable checklist, split into two buckets:

**A. Retrofit can apply on your confirmation** — mechanical, low-judgment work:
- Write the drafted tests (or note them as pending-on-harness)
- Apply the drafted feature-doc / CLAUDE.md / runbook edits
- Small cleanups **tied to a cited review finding** (e.g. remove an unexplained debug line)

**B. Needs a human decision** — judgment calls retrofit will not make for you:
- Description-vs-diff discrepancies from Step 2
- Behavioral or security fixes from Step 3, especially anything touching RLS
- Edge cases from Step 4 that imply a code change or data migration
- Work-type ambiguity

Order by impact. For each item give a one-line rationale and, where useful, the file:line it touches.

End the proposal by asking, explicitly:

> "Which of these should I apply? (e.g. 'all of A', 'A1 and A3', or 'none') I won't touch anything until you tell me."

**Do not apply anything before the developer answers.**

## Step 7 — Apply what was confirmed

Only after explicit approval, apply exactly the approved items — nothing more, no drive-by refactors:

- Write the approved test files and doc edits.
- If tests were added for behavior that already exists, run them and report GREEN. If a test encodes a fix the developer also approved, follow RED → fix → GREEN.
- Run `npm run build` and report the result.
- Leave everything **uncommitted** for the developer to review; retrofit does not commit.

Then end with a `Next:` line:

- If code changes are still needed from bucket B: `Next: address the open decisions above, then run /code-review, then /commit-message.`
- Otherwise: `Next: /code-review (fresh) to confirm the retrofitted state, then /commit-message.`

---

## Rules

- **Propose before you touch anything.** Reading is free; writing waits for confirmation.
- **Ground every finding in evidence** — file path + line or snippet. No guessing about code you didn't read.
- **New files must be read in full** — they never appear in a diff.
- **Never treat generated output as behavior** — `dist/`, `node_modules/`, `package-lock.json` churn are not the change.
- **Stay within the changed surface.** Surface concerns outside the diff as notes; don't fix them here.
- **Respect the work-type table** so `_features/` stays a catalog of capabilities, never a changelog of work.
