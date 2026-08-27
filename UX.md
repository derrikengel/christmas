# Christmas App — UX Notes (Draft)

Working notes on look, feel, and interaction — not a spec. Design decisions here should get folded into `CLAUDE.md` (or a future `_features/` doc) once they stabilize, same pattern as `BRIEF.md`.

## Guiding principles

- **This is a tool, not a showcase.** The UI serves the app — no decoration or flourish that doesn't help someone get in, log a gift, and get out.
- **Extremely clean, easy, frictionless.** Every added tap, field, or screen is a cost. Default to the fewest steps between "I have a gift idea" and "it's recorded."
- **Mobile-first, responsive up.** ~85% of usage is expected to be mobile. Design and build for a phone screen first, then progressively enhance for tablet/desktop — never the reverse. Desktop is a nice-to-have layout, not a design target in its own right.
- **No visual direction locked in yet.** Open on component library, color, typography — to be decided iteratively alongside feature work (per `BRIEF.md`'s original call), not speced up front.
- **The landing page is a dashboard, not a menu.** Once signed in, the first thing a user sees should be a useful snapshot of their own state — not a bare list of links/buttons to other views. What belongs on it isn't decided yet (candidates: recipients needing attention, budget remaining, gifts in flight — shipped-but-not-received, ready for pickup — upcoming wrapping needs), but "just navigation" is explicitly not an acceptable shape for it. Currently `App.vue` renders a recipient list as the de facto landing view (`src/App.vue`); that's a placeholder, not the intended home screen. Design this properly before going live — see the Roadmap entry.

## Open questions

- Component library vs. hand-rolled Tailwind — revisit once the first few real screens (gift list, idea list, budget view) exist and a pattern for forms/lists/status badges is clearer.
- Navigation pattern for mobile (bottom tab bar vs. drawer vs. simple header nav) — decide once the core screens (recipients, gifts, wishlists, budgets) are known. The dashboard/home screen and this are related: whatever nav pattern is chosen still needs a home screen behind it that isn't just another menu.
- Light/dark mode — not yet discussed.
- What actually belongs on the dashboard — needs revisiting once budgets, ideas, and wishlists exist to snapshot; a single-recipient, gift-CRUD-only app doesn't have much to summarize yet.
