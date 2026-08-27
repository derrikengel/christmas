---
name: composables-data-access-pattern
description: Recurring perf pattern established by useGifts.js/useTrackingContexts.js — check future data-access composables (useIdeas, useBudgets) for the same two issues
metadata:
  type: project
---

`src/composables/useGifts.js` (introduced ~2026-08) established the template for tracking-context-scoped data composables: resolve `tracking_context_id` via `useTrackingContexts.getContextIdForRecipient(recipientId)`, then query the entity table filtered by `tracking_context_id`.

Two perf gaps in that first implementation, worth checking for in any composable that copies the pattern (`useIdeas.js`, `useBudgets.js`, etc. when they land):

1. **No `year` filter on unbounded tables.** Per CLAUDE.md, `year` is a first-class field on gifts and budgets (ideas/wishlist are year-less). A composable that fetches all rows for a tracking context with no `.eq('year', ...)` will grow unbounded as years accumulate — gifts/budgets composables should default to the current year and only fetch all-years on an explicit "view history" action.

2. **Uncached `getContextIdForRecipient` lookup repeated on every write.** `contextId` is stable for the lifetime of a `use*(recipientId)` instance once resolved by the initial fetch, but `addGift`-style write methods in the original implementation re-resolved it on every call instead of caching it in a local ref. Cheap at this app's scale, but a free fix — check whether newer composables cache it.

**Why:** This is a small household app (see CLAUDE.md) so neither issue is severe today, but the pattern is being reused across composables, so catching it once here should be checked against each new composable rather than re-litigated from scratch.

**How to apply:** When reviewing a new `use<Entity>.js` composable that follows this tracking-context-lookup pattern, check for (1) a year filter on year-scoped entities and (2) context-id caching before flagging fresh instances of the same two issues.

Related: [[composables_useauth]] for the module-level-singleton caching pattern already used elsewhere in this codebase (could be a model for caching contextId too, if hoisted appropriately).
