---
name: checkbox-groups-and-conditional-field-consistency
description: Recurring gaps around checkbox-group semantics and inconsistent aria-live wrapping of conditionally-shown fields, first seen in GiftForm.vue's recipient picker
metadata:
  type: project
---

Seen in `src/components/GiftForm.vue` (recipient-picker + per-recipient cost
allocation feature, 2026-08). Two patterns worth checking whenever a form adds
a multi-select checkbox group or another block of conditionally-shown fields:

1. **Checkbox groups need `<fieldset>`/`<legend>` (or `role="group"` +
   `aria-labelledby`), not just a `<span>` heading above the list.** A
   `<span class="block ...">Recipients</span>` sitting above a list of
   `<label><input type="checkbox">...</label>` rows gives each checkbox an
   accessible name (fine) but never associates the group's purpose with the
   set of checkboxes — screen reader users tabbing through hear only
   individual recipient names with no indication of what they're choosing
   between. Same issue would apply to a future radio-button group.

2. **This codebase's own established convention for status-conditional
   fields is to wrap them in `<div aria-live="polite">`** (see the
   Shipped/Received conditional fields further down in `GiftForm.vue`, added
   in an earlier increment). When a *new* conditionally-rendered field block
   is added to the same file/pattern (e.g. a cost-split section that appears
   only when `selectedRecipientIds.length > 1 && cost !== ''`), check whether
   it follows the same `aria-live` wrapping as its sibling conditional
   blocks in the same component — an inconsistency within one file is a
   strong, easy-to-cite signal, not just a generic "add aria-live" note.

3. **Watchers that silently recompute/overwrite user-entered values when a
   related field changes** (e.g. re-splitting a cost evenly across recipients
   any time the recipient selection changes, discarding a manually-entered
   uneven split with no warning) is a project-specific conditional-field
   concern per `CLAUDE.md`/reviewer instructions item 11, even though it
   doesn't map cleanly to a single WCAG SC. Flag it as a data-loss-on-toggle
   issue and recommend either a confirmation step or only recomputing when
   the previous allocations were still exactly even (i.e. don't clobber a
   deliberately uneven split).

**How to apply**: When reviewing new multi-select/checkbox-group UI, check
for fieldset/legend grouping. When reviewing new conditionally-rendered form
sections, diff them against sibling conditional sections already in the same
file for aria-live consistency, and check watchers for silent overwrites of
user-entered data tied to unrelated field changes.
