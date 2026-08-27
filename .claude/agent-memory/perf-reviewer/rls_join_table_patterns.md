---
name: rls-join-table-patterns
description: Recurring RLS/schema patterns seen in gift-recipient-split style migrations (join tables, cascade deletes, orphan rows)
metadata:
  type: project
---

Pattern observed in `supabase/migrations/20260827162150_gift_recipients_split.sql` (gift <-> tracking_context join table for multi-recipient gifts):

- **Double-EXISTS RLS on a join table is fine at this app's scale.** A policy like
  `using (exists (select 1 from gifts g where g.id = t.gift_id and g.owner_id = auth.uid()) and exists (select 1 from tracking_contexts tc where tc.id = t.tracking_context_id and tc.owner_id = auth.uid()))`
  runs two correlated subqueries per row, but each resolves via a primary-key lookup (`gifts.id`, `tracking_contexts.id`), so it's an indexed O(1) lookup per row, not a table scan. Don't flag this as expensive for a household-scale app — only flag if the subquery's join/filter column lacks an index.

- **Cascade-delete-orphan gap is the real recurring risk in this schema.** When a parent (e.g. `gifts`) is decoupled from a single owning FK and reattached via a join table with `on delete cascade` on the join table only, deleting the *other* side (e.g. a `tracking_context`/recipient) cascades away the join rows but leaves the parent (`gifts`) row behind with zero linked children. The row becomes invisible to every list query (which now goes through the join table) but is never cleaned up — silent unbounded row accumulation over time. This was explicitly called out as a known/deferred gap in the migration's own comments (pending a recipient-deletion UI). Worth flagging as MEDIUM (not HIGH) when no deletion UI exists yet, since it can't be triggered today, but should be re-checked once recipient deletion ships — that's when it becomes a real accumulation risk worth revisiting.

- General rule: for this project, indexed PK/FK lookups in RLS EXISTS clauses are not a performance concern given household-app scale (CLAUDE.md explicitly says not to invent scale concerns). Only flag RLS subqueries when they filter/join on an *unindexed* column.
