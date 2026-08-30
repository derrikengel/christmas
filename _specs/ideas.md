# Spec for ideas

> This spec captures initial requirements and design rationale. For **current system behavior**, see `_features/ideas.md`.

branch: claude/feature/ideas
figma_component (if used): none

**Work type**: new-capability

## Summary

A household member can keep a running list of gift ideas for each recipient they track — a lightweight way to jot down "maybe this" before committing to a purchase, tag it by how likely they are to buy it, and convert it into a tracked Gift once the purchase actually happens. Like a Gift, a single idea can apply to more than one recipient at once. Ideas persist year over year (they're not tied to a particular Christmas) until deleted or converted.

## Functional Requirements

- A household member can add an idea with:
  - **Name** (required)
  - **Recipient(s)** (required, one or more) — same as a Gift, a single idea can be shared across more than one of the household member's own recipients, each with its own cost allocation once a cost is set.
  - **Cost** (optional, non-negative — $0 is valid, same rule as Gift cost)
  - **Link** (optional, a product link)
- Every idea carries a **status tag**: `Buy`, `Maybe`, or `Meh`. New ideas default to `Maybe`. The tag is editable at any time and is how a household member signals purchase intent at a glance (replaces the note field considered earlier in this spec — see Revision Notes).
- Every idea records **when it was added** and **when it was last edited** (created/updated timestamps), shown in the idea list (e.g. relative time like "added 3 days ago", "edited yesterday").
- The idea list for a recipient shows all of that recipient's ideas, scoped to the same ownership/sharing boundary as that recipient's gifts (i.e. the same tracking context — only the owning household member/group sees it). An idea shared across multiple recipients shows up in each of their idea lists, same as a shared Gift.
- A household member can edit any of an idea's fields (name, recipients, cost, link, tag) at any time.
- A household member can delete an idea outright, with confirmation (same pattern as gift deletion).
- A household member can convert an idea into a Gift. Converting:
  - Creates a new Gift for the same recipient(s), pre-filled with the idea's name, link, cost, and recipient cost allocations.
  - Removes the idea from the idea list once the conversion is confirmed.
  - Hands off into the existing gift-add flow so store, status, and anything else Gift-specific can be filled in or adjusted before saving.
- Ideas have no year field — they are not archived or cleared by "Start New Year"; they persist until the household member acts on them.
- Deleting an idea never affects any Gift that was previously created from it (conversion is a one-way copy, not a linked reference).
- **Deferred to a later increment (not in this spec's acceptance criteria):** manual drag-to-reorder of the idea list, in addition to the Buy/Maybe/Meh tag. See Open Questions and the feature doc's Increments list.

## Possible Edge Cases

- Converting an idea when nothing else is known yet beyond a name and recipient(s) — the resulting Gift should still be valid, same as adding a gift manually with just a name.
- An idea shared across multiple recipients, converted into a gift — the recipient set and each recipient's cost allocation should carry over unchanged, same as the existing gift-recipient-split rules (allocations must sum to the cost within the existing rounding tolerance; removing the last recipient is blocked).
- Selecting multiple recipients for an idea before a cost is known — allowed; allocation only becomes meaningful once a cost is entered.
- Two ideas with the same name for the same recipient(s) — allowed, no uniqueness constraint.
- Changing an idea's tag doesn't change its `updated_at` in a way that's misleading — any field edit, including the tag, updates "last edited."
- Deleting an idea that was never converted vs. one that was already converted — both are simple deletes; a converted idea is already gone from the list by that point, so this isn't really reachable, but the conversion action itself should be the only path that removes an idea besides an explicit delete.

## Acceptance Criteria

- A household member can add an idea with a name and at least one recipient (cost and link optional).
- A household member can add an idea shared across multiple recipients, same as a shared Gift.
- Every idea has a status tag (`Buy` / `Maybe` / `Meh`), defaulting to `Maybe`, editable at any time.
- Every idea shows when it was added and when it was last edited.
- A household member can edit an existing idea's fields.
- A household member can delete an idea, with a confirmation step.
- A household member can convert an idea into a Gift, which removes the idea and creates a Gift pre-filled with the idea's name, link, cost, and recipient allocations.
- Ideas persist indefinitely (year-less) until deleted or converted.
- An idea is only visible to the household member/group who owns that recipient's tracking context, matching Gift visibility rules.

## Scenarios (Draft)

Draft BDD scenarios derived from acceptance criteria using Example Mapping. Each Rule maps to an acceptance criterion; scenarios use concrete examples. These will be verified and refined after implementation. See `_features/ideas.md` for the verified version.

### Rule: A household member can add an idea with a name and at least one recipient

```scenario
Scenario: Adding a bare-minimum idea
  Given Derrik tracks gifts for "Mary"
  When Derrik adds an idea named "Wool scarf" for "Mary" with no cost and no link
  Then "Wool scarf" appears in Mary's idea list tagged "Maybe"
```

```scenario
Scenario: Adding an idea with full details
  Given Derrik tracks gifts for "Mary"
  When Derrik adds an idea named "Espresso machine" for "Mary" with cost $150 and link "https://example.com/espresso-machine"
  Then "Espresso machine" appears in Mary's idea list with its cost and link visible
```

### Rule: An idea can be shared across multiple recipients, each with its own cost allocation

```scenario
Scenario: Adding an idea for two recipients with an even split
  Given Derrik tracks gifts for "Mary" and "John"
  When Derrik adds an idea "Board game" with cost $40 for both "Mary" and "John"
  Then "Board game" appears in both Mary's and John's idea lists
  And each shows an allocation of $20
```

```scenario
Scenario: Selecting multiple recipients before a cost is known
  Given Derrik tracks gifts for "Mary" and "John"
  When Derrik adds an idea "Board game" for both "Mary" and "John" without entering a cost
  Then "Board game" appears in both Mary's and John's idea lists with no allocation shown
```

### Rule: Every idea has a status tag defaulting to Maybe

```scenario
Scenario: A new idea defaults to Maybe
  Given Derrik tracks gifts for "Mary"
  When Derrik adds an idea named "Wool scarf" for "Mary"
  Then "Wool scarf" is tagged "Maybe"
```

```scenario
Scenario: Changing an idea's tag to Buy
  Given Derrik has an idea "Wool scarf" for "Mary" tagged "Maybe"
  When Derrik changes the tag to "Buy"
  Then "Wool scarf" is tagged "Buy"
```

### Rule: Every idea shows when it was added and last edited

```scenario
Scenario: A newly added idea shows its added time
  Given Derrik tracks gifts for "Mary"
  When Derrik adds an idea named "Wool scarf" for "Mary"
  Then "Wool scarf" shows the date and time it was added
```

```scenario
Scenario: Editing an idea updates its last-edited time
  Given Derrik has an idea "Wool scarf" for "Mary" added yesterday
  When Derrik edits the idea's cost today
  Then "Wool scarf" shows today as its last-edited time
```

### Rule: A household member can edit an idea's fields

```scenario
Scenario: Updating an idea's cost
  Given Derrik has an idea "Espresso machine" for "Mary" with cost $150
  When Derrik edits the cost to $130
  Then the idea "Espresso machine" shows a cost of $130
```

### Rule: A household member can delete an idea, with confirmation

```scenario
Scenario: Confirming an idea deletion
  Given Derrik has an idea "Wool scarf" for "Mary"
  When Derrik deletes the idea and confirms
  Then "Wool scarf" no longer appears in Mary's idea list
```

```scenario
Scenario: Canceling an idea deletion
  Given Derrik has an idea "Wool scarf" for "Mary"
  When Derrik starts deleting the idea but cancels the confirmation
  Then "Wool scarf" still appears in Mary's idea list
```

### Rule: Converting an idea into a Gift removes the idea and creates a pre-filled Gift

```scenario
Scenario: Converting a shared idea into a gift
  Given Derrik has an idea "Board game" for "Mary" and "John" with cost $40 split evenly
  When Derrik converts "Board game" into a gift
  Then a new gift named "Board game" for "Mary" and "John" with a $40 cost split evenly appears in both of their gift lists
  And "Board game" no longer appears in either idea list
```

```scenario
Scenario: Converting an idea with no cost known yet
  Given Derrik has an idea "Wool scarf" for "Mary" with no cost and no link
  When Derrik converts "Wool scarf" into a gift
  Then a new gift named "Wool scarf" with no cost set appears in Mary's gift list
```

### Rule: Ideas persist indefinitely until deleted or converted

```scenario
Scenario: An idea survives a year rollover
  Given Derrik has an idea "Wool scarf" for "Mary" logged in 2026
  When Derrik starts a new year
  Then "Wool scarf" still appears in Mary's idea list in the new year
```

### Rule: An idea is only visible within its owning tracking context

```scenario
Scenario: A second household member cannot see another member's idea for the same recipient
  Given Derrik tracks gifts for "Mary" and has an idea "Wool scarf" for her
  And Sue separately tracks her own gifts for "Mary", unrelated to Derrik's
  When Sue views her own idea list for "Mary"
  Then Sue does not see "Wool scarf"
```

## Open Questions

- Drag-to-reorder: the developer wants both the Buy/Maybe/Meh tag and the ability to manually drag-sort the idea list. This spec's acceptance criteria cover the tag only; drag-sort ordering is flagged as a planned follow-up increment (see the feature doc's Increments list) rather than bundled into this first pass, since it's a materially separate chunk of UI work (drag handles, touch-friendly reordering, persisting an order column) — confirm this sequencing during planning.
- Should converting an idea into a gift go through the existing "add gift" dialog pre-filled with the idea's name/link/cost/recipients (so store, status, etc. are entered right then), or create the Gift immediately and leave the household member to edit it afterward? Leaning toward pre-filling the add-gift dialog, since that reuses existing UI rather than adding a new one, but worth confirming during planning.
- Does the status tag ever need to survive conversion onto the Gift (e.g. so a "Buy"-tagged idea is easy to spot once it becomes a Gift), or is it purely an Ideas-list concept that's irrelevant once a Gift exists? Current lean: purely an Ideas concept, dropped on conversion.
- Where does the idea list live in the UI — inside the existing per-recipient gift panel as a second tab/section, or a separate view? Affects planning but not the behavioral contract itself.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature, and create meaningful tests for the following cases, without going too heavy:
- Adding an idea with just a name and recipient (composable-level: idea is persisted and returned in the recipient's idea list, tagged "Maybe" by default).
- Adding an idea with cost and link.
- Adding an idea shared across multiple recipients, with cost allocation split and validated the same way as the existing gift-recipient-split tests.
- Changing an idea's tag.
- Editing an idea's fields, and confirming `updated_at` changes.
- Deleting an idea.
- Converting an idea into a gift: the resulting gift is created with the idea's name, link, cost, and recipient allocations; the idea is removed from the idea list afterward.
- Ideas are correctly scoped to their owning tracking context (RLS-equivalent isolation, mirroring the existing two-account isolation tests for gifts).

## Revision Notes

- 2026-08-30: Initial draft — name/note/link only, single recipient per idea.
- 2026-08-30: Revised per developer feedback before planning: added required recipient(s) with the same multi-recipient cost-allocation model as Gift, added an optional cost field, dropped the free-text note field in favor of a required Buy/Maybe/Meh status tag (default Maybe), and added created/last-edited timestamps. Manual drag-sort ordering was raised as a desired ranking mechanism alongside the tag but deferred to a later increment rather than bundled into this first pass.
