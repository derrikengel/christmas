# Code Reviewer Memory

- [Auth composable error handling](auth_composable_error_handling.md) — supabase.auth calls (getSession/signOut) commonly drop the `error` field; check for it specifically in auth composables.
- [RLS single-owner gap](rls_single_owner_gap.md) — first schema (recipients/tracking_contexts/gifts) has no collaborator support despite "owning group" comment; verify future sharing migrations actually update RLS on all three tables.
- [Composable singleton state bleed](composable_singleton_state_bleed.md) — useRecipients.js shares one loading/error ref across all callers; check for cross-component UI contamination when multiple consumers mount together.
