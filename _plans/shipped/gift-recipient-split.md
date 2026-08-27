# Plan: Gift Recipient Split

**Spec**: `_specs/gift-recipient-split.md`
**Branch**: `claude/feature/gift-recipient-split` (created by `/spec`)
**Work type**: change-to gift-tracking

## Context

Today a Gift belongs to exactly one Tracking Context (`gifts.tracking_context_id`, a not-null FK), which is itself a (Recipient, owner) pair — so a gift only ever has one recipient. This increment lets a single gift apply to **multiple** of the owner's recipients at once, each with their own cost allocation (not necessarily equal, but summing to the gift's total cost). This is the joint-gift pattern from `CLAUDE.md`'s Gift entity ("a single gift can have multiple recipients... each with its own budget allocation amount") — this plan is what actually builds it. It touches the same three entities as the original Gift Tracking increment (Recipient, Tracking Context, Gift) plus a new join concept between Gift and Tracking Context.

---

## Key Decisions

- **Gift is decoupled from a single Tracking Context**: `gifts.tracking_context_id` (not-null FK) is replaced with `gifts.owner_id` (direct ownership, same pattern already used by `recipients` and `tracking_contexts`) plus a new join table, `gift_recipients` (`gift_id`, `tracking_context_id`, `allocation`), representing which of the owner's tracking contexts (i.e. recipients) a gift applies to and that recipient's own cost allocation. Routing the join through `tracking_context_id` (not `recipient_id` directly) preserves the existing single-owner-per-recipient scoping model and stays forward-compatible with the not-yet-built Multi-user sharing increment (`ROADMAP.md`).
- **RLS on `gift_recipients` needs no new integrity trigger**: its policy requires *both* `EXISTS` checks — the gift's `owner_id = auth.uid()` **and** the tracking context's `owner_id = auth.uid()` — which transitively guarantees any row can only ever link a gift and a tracking context owned by the same authenticated user. No separate trigger is needed to keep the two in sync.
- **Existing data migration**: `gifts.owner_id` is backfilled from each gift's (soon-to-be-dropped) `tracking_context_id`; one `gift_recipients` row is inserted per existing gift, carrying its full `cost` as that single recipient's allocation (a single-recipient gift previously implied 100% allocation). The old column, its index, and its RLS policy are then dropped in favor of the new `owner_id`-based ones.
- **Recipient-set/cost changes always reset allocations to a fresh even split (per the spec's resolved Open Questions)**: this is a **UI-layer** behavior (in `GiftForm.vue`), not something the composable recomputes on every save — the form recalculates and overwrites its local allocation fields whenever the selected recipients or the cost changes, and the household member may then manually retype individual amounts before saving. The composable persists exactly whatever allocations the form hands it.
- **Rounding drops the leftover cent(s), per the spec's resolved Open Question**: the even-split helper gives every recipient `floor(cost_in_cents / recipientCount) / 100` — deliberately not redistributing any remainder. The gift's own `cost` column stays exact; only the per-recipient allocations may under-sum by a few cents.
- **The "allocations sum to cost" rule lives in JS, not the database**: unlike the single-row `cost >= 0` CHECK already on `gifts`, "do this gift's allocations sum to its cost" is a cross-row aggregate invariant — Postgres can only express that via a deferred constraint trigger. That complexity isn't worth it here: RLS (the real security boundary) is unaffected either way, and a self-inflicted bad split is a data-quality nuisance the same household member can fix, not a security gap. A plain, directly-tested helper (`allocationsWithinTolerance`) runs in the composable before any network write, with a tolerance of up to 1 cent per recipient (matching the rounding rule above).
- **One combined `updateGift(id, fields, giftRecipients)`**: every edit — whether it changes the name, cost, status, or the recipient set — replaces the gift's row *and* its full `gift_recipients` set (delete-then-insert) in one call. Simpler than a separate recipients-only endpoint, at the cost of a redundant delete+insert when only unrelated fields changed; acceptable at this app's data volume.
- **"At least one recipient" is enforced in the UI/composable, not the database**: Postgres can't cheaply express "at least one child row must exist" as a CHECK constraint, and this is a UX guardrail (per the spec), not a security boundary.
- **Shared-gift display data comes from a second query, not a deeply-nested embed**: `fetchGifts()` first fetches the viewing recipient's own gift rows (`gift_recipients` filtered by this instance's `tracking_context_id`, embedding the parent `gifts` row), then — for just those gift ids — a second `gift_recipients` query (no tracking-context filter) embedding `tracking_contexts → recipients` to build each gift's full `recipients: [{ id, name, allocation }]` list. Two straightforward queries, easy to mock in tests, versus one fragile multi-level embedded-filter query. Acceptable extra round trip at this data volume (same reasoning as the original plan's "no pagination-scale concern" decision).
- **No new component-testing infra**: the new allocation math (`evenSplit`, `allocationsWithinTolerance`) is extracted into a plain, DOM-free module (`src/lib/giftAllocations.js`) with real Vitest tests. The Vue-side wiring (recipient checkboxes, conditional allocation inputs, shared-gift badge) stays a manually-verified UI step, per `CLAUDE.md`'s "add component testing infra only when a component actually needs it."
- **`useTrackingContexts.js`'s existing `getContextIdForRecipient(recipientId)` is reused as-is**, called once per selected recipient (via `Promise.all`) when adding/editing a gift's recipient set — no new bulk-lookup function. Recipient counts per gift are always small; this isn't a pagination-scale concern (same precedent as the original plan).

---

## Steps

Each step is designed to be completed independently in its own context window.
The step heading contains a ready-to-use prompt you can paste into a new chat.

---

### Step 1 — Schema migration: gift_recipients join table

> **Prompt**: Implement Step 1 of `_plans/gift-recipient-split.md`. Create a new migration file `supabase/migrations/{timestamp}_gift_recipients_split.sql` (generate the real timestamp with `date +%Y%m%d%H%M%S`). It decouples `gifts` from a single `tracking_context_id` in favor of a direct `owner_id` column plus a new `gift_recipients` join table, migrating any existing data. Apply the migration via the Supabase SQL editor (paste the file's contents and run it) — no CLI/local dev setup exists in this project. After applying, verify in the Supabase dashboard: `gift_recipients` exists under **Table Editor** with RLS enabled, `gifts` no longer has a `tracking_context_id` column but does have a not-null `owner_id`, and any pre-existing gifts (there should be none currently, since prior test data was cleaned up — confirm the table is empty) migrated cleanly with no errors during the `ALTER TABLE`/backfill statements.

**What to build**: `supabase/migrations/{timestamp}_gift_recipients_split.sql`:

```sql
-- Decouple Gift from a single Tracking Context so a gift can apply to multiple recipients,
-- each with their own cost allocation (see _specs/gift-recipient-split.md).

-- 1. Gifts now own themselves directly (owner_id), same pattern as recipients/tracking_contexts,
--    instead of being scoped through exactly one tracking_context_id.
alter table public.gifts add column owner_id uuid references auth.users(id);

update public.gifts g
set owner_id = tc.owner_id
from public.tracking_contexts tc
where tc.id = g.tracking_context_id;

alter table public.gifts alter column owner_id set not null;
alter table public.gifts alter column owner_id set default auth.uid();

create index gifts_owner_id_idx on public.gifts (owner_id);

-- 2. Join table: which of the owner's tracking contexts (i.e. recipients) a gift applies to,
-- and that recipient's own cost allocation for it. Nullable allocation mirrors gifts.cost being
-- optional — a gift with no cost yet has nothing to allocate.
create table public.gift_recipients (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null references public.gifts(id) on delete cascade,
  tracking_context_id uuid not null references public.tracking_contexts(id) on delete cascade,
  allocation numeric(10,2) check (allocation is null or allocation >= 0),
  created_at timestamptz not null default now(),
  unique (gift_id, tracking_context_id)
);

alter table public.gift_recipients enable row level security;

-- Both sides must resolve to the current user; this transitively guarantees a row can only ever
-- link a gift and a tracking context owned by the same person — no separate integrity trigger needed.
create policy "Owners manage their own gift recipients"
  on public.gift_recipients
  for all
  using (
    exists (select 1 from public.gifts g where g.id = gift_recipients.gift_id and g.owner_id = auth.uid())
    and exists (select 1 from public.tracking_contexts tc where tc.id = gift_recipients.tracking_context_id and tc.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.gifts g where g.id = gift_recipients.gift_id and g.owner_id = auth.uid())
    and exists (select 1 from public.tracking_contexts tc where tc.id = gift_recipients.tracking_context_id and tc.owner_id = auth.uid())
  );

create index gift_recipients_gift_id_idx on public.gift_recipients (gift_id);
create index gift_recipients_tracking_context_id_idx on public.gift_recipients (tracking_context_id);

grant select, insert, update, delete on public.gift_recipients to authenticated;

-- 3. Backfill: give every existing gift a gift_recipients row for its old single tracking context,
-- allocated its full cost (a single-recipient gift previously implied 100% allocation to that one recipient).
insert into public.gift_recipients (gift_id, tracking_context_id, allocation)
select id, tracking_context_id, cost from public.gifts;

-- 4. Gifts no longer reference a single tracking context — drop the old policy, index, and column.
-- NOTE: a tracking_context (and its recipient) being deleted now only cascade-deletes that
-- recipient's gift_recipients rows, not the gifts they pointed to — a gift with zero remaining
-- gift_recipients rows becomes invisible everywhere (every list query goes through gift_recipients)
-- but isn't itself cleaned up. No recipient-deletion UI exists yet (see ROADMAP.md's Parking Lot);
-- revisit this when that's designed.
drop policy "Owners manage gifts in their own tracking contexts" on public.gifts;
drop index public.gifts_tracking_context_id_idx;
alter table public.gifts drop column tracking_context_id;

create policy "Owners manage their own gifts"
  on public.gifts
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
```

**Validation**:
- [Automated]: n/a — schema-only step, nothing to unit test in isolation.
- [Manual]: In the Supabase dashboard — **Table Editor** shows `gift_recipients` with RLS enabled; `gifts` shows `owner_id` (not null) and no `tracking_context_id` column. Confirm `gifts` still has zero rows (test data was already cleaned up), so the backfill statements affect zero rows and run without error. Confirm **Database → Policies** shows "Owners manage their own gifts" (new) and "Owners manage their own gift recipients", and the old "Owners manage gifts in their own tracking contexts" policy is gone.

---

### Step 2 — Allocation-splitting helper with tests

> **Prompt**: Implement Step 2 of `_plans/gift-recipient-split.md`. Create `src/lib/giftAllocations.js` exporting two pure functions: `evenSplit(cost, count)` and `allocationsWithinTolerance(allocations, cost)`. `evenSplit(cost, count)`: if `cost` is `null`/`undefined`, return an array of `count` `null`s (a costless gift has nothing to allocate); otherwise convert to integer cents (`Math.round(cost * 100)`), compute `shareCents = Math.floor(totalCents / count)`, and return an array of `count` copies of `shareCents / 100` — deliberately dropping any leftover cent(s) rather than redistributing them (per the spec's resolved Open Question). `allocationsWithinTolerance(allocations, cost)`: if `cost` is `null`/`undefined`, return `true` (nothing to validate); otherwise sum the allocations (treating `null` entries as `0`) in integer cents and return whether the absolute difference from `cost` (also in cents) is `<= allocations.length` cents (i.e. up to 1 cent of rounding slack per recipient). Write the test file first, confirm RED, implement, confirm GREEN. Run `npm run build` and `npm run test` after.

**What to build**:
- `src/lib/giftAllocations.js`:

```js
export function evenSplit(cost, count) {
  if (cost === null || cost === undefined) {
    return Array(count).fill(null)
  }
  const totalCents = Math.round(cost * 100)
  const shareCents = Math.floor(totalCents / count)
  return Array(count).fill(shareCents / 100)
}

export function allocationsWithinTolerance(allocations, cost) {
  if (cost === null || cost === undefined) {
    return true
  }
  const sumCents = allocations.reduce((sum, allocation) => sum + Math.round((allocation ?? 0) * 100), 0)
  const costCents = Math.round(cost * 100)
  return Math.abs(sumCents - costCents) <= allocations.length
}
```

**Test first**:
- Write `tests/lib/giftAllocations.test.js`.
- For `evenSplit`: a cost that divides evenly (e.g. `200, 2` → `[100, 100]`); a cost that doesn't (e.g. `10, 3` → `[3.33, 3.33, 3.33]`, matching the spec's escape-room example); a `null` cost with any count returns all-`null`s; a single-recipient split (`count = 1`) returns the full cost unchanged.
- For `allocationsWithinTolerance`: exact-sum allocations return `true`; a mismatch beyond tolerance (e.g. `[100, 40]` against cost `150`) returns `false`; a rounding-driven near-miss within tolerance (e.g. `[3.33, 3.33, 3.33]` against cost `10`, off by 1 cent with 3 recipients) returns `true`; a `null` cost returns `true` regardless of allocations.
- Run `npm run test`, confirm RED (module doesn't exist yet), implement, confirm GREEN.

**Validation**:
- [Automated]: `npm run build` and `npm run test` — all new `giftAllocations` tests pass alongside existing tests.
- [Manual]: none — pure logic, no UI yet.

---

### Step 3 — Rewrite the gifts composable for multiple recipients

> **Prompt**: Implement Step 3 of `_plans/gift-recipient-split.md`. Rewrite `src/composables/useGifts.js` to work against the new `gift_recipients` join table from Step 1, using the `evenSplit`/`allocationsWithinTolerance` helpers from Step 2 for validation only (the composable never auto-computes a split — see Key Decisions). Update `tests/composables/useGifts.test.js` to match the new shape (the existing tests assert against the old `tracking_context_id`-on-`gifts` shape and will need rewriting, not just extending). Write/update tests first, confirm RED, implement, confirm GREEN. Run `npm run build` and `npm run test` after.
>
> Change `fetchGifts()` to: 1) resolve this instance's own `contextId` via `useTrackingContexts` (unchanged), 2) query `supabase.from('gift_recipients').select('allocation, gift:gifts(*)').eq('tracking_context_id', contextId)` to get this recipient's own gift rows + their own allocation, 3) filter that result to the current year client-side (`row.gift.year === new Date().getFullYear()`) — filtering client-side avoids a fragile embedded-filter query, and gift volume is small (see Key Decisions), 4) if there are any resulting gift ids, run a second query `supabase.from('gift_recipients').select('gift_id, allocation, tracking_context:tracking_contexts(recipient:recipients(id, name))').in('gift_id', giftIds)` to get every recipient (with name) sharing each of those gifts, 5) merge: each item in `rawGifts` becomes `{ ...gift, allocation: <this recipient's own allocation from step 2>, recipients: [{ id, name, allocation }, ...] }` built from the second query's rows for that gift id. Skip the second query entirely (set `recipients: []` for everything) when there are zero gift ids from the first query.
>
> Change `addGift(fields, giftRecipients)` — `giftRecipients` is now a required second argument, shaped `[{ recipientId, allocation }, ...]` (at least one entry): 1) if `giftRecipients` is empty, set `addError` to `'A gift must have at least one recipient'` and return `null` without any network call, 2) validate `allocationsWithinTolerance(giftRecipients.map(r => r.allocation), fields.cost)`; if it fails, set `addError` to `"Recipient allocations must add up to the gift's cost"` and return `null` without any network call, 3) insert `fields` into `gifts` (no `tracking_context_id` anymore — surface any error via `addError` and return `null` on failure, same pattern as today), 4) resolve a `tracking_context_id` for every `recipientId` in `giftRecipients` via `Promise.all` over the existing `getContextIdForRecipient` — surface any resolution error via `addError` and return `null` on failure, 5) bulk-insert the resulting `gift_recipients` rows (`gift_id`, `tracking_context_id`, `allocation`) in one `.insert([...])` call — surface any error via `addError` and return `null` on failure, 6) if this instance's own `recipientId` is among `giftRecipients`, append the new gift (with its own `allocation` and the full `recipients` array) to `rawGifts`; otherwise don't (the new gift doesn't belong on this instance's list). Return the created gift row (with a `recipients` array attached) on success.
>
> Change `updateGift(id, fields, giftRecipients)` similarly — `giftRecipients` is now a required third argument, same shape and validation as `addGift` (empty-set and tolerance checks, surfaced via `updateError`): 1) update the `gifts` row with `fields` (as today), 2) delete all existing `gift_recipients` rows for this `gift_id`, 3) resolve contexts and bulk-insert the new `gift_recipients` set (same as `addGift`'s steps 4–5, errors surfaced via `updateError`), 4) update this gift's entry in `rawGifts` (or remove it from `rawGifts` if this instance's own `recipientId` is no longer among `giftRecipients` — the household member removed themselves from a joint gift they were viewing).
>
> `deleteGift(id)` is unchanged — the `gift_recipients` rows for it cascade-delete via the FK.
>
> Run `npm run build`, then `npm run test`.

**What to build**:
- `src/composables/useGifts.js` (rewritten)

**Test first**:
- Rewrite `tests/composables/useGifts.test.js` against the new shape. Mock three tables as needed: `tracking_contexts` (context lookups, as today), `gifts` (insert/update/delete on the gift row itself), and the new `gift_recipients` (fetch, insert, delete).
- Assert for `fetchGifts()`: a gift with a single recipient (this instance's own) returns `recipients` with exactly one entry; a gift shared with a second recipient returns both entries in `recipients` with their respective allocations, while `allocation` at the top level reflects only *this* instance's own share; the existing Return-status split behavior (`gifts` vs `returnedGifts`) still works unchanged on top of the new shape; the year filter still excludes gifts from other years.
- Assert for `addGift`: passing an empty `giftRecipients` array sets `addError` and makes no network call (the mock's `from` should not be invoked, or should only be invoked for calls that did happen — assert call counts); passing allocations that don't sum to `fields.cost` sets `addError` without inserting anything; a successful two-recipient add inserts one `gifts` row, resolves two contexts, and bulk-inserts a `gift_recipients` array with two rows; a check-constraint error from the `gifts` insert (e.g. simulating negative cost) still surfaces via `addError` exactly like before.
- Assert for `updateGift`: a successful update deletes the old `gift_recipients` rows for that gift and inserts the new set; removing this instance's own recipient from `giftRecipients` removes the gift from this instance's `rawGifts`/`gifts`.
- Assert for `deleteGift`: unchanged behavior (still just `delete().eq('id', id)` on `gifts`).
- Run `npm run test`, confirm RED, implement, confirm GREEN.

**Validation**:
- [Automated]: `npm run build` and `npm run test` — all `useGifts` tests pass (rewritten) alongside `useRecipients`/`useTrackingContexts`/`giftAllocations` tests.
- [Manual]: none yet — no UI wired up until Step 4.

---

### Step 4 — Recipient picker, allocation inputs, and shared-gift indicator

> **Prompt**: Implement Step 4 of `_plans/gift-recipient-split.md`. Update `src/components/GiftsPanel.vue`, `src/components/GiftForm.vue`, and `src/components/GiftList.vue` to let a household member select multiple recipients for a gift and edit their cost allocations, using the Step 3 composable and Step 2 helpers. This is a UI-wiring step with the underlying logic already covered by Step 2/3 tests — validate manually. Run `npm run build`, then `npm run dev` and walk through the scenarios below against the real Supabase project.
>
> **`GiftsPanel.vue`**: call `useRecipients()` (already a singleton composable, cheap to call again) to get the full `recipients` list, and pass it down as a `recipients` prop to both the "Add a gift" `GiftForm` and (via `GiftList`) each inline-edit `GiftForm`. Update the calls to `addGift`/`updateGift` to also pass a `giftRecipients` argument (see below).
>
> **`GiftForm.vue`**: add a `recipients` prop (the full list, `[{ id, name }]`) and a `currentRecipientId` prop (the recipient whose page this form was opened from, used only to pre-select them by default when adding a new gift). Add local state: `selectedRecipientIds` (array, initialized to `[currentRecipientId]` for a new gift, or to `gift.recipients.map(r => r.id)` when editing an existing gift via the `gift` prop) and `allocations` (a map of `recipientId → string`, for input binding, mirroring the existing `cost` field's string-based binding). Render a checkbox per entry in `recipients`, bound to `selectedRecipientIds`; disable/block unchecking the last remaining checked recipient (per the spec's "a gift always retains at least one recipient" rule — e.g. show an inline message instead of allowing the count to reach zero). Whenever `selectedRecipientIds` changes, or the `cost` field changes, recompute `allocations` via `evenSplit(cost, selectedRecipientIds.length)` and overwrite every entry (per the spec's resolved "always reset to even split" answer) — use a `watch` on both. When `selectedRecipientIds.length > 1` and `cost` is not empty, render an editable number input per selected recipient (labelled with their name) for their individual allocation; hide these entirely when there's only one recipient or no cost. On submit, build `giftRecipients = selectedRecipientIds.map(id => ({ recipientId: id, allocation: cost === '' ? null : Number(allocations[id]) }))`, validate with `allocationsWithinTolerance` from `src/lib/giftAllocations.js` (reject with a local validation error, same pattern as the existing NaN-cost guard, if it fails) before calling the `addGift`/`updateGift` prop function (now passed `(payload, giftRecipients)` instead of just `(payload)`).
>
> **`GiftList.vue`**: for each gift with `recipients.length > 1`, render a small indicator next to its name naming the other recipients it's shared with (e.g. "Also for {names}") — wording and placement your call, just make it visually distinct from a single-recipient gift row. Pass the `recipients` prop and `currentRecipientId` (this list's own `recipientId`, needed by the inline-edit `GiftForm`) through to each inline `GiftForm` instance.
>
> Run `npm run build`, then `npm run dev` and walk through the scenarios below.

**What to build**:
- Modify `src/components/GiftsPanel.vue`
- Modify `src/components/GiftForm.vue`
- Modify `src/components/GiftList.vue`

**Validation**:
- [Automated]: `npm run build` succeeds; `npm run test` still passes (no test changes expected in this step — logic already covered by Steps 2–3).
- [Manual]: with `npm run dev`, signed in as your test user, with at least two recipients created:
  - Adding a gift and selecting two recipients with a cost shows an even default split, editable per recipient; saving shows the gift (with its own allocation and a shared-gift indicator) in both recipients' lists.
  - Manually adjusting one recipient's allocation to an uneven split (summing correctly) saves successfully.
  - Entering allocations that don't sum to the cost is rejected with a validation message before any save happens.
  - Selecting recipients with no cost entered saves successfully with no allocation shown.
  - Editing an existing single-recipient gift to add a second recipient re-splits evenly and the gift now also appears in the second recipient's list.
  - Editing an existing multi-recipient gift to remove one recipient re-splits the remainder evenly and the gift disappears from the removed recipient's list.
  - Attempting to uncheck the only remaining recipient on a gift is blocked.
  - **RLS check**: as a second test user with their own separate recipients, confirm they cannot select the first user's recipients when adding a gift (the checkbox list only ever shows their own `useRecipients()` results) and cannot see the first user's joint gifts.

---

### Step 5 — Record the behavior

> **Prompt**: Run `/feature update _features/gift-tracking.md` to fold the user-observable behavior from this increment into the existing capability doc — do **not** create a new `_features/` file (this is a `change-to gift-tracking`, not a new capability). Add new `Behaviors` scenarios (or a new `## Increments` line plus scenarios) for: selecting multiple recipients when adding a gift, editing a gift's recipients (add/remove), per-recipient allocation display and the shared-gift indicator, and the allocation-sum validation. Leave the rounding-tolerance and "at least one recipient" rules as edge cases, matching the existing doc's structure. Update the test coverage table using the actual test files from Steps 2–3 (`tests/lib/giftAllocations.test.js`, `tests/composables/useGifts.test.js`) and mark the purely visual scenarios (checkbox selection, allocation inputs appearing/disappearing, the shared-gift indicator) "Not covered," honestly, same as the original increment's convention. Add a revision note dated today. Commit the updated feature doc. Update `ROADMAP.md` if it references this work.

**Validation**: Every new/changed scenario in `_features/gift-tracking.md` matches observable behavior; the test coverage table has no unexpected gaps; the existing (pre-this-increment) scenarios and their coverage entries are left intact except where this increment genuinely changed their behavior (e.g. any scenario implying a gift has exactly one recipient).

---

## File Summary

| Action | File |
|--------|------|
| Create | `supabase/migrations/{timestamp}_gift_recipients_split.sql` |
| Create | `tests/lib/giftAllocations.test.js` |
| Create | `src/lib/giftAllocations.js` |
| Modify | `tests/composables/useGifts.test.js` |
| Modify | `src/composables/useGifts.js` |
| Modify | `src/components/GiftsPanel.vue` |
| Modify | `src/components/GiftForm.vue` |
| Modify | `src/components/GiftList.vue` |
| Update | `_features/gift-tracking.md` (fold observable behavior only; **no new file**) |
