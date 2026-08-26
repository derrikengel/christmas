---
name: auth-view-swap-patterns
description: Recurring accessibility gaps in this project's no-router SPA when top-level views are swapped via v-if (e.g. SignInForm vs signed-in main), and around Supabase-driven async status/error states
metadata:
  type: project
---

This app has no router (per CLAUDE.md, none is planned preemptively). Top-level
view switches (e.g. `src/App.vue` toggling between `<SignInForm>` and the
signed-in `<main>` based on `user` from `useAuth()`) are done with plain
`v-if`/`v-else` on sibling root elements, not route transitions.

Two gaps observed on first pass (2026-08, `claude/feature/auth` branch,
`src/App.vue` + `src/components/SignInForm.vue`) that are likely to recur
whenever a new top-level `v-if` swap or async Supabase call is added:

1. **No focus management on full-view swaps.** When one root element is
   unmounted and replaced by another (sign-in form <-> signed-in dashboard),
   nothing moves focus to the new view or back to a sensible anchor. Treat
   any `v-if`/`v-else` swap of an entire top-level view the same way you'd
   treat a route change or modal open/close — focus should move to the new
   view's heading (or first field) and, on the reverse transition, focus
   should return somewhere sensible (e.g. sign-out returning focus to the
   email input).

2. **No live-region/status announcements for async Supabase state.** Errors
   from `useAuth()` (`signIn`, `signOut`, etc.) are rendered with plain
   `v-if="error"` and no `role="alert"`/`aria-live`. Loading state is
   communicated only via button text change (`{{ loading ? '...' : '...' }}`),
   which isn't broadcast to users not focused on that element. Any future
   composable that surfaces `loading`/`error` state to a template should be
   checked for this same gap — it's a structural pattern in how `useAuth.js`
   (and likely future composables like `useGifts.js`) expose async state.

**How to apply**: When reviewing future diffs that touch `App.vue`'s
top-level `v-if` structure, or introduce new composables with `loading`/
`error` refs surfaced in templates, check specifically for (1) focus
movement on mount/unmount of the swapped view, and (2) `role="alert"`/
`role="status"`/`aria-live` on the elements bound to `error`/`loading`.
