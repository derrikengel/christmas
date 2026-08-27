# Feature: Gift Tracking

A household member can add a Recipient to buy gifts for, and track the Gifts being purchased for them — name, cost, retailer, and a status that reveals status-specific details (a shipment tracking link once shipped, a storage location once received) or moves it into a separate returns view (once marked for return). This is the foundational capability the rest of gift tracking builds on.

**Source spec**: `_specs/shipped/gift-tracking.md`
**Last verified**: 2026-08-27

---

## Increments

- [x] 2026-08-27 — Recipient + basic Gift CRUD, single-user only (spec: `_specs/shipped/gift-tracking.md`, plan: `_plans/shipped/gift-tracking.md`)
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

---

## Test Coverage

| Scenario | Test File | Status |
|----------|-----------|--------|
| Creating a new recipient | `tests/composables/useRecipients.test.js:L65` | Covered |
| Adding a gift with just a name | — | Not covered |
| Adding a gift with full details | — | Not covered |
| Rejecting a negative cost | `tests/composables/useGifts.test.js:L85` | Covered |
| A cost of $0 is allowed | — | Not covered |
| Marking a gift as Shipped reveals the tracking link field | — | Not covered |
| Marking a gift as Received reveals the storage location field | — | Not covered |
| Marking a gift as Return moves it out of the main list | `tests/composables/useGifts.test.js:L25` | Covered |
| Editing a gift's cost | `tests/composables/useGifts.test.js:L141` | Covered |
| Deleting a gift | `tests/composables/useGifts.test.js:L162` | Covered |
| Status reverted from Received back to Shipped | — | Not covered |

---

## Revision Notes

- 2026-08-26: Draft scenarios from initial spec
- 2026-08-26: Removed "tracking context" from all user-facing scenario language (schema/architecture term only, per `CLAUDE.md`); added cost validation (non-negative, $0 allowed) and Return-status separate-view behavior; moved Recipient deletion and year-switching out of Open Questions into Increments as deferred parking-lot items
- 2026-08-27: Verified against implementation (`src/composables/useRecipients.js`, `src/composables/useTrackingContexts.js`, `src/composables/useGifts.js`, `src/components/RecipientList.vue`, `src/components/RecipientForm.vue`, `src/components/GiftsPanel.vue`, `src/components/GiftList.vue`, `src/components/GiftForm.vue`, `src/App.vue`) and manual testing (including live RLS isolation checks with two real Supabase accounts) done in Steps 4–5 of `_plans/shipped/gift-tracking.md`. Removed the Draft banner. Filled in the test coverage table: the composable-level scenarios — recipient creation (`useRecipients.test.js`'s `createRecipient` append-on-success test), negative-cost rejection (the `gifts_cost_check` constraint-error test in `useGifts.test.js`), Return-status separation (`useGifts.test.js`'s mixed-status split test), and edit/delete (`useGifts.test.js`'s `updateGift`/`deleteGift` tests) — are covered. The purely visual scenarios have no automated test yet (this repo has no component/DOM test setup — see `CLAUDE.md`'s Testing conventions) and are marked "Not covered" honestly, even though each was verified manually: adding a gift with just a name or with full details (list-appearance and cost/store display are `GiftList.vue`-rendered), the $0-cost case specifically (no test asserts a `cost: 0` gift is accepted and displayed, only that negative cost is rejected), the Shipped/Received conditional-field reveals (`GiftForm.vue`'s status-driven `v-if`s), and the status-revert data-preservation edge case (`GiftForm.vue`'s persisted `shipmentTrackingLink`/`storageLocation` refs). No scenario was found to contradict the implementation; no new standing behavior was discovered that needed a new scenario. Moved the source spec/plan references to their shipped locations (`_specs/shipped/gift-tracking.md`, `_plans/shipped/gift-tracking.md`) and marked the first increment shipped.
