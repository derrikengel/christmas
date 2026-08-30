# Feature: Gift Tracking

A household member can add a Recipient to buy gifts for, and track the Gifts being purchased for them — name, cost, retailer, and a status that reveals status-specific details (a shipment tracking link once shipped, a storage location once received) or moves it into a separate returns view (once marked for return). A single gift can also apply to more than one recipient at once — a joint gift — with each recipient carrying their own cost allocation, not necessarily an even split. This is the foundational capability the rest of gift tracking builds on.

**Source spec**: `_specs/shipped/gift-tracking.md`, `_specs/shipped/gift-recipient-split.md`
**Last verified**: 2026-08-30

---

## Increments

- [x] 2026-08-27 — Recipient + basic Gift CRUD, single-user only (spec: `_specs/shipped/gift-tracking.md`, plan: `_plans/shipped/gift-tracking.md`)
- [x] 2026-08-27 — A single gift can apply to multiple of a household member's own recipients at once, each with their own cost allocation (spec: `_specs/shipped/gift-recipient-split.md`, plan: `_plans/shipped/gift-recipient-split.md`)
- [ ] Recipient deletion (no spec yet — deferred deliberately; no acceptance criteria in the first increment required it)
- [ ] Real year-switching / archive view for past years (no spec yet — first increment hardcodes "current year" to the system clock)

---

## Behaviors

### Rule: A household member can add a recipient to buy gifts for

```scenario
Scenario: Creating a new recipient
  Given Derrik has no recipients yet
  When Derrik creates a recipient named "Mary"
  Then "Mary" appears in Derrik's list of recipients
```

### Rule: A household member can add a gift for a recipient

```scenario
Scenario: Adding a gift with just a name
  Given Derrik already has "Mary" as a recipient
  When Derrik adds a gift named "Cookbook" with no cost or retailer filled in
  Then "Cookbook" appears in Mary's gift list with no cost shown
```

```scenario
Scenario: Adding a gift with full details
  Given Derrik already has "Mary" as a recipient
  When Derrik adds a gift named "Cookbook", cost $35, retailer "Amazon", with a product link
  Then "Cookbook" appears in Mary's gift list showing $35 and "Amazon"
```

### Rule: A gift's cost cannot be negative

```scenario
Scenario: Rejecting a negative cost
  Given Derrik is adding a gift for "Mary"
  When Derrik enters -10 as the cost
  Then the app rejects the value and does not save a negative cost
```

```scenario
Scenario: A cost of $0 is allowed
  Given Derrik is adding a gift for "Mary"
  When Derrik sets the cost to $0
  Then the gift is saved showing a cost of $0
```

### Rule: A gift's status determines which extra fields are shown

```scenario
Scenario: Marking a gift as Shipped reveals the tracking link field
  Given Derrik has a gift "Cookbook" for "Mary" with status "Purchased"
  When Derrik changes the status to "Shipped"
  Then a shipment tracking link field becomes available on "Cookbook"
```

```scenario
Scenario: Marking a gift as Received reveals the storage location field
  Given Derrik has a gift "Cookbook" for "Mary" with status "Shipped"
  When Derrik changes the status to "Received"
  Then a storage location field becomes available on "Cookbook"
```

### Rule: A returned gift is tracked separately from the active gift list

```scenario
Scenario: Marking a gift as Return moves it out of the main list
  Given Derrik has a gift "Ugly Sweater" for "Mary" with status "Purchased"
  When Derrik changes the status to "Return"
  Then "Ugly Sweater" no longer appears in Mary's default gift list
  And "Ugly Sweater" appears in a separate returns view
```

### Rule: A household member can edit and delete a gift

```scenario
Scenario: Editing a gift's cost
  Given Derrik has a gift "Cookbook" for "Mary" with no cost set
  When Derrik edits the gift and sets the cost to $35
  Then "Cookbook" shows a cost of $35
```

```scenario
Scenario: Deleting a gift
  Given Derrik has a gift "Cookbook" in Mary's gift list
  When Derrik deletes "Cookbook"
  Then "Cookbook" no longer appears in Mary's gift list
```

### Rule: Deleting a gift requires confirmation

```scenario
Scenario: Confirming a gift deletion
  Given Derrik has a gift "Cookbook" in Mary's gift list
  When Derrik chooses to delete "Cookbook" and confirms the deletion
  Then "Cookbook" no longer appears in Mary's gift list
```

```scenario
Scenario: Canceling a gift deletion
  Given Derrik has a gift "Cookbook" in Mary's gift list
  When Derrik chooses to delete "Cookbook" but cancels the confirmation
  Then "Cookbook" still appears in Mary's gift list
```

### Rule: Closing the gift edit dialog with unsaved changes prompts to discard them

```scenario
Scenario: Attempting to close an edit with unsaved changes
  Given Derrik is editing a gift "Cookbook" and has changed its cost but not saved
  When Derrik tries to close the edit dialog (Escape, an outside click, or the close button)
  Then the app asks whether to discard the unsaved changes instead of closing immediately
```

```scenario
Scenario: Discarding unsaved edits
  Given Derrik is editing a gift "Cookbook" and has changed its cost but not saved
  When Derrik tries to close the edit dialog and confirms discarding the changes
  Then the edit dialog closes and "Cookbook" still shows its original cost
```

The same unsaved-changes guard applies to the "Add gift" dialog: closing it while a name or other field has been entered but not saved prompts the same discard confirmation, discarding the in-progress gift rather than an existing one.

### Rule: A household member can select multiple recipients when adding a gift

```scenario
Scenario: Adding a gift for two recipients
  Given Derrik has recipients "Mary" and "John"
  When Derrik adds a gift "Weekend Getaway" with cost $200 for both Mary and John
  Then "Weekend Getaway" appears in Mary's gift list showing a $100 allocation and a shared-gift indicator
  And "Weekend Getaway" appears in John's gift list showing a $100 allocation and a shared-gift indicator
```

```scenario
Scenario: Selecting multiple recipients before a cost is known
  Given Derrik is adding a gift "Mystery Gift" for "Mary" and "John" with no cost entered
  When Derrik saves the gift
  Then "Mystery Gift" appears in both Mary's and John's gift lists with no allocation shown, each marked with a shared-gift indicator
```

### Rule: A multi-recipient gift's cost allocation defaults to an even split and is editable

```scenario
Scenario: Splitting a cost that doesn't divide evenly
  Given Derrik has recipients "Mary", "John", and "Sue"
  When Derrik adds a gift "Escape Room" with cost $100 for Mary, John, and Sue
  Then Mary's, John's, and Sue's allocations are each $33.33
  And "Escape Room" still shows its total cost as exactly $100
```

```scenario
Scenario: Adjusting an uneven split
  Given Derrik is adding a gift "Anniversary Dinner" with cost $150 for "John" and "Sue"
  When Derrik changes John's allocation to $100 and Sue's allocation to $50
  Then the gift saves showing John's allocation as $100 and Sue's allocation as $50
```

### Rule: A gift cannot be saved unless its recipients' allocations sum to its total cost

```scenario
Scenario: Rejecting allocations that don't add up
  Given Derrik is adding a gift "Anniversary Dinner" with cost $150 for "John" and "Sue"
  When Derrik sets John's allocation to $100 and Sue's allocation to $40
  Then the app rejects the save and shows that the allocations must total $150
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

### Rule: A joint gift shows a shared-gift indicator and each recipient's own allocation, not the full cost

```scenario
Scenario: Viewing a joint gift from each of its recipients' own lists
  Given "Weekend Getaway" is a $200 gift shared between "Mary" and "John", each allocated $100
  When Mary views her gift list
  Then "Weekend Getaway" shows a $100 allocation and an indicator that it's also for John
  And when John views his gift list, "Weekend Getaway" shows a $100 allocation and an indicator that it's also for Mary
```

---

## Edge Cases

### Rule: Reverting a gift's status preserves previously entered details

```scenario
Scenario: Status reverted from Received back to Shipped
  Given Derrik has a gift "Cookbook" for "Mary" with status "Received" and a storage location of "hall closet"
  When Derrik changes the status back to "Shipped"
  Then the storage location field is hidden
  And the value "hall closet" is not lost if Derrik sets the status back to "Received"
```

### Rule: A cost that doesn't divide evenly drops leftover cents from the per-recipient allocations, not the gift's total cost

```scenario
Scenario: Allowing a rounding-driven near-miss
  Given Derrik is adding a gift "Escape Room" with cost $10 for "Mary", "John", and "Sue"
  When Derrik leaves the auto-split allocations of $3.33, $3.33, and $3.33 unchanged, which sum to $9.99
  Then the app accepts the save even though the allocations are a penny short of the $10 total
```

### Rule: A gift always retains at least one recipient

```scenario
Scenario: Blocking removal of the last recipient
  Given Derrik has a gift "Cookbook" for "Mary" only
  When Derrik tries to remove "Mary" without adding another recipient
  Then the app blocks the removal and the gift keeps "Mary" as its recipient
```

---

## Test Coverage

| Scenario | Test File | Status |
|----------|-----------|--------|
| Creating a new recipient | `tests/composables/useRecipients.test.ts:L65` | Covered |
| Adding a gift with just a name | — | Not covered |
| Adding a gift with full details | — | Not covered |
| Rejecting a negative cost | `tests/composables/useGifts.test.ts:L85` | Covered |
| A cost of $0 is allowed | — | Not covered |
| Marking a gift as Shipped reveals the tracking link field | — | Not covered |
| Marking a gift as Received reveals the storage location field | — | Not covered |
| Marking a gift as Return moves it out of the main list | `tests/composables/useGifts.test.ts:L25` | Covered |
| Editing a gift's cost | `tests/composables/useGifts.test.ts:L141` | Covered |
| Deleting a gift | `tests/composables/useGifts.test.ts:L162` | Covered |
| Confirming a gift deletion | — | Not covered |
| Canceling a gift deletion | — | Not covered |
| Attempting to close an edit with unsaved changes | — | Not covered |
| Discarding unsaved edits | — | Not covered |
| Status reverted from Received back to Shipped | — | Not covered |
| Adding a gift for two recipients | `tests/composables/useGifts.test.ts:L258` (insert + bulk-insert allocations) | Covered |
| Selecting multiple recipients before a cost is known | — | Not covered |
| Splitting a cost that doesn't divide evenly | `tests/lib/giftAllocations.test.ts:L9` | Covered |
| Adjusting an uneven split | — | Not covered |
| Rejecting allocations that don't add up | `tests/composables/useGifts.test.ts:L244` (addGift), `tests/composables/useGifts.test.ts:L486` (updateGift) | Covered |
| Adding a recipient to an existing single-recipient gift | — | Not covered |
| Removing a recipient redistributes their allocation | — | Not covered |
| Viewing a joint gift from each of its recipients' own lists | `tests/composables/useGifts.test.ts:L97` (fetchGifts returns every co-recipient with their own allocation) | Covered |
| Allowing a rounding-driven near-miss | `tests/lib/giftAllocations.test.ts:L35` | Covered |
| Blocking removal of the last recipient | — | Not covered |

---

## Revision Notes

- 2026-08-26: Draft scenarios from initial spec
- 2026-08-26: Removed "tracking context" from all user-facing scenario language (schema/architecture term only, per `CLAUDE.md`); added cost validation (non-negative, $0 allowed) and Return-status separate-view behavior; moved Recipient deletion and year-switching out of Open Questions into Increments as deferred parking-lot items
- 2026-08-27: Verified against implementation (`src/composables/useRecipients.ts`, `src/composables/useTrackingContexts.ts`, `src/composables/useGifts.ts`, `src/components/RecipientList.vue`, `src/components/RecipientForm.vue`, `src/components/GiftsPanel.vue`, `src/components/GiftList.vue`, `src/components/GiftForm.vue`, `src/App.vue`) and manual testing (including live RLS isolation checks with two real Supabase accounts) done in Steps 4–5 of `_plans/shipped/gift-tracking.md`. Removed the Draft banner. Filled in the test coverage table: the composable-level scenarios — recipient creation (`useRecipients.test.ts`'s `createRecipient` append-on-success test), negative-cost rejection (the `gifts_cost_check` constraint-error test in `useGifts.test.ts`), Return-status separation (`useGifts.test.ts`'s mixed-status split test), and edit/delete (`useGifts.test.ts`'s `updateGift`/`deleteGift` tests) — are covered. The purely visual scenarios have no automated test yet (this repo has no component/DOM test setup — see `CLAUDE.md`'s Testing conventions) and are marked "Not covered" honestly, even though each was verified manually: adding a gift with just a name or with full details (list-appearance and cost/store display are `GiftList.vue`-rendered), the $0-cost case specifically (no test asserts a `cost: 0` gift is accepted and displayed, only that negative cost is rejected), the Shipped/Received conditional-field reveals (`GiftForm.vue`'s status-driven `v-if`s), and the status-revert data-preservation edge case (`GiftForm.vue`'s persisted `shipmentTrackingLink`/`storageLocation` refs). No scenario was found to contradict the implementation; no new standing behavior was discovered that needed a new scenario. Moved the source spec/plan references to their shipped locations (`_specs/shipped/gift-tracking.md`, `_plans/shipped/gift-tracking.md`) and marked the first increment shipped.
- 2026-08-27: Folded in the gift-recipient-split increment (`_specs/shipped/gift-recipient-split.md`, `_plans/shipped/gift-recipient-split.md`) — a single gift can now apply to multiple of a household member's own recipients at once, each with an independently editable cost allocation. Added scenarios for: selecting multiple recipients when adding a gift (with and without a cost set), the default even split and its per-recipient editability, the sum-must-equal-cost validation, editing an existing gift's recipients (add/remove, verified against `_specs/shipped/gift-recipient-split.md`'s scenarios rather than invented fresh), and the shared-gift indicator with each recipient seeing only their own allocation. Added the rounding-tolerance and last-recipient-can't-be-removed rules to Edge Cases, per the plan's instruction to keep them there rather than in the main Behaviors set. Verified against `src/lib/giftAllocations.ts`, `src/composables/useGifts.ts`, `src/components/GiftForm.vue`, `src/components/GiftList.vue`, and `src/components/GiftsPanel.vue`, plus `tests/lib/giftAllocations.test.ts` and `tests/composables/useGifts.test.ts`. Test coverage: the allocation math (`evenSplit`, `allocationsWithinTolerance`) and the sum-validation rejection path (both `addGift` and `updateGift`) are covered at the composable/lib level; fetching a joint gift with every co-recipient's own allocation is covered (`fetchGifts` test asserting the full `recipients` array). Marked "Not covered," honestly: selecting recipients with no cost set (no composable test exercises a null-cost multi-recipient add/update, only the lower-level `allocationsWithinTolerance(_, null) === true` case), manually adjusting an allocation to an uneven-but-valid split, and anything that is fundamentally a UI/interaction behavior with no DOM test harness in this repo — the checkbox picker, the allocation inputs appearing/disappearing, the shared-gift indicator rendering, re-splitting on add/remove of a recipient (the re-split math itself lives in `GiftForm.vue`'s watcher, not the composable — the composable tests only confirm it persists whatever recipient set/allocations it's handed), and the last-recipient-removal block. All of these were manually verified live against the real Supabase project per Step 4's validation checklist, including the two-account RLS isolation check, but have no automated test. No existing (pre-this-increment) scenario needed to change, since none of them asserted a gift has exactly one recipient as a rule (the single-recipient examples throughout the original doc are simply the common case, not an assumed constraint) — none were removed or reworded.
- 2026-08-28: Corrected file-extension references above from `.js` to `.ts` to match the project-wide TypeScript migration (fix-infra, see `CLAUDE.md`'s Fix-Infra Runbooks section) — no behavior changed.
- 2026-08-30: Retroactively documented standing behavior added across a handful of undocumented commits (`e4bf004`, `0998ad6`, `5fda472` — add/edit moved into responsive dialogs, gift status color-coding, recipient picker converted to a combobox, and delete/discard confirmation dialogs): added "Deleting a gift requires confirmation" and "Closing the gift edit dialog with unsaved changes prompts to discard them" as new Rules, since both are now real standing behavior a user depends on, not implementation detail. The add/edit-dialog switch, status color-coding, and combobox conversion changed *how* existing scenarios are carried out, not their given/when/then outcomes, so no scenarios changed for those. Verified against `src/components/GiftList.vue`, `src/App.vue`, `src/components/GiftForm.vue`, `src/composables/useDiscardableDialog.ts`, `src/composables/useGifts.ts` (delete confirmation and discard-guard behavior), and `src/lib/giftStatus.ts` (status color tokens, no scenario needed — presentation only). Marked the four new scenarios "Not covered" honestly — same no-DOM-harness gap noted throughout this doc's history.
