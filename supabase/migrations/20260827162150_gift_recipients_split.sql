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
