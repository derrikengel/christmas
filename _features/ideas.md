# Feature: Ideas

> **Draft** — These scenarios have not yet been verified against an implementation. They will be refined during planning and verified after implementation.

A household member can keep a running list of gift ideas for each recipient they track — a lightweight way to jot down "maybe this," tag it by purchase likelihood (Buy / Maybe / Meh), and convert it into a tracked Gift once the purchase happens. Like a Gift, a single idea can apply to more than one recipient at once, each with its own cost allocation. Ideas persist year over year until deleted or converted.

**Source spec**: `_specs/ideas.md`
**Last verified**: 2026-08-30

---

## Increments

- [ ] Ideas v1: name/recipient(s)/cost/link fields, Buy/Maybe/Meh tag, added/edited timestamps, convert-to-gift (spec: `_specs/ideas.md`, no plan yet)
- [ ] Manual drag-to-reorder the idea list, in addition to the tag (no spec yet — parking lot, raised during initial spec discussion)

---

## Behaviors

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

---

## Edge Cases

### Rule: Converting an idea with nothing known beyond a name and recipient still produces a valid Gift

```scenario
Scenario: Converting a bare idea
  Given Derrik has an idea "Wool scarf" for "Mary" with no cost and no link
  When Derrik converts "Wool scarf" into a gift
  Then a new gift named "Wool scarf" appears in Mary's gift list with no cost, store, or link set
```

### Rule: Duplicate idea names for the same recipient are allowed

```scenario
Scenario: Adding a second idea with the same name
  Given Derrik has an idea "Gift card" for "Mary"
  When Derrik adds another idea named "Gift card" for "Mary"
  Then Mary's idea list shows two separate "Gift card" ideas
```

### Rule: A shared idea's recipient allocations follow the same rules as a shared Gift's

```scenario
Scenario: Converting a shared idea preserves its allocation split
  Given Derrik has an idea "Board game" for "Mary" and "John" with an uneven split of $25 for Mary and $15 for John
  When Derrik converts "Board game" into a gift
  Then the resulting gift keeps Mary's allocation at $25 and John's at $15
```

---

## Test Coverage

| Scenario | Test File | Status |
|----------|-----------|--------|
| Adding a bare-minimum idea | — | Not covered |
| Adding an idea with full details | — | Not covered |
| Adding an idea for two recipients with an even split | — | Not covered |
| Selecting multiple recipients before a cost is known | — | Not covered |
| A new idea defaults to Maybe | — | Not covered |
| Changing an idea's tag to Buy | — | Not covered |
| A newly added idea shows its added time | — | Not covered |
| Editing an idea updates its last-edited time | — | Not covered |
| Updating an idea's cost | — | Not covered |
| Confirming an idea deletion | — | Not covered |
| Canceling an idea deletion | — | Not covered |
| Converting a shared idea into a gift | — | Not covered |
| Converting an idea with no cost known yet | — | Not covered |
| An idea survives a year rollover | — | Not covered |
| A second household member cannot see another member's idea | — | Not covered |
| Converting a bare idea | — | Not covered |
| Adding a second idea with the same name | — | Not covered |
| Converting a shared idea preserves its allocation split | — | Not covered |

---

## Revision Notes

- 2026-08-30: Draft scenarios from initial spec (name/note/link, single recipient).
- 2026-08-30: Revised per developer feedback before planning — added required recipient(s) with multi-recipient cost allocation (mirroring Gift's existing split model), an optional cost field, a required Buy/Maybe/Meh status tag (default Maybe) replacing the free-text note, and added/last-edited timestamps. Manual drag-sort ordering was raised as a desired complement to the tag but moved to its own planned increment rather than bundled into v1.
