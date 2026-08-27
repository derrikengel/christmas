---
name: multitable-write-partial-failure
description: Client-side writes that touch two tables sequentially (e.g. insert gifts then insert gift_recipients) can leave orphaned/incomplete rows if the second step fails, since Supabase client calls aren't transactional.
metadata:
  type: feedback
---

When a composable performs a multi-step write across tables with no backend/API layer (insert parent row, then insert/replace child join rows in a second `supabase.from(...)` call), a failure between steps leaves the database in a partially-written state with no rollback. Concretely seen in `useGifts.js`'s `addGift`/`updateGift` (gift-recipient split feature): the `gifts` row insert succeeds, then per-recipient tracking-context resolution or the `gift_recipients` insert fails — the gift row is now either orphaned (unreachable via any fetch, since fetches go through the `gift_recipients` join) or, in `updateGift`, has had its old `gift_recipients` rows deleted but the new ones never inserted, silently losing the gift's linkage to all recipients.

**Why:** Supabase client SDK calls are independent HTTP requests with no cross-table transaction; each `await supabase.from(...)` can fail independently of prior successful calls in the same function, and nothing in application code cleans up after a partial failure.

**How to apply:** When reviewing any composable that does insert-then-insert or delete-then-insert across two tables, check whether a failure between steps is handled (compensating delete of the already-inserted parent row, or better, a single Postgres RPC function wrapping both writes in one transaction). Flag missing rollback/cleanup as HIGH severity — it's a real data-integrity bug, not a stylistic nitpick, even though it doesn't require a backend API layer to fix (a `supabase.rpc()` call to a `SECURITY DEFINER`/plpgsql function is still "no custom backend" per this project's conventions).
