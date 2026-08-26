# Spec for auth

> This spec captures initial requirements and design rationale. For **current system behavior**, see `_features/auth.md`.

branch: claude/feature/auth

**Work type**: new-capability
<!--
  Decides which durable artifact this work earns (see "Work types" in CLAUDE.md):
  - new-capability        → a new _features/<area>.md is created (named by capability, not by work)
  - change-to <slug>      → no new file; observable behavior folds into _features/<slug>.md
  - fix-infra             → no feature doc; durable record is a runbook under docs/ and/or CLAUDE.md
  The tell: transition-style ACs ("goes from… to…", "leaves no trace") are NOT new-capability.
-->

## Summary

The app needs a real signed-in user before anything else can work — every other capability's access control (Row-Level Security) depends on knowing who's asking. This spec covers the minimum: a sign-in screen gating the rest of the app, email/password sign-in, sign-out, and a persistent session across reloads. There is no self-serve signup — household members' accounts are created directly by Derrik via the Supabase dashboard or an invite, since this is a small, closed household app, not a public product.

## Functional Requirements

- An unauthenticated visitor sees a sign-in screen instead of any other app content.
- A household member signs in with an email and password already provisioned in Supabase Auth.
- On successful sign-in, the household member sees the app's main content.
- On failed sign-in (wrong password or unknown email), the household member sees a generic error message and remains on the sign-in screen — the message must not reveal whether the email exists, as a basic security practice.
- A signed-in household member can sign out, returning to the sign-in screen.
- A signed-in session persists across page reloads — a household member doesn't have to sign in again every time they open the app.

## Possible Edge Cases

- Wrong password vs. unknown email must show the identical generic error (no account enumeration).
- A sign-in request that's in flight should show a loading state and not allow duplicate submissions.
- Session/token refresh failing (e.g. due to a network issue) should cleanly return the household member to the sign-in screen rather than showing a broken app state.
- Submitting the sign-in form with an empty email or password should be caught before hitting Supabase, with a clear "required" indication.

## Acceptance Criteria

- An unauthenticated visitor sees a sign-in screen and no gift-tracking content.
- A household member can sign in with a valid email and password and then sees the app's main content.
- A household member who enters an incorrect password or an unknown email sees the same generic error message and stays on the sign-in screen.
- A signed-in household member can sign out and is returned to the sign-in screen.
- A signed-in household member who reloads the page remains signed in without re-entering credentials.

## Scenarios (Draft)

### Rule: An unauthenticated visitor must sign in before using the app

```scenario
Scenario: Visiting the app while signed out
  Given Derrik is not signed in
  When Derrik opens the app
  Then Derrik sees a sign-in screen and no gift-tracking content
```

### Rule: A household member can sign in with email and password

```scenario
Scenario: Signing in with correct credentials
  Given Derrik has a Supabase Auth account with email "derrik@example.com"
  When Derrik enters his email and correct password and submits
  Then Derrik sees the app's main content
```

```scenario
Scenario: Signing in with an incorrect password
  Given Derrik has a Supabase Auth account
  When Derrik enters his email and an incorrect password and submits
  Then Derrik sees a generic error message and remains on the sign-in screen
```

```scenario
Scenario: Signing in with an unknown email
  Given no account exists for "nobody@example.com"
  When someone enters "nobody@example.com" and any password and submits
  Then they see the same generic error message as an incorrect password, with no indication the email doesn't exist
```

### Rule: A signed-in household member can sign out

```scenario
Scenario: Signing out
  Given Derrik is signed in
  When Derrik signs out
  Then Derrik sees the sign-in screen again
```

### Rule: A signed-in session persists across page reloads

```scenario
Scenario: Reloading the page while signed in
  Given Derrik is signed in
  When Derrik reloads the page
  Then Derrik still sees the app's main content without needing to sign in again
```

## Open Questions

- None currently. In-app "forgot password" is deliberately deferred (handled manually via the Supabase dashboard for now) and tracked in `ROADMAP.md`'s Parking Lot rather than left as an open question. Sessions always persist — no "remember me" toggle.

## Testing Guidelines

Create test file(s) in the `./tests` folder for the new feature (Vitest, per `CLAUDE.md`), and create meaningful tests for the following cases, without going too heavy:
- The auth composable's signed-in state accurately reflects the current Supabase session
- A successful sign-in updates the signed-in state so the app gate shows main content
- A failed sign-in surfaces a generic error and does not change the signed-in state
- Signing out clears the signed-in state
