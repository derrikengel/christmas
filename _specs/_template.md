# Spec for <feature-name>

> This spec captures initial requirements and design rationale. For **current system behavior**, see `_features/<feature-name>.md`.

branch: claude/feature/<feature-name>
figma_component (if used): <figma-component>

**Work type**: <new-capability | change-to <existing-slug> | fix-infra>
<!--
  Decides which durable artifact this work earns (see "Work types" in CLAUDE.md):
  - new-capability        → a new _features/<area>.md is created (named by capability, not by work)
  - change-to <slug>      → no new file; observable behavior folds into _features/<slug>.md
  - fix-infra             → no feature doc; durable record is a runbook under docs/ and/or CLAUDE.md
  The tell: transition-style ACs ("goes from… to…", "leaves no trace") are NOT new-capability.
-->

## Summary
...

## Functional Requirements
- ...

## Figma Design Reference (only if referenced)
- File: ...
- Component name: ...
- Key visual constraints ...

## Possible Edge Cases
- ...

## Acceptance Criteria
- ...

## Scenarios (Draft)

Draft BDD scenarios derived from acceptance criteria using Example Mapping. Each Rule maps to an acceptance criterion; scenarios use concrete examples. These will be verified and refined after implementation. See `_features/<feature-name>.md` for the verified version.

### Rule: {acceptance criterion as a business rule}

```scenario
Scenario: {name with concrete example}
  Given {specific precondition}
  When {user action}
  Then {observable outcome}
```

## Open Questions
- ...

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature, and create meaningful tests for the following cases, without going too heavy: 
- ...
