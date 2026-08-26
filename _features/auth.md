# Feature: Auth

> **Draft** — These scenarios have not yet been verified against an implementation. They will be refined during planning and verified after implementation.

A household member signs in with an email and password to use the app; signing out or being unauthenticated shows a sign-in screen instead of any app content. There is no self-serve signup — accounts are created directly by Derrik via the Supabase dashboard.

**Source spec**: `_specs/auth.md`
**Last verified**: 2026-08-26

---

## Increments

- [ ] Email/password sign-in, sign-out, persistent session, sign-in gate (spec: `_specs/auth.md`, no plan yet)
- [ ] In-app "forgot password" flow (no spec yet — deferred; handled manually via the Supabase dashboard for now)

---

## Behaviors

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

---

## Edge Cases

### Rule: A sign-in request in flight cannot be submitted twice

```scenario
Scenario: Double-submitting the sign-in form
  Given Derrik has just submitted the sign-in form and it's still processing
  When Derrik clicks the sign-in button again before it resolves
  Then only one sign-in attempt is made
```

---

## Test Coverage

| Scenario | Test File | Status |
|----------|-----------|--------|
| Visiting the app while signed out | — | Not covered |
| Signing in with correct credentials | — | Not covered |
| Signing in with an incorrect password | — | Not covered |
| Signing in with an unknown email | — | Not covered |
| Signing out | — | Not covered |
| Reloading the page while signed in | — | Not covered |
| Double-submitting the sign-in form | — | Not covered |

---

## Revision Notes

- 2026-08-26: Draft scenarios from initial spec
