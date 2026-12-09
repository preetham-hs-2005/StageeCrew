# Submission criteria review

This review maps the six criteria in the submission portal to implemented behavior and the checks run on 9 December 2026. It describes evidence and limits. The competition’s private evaluator determines the final score.

## Code quality

**Implemented and checked.** The API, identity checks, data contracts, agent definitions, job workflow, deterministic validators, guest logic and sender are separate modules. Frontend pages, authentication, planning components and 3D views have distinct responsibilities.

Pydantic validates intake and agent output. Direct Python dependencies are pinned and the frontend lockfile is committed. Ruff checks and formatting pass. The production frontend builds successfully. GitHub Actions repeats the backend checks, tests, frontend build and npm advisory check on pushes and pull requests.

The quality follow-up adds explicit route definitions, shared polling lifecycle management, ordered component/page styles, typed run/import/RSVP requests, typed finding records, ESLint hook checks and mandatory Prettier checks. CI also runs 13 frontend behavior tests alongside 40 backend regression tests.

Relevant code includes [the API](../backend/stageecrew/api.py), [contracts](../backend/stageecrew/models.py), [workflow](../backend/stageecrew/workflow.py) and [CI workflow](../.github/workflows/ci.yml).

The review fixed a race in which the job could finish between two independent reads. The API now reads the event and active job in one transaction. The UI also checks that follow-up questions are present before rendering them.

## Security

**Implemented and checked.**

- Organizers use registered Firebase email/password accounts. Anonymous identities are rejected for organizer routes.
- The backend verifies ID tokens and checks owner UID for every event, guest import, send and replan.
- User profile IDs and email values come from verified identity, preventing a submitted email from changing the profile’s owner.
- Firestore rules deny direct browser access. Passwords stay with Firebase Auth.
- Firebase manages persistent authentication in IndexedDB, with localStorage as a fallback. Event records have no browser persistence. Protected API responses are private, no-store, and server-side ownership checks still apply after refresh.
- Guest tokens are generated from 32 random bytes. Guest replies are scoped to the matching event and token.
- Email HTML is escaped. Secret Manager supplies the server’s Resend key.
- The site sends security headers for CSP, framing, transport, permissions, MIME handling and referrers.
- Send leases, provider idempotency keys and account usage limits constrain retries and accidental overuse.
- npm reported zero known advisories. The Python dependency scan reported zero known advisories across 80 resolved packages.

Tests cover missing identity, rejected anonymous identity, cross-account reads and mutations, invalid intake, invalid invite links, reply validation, email escaping and profile ownership.

This is a hackathon deployment. External penetration testing, broad bot protection and an organizational access-control model have not been claimed.

## Efficiency

**Implemented and exercised.** Long-running Gemini work is handled by a background function instead of holding a Hosting HTTP request open. Progress is persisted. Normal requests read the event and status through the API.

Active planning polls about every 1.8 seconds, idle events every 12 seconds and open guest dashboards every five seconds. Hidden tabs skip reads. The 3D scene and chart skip rendering when not visible. WebGL pixel ratios are capped and Three.js is loaded separately. Hashed assets receive immutable caching, and entry documents revalidate.

Only one normal active run is allowed per event. Review allows four passes and three revisions, stopping early when all findings are resolved or remaining items require organizer information. Every finding is carried forward and explicitly checked. No load-test throughput or latency benchmark is asserted.

## Testing

**40 offline regression tests passed.** These include multi-round feedback, omitted findings staying open, Python checks overriding incorrect model resolution, and explicit organizer-input requirements. The live custom-domain smoke test also passed registration/sign-in, fresh-session Firestore persistence, all three roles, budget reconciliation, duplicate guest import, changed RSVP, account isolation, invalid token rejection and confirmed-headcount replanning.

The browser flow separately exercised registration, incorrect-password feedback, the same saved event, all plan tabs, invitation preparation, mobile RSVP and live host totals. Persistent-session verification is recorded separately in the validation record. A test invitation was accepted by Resend from invites@stagecrew.tech with the custom-domain configuration.

The [validation record](VALIDATION.md) and [machine-readable reports](validation/) provide the evidence.

## Accessibility

**Implemented and checked with stated limits.** The interface uses labeled native form controls, visible focus styles, a skip link, route titles, semantic headings and status/error messages. Charts provide selectable text legends and the budget data remains available in HTML. Guests can reply using buttons without interacting with a canvas.

The home story has chapter controls and a motion pause button. Reduced-motion preferences are respected. Low-contrast metadata found in the initial audit was darkened. Mobile overflow and the keyboard skip link passed the browser checks.

Axe-core reported zero violations for the selected WCAG 2 A, 2 AA and 2.1 AA rules on 12 desktop/mobile screen configurations, including login, registration, reset, library, plan tabs, guests, invitation and home. Its reports retain items that require manual review, particularly transformed or gradient content. Screenshots were visually inspected. This is not a declaration of full WCAG certification or a completed assistive-technology audit.

## Problem statement alignment

**Implemented and demonstrated.**

| Problem requirement | Implementation | Evidence |
| --- | --- | --- |
| Event type, date, budget and guest count | Organizer intake plus optional venue and arrival time | [Brief screenshot](screenshots/event-brief.png) |
| Mastermind breaks down and assigns the work | Dedicated Google ADK role, interview and assignments | [Questions](screenshots/crew-questions.png), persisted trace |
| Workhorse completes the work | Dedicated role returns schedule, expenses and owned tasks | [Schedule](screenshots/schedule.png), [checklist](screenshots/checklist.png) |
| Devil’s Advocate checks and returns work | Independent role reviews all findings across up to three revisions, explicitly records each outcome | [Review](screenshots/review.png), workflow regression tests |
| Schedule, budget split and checklist | Structured output with Python totals and conflict checks | [Budget](screenshots/budget.png), unit tests |
| Practical, checked plan | Visible assumptions, remaining findings and bounded re-review | Review tab and live smoke test |
| Deployed web app | Firebase Hosting and Python Cloud Functions at stagecrew.tech | HTTPS, API and browser checks |

The additions remain connected to event planning. Invitations, guest responses and confirmed-headcount replanning extend the reviewed plan into coordination. They use the same event record and preserve existing invitation links.

## Verification boundary

The application is usable at [stagecrew.tech](https://stagecrew.tech). Automated reports are point-in-time checks. Plans remain dependent on organizer inputs and Gemini output, confirmed prices must be supplied by the organizer, and email acceptance is distinct from inbox placement.
