# Validation record

Checks were run against the source and the deployed site on **9 December 2026**. The website under test was **https://stagecrew.tech**.

## Automated source checks

| Check | Recorded result |
| --- | --- |
| pytest regression suite | 40 passed |
| Ruff lint | Passed |
| Ruff format check | Passed |
| Vite production build | Passed |
| npm dependency audit | Zero known advisories |
| Python dependency audit | Zero known advisories across 80 resolved packages |
| Git diff whitespace check | Passed |
| Repository credential pattern scan | No Resend key or service-account private key in staged files |

The dependency scans are point-in-time advisory checks. Reports are stored in [npm-dependencies.json](validation/npm-dependencies.json) and [python-dependencies.json](validation/python-dependencies.json).

## Live custom-domain flow

The smoke test runs real Firebase and Gemini operations. It creates QA accounts and an event, then checks the following sequence.

1. Register a Firebase email/password account and save its profile in Firestore.
2. Create an event and receive four or five follow-up questions.
3. Sign in to the same account in a fresh API session and find the same event.
4. Generate the schedule, budget, checklist and review using all three agent roles.
5. Reconcile the rupee totals computed by Python.
6. Import the same address with different capitalization and retain one guest.
7. Change that guest’s RSVP and observe the saved reply in the organizer’s list.
8. Reject an unrelated account’s guest-list access and an invalid invitation token.
9. Replan with the Going count and preserve the original estimate and RSVP token.

The test passed on the custom domain. It uses generated QA credentials in process memory. Running it again consumes cloud operations and model usage.

```powershell
.venv/Scripts/python scripts/smoke.py --url https://stagecrew.tech --replan
```

A separate opted-in send test was accepted by Resend using invites@stagecrew.tech. The app records provider acceptance as Sent. This result does not assert inbox placement or a delivery webhook.

## Browser and account checks

The initial deployed UI completed registration, rejected an incorrect password, and reopened the existing account’s event. That release used memory-only sign-in. Its original storage results in browser-checks.json remain historical evidence. The subsequent persistent-auth release is verified separately below; the Firebase SDK may now store authentication state in IndexedDB or its localStorage fallback. Event data remains in Firestore without a browser event cache.

The browser also completed all plan views, guest import, a mobile RSVP and the host’s live confirmed total. The guest route worked without an organizer account.

See [browser-checks.json](validation/browser-checks.json). This report contains results only and excludes QA passwords and invitation tokens.

## Persistent sign-in and feedback follow-up

The updated deployed release passed a real page reload and a full Chrome process close/reopen using the same browser profile. Both restored sign-in and the same Firestore event list without entering credentials again. Explicit sign-out followed by a protected-page reload showed the sign-in form and no event list. See [persistent-auth.json](validation/persistent-auth.json).

The browser storage inventory contained only Firebase’s authentication and heartbeat IndexedDB databases. localStorage and sessionStorage were empty in this browser; Firebase may use localStorage for authentication on browsers where IndexedDB is unavailable. No application event database is initialized.

The expanded live smoke test passed planning, per-finding history retention, budget checks, guest isolation, changed RSVP and confirmed-headcount replanning on the custom domain. A real run raised two findings, revised the plan once and explicitly verified both resolved. The original findings, concrete Workhorse responses, independent verification reasons and both review rounds are recorded in [review-feedback.json](validation/review-feedback.json).

Offline regression tests additionally exercise three successive revisions, newly raised findings, omitted old findings staying open, deterministic findings overriding incorrect model resolution, early completion and explicit organizer-input requirements.

## Accessibility checks

The [axe-core report](validation/accessibility.json) contains 12 screen configurations.

| Screen | Viewport |
| --- | --- |
| Login, registration and reset password | Desktop, 1440 × 1000 |
| Event library | Desktop, 1440 × 1000 |
| Schedule, budget, checklist and review | Desktop, 1440 × 1000 |
| Guest dashboard | Desktop, 1440 × 1000 |
| Personal invitation | Mobile, 390 × 844 |
| Home | Desktop, 1440 × 1000 and mobile, 390 × 844 |

All recorded scans returned zero violations for the selected WCAG 2 A, 2 AA and 2.1 AA rule sets. The report retains needsManualReview entries rather than treating them as automatic passes.

The persistent-auth release additionally rescanned registration and the updated review panel with zero detected violations. These targeted results are in [accessibility-update.json](validation/accessibility-update.json), with manual-review items retained.

Manual checks covered the mobile viewport’s horizontal fit, the keyboard skip link, reduced motion, text alternatives for charts, native form controls and visual inspection of the captured screens. Full screen-reader testing and a WCAG certification assessment remain outside this record.

The reusable browser scanner is [scripts/audit-ui.js](../scripts/audit-ui.js). It initializes axe with a page reload, after which Firebase restores the persistent sign-in.

## Hosting and headers

HTTPS requests to the apex custom domain and /api/health succeeded with certificate validation enabled. The custom domain is an authorized Firebase Auth domain.

The production entry document was compared with the local build’s hashed asset references. The backend’s configured PUBLIC_URL is https://stagecrew.tech. New invitations use that origin.

The public page title is StageCrew. Generic production/studio wording was removed from visible controls, errors, event headings and the 3D cards. A browser check verified all four plan tabs and the guest-list title, and confirmed that old release query parameters are removed without losing URL fragments. See [labels.json](validation/labels.json). Affected screenshots were recaptured from the deployed site.

Hosting config includes CSP, X-Frame-Options, HSTS, Permissions-Policy, X-Content-Type-Options and Referrer-Policy. Hashed assets use immutable caching and entry routes revalidate.

## Screenshots

Screenshots were captured from the live custom domain with synthetic example.com guest addresses. Some images capture an individual panel at its native size. The [screenshot gallery](SCREENSHOTS.md) links every image. The source images are committed under docs/screenshots.

## Continuous integration

[.github/workflows/ci.yml](../.github/workflows/ci.yml) runs source checks on pushes and pull requests without deployment secrets. It runs the backend and frontend tests, ESLint and React hook checks, Prettier, Python formatting/lint, the production build and npm advisories. Live Firebase/Gemini and email tests remain explicit opt-in operations.

## Code-quality follow-up

The follow-up passed **40 backend tests and 13 frontend tests** locally. New backend tests exercise typed payload rejection, null RSVP rejection, duplicate worker leases, expired-lease recovery, completed-job protection, stale-job publication, active-run rejection and idempotent provider retries. Transaction callback tests run offline with mocks; they do not claim to simulate Firestore’s multi-client transaction engine.

Frontend tests use Vitest, jsdom and Testing Library. They exercise auth restoration before private requests, removal of private UI after sign-out, public guest access, session errors, saved RSVP state, failed-save recovery, unresolved review findings, hidden-tab polling and discarded responses after unmount. No test calls Firebase, Gemini or Resend.

The route table replaces nested title and page-selection conditionals. A shared polling hook schedules the next request after completion and cancels late results. Typed Pydantic contracts validate run requests, imports and RSVP bodies. Six ordered stylesheets replace the large stylesheet; the production CSS hash remained unchanged, confirming identical compiled styles. ESLint and Prettier are mandatory frontend CI checks. The npm advisory scan again reported zero known advisories after adding the development tools.
