# Validation record

Checks were run against the source and the deployed site on **9 December 2026**. The website under test was **https://stagecrew.tech**.

## Automated source checks

| Check | Recorded result |
| --- | --- |
| pytest regression suite | 25 passed |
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

The deployed UI completed registration, rejected an incorrect password, required a fresh sign-in after reload and reopened the existing account’s event. The storage check returned empty localStorage and sessionStorage key lists.

The browser also completed all plan views, guest import, a mobile RSVP and the host’s live confirmed total. The guest route worked without an organizer account.

See [browser-checks.json](validation/browser-checks.json). This report contains results only and excludes QA passwords and invitation tokens.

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

Manual checks covered the mobile viewport’s horizontal fit, the keyboard skip link, reduced motion, text alternatives for charts, native form controls and visual inspection of the captured screens. Full screen-reader testing and a WCAG certification assessment remain outside this record.

The reusable browser scanner is [scripts/audit-ui.js](../scripts/audit-ui.js). Initialize it on the public page before signing in so it can scan private screens without reloading the memory-only account session.

## Hosting and headers

HTTPS requests to the apex custom domain and /api/health succeeded with certificate validation enabled. The custom domain is an authorized Firebase Auth domain.

The production entry document was compared with the local build’s hashed asset references. The backend’s configured PUBLIC_URL is https://stagecrew.tech. New invitations use that origin.

Hosting config includes CSP, X-Frame-Options, HSTS, Permissions-Policy, X-Content-Type-Options and Referrer-Policy. Hashed assets use immutable caching and entry routes revalidate.

## Screenshots

Screenshots were captured from the live custom domain with synthetic example.com guest addresses. Some images capture an individual panel at its native size. The [screenshot gallery](SCREENSHOTS.md) links every image. The source images are committed under docs/screenshots.

## Continuous integration

[.github/workflows/ci.yml](../.github/workflows/ci.yml) runs source checks on pushes and pull requests without deployment secrets. It builds the frontend, runs the backend tests, checks Python formatting/lint and checks npm advisories. Live Firebase/Gemini and email tests remain explicit opt-in operations.
