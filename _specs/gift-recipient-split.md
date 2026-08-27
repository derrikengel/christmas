# Spec for gift-recipient-split

> This spec captures initial requirements and design rationale. For **current system behavior**, see `_features/gift-tracking.md`.

branch: claude/feature/gift-recipient-split
figma_component (if used): none

**Work type**: change-to gift-tracking

## Summary

Today, a Gift belongs to exactly one recipient. This increment lets a household member track a single purchase that applies to **multiple recipients at once**, each with their own cost allocation — the amounts don't have to be equal, only sum to the gift's total cost. This matches a real household pattern: a joint gift (e.g. a date-night experience for a couple) is one purchase, but the cost should count against each recipient's own tracking differently, not necessarily split down the middle.

A household member can select which recipients a gift applies to when adding it, change that set of recipients later, and adjust each recipient's allocation at any time — starting from an even split across the selected recipients, editable from there.

## Functional Requirements

- When adding a gift, a household member can select one or more of their own recipients for it (from recipients they already track).
- When more than one recipient is selected, each recipient gets a cost allocation amount. The allocations default to an even split of the gift's cost and are individually editable.
- The sum of all recipients' allocations must equal the gift's total cost before the gift can be saved, allowing for a small rounding tolerance (a few cents) so an even split that doesn't divide cleanly isn't blocked from saving.
- A gift with no cost entered does not require or show an allocation split — recipients can still be selected, there's just nothing to divide yet.
- A household member can edit an existing gift's set of recipients at any time: add a recipient, remove a recipient, or change from one recipient to several (or several back down to one).
- Adding a recipient to an existing gift re-splits the allocation evenly across the (now larger) set of recipients, editable from there.
- Removing a recipient from an existing gift redistributes that recipient's allocation evenly across the remaining recipients, so the total still matches the gift's cost without the member having to fix it manually.
- A gift must always have at least one recipient — the last recipient cannot be removed without either deleting the gift or replacing them with another recipient.
- A joint gift appears in every one of its recipients' gift lists, each showing that recipient's own allocation amount (not the full gift cost) alongside the gift's other details.
- A joint gift's entry in each recipient's list carries a visual indicator that it's shared with other recipients, so it doesn't read as a full-cost gift belonging only to them.
- When a cost doesn't divide evenly across the selected recipients, the split is as even as possible and any leftover cent(s) are simply dropped from the allocations — the gift's own total cost is tracked separately and stays exact, only the per-recipient split is allowed to be off by a few cents.
- Re-splitting always resets every current recipient's allocation to a fresh even split — the app does not try to preserve a recipient's previously-customized (uneven) amount when the set of recipients changes.
- Only recipients belonging to the household member's own tracking (their own recipients) can be selected — this feature does not introduce cross-household sharing, which remains a separate, not-yet-built capability.

## Possible Edge Cases

- A gift's cost is changed after recipients and allocations are already set — the existing allocations no longer sum to the new cost.
- A gift has no cost set, recipients are selected, and later a cost is added — allocations need to be established at that point.
- A recipient is selected twice for the same gift — must be prevented.
- A gift's status is changed to Return while it has multiple recipients — it should still drop out of the default list and appear in the returns view for all of its recipients, not just one.
- All recipients are removed except one, then that one is also removed — must be blocked (or forces a replacement / gift deletion instead).

## Acceptance Criteria

- A household member can select multiple recipients when adding a new gift.
- When a gift has multiple recipients, each recipient's allocation defaults to an even split of the gift's cost, and each amount is individually editable.
- A gift cannot be saved unless its recipients' allocations sum to its total cost, within a small rounding tolerance to account for splits that don't divide evenly.
- A gift with no cost set can still have multiple recipients, with no allocation required.
- A household member can edit an existing gift to add or remove recipients.
- Adding a recipient to an existing gift re-splits the allocation evenly across all selected recipients.
- Removing a recipient from an existing gift redistributes their allocation evenly across the remaining recipients.
- A gift always retains at least one recipient.
- Each recipient sharing a gift sees that gift in their own gift list, showing only their own allocation, marked with an indicator that it's shared.
- When a cost doesn't split evenly, the per-recipient allocations are as even as possible with any leftover cent(s) dropped, while the gift's own total cost remains exact.

## Scenarios (Draft)

### Rule: A household member can select multiple recipients when adding a new gift

```scenario
Scenario: Adding a gift for two recipients
  Given Derrik has recipients "Mary" and "John"
  When Derrik adds a gift "Weekend Getaway" with cost $200 for both Mary and John
  Then "Weekend Getaway" appears in Mary's gift list showing a $100 allocation and a shared-gift indicator
  And "Weekend Getaway" appears in John's gift list showing a $100 allocation and a shared-gift indicator
```

### Rule: An uneven split drops leftover cents from the per-recipient allocations, not the gift's total cost

```scenario
Scenario: Splitting a cost that doesn't divide evenly
  Given Derrik has recipients "Mary", "John", and "Sue"
  When Derrik adds a gift "Escape Room" with cost $100 for Mary, John, and Sue
  Then Mary's and John's allocations are each $33.33 or $33.34
  And Sue's allocation is $33.33 or $33.34
  And the three allocations sum to no more than a few cents away from $100
  And "Escape Room" still shows its total cost as exactly $100
```

### Rule: A multi-recipient gift's allocation defaults to an even split and is editable

```scenario
Scenario: Adjusting an uneven split
  Given Derrik is adding a gift "Anniversary Dinner" with cost $150 for "John" and "Sue"
  When Derrik changes John's allocation to $100 and Sue's allocation to $50
  Then the gift saves showing John's allocation as $100 and Sue's allocation as $50
```

### Rule: A gift cannot be saved unless allocations sum to the total cost (within a small rounding tolerance)

```scenario
Scenario: Rejecting allocations that don't add up
  Given Derrik is adding a gift "Anniversary Dinner" with cost $150 for "John" and "Sue"
  When Derrik sets John's allocation to $100 and Sue's allocation to $40
  Then the app rejects the save and shows that the allocations must total $150
```

```scenario
Scenario: Allowing a rounding-driven near-miss
  Given Derrik is adding a gift "Escape Room" with cost $10 for "Mary", "John", and "Sue"
  When Derrik leaves the auto-split allocations of $3.33, $3.33, and $3.33 unchanged, which sum to $9.99
  Then the app accepts the save even though the allocations are a penny short of the $10 total
```

### Rule: A gift with no cost set does not require an allocation split

```scenario
Scenario: Selecting multiple recipients before a cost is known
  Given Derrik is adding a gift "Mystery Gift" for "Mary" and "John" with no cost entered
  When Derrik saves the gift
  Then "Mystery Gift" appears in both Mary's and John's gift lists with no allocation shown, each marked with a shared-gift indicator
```

### Rule: A household member can edit an existing gift's recipients

```scenario
Scenario: Adding a recipient to an existing single-recipient gift
  Given Derrik has a gift "Weekend Getaway" for "Mary" only, allocated the full $200
  When Derrik edits the gift to also include "John"
  Then Mary's allocation becomes $100 and John's allocation becomes $100
  And "Weekend Getaway" now appears in John's gift list too
```

```scenario
Scenario: Removing a recipient redistributes their allocation
  Given Derrik has a gift "Weekend Getaway" for "Mary", "John", and "Sue", each allocated $100 of a $300 total
  When Derrik removes "Sue" from the gift
  Then Mary's allocation becomes $150 and John's allocation becomes $150
  And "Weekend Getaway" no longer appears in Sue's gift list
```

### Rule: A gift always retains at least one recipient

```scenario
Scenario: Blocking removal of the last recipient
  Given Derrik has a gift "Cookbook" for "Mary" only
  When Derrik tries to remove "Mary" without adding another recipient
  Then the app blocks the removal and the gift keeps "Mary" as its recipient
```

## Open Questions

All resolved:

- **Preserving manual edits on re-split?** No — re-splitting always resets every current recipient to a fresh even split; manually-customized amounts are not preserved across a recipient-set change.
- **Rounding leftover cents?** Split as evenly as possible and drop the remainder; the gift's own total cost stays exact and is tracked independently of the per-recipient allocations, which may be off by a few cents.
- **Shared-gift indicator?** Yes — a joint gift's entry in each recipient's list should carry some visual indicator that it's shared with others.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature, and create meaningful tests for the following cases, without going too heavy:
- Adding a gift with multiple recipients creates the correct per-recipient allocation records, evenly split by default.
- Saving is rejected when allocations don't sum to the gift's total cost.
- A gift with no cost allows multiple recipients with no allocation required.
- Adding a recipient to an existing gift re-splits allocations evenly across the new set.
- Removing a recipient redistributes their allocation evenly across the remaining recipients.
- Removing the last remaining recipient from a gift is blocked.
- A gift with multiple recipients is retrievable from each of its recipients' gift lists, each showing only that recipient's own allocation.
