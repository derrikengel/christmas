---
name: per-operation-error-split-copypaste
description: When a composable is refactored from one shared loading/error ref to per-operation refs (fetchError/addError/updateError/deleteError), check every branch actually sets the ref matching its own operation — copy/paste across the four near-identical try/catch blocks easily leaves one branch writing to the wrong ref.
metadata:
  type: project
---

Related: [[composable-singleton-state-bleed]] — this is the failure mode you get *while fixing* that class of bug.

Observed concretely in `src/composables/useGifts.js`: after splitting `loading`/`error` into `fetchLoading/fetchError`, `addLoading/addError`, `updateLoading/updateError`, `deleteLoading/deleteError`, the `deleteGift()` function's Supabase-error branch was left as `updateError.value = supabaseError.message` (should have been `deleteError.value`) — while the catch block a few lines below it correctly used `deleteError.value`. Net effect: a failed delete never surfaces its own error (`deleteError` stays null forever on that path) and instead corrupts an unrelated operation's error state (`updateError`), which is exactly the cross-contamination bug the refactor was meant to eliminate — e.g. deleting gift A while editing gift B would make the delete failure appear in gift B's edit form.

**Why:** four blocks with near-identical shape (try / if(supabaseError) set error+return / success path / catch / finally set loading=false) invite mechanical copy-paste, and a mismatched ref name is not a syntax error — it silently compiles and only manifests as UI state bleeding into the wrong component at runtime.

**How to apply:** whenever a diff introduces or touches per-operation loading/error refs, trace each function end-to-end and verify the ref name set in the `if (supabaseError)` branch matches the ref name set in the `catch` block and matches the function's own operation (add/update/delete/fetch) — not a neighboring one. Also check the ref is actually wired to a UI element (a loading flag exposed by a composable but never bound to a button's `:disabled` or a spinner in the consuming component is a dead/unused piece of state and should be flagged).
