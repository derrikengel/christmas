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
- **Wrapping-day status view** — a fast bulk-update view for marking gifts Wrapped during a wrapping session.
- **Year rollover** — the explicit "Start New Year" action (archive prior year, clear stale purchased wishlist items).
- **Dashboard / home view** — the signed-in landing page should be a snapshot of useful information (budget remaining, gifts in flight, recipients needing attention, etc.), not a list of links to other views. Not yet designed — content depends on Budget/Ideas/Wishlist existing to have something to summarize — but flagged now because it's essential before going live; see `UX.md`'s Guiding Principles and Open Questions for early notes. Currently `App.vue` just renders the recipient list as a placeholder home screen.

## Parking Lot

Nice-to-haves raised during spec work, deliberately deferred — small enough not to need their own roadmap phase, but worth not forgetting:

- In-app "forgot password" flow (Auth) — handled manually via the Supabase dashboard for now.
- Recipient deletion (Gift Tracking) — no acceptance criteria required it yet. When designed, likely shouldn't be a hard delete: a recipient's tracking context cascade-deletes with it (see the migrations in `supabase/migrations/`), which would silently destroy historical gift data — conflicts with `CLAUDE.md`'s "historical years stay intact" rule. Leaning toward an archive/soft-delete instead, and/or only allowing a hard delete when no gifts are attached. Since the gift-recipient-split increment (`_specs/shipped/gift-recipient-split.md`), a gift's `gift_recipients` row cascades with its tracking context, but the `gifts` row itself does not — a gift left with zero remaining `gift_recipients` rows becomes an orphaned, invisible-but-still-existing row rather than being cleaned up. Whatever recipient-deletion design lands here needs to account for that too. Revisit when this actually gets designed.
- Real year-switching/archive view for past years (Gift Tracking) — first increment hardcodes "current year" to the system clock; the full version is the Year Rollover item above.
