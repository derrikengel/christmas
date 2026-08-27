# Perf Reviewer Memory

- [useAuth singleton pattern](composables_useauth.md) — module-level refs shared across all callers, avoids duplicate listeners
- [Data-access composable pattern](composables_data_access_pattern.md) — check useIdeas/useBudgets for year filter + cached contextId, per useGifts.js precedent
- [RLS join-table patterns](rls_join_table_patterns.md) — double-EXISTS RLS on PK lookups is cheap at this scale; watch for cascade-delete orphan rows on join-table refactors
