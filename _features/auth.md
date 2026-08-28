# Feature: Auth

A household member signs in with an email and password to use the app; signing out or being unauthenticated shows a sign-in screen instead of any app content. There is no self-serve signup — accounts are created directly by Derrik via the Supabase dashboard.

**Source spec**: `_specs/shipped/auth.md`
**Last verified**: 2026-08-26

---

## Increments

- [x] 2026-08-26 — Email/password sign-in, sign-out, persistent session, sign-in gate (spec: `_specs/shipped/auth.md`, plan: `_plans/shipped/auth.md`)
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

### Rule: Focus moves predictably as the sign-in/sign-out view changes

```scenario
Scenario: Focus lands on the email field when the sign-in screen appears
  Given Derrik is not signed in
  When the sign-in screen loads
  Then focus is on the email input
```

```scenario
Scenario: Focus moves to the main heading after signing in
  Given Derrik is on the sign-in screen
  When Derrik signs in successfully
  Then focus moves to the app's main content heading
```

```scenario
Scenario: Focus returns to the email field after signing out
  Given Derrik is signed in
  When Derrik signs out
  Then focus moves to the email input on the sign-in screen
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
| Signing in with an incorrect password | `tests/composables/useAuth.test.ts:L53` | Covered |
| Signing in with an unknown email | `tests/composables/useAuth.test.ts:L53` | Covered |
| Signing out | `tests/composables/useAuth.test.ts:L90` | Covered |
| Reloading the page while signed in | `tests/composables/useAuth.test.ts:L122` | Covered |
| Double-submitting the sign-in form | `tests/composables/useAuth.test.ts:L68` | Covered |
| Focus lands on the email field when the sign-in screen appears | — | Not covered |
| Focus moves to the main heading after signing in | — | Not covered |
| Focus returns to the email field after signing out | — | Not covered |

---

## Revision Notes

- 2026-08-26: Draft scenarios from initial spec
- 2026-08-26: Verified against implementation (`src/composables/useAuth.ts`, `src/components/SignInForm.vue`, `src/App.vue`) and manual Playwright testing done in Step 2 of `_plans/auth.md`. Removed Draft banner. Filled in the test coverage table: the two purely visual scenarios ("Visiting the app while signed out" and "Signing in with correct credentials") have no automated test — they were verified manually only — while the remaining composable-level scenarios (error handling, sign-out, session restore, double-submit guard) map to `tests/composables/useAuth.test.ts`. Added a new Rule, "Focus moves predictably as the sign-in/sign-out view changes," capturing the focus-management behavior added during Step 2's accessibility code review (this is standing, user-observable behavior per CLAUDE.md's Work Types guidance, even though it wasn't in the original spec); its three scenarios have no automated test yet (verified manually only). Marked the "Email/password sign-in..." increment shipped.

  Note for follow-up (not added as scenarios in this pass, to stay within this step's scope): the composable also surfaces error messages for a few additional failure paths exercised only in `tests/composables/useAuth.test.ts` — a network error during `signIn` (distinct message, not the generic "Invalid login credentials"), a failed `signOut`, and a failed initial `getSession()` on load. These are real, tested behaviors not yet represented as feature scenarios; worth adding in a future update if they're deemed worth documenting as standing behavior.
- 2026-08-28: Corrected file-extension references above from `.js` to `.ts` to match the project-wide TypeScript migration (fix-infra, see `CLAUDE.md`'s Fix-Infra Runbooks section) — no behavior changed.
