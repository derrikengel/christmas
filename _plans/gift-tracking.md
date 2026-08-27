# Plan: Gift Tracking

**Spec**: `_specs/gift-tracking.md`
**Branch**: `claude/feature/gift-tracking` (created by `/spec`)
**Work type**: new-capability

## Context

The foundational capability: a household member adds a Recipient, then tracks Gifts being purchased for them (name, cost, retailer, status, and status-dependent fields), single-user only — no sharing, Ideas, Wishlist, or Budget yet. This is the first feature to touch real Supabase schema; nothing exists in `supabase/migrations/` yet. It builds on Auth (`src/composables/useAuth.js`, already shipped) for the signed-in user RLS keys off of. Touches three data-model entities from `CLAUDE.md`: Recipient, Tracking Context, and Gift.

---

## Key Decisions

- **Tracking Context stays internal**: per `CLAUDE.md`'s convention, `tracking_contexts` is a real table and a real composable (`useTrackingContexts.js`), but no UI component or user-facing copy ever names it. Components only ever talk about "a recipient" and "their gifts."
- **Tracking context auto-created via DB trigger, not composable orchestration**: creating a Recipient must always come with the owner's tracking context for them (per the spec: "Creating a Recipient gives the user their own private space to track gifts for that recipient"). Doing this as two sequential client-side inserts risks a partial failure (recipient created, context missing). A Postgres trigger (`AFTER INSERT ON recipients`) creates the matching `tracking_contexts` row atomically as part of the same transaction as the insert — `useRecipients.js`'s `createRecipient` only ever inserts into `recipients`.
- **One tracking context per (recipient, owner) in this slice**: enforced by a `unique (recipient_id, owner_id)` constraint. When Groups/collaborators land later, this becomes `unique (recipient_id, group_id)` — a future migration, not a concern now.
- **Explicit `GRANT`s are required**: this Supabase project was created with "Automatically expose new tables" turned off (deliberately, to force every table through an explicit access decision) and "Enable automatic RLS" turned on. That means new tables get RLS enabled automatically, but the `authenticated` Postgres role does **not** automatically get table-level privileges — without an explicit `grant ... to authenticated`, every query fails with a permission error at the Postgres level regardless of RLS policies. Every table in this migration needs an explicit grant to `authenticated` only (never `anon` — nothing in this slice is public).
- **RLS policy shape**: `recipients` and `tracking_contexts` are straightforward `owner_id = auth.uid()`. `gifts` has no `owner_id` column of its own (it belongs to a tracking context, not directly to a user) — its policy uses an `EXISTS` subquery against `tracking_contexts.owner_id`. An index on `gifts.tracking_context_id` keeps that subquery cheap.
- **Cost validation lives in the database**, not just the client: a `CHECK (cost IS NULL OR cost >= 0)` constraint on `gifts.cost` is the real boundary. The form still sets `min="0"` on the number input for immediate UX feedback, but a bypassed/buggy client must not be able to save a negative cost — the composable surfaces the Postgres constraint error if one slips through.
- **Return-status separation is a client-side filter, not two tables**: `useGifts(recipientId)` fetches all gifts for the recipient's tracking context once and exposes two computed refs — `gifts` (status != 'Return') and `returnedGifts` (status == 'Return') — rather than two separate queries. Gift volume per recipient is small; this isn't a pagination-scale concern.
- **No router**: navigating from the recipients list to a specific recipient's gifts is local component state (`selectedRecipientId` in `App.vue`), the same pattern Auth's plan used for the sign-in gate. Introduce `vue-router` when a real need for URL-addressable routes appears (e.g. shareable wishlist links).
- **Composable test-mocking pattern**: tests mock `src/lib/supabase.js`'s exported `supabase` object with a chainable fake query builder whose methods (`select`, `insert`, `update`, `delete`, `eq`, `order`, etc.) each return the builder itself, and which is directly `await`-able (implements `.then()`) so a test can do `const { data, error } = await supabase.from('gifts').select('*').eq(...)` against the mock exactly like the real client. Reuse this shape across all composable tests in this plan rather than inventing a new mocking style per file.

---

## Steps

Each step is designed to be completed independently in its own context window.
The step heading contains a ready-to-use prompt you can paste into a new chat.

---

### Step 1 — Schema migration: recipients, tracking_contexts, gifts

> **Prompt**: Implement Step 1 of `_plans/gift-tracking.md`. Create a new migration file `supabase/migrations/{timestamp}_recipients_gifts_schema.sql` (generate the real timestamp with `date +%Y%m%d%H%M%S` — Supabase's convention). It creates three tables (`recipients`, `tracking_contexts`, `gifts`), a trigger that auto-creates a recipient's tracking context, RLS policies restricting everything to the owning user, and explicit `GRANT`s to the `authenticated` role (required because this project has "Automatically expose new tables" disabled — see Key Decisions). Apply the migration via the Supabase SQL editor (paste the file's contents and run it) since no Supabase CLI/local dev setup exists yet in this project. After applying, verify in the Supabase dashboard: all three tables exist under **Table Editor**, each shows RLS enabled, and **Database → Roles/Policies** shows the four policies plus the trigger under **Database → Triggers**.

**What to build**: `supabase/migrations/{timestamp}_recipients_gifts_schema.sql`:

```sql
-- Recipients: identity of who gifts are being tracked for
create table public.recipients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) default auth.uid(),
  name text not null,
  created_at timestamptz not null default now()
);

alter table public.recipients enable row level security;

create policy "Owners manage their own recipients"
  on public.recipients
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

grant select, insert, update, delete on public.recipients to authenticated;

-- Tracking contexts: a (recipient, owning group) pair.
-- Schema/architecture vocabulary only — never exposed in UI copy or component names visible to a user (see CLAUDE.md).
create table public.tracking_contexts (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.recipients(id) on delete cascade,
  owner_id uuid not null references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  unique (recipient_id, owner_id)
);

alter table public.tracking_contexts enable row level security;

create policy "Owners manage their own tracking contexts"
  on public.tracking_contexts
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

grant select, insert, update, delete on public.tracking_contexts to authenticated;

-- Auto-create the owner's tracking context whenever they add a recipient,
-- atomically as part of the same insert (see Key Decisions).
create function public.create_tracking_context_for_recipient()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.tracking_contexts (recipient_id, owner_id)
  values (new.id, new.owner_id);
  return new;
end;
$$;

create trigger recipients_create_tracking_context
  after insert on public.recipients
  for each row
  execute function public.create_tracking_context_for_recipient();

-- Gifts: a tracked purchase within a tracking context
create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  tracking_context_id uuid not null references public.tracking_contexts(id) on delete cascade,
  name text not null,
  cost numeric(10,2) check (cost is null or cost >= 0),
  store text,
  product_link text,
  status text not null default 'Purchased'
    check (status in ('Purchased','Shipped','Ready for pickup','Received','Wrapped','Return')),
  shipment_tracking_link text,
  storage_location text,
  year integer not null default extract(year from now())::int,
  created_at timestamptz not null default now()
);

alter table public.gifts enable row level security;

create policy "Owners manage gifts in their own tracking contexts"
  on public.gifts
  for all
  using (
    exists (
      select 1 from public.tracking_contexts tc
      where tc.id = gifts.tracking_context_id
        and tc.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.tracking_contexts tc
      where tc.id = gifts.tracking_context_id
        and tc.owner_id = auth.uid()
    )
  );

create index gifts_tracking_context_id_idx on public.gifts (tracking_context_id);

grant select, insert, update, delete on public.gifts to authenticated;
```

**Validation**:
- [Automated]: n/a — schema-only step, nothing to unit test in isolation.
- [Manual]: In the Supabase dashboard — **Table Editor** shows `recipients`, `tracking_contexts`, `gifts` with the RLS badge enabled on each. In the **SQL Editor**, while authenticated as your test user (or via `Table Editor`'s insert UI), insert a row into `recipients` and confirm a matching row appears in `tracking_contexts` automatically. Confirm inserting a `gifts` row with `cost = -5` is rejected by the check constraint.

---

### Step 2 — Recipients composable with tests

> **Prompt**: Implement Step 2 of `_plans/gift-tracking.md`. Create `src/composables/useRecipients.js`: a composable exposing reactive `recipients` (array), `loading`, `error`, and functions `fetchRecipients()` and `createRecipient(name)`. `fetchRecipients` queries `supabase.from('recipients').select('*').order('created_at')` (RLS already scopes results to the current user — no explicit `owner_id` filter needed in the query) and populates `recipients`. `createRecipient(name)` inserts `{ name }` into `recipients` (RLS's `with check` fills `owner_id` via the column default `auth.uid()`, so don't pass `owner_id` explicitly from the client) and, on success, adds the returned row to `recipients` and returns it; on failure, sets `error` and returns `null`. Follow the same test-mocking pattern established in `tests/composables/useAuth.test.js`, extended for a chainable query builder mock per this plan's Key Decisions. Write the test first, confirm RED, implement, confirm GREEN. Run `npm run build` and `npm run test` after.

**What to build**:
- `src/composables/useRecipients.js`

**Test first**:
- Write `tests/composables/useRecipients.test.js`, mocking `src/lib/supabase.js`'s `supabase.from(...)` with a chainable, awaitable fake builder (per Key Decisions).
- Assert: `fetchRecipients()` populates `recipients` from the mocked query result; a failed fetch sets `error` and leaves `recipients` empty; `createRecipient(name)` inserts with just `{ name }` (assert the mock's `insert` was called with exactly that, confirming `owner_id` isn't being sent from the client), appends the returned row to `recipients` on success, and sets `error` without throwing on failure.
- Run `npm run test`, confirm RED (module doesn't exist yet), implement, confirm GREEN.

**Validation**:
- [Automated]: `npm run build` and `npm run test` — all new `useRecipients` tests pass alongside the existing `useAuth` tests.
- [Manual]: none yet — no UI wired up until Step 4.

---

### Step 3 — Tracking-context lookup and gifts composable with tests

> **Prompt**: Implement Step 3 of `_plans/gift-tracking.md`. Create `src/composables/useTrackingContexts.js`: exposes a single function `getContextIdForRecipient(recipientId)` that queries `supabase.from('tracking_contexts').select('id').eq('recipient_id', recipientId).single()` and returns the `id` (or throws/returns null with the Supabase error surfaced — decide one consistent shape and use it, since `useGifts.js` depends on it). This composable is internal plumbing only — nothing in `src/components/` should import it directly; only `useGifts.js` (and future Idea/Budget composables) should. Then create `src/composables/useGifts.js`: given a `recipientId`, exposes reactive `gifts` (computed: all gifts for that recipient's tracking context where `status !== 'Return'`), `returnedGifts` (computed: `status === 'Return'`), `loading`, `error`, and functions `fetchGifts()`, `addGift(fields)`, `updateGift(id, fields)`, `deleteGift(id)`. `fetchGifts` first resolves the tracking context id via `useTrackingContexts`, then queries all gifts for it and stores the raw list; `gifts`/`returnedGifts` are computed filters over that raw list (per Key Decisions — one fetch, two views). `addGift`/`updateGift` surface the database's negative-cost check-constraint error via `error` if one is returned rather than crashing. Write tests first per below, confirm RED, implement, confirm GREEN. Run `npm run build` and `npm run test` after.

**What to build**:
- `src/composables/useTrackingContexts.js`
- `src/composables/useGifts.js`

**Test first**:
- Write `tests/composables/useTrackingContexts.test.js`: mock the chainable builder, assert `getContextIdForRecipient` returns the id from a successful query and surfaces the error shape (don't throw an uncaught exception) on failure.
- Write `tests/composables/useGifts.test.js`: mock both `tracking_contexts` and `gifts` table calls. Assert: `fetchGifts()` splits a mixed-status result correctly into `gifts` (excluding `Return`) and `returnedGifts` (only `Return`); `addGift` surfaces a check-constraint error message via `error` when the mock returns one (e.g. simulating a negative-cost rejection) without throwing; `updateGift` and `deleteGift` call the correct `eq('id', ...)`-scoped mutation.
- Run `npm run test`, confirm RED, implement, confirm GREEN.

**Validation**:
- [Automated]: `npm run build` and `npm run test` — all tests pass (composables from Steps 1–3 combined).
- [Manual]: none yet — no UI wired up until Step 5.

---

### Step 4 — Recipients UI

> **Prompt**: Implement Step 4 of `_plans/gift-tracking.md`. Create `src/components/RecipientList.vue`: renders `useRecipients().recipients` as a list (name only for now), calls `fetchRecipients()` on mount, and emits a `select` event with the recipient's id when clicked. Create `src/components/RecipientForm.vue`: a small form (just a name input + submit) that calls `createRecipient(name)` on submit and clears the input on success; show `error` if present. Update `src/App.vue`'s signed-in branch to render both components instead of the current placeholder text, with a `selectedRecipientId` ref (not yet used for navigation — that's Step 5). This is a pure UI step with logic already covered by Step 2's tests — validate manually. Run `npm run build`, then `npm run dev` and walk through the scenarios below.

**What to build**:
- `src/components/RecipientList.vue`
- `src/components/RecipientForm.vue`
- Modify `src/App.vue`

**Validation**:
- [Automated]: `npm run build` succeeds.
- [Manual]: with `npm run dev` against the real Supabase project, signed in as your test user:
  - Creating a recipient via the form makes them appear in the list without a page reload.
  - Creating a second recipient with the same name as an existing one succeeds (no uniqueness error).
  - Reloading the page still shows the recipients you created (confirms RLS `select` + the fetch-on-mount work).
  - **RLS check**: sign in as a second Supabase Auth user (create one via the dashboard if you don't have one) and confirm they see zero recipients — not the first user's list.

---

### Step 5 — Gifts UI

> **Prompt**: Implement Step 5 of `_plans/gift-tracking.md`. **Architecture correction from the original plan draft**: `useGifts(recipientId)` is NOT a singleton like `useRecipients` — every call creates fresh, independent state (per Step 3's Key Decisions: "each recipient's gift list needs independent state"). If `GiftList.vue` and `GiftForm.vue` each independently called `useGifts(recipientId)`, they'd get two disconnected instances — adding a gift via the form would never appear in the list. So: create a new wrapper component `src/components/GiftsPanel.vue` that owns the single `useGifts(recipientId)` call for a given recipient and passes its pieces down as props/emits to purely-presentational `GiftList.vue` and `GiftForm.vue` (neither of which should import or call `useGifts` themselves). `GiftsPanel.vue` takes a `recipientId` prop, calls `fetchGifts()` on mount, renders a heading with the recipient's name (fetch it from `useRecipients().recipients` by id, or accept a `recipientName` prop from `App.vue` — either is fine), a "back to recipients" button, `GiftList` (passing `gifts`, `returnedGifts`, `loading`, `error`, and `updateGift`/`deleteGift` as props), and `GiftForm` (passing `addGift`, `updateGift`, `loading`, `error` as props). `GiftList.vue`: renders `gifts` (name, cost, store, status) with edit/delete actions per row — clicking edit shows an inline `GiftForm` pre-filled with that row's `gift` prop (calling the passed-down `updateGift`); plus a separate section for `returnedGifts`. `GiftForm.vue`: fields for name (required), cost (`type="number"` `min="0"` `step="0.01"`), store, product link, and a status `<select>` with the six statuses; accepts an optional `gift` prop (when present, pre-fill and call the `updateGift` prop instead of `addGift`) and `addGift`/`updateGift`/`loading`/`error` as props, not composable calls. When status is "Shipped", conditionally show a shipment-tracking-link input; when "Received", conditionally show a storage-location input; these fields' values are preserved in the form's local state even when hidden (don't clear them on a status change away from Shipped/Received — matches the spec's edge case). Wire into `src/App.vue`: when `selectedRecipientId` is set (from Step 4's `RecipientList` `select` event), render `<GiftsPanel :key="selectedRecipientId" :recipient-id="selectedRecipientId" ... />` instead of the recipients section — the `:key` is essential, forcing Vue to fully remount `GiftsPanel` (and its `useGifts` call) whenever the selected recipient changes, so its internally-cached tracking-context id (see Step 3) is never stale. This is a pure UI step with logic already covered by Step 3's tests — validate manually. Run `npm run build`, then `npm run dev` and walk through the scenarios below.
>
> **Accessibility note carried over from Step 4's code review**: Step 4 left `RecipientList`'s `select` event wired to `selectedRecipientId` with no perceivable outcome yet (a click did nothing visible). This step is where that debt gets paid off — the transition from the recipients list to a recipient's gift view must give real, perceivable feedback: move focus to `GiftsPanel`'s heading on mount (same `tabindex="-1"` + `.focus()` pattern `App.vue` already uses for sign-in), and the "back to recipients" action must move focus back to the recipients heading in reverse. Don't ship this step with a selection interaction that still produces no visible/announced change.

**What to build**:
- `src/components/GiftsPanel.vue` (new — owns the single `useGifts(recipientId)` call; not in the original plan draft, added to avoid a two-disconnected-instances bug, see prompt above)
- `src/components/GiftList.vue` (presentational — receives gifts/handlers as props, does not call `useGifts`)
- `src/components/GiftForm.vue` (presentational — receives handlers as props, does not call `useGifts`)
- Modify `src/App.vue`

**Validation**:
- [Automated]: `npm run build` succeeds.
- [Manual]: with `npm run dev`, signed in as your test user, for a recipient you created in Step 4:
  - Adding a gift with just a name succeeds and shows no cost.
  - Adding a gift with full details (name, cost, store, product link) shows all of it in the list.
  - Entering a negative cost is rejected (either blocked client-side by `min="0"`, or — to actually prove the DB constraint works — temporarily remove `min="0"` in devtools and submit; confirm the composable's `error` surfaces rather than silently failing or crashing).
  - Setting a gift's status to Shipped reveals the tracking-link field; setting it to Received reveals the storage-location field; switching back and forth doesn't lose previously entered values in either field.
  - Setting a gift's status to Return removes it from the main list and shows it in the returns section.
  - Editing a gift's cost updates it in the list. Deleting a gift removes it from the list.
  - **RLS check**: as the second test user from Step 4, confirm they cannot see or query the first user's gifts (they have no recipients to select in the first place, so this should already be structurally impossible — confirm it stays that way).

---

### Step 6 — Record the behavior

> **Prompt**: Run `/feature update _features/gift-tracking.md` to verify the living behavioral spec reflects the actual implementation. Review each scenario against the code and the manual testing from Steps 4–5. Fill in the test coverage table — the composable-level scenarios (recipient creation, gift CRUD, cost validation, Return separation) map to `tests/composables/useRecipients.test.js`, `tests/composables/useTrackingContexts.test.js`, and `tests/composables/useGifts.test.js`; the purely visual scenarios (seeing a recipient/gift appear in a list, conditional field visibility) have no automated test yet — mark them "Not covered" honestly. Remove the "Draft" banner. Add a revision note dated today. Commit the verified feature doc. Update `ROADMAP.md`: move Gift Tracking from "Now" to "Shipped".

**Validation**: Every scenario in `_features/gift-tracking.md` matches observable behavior; the test coverage table has no unexpected gaps; `ROADMAP.md` no longer lists Gift Tracking under "Now".

---

## File Summary

| Action | File |
|--------|------|
| Create | `supabase/migrations/{timestamp}_recipients_gifts_schema.sql` |
| Create | `tests/composables/useRecipients.test.js` |
| Create | `src/composables/useRecipients.js` |
| Create | `tests/composables/useTrackingContexts.test.js` |
| Create | `src/composables/useTrackingContexts.js` |
| Create | `tests/composables/useGifts.test.js` |
| Create | `src/composables/useGifts.js` |
| Create | `src/components/RecipientList.vue` |
| Create | `src/components/RecipientForm.vue` |
| Create | `src/components/GiftList.vue` |
| Create | `src/components/GiftForm.vue` |
| Modify | `src/App.vue` |
| Update | `_features/gift-tracking.md` |
| Update | `ROADMAP.md` |
