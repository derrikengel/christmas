# Christmas App — Product Brief (Draft)

> **Superseded by [`CLAUDE.md`](./CLAUDE.md).** The stabilized data model and stack decisions now live there — that's the reference for future planning work. This file is kept for the discovery history and reasoning behind those decisions.

Synthesized from `overview.md` and follow-up discussion. This is a working document to align on the model and roadmap before writing any `_specs/` or code — not a spec itself.

## Core insight: ownership + sharing, not roles

"Admin vs. non-admin" doesn't hold up once you factor in kids buying gifts for each other, private idea lists, and side use cases (Grayce tracking gifts for her own friends). The real model:

- **Recipient** — a gift recipient. A stable identity, reused year over year, optionally linked to a real user account (Mary is both a Recipient and a User; Grayce's friend is a Recipient with no account).
- **Tracking context** — the actual unit of work: a **(Recipient, owning group)** pair. A "group" is one user or a set of collaborating users. Every tracking context has its own:
  - Idea list
  - Gift list
  - Budget (assigned + spent), independent of any other group's budget for the same recipient
  - Visibility — the owner decides who else can see it (private, shared with specific people, or open to the household)

  Example: Derrik has a private tracking context for Mary. Grayce + Gretchen share a separate tracking context for Mary. Both exist independently, each with its own budget and idea list, and Derrik *may* be given read access to the kids' context if they choose to share it.

- **Wishlist** — belongs to a *User* directly (not a tracking context), persists across years indefinitely, editable only by its owner. Other users can mark a wishlist item "purchased," which links it to a real Gift in their own tracking context and shows as crossed-off to everyone except the recipient.
- **Year** — a real field on tracking contexts, gifts, and budgets (not a cloned structure). The current year is the default working view everywhere; viewing a past year is a deliberate action, never something you land on by accident. Ideas and Wishlist items are year-less — they persist until purchased or deleted.

This model replaces fixed roles with per-item ownership + optional collaborators, and naturally supports:
- Multiple parallel idea/gift lists for the same recipient
- Kids buying for parents (or each other) without polluting the parents' budget
- A user running an entirely private side use case (gifts for friends) inside the same app

## Confirmed decisions

- Idea lists and budgets: **per tracking context**, not global per recipient; sharing is opt-in per context, decided by whoever owns it.
- Joint gifts: budget/spend tracked **separately per collaborator group**, not pooled into one number per recipient.
- Public (non-logged-in) access: **wishlists only**, read-only for now. Longer-term, extended family (e.g. grandparents) may get real accounts rather than staying anonymous, since the "Recipient" and "group" model already generalizes beyond your household.
- Tech direction: you're a front-end/Vue developer with Supabase and Firebase experience, need free-tier hosting, and want the DB directly queryable from Vue. **Recommendation: Vue 3 + Supabase (Postgres + Auth + Row-Level Security)** — RLS maps almost 1:1 onto the ownership/sharing model above (a Postgres policy per table keyed on tracking-context collaborators), avoiding a custom backend/API layer entirely. Free tier covers a household app easily. Firebase's document model would fight the relational structure here (recipients ↔ tracking contexts ↔ gifts ↔ ideas ↔ budgets).
- Styling: latest Tailwind CSS. UI/UX will be designed iteratively alongside feature work rather than fully speced up front.
- Budgets/gifts/tracking contexts are scoped by `year`; historical years stay fully intact and queryable, just excluded from the default current-year view.
- White Elephant / exchange placeholders (e.g. "Ritter White Elephant – Derrik") are ordinary **Recipients** — no special `type` flag. The existing family tag (Ritter Family) is what separates them from other recipients in filtered views.
- Year rollover ("Start New Year") is **one explicit action**, not automatic on a date — creates the new current year, leaves the prior year archived-but-intact, and clears out stale purchased wishlist items at the same time. The action only surfaces in the UI when there's something to roll over.
- Public sharing: a directory of wishlists, but each wishlist also gets its own standalone URL so the directory can be hidden later without breaking individual links.
- Joint gifts with unequal splits: a single Gift can have **multiple recipients within the same tracking context**, each with its own **budget allocation amount** (not necessarily an even split) — e.g. a $70 "date night" gift for both parents could allocate $50 to Dad's budget and $20 to Mom's, so an individual's budget isn't thrown off by a shared purchase. Allocations across a gift's recipients should sum to its actual cost. Default to an even split when a second recipient is added; let the split be edited freely from there.

## Still open

1. **Account linking mechanics** — deferred, low priority. Managed directly through Supabase auth/invites whenever (if ever) it comes up; not designing for it up front.

## Recommended roadmap

Given this is a from-scratch app (no existing code, no CLAUDE.md, no stack decided yet), the existing `.claude/commands/` (`/spec`, `/plan`, `/feature`, `/implement-step`, `/retrofit`) were built for a mature Umbraco/.NET/Vue codebase — they reference `.uda` schema files, Umbraco MCP tools, ModelsBuilder, and three Umbraco-specific review agents that don't apply here. Recommend **not** using them yet.

Suggested order:
1. **Scaffold the project** — Vue 3 + Vite + Supabase, no features yet. Stand up Supabase schema for Users, Recipients, Groups, TrackingContexts, Ideas, Gifts, Wishlists, Budgets with RLS policies matching the sharing model above.
2. **Write a project CLAUDE.md** documenting the stack, folder conventions, and this data model once it's stabilized — this is what future `/spec` and `/plan` commands (rewritten for this stack) would rely on.
3. **Rewrite `.claude/commands/`** to drop Umbraco-specific steps (MCP schema lookups, `.uda`, dotnet build, the three Umbraco reviewer agents) in favor of Vue/Supabase equivalents (migrations, `npm run build`, a generic reviewer).
4. **First vertical slice via `/spec` → `/plan`**: recommend starting with **Recipient + Tracking Context + basic Gift CRUD** (no auth/sharing nuance yet, just you as a single user) to validate the core data model end-to-end, before layering in multi-user sharing, wishlists, and the wrapping-day view.
5. Layer in: auth + sharing/RLS, Ideas, Wishlist + public share links, budget dashboards/charts, wrapping-day view, year archive.

## Open question for you

Does this brief match your mental model well enough to start scaffolding the data model and stack, or are there pieces above (especially the open questions in section "Still open") you want to nail down first?
