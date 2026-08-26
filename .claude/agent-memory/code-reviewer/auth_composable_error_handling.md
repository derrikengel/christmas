---
name: auth-composable-error-handling
description: Common gap in Supabase auth composables — error field from getSession/signOut/etc. gets silently discarded
metadata:
  type: feedback
---

When reviewing a `useAuth.js`-style composable wrapping `supabase.auth.*` calls, specifically check these two spots even though they're easy to skim past because the calls "look like" simple side effects:

1. `supabase.auth.getSession()` at module/init scope — often written as `.then(({ data }) => ...)` with the `error` field left undestructured and no `.catch()`. This silently swallows session-lookup failures and risks an unhandled rejection.
2. `supabase.auth.signOut()` — often awaited with the returned `{ error }` discarded entirely, so a failed sign-out looks identical to a successful one from the caller's perspective.

**Why:** These aren't `supabase.from(...).select()` calls, so it's easy to mentally exempt them from the "always check `error`" rule this project applies to data queries — but `supabase.auth` methods return the same `{ data, error }` shape and deserve the same scrutiny.

**How to apply:** In any new/modified auth composable, explicitly check that `error` is captured and surfaced (assigned to a ref, thrown, or at minimum logged) for every `supabase.auth.*` call, not just the ones with obvious user-facing feedback (like `signInWithPassword`).

**Call-site corollary:** even when a composable's async function (e.g. `signOut`) is well-behaved, check components that invoke it directly from a template event (`@click="signOut"`) without `await`/`.catch`. If the composable function has any code path that can still throw/reject (not fully wrapped in try/catch internally), the fire-and-forget call site is where an unhandled rejection will actually surface. Flag this at the call site even if the composable itself is outside the diff being reviewed.
