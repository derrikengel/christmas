# CLAUDE.md

Guidance for Claude Code (and future contributors) working in this repository.

## Project

A household gift-tracking app — gift ideas, purchases, budgets, and wishlists across family members — replacing an unwieldy Notion setup that had to be manually cloned and wiped every year.

## Tech Stack

- **Vue 3** — Composition API, `<script setup>` SFCs
- **Vite** — build tool / dev server
- **Tailwind CSS v4** — via `@tailwindcss/vite`; no separate `tailwind.config.js` — configuration lives in CSS (`@import "tailwindcss"` in `src/style.css`)
- **Supabase** — Postgres + Auth + Row-Level Security. No custom backend/API layer: the Vue app talks to Supabase directly, and RLS policies enforce all access control server-side.
- **Node 24.12.0** — pinned in `.nvmrc`. Run `nvm use` if your active Node version differs (check with `node -v`).
- **Vitest** — unit test runner for composables and data-access logic (highest-value place to test, given how much correctness here depends on the ownership/sharing model). Tests live under `tests/`, mirroring `src/` (e.g. `src/composables/useGifts.js` → `tests/composables/useGifts.test.js`). Runs in a `node` environment — no DOM/component testing yet. Add `@vue/test-utils` + a `jsdom` environment when a component actually needs testing, not preemptively. No E2E framework yet (e.g. Playwright) — add one when there's a real UI flow worth testing end-to-end.

No router, state management library, or UI component library has been chosen yet — introduce them when a real need appears, not preemptively.

## Development

```
npm install
cp .env.example .env   # fill in VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
npm run build
npm run test        # run once
npm run test:watch  # watch mode
npm run preview
```

`.env` is gitignored; never commit real Supabase credentials.

## Project Structure

- `src/main.js` — app entry point
- `src/App.vue` — root component
- `src/style.css` — Tailwind entry point
- `src/lib/supabase.js` — Supabase client singleton, reads URL/key from env vars

Structure will grow as features are added (e.g. `src/components/`, `src/views/`, `src/composables/`) — add directories when the first file that belongs there is written, not in advance.

## Data Model

Full discovery history and reasoning lives in `BRIEF.md`; this section is the stabilized summary. The core insight: **ownership + sharing, not fixed roles.** There is no admin/non-admin distinction in the data model — every unit of tracked work has an owner and optional collaborators.

**Entities:**

- **Recipient** — a gift recipient. A stable identity reused year over year, optionally linked to a real Supabase Auth user (e.g. Mary is both a Recipient and a User; a White Elephant placeholder or a friend of one family member is a Recipient with no account). White Elephant / exchange entries are ordinary Recipients, distinguished only by a family tag (e.g. "Ritter Family"), not a special type.
- **Tracking Context** — the actual unit of work: a **(Recipient, owning group)** pair, where a group is one user or a set of collaborating users. Each tracking context has its own Idea list, Gift list, and Budget, independent of any other group's context for the same recipient. The owner decides who else can see it.
- **Idea** — a gift idea within a tracking context. Persists across years until purchased (auto-converts to a Gift) or deleted.
- **Gift** — a tracked purchase within a tracking context. Fields: name (required), cost (optional, non-negative — $0 is valid), store/retailer + product link, status (Purchased / Shipped / Ready for pickup / Received / Wrapped / Return), shipment tracking link, storage location. A single gift can have **multiple recipients within the same tracking context**, each with its own budget allocation amount (not necessarily an even split — allocations must sum to the gift's actual cost). A gift with status **Return** is excluded from the default gift list/view (shown in a separate returns view instead) and never counts toward budget/spend.
- **Budget** — assigned + spent amounts, scoped to a tracking context **and year**. Historical years' budgets stay intact and viewable, never overwritten.
- **Wishlist** — belongs to a *User* directly (not a tracking context), persists indefinitely across years, editable only by its owner. Other users can mark an item "purchased," linking it to a real Gift in their own tracking context; everyone except the recipient sees it crossed off.
- **Year** — a field on tracking contexts, gifts, and budgets — not a cloned structure. The current year is the default view everywhere; viewing a past year is a deliberate action. Ideas and Wishlist items are year-less.

**Key behavioral rules:**

- Year rollover ("Start New Year") is one explicit user-triggered action — never automatic on a date. It creates the new current year, leaves the prior year archived-but-intact, and clears stale purchased wishlist items. It only surfaces in the UI when there's something to roll over.
- Public (non-logged-in) access is wishlists only, read-only. A directory of wishlists is fine, but each wishlist also gets its own standalone URL so the directory can be hidden later without breaking individual links.
- Account linking (tying a Recipient to a real login) is handled directly through Supabase Auth invites as needed — not designed for up front, since it will be rare.

## Work Types

Used by `/spec`, `/plan`, `/feature`, and `/retrofit` to decide what documentation a piece of work earns. Classify every spec/change as exactly one of:

- **`new-capability`** — introduces a capability the app doesn't have yet (a new screen, data type, or area of behavior). Earns a new `_features/<area>.md`.
- **`change-to <existing-slug>`** — modifies an existing capability (a new field, a refactor, an upgrade). Folds into the existing `_features/<existing-slug>.md`; no new feature doc.
- **`fix-infra`** — a fix, tooling, or cleanup task with no standing behavior change. Earns no feature doc — its durable record is a runbook under `docs/` and/or a section in this file.

**The tell:** if the acceptance criteria read as *transitions* ("goes from X to Y", "nothing the user sees changes") rather than *standing behavior* ("a household member can add a gift idea for another recipient"), it is not a `new-capability`. Pick `change-to` or `fix-infra`.

## Conventions

- No custom backend/API layer — Supabase client calls + RLS policies are the access-control boundary. Don't introduce an API server unless a real requirement (not yet identified) forces it.
- Styling is Tailwind utility classes directly in templates; no component library yet.
- Keep this file and `BRIEF.md` in sync when the data model changes — update here first, since this is the reference future planning work should read.
- **"Tracking Context" is schema/architecture vocabulary only.** It exists to model that a Recipient can be tracked independently by different owning groups (see Data Model above), but it is never a concept the user sees or interacts with — no UI copy, component/prop names exposed to a user, spec acceptance criteria, or BDD scenario should say "tracking context." Describe the same thing in plain terms instead: "the gifts Derrik is tracking for Mary," "Derrik's list for Mary," etc. The database/composable layer can and should still use the term internally (table names, composable names like `useTrackingContexts.js`) — the rule is about user-facing language, not code.

## Related Docs

- `BRIEF.md` — original discovery notes and decision log. Superseded by this file wherever the two conflict; kept for historical context on *why* decisions were made.
- `ROADMAP.md` — the living, project-wide view of what's in flight, what's next, and what's been deliberately deferred (nice-to-haves, not-yet-specced capabilities). Check/update it whenever a capability ships or starts, or a new deferred item comes up during spec work. Per-capability increments still live in each `_features/*.md`'s own `Increments` section.
- `UX.md` — early UX/UI notes (look, feel, layout principles). Mobile-first (~85% of usage), extremely clean/frictionless, tool-not-showcase. No visual direction locked in yet — being worked out iteratively alongside feature work. Includes a standing principle worth calling out here: the signed-in landing page must be a dashboard (a snapshot of useful info) rather than a list of links/buttons to other views — essential to get right before going live, see `UX.md` and the Roadmap's "Dashboard / home view" entry.
- `.claude/commands/` — `/spec`, `/plan`, `/feature`, `/implement-step`, `/retrofit`, `/commit-message`. Originally copied from a prior Umbraco/.NET project, since rewritten for this stack (Vue/Vite/Tailwind/Supabase instead of Razor/.uda/ModelsBuilder).
- `.claude/agents/` — `accessibility-reviewer`, `perf-reviewer`, `code-reviewer`. Reviewer agents invoked by `/retrofit` and (generically) `/code-review`; also rewritten for this stack, with `code-reviewer`'s highest-priority check being RLS correctness against the ownership/sharing model above.
- `.claude/skills/BDD.md` — general BDD/Example Mapping guidance used by `/spec` and `/feature`. Stack-agnostic, unmodified.
- `_specs/_template.md`, `_features/_template.md` — templates used by `/spec` and `/feature`. Stack-agnostic, unmodified.
