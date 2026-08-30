# Roadmap

The single place to see what's in flight, what's next, and what's been deliberately pushed off. Per-capability increments still live in each `_features/*.md`'s own `Increments` section (finer-grained, scoped to that capability) — this file is the cross-cutting, whole-project view, primarily useful for anything not yet specced or spanning more than one capability.

Update this file whenever a capability ships, starts, or a new nice-to-have gets deferred rather than built now.

## Now

_Nothing in flight right now._

## Shipped

- **Auth** — email/password sign-in, sign-out, persistent session, sign-in gate. Done 2026-08-26 (`_features/auth.md`).
- **Gift Tracking** — Recipient + Gift CRUD, single-user; a gift can apply to multiple of a household member's own recipients at once, each with their own cost allocation. Done 2026-08-27 (`_features/gift-tracking.md`).

## Later (not yet specced)

Roughly the order from `BRIEF.md`'s original discovery, still the right shape:

- **Ideas** — gift idea lists per recipient, auto-converting to a Gift when purchased.
- **Multi-user sharing** — Groups/collaborators, so a tracking context can be shared rather than solely owned; the RLS design this unlocks.
- **Wishlist** — per-user wishlists, cross-user "mark as purchased," public share links + directory.
- **Budget** — per-recipient budget assigned/spent per year (joint-gift cost allocation itself already shipped as part of Gift Tracking; Budget still needs to count each recipient's own allocation toward their spend).
- **Recipients list view** — a view of all recipients, each shown with the same helpful snippets as the Dashboard's per-recipient cards (budget, spent, remaining, gifts purchased count) plus edit/delete, linking through to that recipient's page. Today `App.vue` renders a bare recipient list as a placeholder for this.
- **Recipient page** — the detail counterpart to the list view: full editable recipient info (budget assigned/spent/remaining, family/group tag — the family-tag concept already exists in the data model for White Elephant-style grouping, just not surfaced in UI yet) plus a snapshot (top ~3) of gifts, ideas, and wishlist items, each linking through to the full filtered view. Blocked on Ideas, Wishlist, and Budget all existing first (nothing to snapshot otherwise). Recipient deletion here should follow the soft-delete/archive approach noted in the Parking Lot below rather than a hard cascade delete.
- **Gifts page** — a view of all gifts across recipients: sortable, searchable, filterable by recipient and status. The recipient-filtered view of this may be what the Recipient page's "view all gifts" link uses instead of a separate per-recipient gift view — TBD when this gets specced.
- **Wrapping-day status view** — a fast bulk-update view for marking gifts Wrapped during a wrapping session.
- **Year rollover** — the explicit "Start New Year" action (archive prior year, clear stale purchased wishlist items).
- **Dashboard / home view** — the signed-in landing page should be a snapshot of useful information (budget remaining, gifts in flight, recipients needing attention, etc.), not a list of links to other views. Not yet designed — content depends on Budget/Ideas/Wishlist existing to have something to summarize — but flagged now because it's essential before going live; see `UX.md`'s Guiding Principles and Open Questions for early notes. Currently `App.vue` just renders the recipient list as a placeholder home screen.
- **Global search** — autocomplete search across gifts and recipients that jumps straight to the item (e.g. finding a just-received gift to flip its status without navigating through recipient → gift). Not yet designed.

All of the above views are scoped to the currently-viewed year by default, with a way to browse a past year's snapshot of the same data (ties into Year rollover above).

## Parking Lot

Nice-to-haves raised during spec work, deliberately deferred — small enough not to need their own roadmap phase, but worth not forgetting:

- In-app "forgot password" flow (Auth) — handled manually via the Supabase dashboard for now.
- Recipient deletion (Gift Tracking) — no acceptance criteria required it yet. When designed, likely shouldn't be a hard delete: a recipient's tracking context cascade-deletes with it (see the migrations in `supabase/migrations/`), which would silently destroy historical gift data — conflicts with `CLAUDE.md`'s "historical years stay intact" rule. Leaning toward an archive/soft-delete instead, and/or only allowing a hard delete when no gifts are attached. Since the gift-recipient-split increment (`_specs/shipped/gift-recipient-split.md`), a gift's `gift_recipients` row cascades with its tracking context, but the `gifts` row itself does not — a gift left with zero remaining `gift_recipients` rows becomes an orphaned, invisible-but-still-existing row rather than being cleaned up. Whatever recipient-deletion design lands here needs to account for that too. Revisit when this actually gets designed.
- Real year-switching/archive view for past years (Gift Tracking) — first increment hardcodes "current year" to the system clock; the full version is the Year Rollover item above.
