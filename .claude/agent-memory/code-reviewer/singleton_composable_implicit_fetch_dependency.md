---
name: singleton-composable-implicit-fetch-dependency
description: New consumers of module-singleton composables (e.g. useRecipients) that only read shared state without calling its fetch function rely on another already-mounted component having fetched first
metadata:
  type: project
---

`useRecipients.js` uses module-scope singleton refs (see [[composable-singleton-state-bleed]]). Building on that pattern, `GiftsPanel.vue` calls `useRecipients()` and reads `recipients` directly but never calls `fetchRecipients()` itself. This "works" only because `App.vue` always mounts `RecipientList.vue` (which does call `fetchRecipients()` on mount) before `GiftsPanel.vue` can ever be shown (a recipient must be selected from the list first) — so the shared `recipients` ref is already populated by mount-order coincidence, not an explicit dependency.

**Why:** singleton composables make it easy to add a new consumer that silently depends on some other, unrelated component having already populated the shared state. There's no compile-time or runtime signal when that assumption breaks (e.g. a future direct-link/route to `GiftsPanel.vue`, or reordering components in `App.vue`) — the symptom is just an empty list with no error, which is easy to miss in review and in manual testing since the happy path always works.

**How to apply:** when reviewing a new component that consumes a singleton composable's data ref without calling its own fetch (or a guard/`onMounted` fetch-if-empty check), check whether every real navigation path to that component is guaranteed to pass through a component that already fetches the data. If it's only true by current mount order/props flow (not enforced), flag as MEDIUM — recommend either the new consumer calls fetch itself (idempotent no-op if already loaded) or a comment documenting the load-order dependency explicitly.
