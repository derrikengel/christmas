---
name: composable-singleton-state-bleed
description: useRecipients.js (and likely future list/create composables in this codebase) define loading/error/data refs at module scope, so every component calling the composable shares one loading/error flag
metadata:
  type: project
---

`useRecipients.js` (src/composables/useRecipients.js) declares `recipients`, `loading`, and `error` as module-level `ref`s outside the exported `useRecipients()` function — a singleton pattern, not a fresh-state-per-call composable. This is convenient for keeping the recipients list in sync across components (e.g. a created recipient automatically appears in a list rendered elsewhere), but it means unrelated UI actions share one `loading`/`error` flag.

Observed concretely: `RecipientList.vue` (fetch on mount) and `RecipientForm.vue` (create on submit) both mounted simultaneously in `App.vue` read the *same* `loading`/`error` refs from `useRecipients()`. Triggering one action flips loading/error state that the other component's template also reads, causing cross-contamination (e.g. the form's submit button shows "Adding…" while the list is merely doing its initial fetch, or an error from one operation renders next to the other's UI).

**Why:** the shared `recipients` array is what makes creation reflect immediately in lists — that part is a deliberate, useful tradeoff. But `loading`/`error` being global too is very likely unintentional and will keep recurring as more composables follow this pattern (Gifts, Ideas, Budgets, Wishlists) and more list+form component pairs get built.

**How to apply:** when reviewing any composable with module-scope `loading`/`error` refs, check whether multiple independent operations (fetch vs create vs update vs delete) share the same flag, and whether more than one component consuming the composable is mounted at once. If so, flag it — recommend either per-operation loading/error state (e.g. `listLoading`/`createLoading`) or scoping loading/error to the specific async function's local state instead of a single shared ref. Do not flag this for composables where only one caller is ever mounted at a time.
