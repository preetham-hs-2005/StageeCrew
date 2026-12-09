# Architecture

StageCrew uses a short HTTP request to create a planning job, then a background function runs the agents. Firestore stores both progress and the final result so the UI can reconnect after the organizer signs in again.

## Request and worker flow

```mermaid
flowchart TD
    U[Organizer] --> A[Firebase email/password authentication]
    A --> UI[React and Three.js at stagecrew.tech]
    UI -->|ID token| API[Python API Cloud Function]
    API -->|verify UID and ownership| DB[(Cloud Firestore)]
    DB -->|new jobs document| W[Private planner Cloud Function]
    W --> M[Mastermind]
    M --> H[Workhorse]
    H --> P[Python money and timing checks]
    P --> D[Devil's Advocate]
    D -->|all findings, up to three revisions| H
    D -->|reviewed result| DB
    API -->|individual invitation| R[Resend]
    R --> G[Guest]
    G -->|personal token and RSVP| API
    DB -->|progress and results through API| UI
```

The review loop executes at most four reviews and three Workhorse revisions. Each finding has a stable ID. Every revision receives the entire finding record, and the reviewer must explicitly recheck every ID. Omitted findings remain open. Current Python validation failures override model claims of resolution. The process stops early when all findings are verified resolved or remaining items explicitly need organizer input. Every round and the final stop reason are persisted in Firestore.

## Components

| Module | Responsibility |
| --- | --- |
| frontend/src/auth.js | Email/password registration, login, password reset, sign-out and SDK-managed persistent Auth state |
| frontend/src/api.js | Attach the current ID token, parse HTTP errors and call guest routes |
| frontend/src/routes.js | Map paths to explicit pages, access requirements and document titles |
| frontend/src/hooks/usePolling.js | Poll after each completed request, skip hidden tabs and discard responses after unmount |
| backend/stageecrew/api.py | Verify Firebase identity, check ownership, validate payloads and expose routes |
| models.py | Pydantic profile, intake, run, guest import, RSVP and model-output contracts, plus typed finding records |
| agents.py | Configure each ADK role and validate the returned JSON |
| jobs.py | Reserve one active run and save its immutable input snapshot |
| workflow.py | Execute the interview or plan, record handoffs and publish results |
| budget.py | Calculate paise totals and detect schedule overlaps |
| feedback.py | Preserve all findings, reconcile explicit reviewer decisions and prevent silent resolution |
| guests.py | Normalize addresses, import idempotently and resolve invitation tokens |
| delivery.py | Compose escaped email, reserve a send and call Resend |

## Data model

| Firestore path | Stored data | Access |
| --- | --- | --- |
| users/{uid} | Display name, verified token email, created and updated times | The signed-in account through the API |
| events/{eventId} | Owner UID, brief, follow-up questions/answers, active job and latest plan | Matching owner UID |
| jobs/{jobId} | Input snapshot, current role, trace, lease, status and final result | Backend services |
| events/{eventId}/guests/{emailHash} | Address, random token, send state, RSVP, reply time and send lease | Owner through API, or token-scoped reply route |
| daily_usage/{uid_day} | Planning-run count | Backend services |
| delivery_usage/{uid_day} | Invitation-attempt count | Backend services |

Credentials belong to Firebase Authentication. Passwords are never submitted to the project’s Python API or stored in Firestore.

Guest document IDs are hashes of normalized email addresses. Tokens come from 32 random bytes and appear in the invitation URL fragment. The browser submits the fragment in the RSVP request body. It is omitted from HTTP navigation URLs and referrers.

## HTTP contract

All organizer routes require a Firebase bearer ID token from a registered account.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/health | Public deployment health |
| GET / POST | /api/profile | Read or save the signed-in account’s profile |
| GET / POST | /api/events | List owned events or create an event/interview job |
| GET | /api/events/{id} | Read a consistent event and active job snapshot |
| POST | /api/events/{id}/runs | Generate/retry a plan or replan for confirmed guests |
| GET / POST | /api/events/{id}/guests | List or import guests |
| POST | /api/events/{id}/guests/{guestId}/send | Send an individual invitation |
| POST | /api/r/{id} | Read an invitation or save its RSVP using a personal token |

Validation failures return 400. Missing/invalid identity returns 401. An event outside the current account and an invalid invitation return 404. A concurrent run/send returns 409. Usage limits return 429. A sender failure returns 503.

## Consistency and retries

- Firestore transactions prevent two normal submissions from starting overlapping runs for one event.
- The worker claims a job with an eight-minute lease and has a 390-second application timeout.
- A nine-minute stale-run threshold allows an interrupted run to be retried.
- Result publication checks that the job is still the event’s active run. A late old job cannot overwrite a newer result.
- The event and active job are read in one transaction. This prevents a completed-job response from arriving with an earlier event snapshot.
- Guest imports preserve existing tokens and replies.
- A two-minute send lease protects concurrent send attempts. A stable Resend idempotency key is reused for the recipient.
- The provider payload is saved before delivery so retries keep the same message.
- A repeat RSVP updates the same guest record.

## Efficiency and client behavior

The client polls an active run about every 1.8 seconds, an idle event every 12 seconds and an open guest list every five seconds. Background tabs skip these reads. The chart and home scene skip rendering when hidden or offscreen. Three.js is loaded separately from the main interface, and device pixel ratios are capped.

Application records stay in Firestore and are fetched through API responses marked private, no-store. The Firebase SDK persists authentication in IndexedDB, with localStorage as a fallback, and refreshes ID tokens. Refresh and browser reopening restore the same account before protected API calls begin. Sign-out clears the SDK-managed session. Event records are only rendered in memory, without a browser event database or offline cache. Authentication persistence is separate from event storage. See [Firebase authentication persistence](https://firebase.google.com/docs/auth/web/auth-state-persistence).

## Security boundaries

Firestore rules deny direct browser access. The Admin SDK uses the runtime service account. The API checks the verified UID before reading or changing event or guest data. Anonymous identities are rejected for organizer routes. The guest route returns event invitation details and that guest’s current response.

The email key is a Secret Manager binding on the API function. HTML fields in email are escaped. Hosting sends CSP, frame, referrer, MIME-sniffing, transport and permission headers. Hashed assets receive long-lived caching, while entry documents revalidate.

The application’s per-account limits reduce accidental overuse. Broader bot protection, organization roles and a full production abuse-monitoring system remain separate hardening work.
