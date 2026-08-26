---
description: Create a feature spec file and branch from a short idea
argument-hint: Short feature description
allowed-tools: Read, Write, Glob, Bash(git switch:*)
---

> **Before drafting**: Read `.claude/skills/BDD.md` for guidance on writing scenarios using Example Mapping, Specification by Example, and Ubiquitous Language.

You are helping to spin up a new feature spec for this application, from a short idea provided in the user input below. Always adhere to any rules or requirements set out in any CLAUDE.md files when responding.

User input: $ARGUMENTS

## High level behavior

Your job will be to turn the user input above into:

- A human friendly feature title in kebab-case (e.g. new-heist-form)
- A safe git branch name not already taken (e.g. claude/feature/new-heist-form)
- A detailed markdown spec file under the _specs/ directory

Then save the spec file to disk and print a short summary of what you did.

## Step 1. Check the current branch

Check the current Git branch, and abort this entire process if there are any uncommitted, unstaged, or untracked files in the working directory. Tell the user to commit or stash changes before proceeding, and DO NOT GO ANY FURTHER.

## Step 2. Parse the arguments

From `$ARGUMENTS`, extract:

1. `feature_title`  
   - A short, human readable title in Title Case.  
   - Example: "Card Component for Dashboard Stats".

2. `feature_slug`  
   - A git safe slug.  
   - Rules:  
     - Lowercase 
     - Kebab-case 
     - Only `a-z`, `0-9` and `-`  
     - Replace spaces and punctuation with `-`  
     - Collapse multiple `-` into one  
     - Trim `-` from start and end  
     - Maximum length 40 characters  
   - Example: `card-component` or `card-component-dashboard`.

3. `branch_name`  
   - Format: `claude/feature/<feature_slug>`  
   - Example: `claude/feature/card-component`.

If you cannot infer a sensible `feature_title` and `feature_slug`, ask the user to clarify instead of guessing.

## Step 3. Switch to a new Git branch

Before making any content, switch to a new Git branch using the `branch_name` derived from the `$ARGUMENTS`. If the branch name is already taken, then append a version number to it: e.g. `claude/feature/card-component-01`

## Step 4. Draft the spec content

Create a markdown spec document that Plan mode can use directly and save it in the _specs folder using the `feature_slug`. Use the exact structure as defined in the spec template file here: @_specs/_template.md. Do not add technical implementation details such as code examples.

After writing the Acceptance Criteria section, use the **Example Mapping** technique from BDD to derive draft scenarios:
- Treat each acceptance criterion as a **Rule** (blue card)
- Write concrete **Scenarios** (green cards) in Given/When/Then format that prove each rule
- Use **Specification by Example** — concrete values, not abstractions
- Use **Ubiquitous Language** — business terms ("household member", "recipient", "wishlist item"), not technical terms
- Flag any uncertainties discovered during scenario writing as **Open Questions** (red cards)

Add these draft scenarios in the "Scenarios (Draft)" section of the spec (see template).

## Step 5. Classify the work type

Before deciding which downstream artifacts this work earns, classify it (see *Work Types* in CLAUDE.md). Write a `**Work type**:` line into the spec as its own top-level field, per the spec template, with exactly one value:

- **`new-capability`** — introduces a capability the app doesn't have yet (a new screen, data type, or area of behavior). Earns a new `_features/<area>.md`.
- **`change-to <existing-slug>`** — modifies an existing capability (refactor, upgrade, migration, new field on an existing thing). Folds into the existing `_features/<existing-slug>.md`; no new feature doc. Name the existing capability slug.
- **`fix-infra`** — a fix, infra, CI, or cleanup task with **no standing behavior change**. Earns no feature doc — its durable record is a runbook under `docs/` and/or a section in CLAUDE.md.

**The tell:** if the spec's acceptance criteria read as *transitions* ("goes from red to…", "leaves no trace after the change ships", "nothing the user sees changes") rather than *standing behavior* ("a household member can add a gift idea for another recipient"), it is **not** a `new-capability`. Pick `change-to` or `fix-infra`.

## Step 6. Create draft feature doc skeleton *(only for `new-capability`)*

**Skip this step entirely unless the work type from Step 5 is `new-capability`.** For `change-to`, the behavior will be folded into the existing capability doc during `/plan`; for `fix-infra`, no feature doc is created at all. Creating a feature doc for either would pollute `_features/` with a change/fix masquerading as a capability.

If (and only if) the work type is `new-capability`, create a draft feature doc at `_features/<feature_slug>.md` using the template from `_features/_template.md`. Name the file by the **capability/area**, not the work. Populate it with:

- The feature summary from the spec
- The draft scenarios from the spec's "Scenarios (Draft)" section
- A "Draft" banner at the top: `> **Draft** — These scenarios have not yet been verified against an implementation. They will be refined during planning and verified after implementation.`
- Source spec pointing to the spec file
- Empty test coverage table (no tests exist yet)
- Revision note: `{today's date}: Draft scenarios from initial spec`

This skeleton gives QA and planners the behavioral contract immediately, even before implementation begins.

## Step 7. Final output to the user

After the file(s) are saved, respond to the user with a short summary. Always report the work type; include the `Feature doc (draft)` line **only** when one was created (i.e. `new-capability`).

For `new-capability`:

Branch: <branch_name>
Spec file: _specs/<feature_slug>.md
Work type: new-capability
Feature doc (draft): _features/<feature_slug>.md
Title: <feature_title>
Next: /plan _specs/<feature_slug>.md

For `change-to <existing-slug>` or `fix-infra` (no feature doc created):

Branch: <branch_name>
Spec file: _specs/<feature_slug>.md
Work type: change-to <existing-slug>   (or: fix-infra)
Feature doc: none — <for change-to: behavior folds into _features/<existing-slug>.md during /plan | for fix-infra: durable record is a runbook under docs/ and/or a CLAUDE.md section>
Title: <feature_title>
Next: /plan _specs/<feature_slug>.md

Do not repeat the full spec in the chat output unless the user explicitly asks to see it. The main goal is to save the files and report where they live and what branch name to use.