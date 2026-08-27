---
name: composables-data-access-pattern
description: Recurring perf pattern established by useGifts.js/useTrackingContexts.js — check future data-access composables (useIdeas, useBudgets) for the same two issues
metadata:
  type: project
---

`src/composables/useGifts.js` (introduced ~2026-08) established the template for tracking-context-scoped data composables: resolve `tracking_context_id` via `useTrackingContexts.getContextIdForRecipient(recipientId)`, then query the entity table filtered by `tracking_context_id`.

Two perf gaps in that first implementation, worth checking for in any composable that copies the pattern (`useIdeas.js`, `useBudgets.js`, etc. when they land):

1. **No `year` filter on unbounded tables.** Per CLAUDE.md, `year` is a first-class field on gifts and budgets (ideas/wishlist are year-less). A composable that fetches all rows for a tracking context with no `.eq('year', ...)` will grow unbounded as years accumulate — gifts/budgets composables should default to the current year and only fetch all-years on an explicit "view history" action.
   - **Regressed, not just risked, in the gift-recipient-split rewrite (~2026-08-27).** When `fetchGifts()` was rewritten to query the new `gift_recipients` join table (`supabase.from('gift_recipients').select('allocation, gift:gifts(*)').eq('tracking_context_id', contextId)`), the `.eq('year', ...)` predicate was dropped from the query and replaced with a client-side `.filter((row) => row.gift?.year === currentYear)` after fetching. This means every `fetchGifts()` call now pulls the full multi-year gift history for the context over the wire, not just the current year — a real regression, not a hypothetical. When reviewing any future rewrite of a year-scoped composable to go through a join table, check that the year filter moved *with* it (e.g. `gift:gifts!inner(*)` + `.eq('gift.year', currentYear)`), not left behind as a JS-side filter.

2. **Uncached `getContextIdForRecipient` lookup repeated on every write.** `contextId` is stable for the lifetime of a `use*(recipientId)` instance once resolved by the initial fetch, but `addGift`-style write methods in the original implementation re-resolved it on every call instead of caching it in a local ref. Cheap at this app's scale, but a free fix — check whether newer composables cache it.

**Why:** This is a small household app (see CLAUDE.md) so neither issue is severe today, but the pattern is being reused across composables, so catching it once here should be checked against each new composable rather than re-litigated from scratch.

**How to apply:** When reviewing a new `use<Entity>.js` composable that follows this tracking-context-lookup pattern, check for (1) a year filter on year-scoped entities and (2) context-id caching before flagging fresh instances of the same two issues.

Related: [[composables_useauth]] for the module-level-singleton caching pattern already used elsewhere in this codebase (could be a model for caching contextId too, if hoisted appropriately).

**Good precedent to check future writes against (~2026-08-27, `attachRecipientNames`):** when a write path needs to resolve display data (e.g. recipient names) for multiple related rows after an insert, the codebase correctly batches with a single `.in('id', [...])` query rather than looping per row — see `useGifts.js`'s `attachRecipientNames`, called after `addGift`/`updateGift` to resolve names for all of a gift's `gift_recipients` rows in one round trip. Hold future multi-row post-write lookups to this same batching bar.
