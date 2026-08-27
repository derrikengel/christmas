-- Follow-up to 20260827104052_recipients_gifts_schema.sql, from code review:
-- index the RLS filter columns, and lock down the trigger function's execute grant.

create index recipients_owner_id_idx on public.recipients (owner_id);
create index tracking_contexts_owner_id_idx on public.tracking_contexts (owner_id);

-- create_tracking_context_for_recipient() is SECURITY DEFINER and only meant to run via the
-- recipients_create_tracking_context trigger; it relies on `new` from the trigger context and
-- isn't meant to be called directly, so remove the default PUBLIC execute grant.
revoke execute on function public.create_tracking_context_for_recipient() from public;
