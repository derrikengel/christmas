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
-- This increment implements single-owner only (owner_id, no collaborators table yet) — group/collaborator
-- sharing is a deliberately deferred future increment (see ROADMAP.md's "Multi-user sharing" item), not a gap.
--
-- NOTE: recipient_id cascades on delete, which will destroy this recipient's gift/budget history if a
-- Recipient row is ever deleted. There is no delete UI for Recipients in this increment (ROADMAP.md's
-- Parking Lot). When that's designed, prefer an archive/soft-delete over a hard delete, and/or only allow
-- a hard delete when no gifts are attached — see ROADMAP.md for the full note.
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
