# Spec for gift-tracking

> This spec captures initial requirements and design rationale. For **current system behavior**, see `_features/gift-tracking.md`.

branch: claude/feature/gift-tracking

**Work type**: new-capability
<!--
  Decides which durable artifact this work earns (see "Work types" in CLAUDE.md):
  - new-capability        → a new _features/<area>.md is created (named by capability, not by work)
  - change-to <slug>      → no new file; observable behavior folds into _features/<slug>.md
  - fix-infra             → no feature doc; durable record is a runbook under docs/ and/or CLAUDE.md
  The tell: transition-style ACs ("goes from… to…", "leaves no trace") are NOT new-capability.
-->

## Summary

The foundational capability of the app: a household member can add a Recipient (someone to buy gifts for), and track Gifts being purchased for them in the current year — name, cost, retailer, status, and status-dependent details like a shipment tracking link or storage location. This is deliberately single-user (no sharing/collaborators) and excludes Ideas, Wishlist, and Budget — it exists to validate the core data model end-to-end before layering in the rest of `CLAUDE.md`'s data model.

## Functional Requirements

- A user can create a Recipient by giving them a name.
- Creating a Recipient gives the user their own private space to track gifts for that recipient (see `CLAUDE.md`'s Data Model for how this is represented internally — not user-facing terminology).
- Within that space, a user can add a Gift with: name (required), cost, store/retailer, product link, and a status.
- Status is one of: Purchased, Shipped, Ready for pickup, Received, Wrapped, Return.
- Setting a Gift's status to Shipped reveals a shipment tracking link field.
- Setting a Gift's status to Received reveals a storage location field.
- Setting a Gift's status to Return removes it from the default gift list and shows it in a separate returns view instead.
- A user can edit any field on a Gift they own.
- A user can delete a Gift.
- Gifts belong to the current year (no year-switching or archive-view UI in this slice — see `CLAUDE.md`'s Year model for the eventual behavior; this slice hardcodes "current year" to the system clock's year).

## Possible Edge Cases

- Creating a second Recipient with the same name (should be allowed — recipients aren't required to be unique by name, e.g. two different friends could share a first name).
- A Gift with no cost entered yet (cost may not be known at the time a gift is logged — e.g. before checkout, or the price isn't finalized — so cost should be optional, not required).
- A Gift with a cost of exactly $0 (valid — e.g. a gift that was free or already owned).
- A user attempting to enter a negative cost (must be rejected — cost is never negative).
- Changing a Gift's status away from Shipped or Received after already filling in the tracking link / storage location (data should be preserved, not discarded, in case the status is corrected back).
- Deleting a Recipient that still has Gifts (out of scope for this slice — no Recipient-delete UI yet; only Gift delete. Tracked as a parking-lot item in `_features/gift-tracking.md`).

## Acceptance Criteria

- A user can create a Recipient with a name and see them appear in their list of recipients.
- A user can add a Gift for a Recipient with at least a name, and it appears in that recipient's gift list.
- A user can edit a Gift's name, cost, store/retailer, product link, and status.
- A Gift's cost can be left blank or set to $0, but cannot be negative.
- When a Gift's status is set to Shipped, a shipment tracking link field becomes available to fill in.
- When a Gift's status is set to Received, a storage location field becomes available to fill in.
- When a Gift's status is set to Return, it no longer appears in the recipient's default gift list and instead appears in a separate returns view.
- A user can delete a Gift and it no longer appears in the list.

## Scenarios (Draft)

### Rule: A user can add a recipient to buy gifts for

```scenario
Scenario: Creating a new recipient
  Given Derrik has no recipients yet
  When Derrik creates a recipient named "Mary"
  Then "Mary" appears in Derrik's list of recipients
```

### Rule: A user can add a gift for a recipient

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

### Rule: A user can edit and delete a gift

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

## Open Questions

- None currently. (Recipient deletion and real year-switching/rollover are deliberately deferred — tracked as parking-lot items in `_features/gift-tracking.md`'s Increments section, not open questions.)

## Testing Guidelines

Create test file(s) in the `./tests` folder for the new feature (Vitest, per `CLAUDE.md`), and create meaningful tests for the following cases, without going too heavy:
- Creating a Recipient gives the user their own gift-tracking space for the current year
- Adding a Gift with only a name succeeds and defaults other fields sensibly
- A negative cost is rejected; $0 is accepted
- Status transitions to Shipped/Received correctly gate the conditional fields, and status Return excludes the gift from the default list — enforced at the data layer, not just hidden in the UI (see the RLS/data-model conventions in `CLAUDE.md`)
- Editing and deleting a Gift work as expected
