# Plan: Auth

**Spec**: `_specs/shipped/auth.md`
**Branch**: `claude/feature/auth` (created by `/spec`)
**Work type**: new-capability

## Context

The app has no authentication at all yet — `src/lib/supabase.js` exports a bare client, and `App.vue` renders a static placeholder. This plan wires up email/password sign-in, sign-out, a persistent session, and a sign-in gate around the rest of the app. No new Supabase schema is needed: Supabase Auth's built-in `auth.users`/session handling covers everything this spec asks for, and its `signInWithPassword` already returns one generic "Invalid login credentials" error for both a wrong password and an unknown email — so the no-account-enumeration requirement is satisfied for free, not something to build. This is purely a composable + component slice.

---

## Key Decisions

- **No schema/migration step**: Auth doesn't need a Supabase table. `auth.users` is built-in; accounts are provisioned manually via the Supabase dashboard per the spec. This plan skips the "Schema first" layer entirely.
- **Auth state as a singleton composable, not Pinia**: `useAuth.js` holds module-level reactive state (`user`, `loading`, `error`) shared by every component that imports it, initialized once. This is the simplest thing that works for one piece of shared state — introducing Pinia for a single composable would be premature per `CLAUDE.md`'s "introduce state management when a real need appears."
- **Rely on Supabase's built-in generic auth error**: `supabase.auth.signInWithPassword` returns the same `"Invalid login credentials"` error for a wrong password and an unknown email. The composable surfaces this message as-is rather than writing custom error-classification logic — don't build what Supabase already gives you for free.
- **Session restore + reactivity**: on load, call `supabase.auth.getSession()` to restore any persisted session, and subscribe via `supabase.auth.onAuthStateChange` to keep `user` in sync with sign-in/sign-out/token-refresh events (including ones from another tab, e.g. a session revoked elsewhere).
- **Double-submit guard**: the composable owns a `loading` ref so any component calling `signIn` can disable its submit button while a request is in flight — the guard lives with the state, not duplicated per-component.
- **No router**: `App.vue` does the sign-in gate directly with a `v-if` on whether `user` is set — introducing `vue-router` for a single gate would be premature.

---

## Steps

Each step is designed to be completed independently in its own context window.
The step heading contains a ready-to-use prompt you can paste into a new chat.

---

### Step 1 — Auth composable with tests

> **Prompt**: Implement Step 1 of `_plans/auth.md`. Create `src/composables/useAuth.js`: a singleton composable wrapping Supabase Auth. It exposes reactive `user` (the current Supabase user object, or `null`), `loading` (boolean), `error` (string or `null`), and functions `signIn(email, password)` and `signOut()`. On module load, call `supabase.auth.getSession()` to restore any existing session into `user`, and subscribe to `supabase.auth.onAuthStateChange` to keep `user` updated on sign-in/sign-out/token-refresh from anywhere (including another tab). `signIn` sets `loading` true, calls `supabase.auth.signInWithPassword({ email, password })`, and on error sets `error` to the message Supabase returns (don't rewrite or reclassify it) and leaves `user` unset; on success it clears `error` and lets the `onAuthStateChange` subscription update `user`. `signIn` must not allow a second concurrent call while `loading` is true — guard at the top of the function. `signOut` calls `supabase.auth.signOut()`. Import the existing client from `src/lib/supabase.js` — don't create a second client instance. Write the test first per "Test first" below, confirm RED, then implement to GREEN. Run `npm run build` and `npm run test` after.

**What to build**:
- `src/composables/useAuth.js` — exports `useAuth()` returning `{ user, loading, error, signIn, signOut }`, backed by module-level `ref`s so all callers share one state.

**Test first**:
- Write `tests/composables/useAuth.test.js`, mocking `src/lib/supabase.js`'s exported `supabase` object (`vi.mock` with a fake `auth` containing `getSession`, `onAuthStateChange`, `signInWithPassword`, `signOut`).
- Assert: a successful `signInWithPassword` result leads to `error` being `null` (the `onAuthStateChange` callback, invoked manually in the test, is what actually sets `user` — trigger it as the mock would); a failing `signInWithPassword` (mock resolves with an `error`) sets `error` to that message and does not change `user`; calling `signIn` again while `loading` is already `true` does not call `signInWithPassword` a second time; `signOut` calls `supabase.auth.signOut()`.
- Run `npm run test`, confirm it fails for the right reason (RED — `useAuth.js` doesn't exist yet), implement, confirm GREEN.

**Validation**:
- [Automated]: `npm run build` (compiles clean) and `npm run test` (all `useAuth` tests pass).
- [Manual]: none yet — no UI wired up until Step 2.

---

### Step 2 — Sign-in screen and app gate

> **Prompt**: Implement Step 2 of `_plans/auth.md`. Create `src/components/SignInForm.vue`: a form with email and password inputs and a submit button, using `useAuth()` from Step 1. On submit, call `signIn(email, password)`. Show `error` from the composable when present (plain text below the form is fine — no design system chosen yet, see `UX.md`). Disable the submit button while `loading` is true. Then update `src/App.vue`: if `useAuth().user` is not set, render `<SignInForm />` and nothing else; if it is set, render the existing placeholder content plus a simple "Sign out" button that calls `signOut()`. This is a pure UI step with no new testable logic beyond what Step 1 already covers — validate manually. Run `npm run build`, then `npm run dev` and walk through the scenarios below.

**What to build**:
- `src/components/SignInForm.vue`
- Modify `src/App.vue` to gate on `useAuth().user` and add a sign-out control

**Validation**:
- [Automated]: `npm run build` succeeds.
- [Manual]: with `npm run dev` against a real Supabase project (see prerequisite below):
  - Opening the app signed out shows the sign-in form only, no other content.
  - Signing in with a valid account's correct email/password shows the placeholder content instead of the form.
  - Signing in with a wrong password, or an email with no account, shows the same generic error message either way and stays on the sign-in form.
  - Clicking the submit button twice quickly while a request is in flight only triggers one sign-in attempt (check the network tab, or add a temporary `console.log` and remove it before finishing).
  - Reloading the page while signed in keeps you signed in (no form shown).
  - Clicking "Sign out" returns you to the sign-in form.
  - **Prerequisite**: this requires a real Supabase project with `.env` filled in (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) and at least one Auth user created via the Supabase dashboard to sign in as.

---

### Step 3 — Record the behavior

> **Prompt**: Run `/feature update _features/auth.md` to verify the living behavioral spec reflects the actual implementation. Review each scenario against the code and the manual testing you did in Step 2. Fill in the test coverage table — the composable-level scenarios (sign-in success/failure, sign-out, double-submit guard) map to `tests/composables/useAuth.test.js`; the purely visual scenarios (seeing the sign-in screen, seeing main content after signing in) have no automated test yet — mark them "Not covered" honestly rather than inventing a mapping. Remove the "Draft" banner. Add a revision note dated today. Commit the verified feature doc. Also update `ROADMAP.md`: move Auth from "Now" to a shipped state (or remove it from "Now" and note it's done) now that this increment is complete.

**Validation**: Every scenario in `_features/auth.md` matches observable behavior; the test coverage table has no unexpected gaps (only the two visual-only scenarios should be "Not covered"); `ROADMAP.md` no longer lists Auth under "Now".

---

## File Summary

| Action | File |
|--------|------|
| Create | `tests/composables/useAuth.test.js` |
| Create | `src/composables/useAuth.js` |
| Create | `src/components/SignInForm.vue` |
| Modify | `src/App.vue` |
| Update | `_features/auth.md` |
| Update | `ROADMAP.md` |
