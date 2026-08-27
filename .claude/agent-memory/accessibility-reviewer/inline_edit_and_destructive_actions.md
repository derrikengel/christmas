---
name: inline-edit-and-destructive-actions
description: Recurring accessibility gaps around inline edit-in-place toggles and irreversible delete actions in list components (first seen in GiftList.vue/GiftForm.vue)
metadata:
  type: project
---

Seen in `src/components/GiftList.vue` + `src/components/GiftForm.vue` (Gifts
feature, 2026-08). Two patterns worth checking whenever a list component adds
inline edit-in-place or delete actions:

1. **Inline edit toggle (`v-if="editingId === item.id"` swapping a row's
   display markup for a form) needs the same focus management as a
   modal/dialog**: move focus into the form's first field when editing
   starts, and return focus to the row's "Edit" button when editing ends
   (cancel or successful save). A plain `ref` toggle with no `nextTick()` +
   `.focus()` on either transition is a recurring miss — established pattern
   elsewhere in the app (see `[[auth-view-swap-patterns]]`) is `tabindex="-1"`
   + `ref` + `await nextTick(); el.focus()`, which should be reused here too.

2. **Destructive delete buttons with no confirmation step and no focus
   fallback.** A `@click="handleDelete(gift.id)"` that fires the deletion
   directly, with no `confirm()`/dialog, is a WCAG 3.3.4 (Error Prevention —
   Legal/Financial/Data, AA) concern for irreversible data loss. Compounding
   issue: when the button the user had focus on is removed from the DOM
   after deletion succeeds, focus silently falls back to `<body>` — nothing
   moves it to a sensible place (e.g. the list container, a status message,
   or the next/previous item). Flag both halves together when found.

**Also seen**: binding a single generic form-level `error` string to
`aria-invalid`/`aria-describedby` on only *one specific field* (typically the
first/name field) regardless of what the error actually refers to
(`GiftForm.vue`, `gift-name-*` input tied to `gift-form-error-*` even for
unrelated/server-level errors). This misattributes the error to a field that
may not be the actual problem. Prefer a form-level `role="alert"` region not
tied to a specific field's `aria-describedby`, or per-field validation errors
tied to the specific offending field.

**How to apply**: When reviewing new list components with edit/delete
actions, or new forms with a single shared `error` prop, check for these
three things specifically.
