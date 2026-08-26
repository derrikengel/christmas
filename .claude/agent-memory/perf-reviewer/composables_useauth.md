---
name: composables-useauth
description: src/composables/useAuth.js uses module-level (not function-scoped) refs and registers supabase.auth.onAuthStateChange once at module load
metadata:
  type: project
---

`src/composables/useAuth.js` declares `user`, `loading`, `error` as refs at module scope (outside the `useAuth()` function), and calls `supabase.auth.getSession()` / `supabase.auth.onAuthStateChange(...)` at module top-level, not inside `useAuth()`.

**Why it matters for perf review:** this means every component that calls `useAuth()` (e.g. `App.vue`, `SignInForm.vue`) shares the same reactive state and does NOT register a duplicate `onAuthStateChange` listener per call/mount. This is the correct pattern — do not flag multiple `useAuth()` call sites as duplicate-listener/resource-leak issues.

**How to apply:** if useAuth.js changes in a future diff to move state/listener registration inside the `useAuth()` function body, that would be a regression (one listener per call site, no unsubscribe) — flag it then. Also note the `onAuthStateChange` subscription is never unsubscribed, but since it's a permanent app-lifetime singleton (not tied to a component's mount/unmount), that's acceptable for this SPA's root-level auth state, not a leak.
