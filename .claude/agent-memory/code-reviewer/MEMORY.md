# Code Reviewer Memory

- [Auth composable error handling](auth_composable_error_handling.md) — supabase.auth calls (getSession/signOut) commonly drop the `error` field; check for it specifically in auth composables.
- [RLS single-owner gap](rls_single_owner_gap.md) — first schema (recipients/tracking_contexts/gifts) has no collaborator support despite "owning group" comment; verify future sharing migrations actually update RLS on all three tables.
- [Composable singleton state bleed](composable_singleton_state_bleed.md) — useRecipients.js shares one loading/error ref across all callers; check for cross-component UI contamination when multiple consumers mount together.
- [Per-operation error split copy-paste](per_operation_error_split_copypaste.md) — when splitting shared error refs into per-op ones, trace each function's if(error)/catch branches for mismatched ref names, and confirm each loading flag is actually wired to UI.
- [Multi-table write partial failure](multitable_write_partial_failure.md) — sequential insert/delete-then-insert across two tables (no transaction) can orphan or unlink rows on partial failure; flag as HIGH, suggest RPC.
- [Singleton composable implicit fetch dependency](singleton_composable_implicit_fetch_dependency.md) — a component reading a singleton composable's data without calling its own fetch relies on mount order of an unrelated component; flag as MEDIUM if not enforced.
- [Discardable dialog duplication](discardable_dialog_duplication.md) — guarded computed v-model:open + discard-confirm AlertDialog pattern (GiftList's editDialogOpen) gets hand-copied instead of extracted into a composable; watch for repeat copies.
