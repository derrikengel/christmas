---
name: discardable-dialog-duplication
description: Guarded computed v-model:open + discard-confirmation AlertDialog pattern gets hand-copied between components instead of extracted into a composable
metadata:
  type: project
---

`GiftList.vue`'s `editDialogOpen` pattern — a computed get/set wrapping `v-model:open` that intercepts a close attempt, checks a form's `isDirty()`, and opens a discard-confirmation `AlertDialog` instead of closing immediately — has been copy-pasted verbatim into `App.vue` (`addGiftOpen`) rather than extracted into a shared composable. The `App.vue` diff even comments "Same pattern as GiftList's editDialogOpen," acknowledging the duplication at the time.

**Why:** flagged in review (2026-08-30) as MEDIUM duplication; the same shape (open/openState/discardConfirmOpen + confirm-discard handler) will likely be needed again for future dirty-checked dialogs (e.g. edit-recipient), and hand-copying it a third time risks the two call sites silently drifting.

**How to apply:** when reviewing new dialogs with unsaved-changes guards in this codebase, check whether a `useDiscardableDialog`-style composable has been extracted yet. If not, keep flagging new copies as duplication and suggest extracting `useDiscardableDialog(isDirty: () => boolean)` returning `{ open, discardConfirmOpen, confirmDiscard }`. Also note the related boilerplate-AlertDialog-markup duplication (title/description/footer repeated per confirm dialog) as a lower-priority companion refactor (a `ConfirmDialog.vue` wrapper) once a third/fourth instance appears.
