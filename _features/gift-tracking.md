# Feature: Gift Tracking

> **Draft** — These scenarios have not yet been verified against an implementation. They will be refined during planning and verified after implementation.

A household member can add a Recipient to buy gifts for, and track the Gifts being purchased for them — name, cost, retailer, and a status that reveals status-specific details (a shipment tracking link once shipped, a storage location once received) or moves it into a separate returns view (once marked for return). This is the foundational capability the rest of gift tracking builds on.

**Source spec**: `_specs/gift-tracking.md`
**Last verified**: 2026-08-26

---

## Increments

- [ ] Recipient + basic Gift CRUD, single-user only (spec: `_specs/gift-tracking.md`, no plan yet)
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
| Creating a new recipient | — | Not covered |
| Adding a gift with just a name | — | Not covered |
| Adding a gift with full details | — | Not covered |
| Rejecting a negative cost | — | Not covered |
| A cost of $0 is allowed | — | Not covered |
| Marking a gift as Shipped reveals the tracking link field | — | Not covered |
| Marking a gift as Received reveals the storage location field | — | Not covered |
| Marking a gift as Return moves it out of the main list | — | Not covered |
| Editing a gift's cost | — | Not covered |
| Deleting a gift | — | Not covered |
| Status reverted from Received back to Shipped | — | Not covered |

---

## Revision Notes

- 2026-08-26: Draft scenarios from initial spec
- 2026-08-26: Removed "tracking context" from all user-facing scenario language (schema/architecture term only, per `CLAUDE.md`); added cost validation (non-negative, $0 allowed) and Return-status separate-view behavior; moved Recipient deletion and year-switching out of Open Questions into Increments as deferred parking-lot items
