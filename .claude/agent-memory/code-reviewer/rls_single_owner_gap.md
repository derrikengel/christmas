---
name: rls-single-owner-gap
description: First Supabase schema migration modeled tracking_contexts as single-owner only, despite comments/CLAUDE.md describing an "owning group" with collaborators
metadata:
  type: project
---

The first schema migration (`supabase/migrations/20260827104052_recipients_gifts_schema.sql`) implements `recipients`, `tracking_contexts`, and `gifts` with RLS policies gated purely on `owner_id = auth.uid()`. There is no collaborators table and no policy path for shared access, even though:
- CLAUDE.md's Data Model section defines Tracking Context as a **(Recipient, owning group)** pair, where a group can be a *set* of collaborating users, and says "the owner decides who else can see it."
- The migration's own comment on `tracking_contexts` says "a (recipient, owning group) pair" — the code doesn't match its own comment.

**Why this matters for future reviews:** when reviewing later migrations that add collaborator/sharing support, check whether they retrofit RLS policies onto `recipients`, `tracking_contexts`, and `gifts` (all three need updated policies, not just a new collaborators table) — a collaborators join table alone doesn't grant access unless the existing `for all using (owner_id = auth.uid())` policies are also expanded (e.g. `owner_id = auth.uid() OR exists (select 1 from collaborators ...)`).

**How to apply:** When reviewing any diff that touches these three tables or adds a collaborators/sharing table, verify the RLS policies were actually updated to include the new sharing path — don't assume a new join table alone implements access control.
