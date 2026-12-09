# StageCrew

**An AI event planner that turns a brief into a reviewed schedule, budget and checklist, then brings the guests together.**

[Open StageCrew](https://stagecrew.tech) · [Architecture](docs/ARCHITECTURE.md) · [Setup and deployment](docs/DEPLOYMENT.md) · [Submission criteria review](docs/SUBMISSION_REVIEW.md) · [Test evidence](docs/VALIDATION.md)

![StageCrew home page with scroll-driven 3D event passes](docs/screenshots/home.png)

## What it does

StageCrew addresses **The Agent Trio — AI Event Planner**. The organizer supplies the event type, date, budget and expected guest count. Mastermind asks four or five follow-up questions, then three separate Google ADK agents use Gemini to prepare and review the plan.

| Agent | Responsibility | Visible output |
| --- | --- | --- |
| Mastermind | Understand the answers and assign the schedule, budget and checklist work. | Follow-up questions and assignments in the activity trace. |
| Workhorse | Produce the plan and revise it when review finds a problem. | Schedule, itemized costs, owners and deadlines. |
| Devil’s Advocate | Compare the draft with the brief, answers and independent checks. | Findings, a request for revision and the final review. |

Python independently checks budget arithmetic and overlapping programme slots. Every reviewer finding receives an ID and stays in a feedback record. Workhorse addresses every finding, and Devil’s Advocate explicitly verifies each fix against the next draft. The crew can make three revisions with four reviews. Findings needing organizer input or remaining at the limit stay visible with reasons.

## Accounts and cloud data

Organizers register and sign in with Firebase email/password authentication. The same account can open its events on another device.

- Firebase Authentication manages credentials.
- Firestore stores the user profile, event briefs, answers, planning jobs, results, guest lists, delivery states and RSVPs.
- The API verifies the Firebase ID token and checks event ownership on every organizer request.
- Firebase manages persistent authentication in IndexedDB, with localStorage as a fallback. Users stay signed in after refresh and browser reopening until sign-out or session invalidation. Passwords are not saved by application code.
- Event records are fetched from Firestore through the API and rendered in memory. The app has no browser event database, offline Firestore cache or custom localStorage/sessionStorage event copies. API responses use private, no-store caching.
- Guests use a personal invitation link to submit or change their RSVP without an account.

![Registration with Firebase Authentication](docs/screenshots/register.png)

## Try the complete flow

1. Open [stagecrew.tech](https://stagecrew.tech) and create an account.
2. Create a workshop for **60 guests** with a **₹15,000 budget**, a date and a venue.
3. Answer Mastermind’s questions. For a concrete example, specify a **₹4,000 room** and **₹80 lunch per person**.
4. Inspect the schedule, budget, checklist and review. The room and lunch cost ₹8,800, leaving ₹6,200 for other needs before further allocations.
5. Open **Guest list**, paste email addresses and prepare personal invitation links.
6. Choose **Send pending invites**. Resend sends individual emails from **invites@stagecrew.tech**.
7. Open a guest’s link on another device and choose **Going**, **Maybe** or **Can’t go**. The organizer’s dashboard updates.
8. Choose **Replan for confirmed** to run the crew with the Going count. The original guest estimate and existing RSVP links remain available.

The scroll-driven home scene separates, orbits and reunites event passes as the story progresses. Chapter controls, a motion pause button and reduced-motion support provide alternative ways to use it.

## Plan and coordinate

### Budget with traceable arithmetic

Every item has a quantity, unit cost, essential/optional flag and confirmed/estimated basis. Python calculates money in paise before displaying rupees. Negative balances remain visible.

![Itemized budget and selectable 3D allocation chart](docs/screenshots/budget.png)

### Independent review

The review tab shows the reviewer’s conclusion, remaining issues, assumptions and activity history. This records the actual agent work.

![Reviewer findings and assumptions](docs/screenshots/review.png)

### Invitations and live attendance

Each guest has an independent delivery state and current reply. Duplicate imports preserve the existing guest’s token and response. Failed sends can be retried. A provider idempotency key protects retries from duplicate email delivery.

![Guest dashboard with current responses and invitation controls](docs/screenshots/guest-dashboard.png)

<img src="docs/screenshots/mobile-rsvp.png" alt="A guest submits an RSVP on a mobile phone" width="350">

## Technology

| Layer | Implementation |
| --- | --- |
| Frontend | React, Vite, Three.js and accessible HTML controls |
| Agent framework | Three Google ADK LlmAgent roles with Gemini on Vertex AI |
| Backend | Python, Flask HTTP routes, Pydantic contracts |
| Local server | Uvicorn with an ASGI wrapper around the same API |
| Accounts | Firebase Authentication, email/password, SDK-managed persistent sign-in |
| Database | Cloud Firestore |
| Hosting | Firebase Hosting with the custom domain stagecrew.tech |
| Background work | A Firestore-triggered second-generation Python Cloud Function |
| Email | Resend with the server key in Google Secret Manager |

## Repository layout

```text
backend/
  main.py                    Cloud Function entry points
  local.py                   Uvicorn entry point
  stageecrew/
    api.py                   HTTP routes, identity and ownership checks
    agents.py                ADK roles, Gemini calls and response validation
    models.py                Typed intake, profile and plan contracts
    jobs.py                  Run creation, concurrency guard and local dispatch
    workflow.py              Review/revision loop and persisted progress
    budget.py                Independent money and timing checks
    feedback.py              Per-finding responses and independent verification
    guests.py                Guest import and private invitation lookup
    delivery.py              Email composition, send leasing and retries
    store.py                 Firebase Admin and Firestore references
frontend/src/
  auth.js                    Firebase Auth with persistent sign-in
  api.js                     Authenticated and guest API client
  pages/                     Registration, login, home, events and workspace
  hooks/                     Non-overlapping polling with late-response cleanup
  routes.js                  Explicit route definitions and page titles
  styles/                    Ordered styles for layout, pages and responsive rules
  test/                      Frontend behavior and authentication-boundary tests
  planning/                  Intake, interview, schedule, budget and review
  guests/                    Organizer guest dashboard and public RSVP page
  ui/                        Shared controls and Three.js scenes
tests/                       Offline regression tests
scripts/                     Deployment, live smoke test and UI accessibility scan
docs/                        Architecture, deployment, review and test evidence
  screenshots/               Screenshots captured from the deployed custom domain
.github/workflows/ci.yml      Backend checks and frontend build on push/PR
```

The established Google Cloud project ID and function names use `stageecrew`. The application’s public name and primary domain are **StageCrew** and **stagecrew.tech**.

## Run locally

Use Python 3.12, Node.js 24 and an account with Firestore and Vertex AI access to the configured project. Local runs use real cloud data and Gemini.

```powershell
gcloud auth application-default login
gcloud auth application-default set-quota-project stageecrew
uv venv --python 3.12 .venv
uv pip install --python .venv/Scripts/python.exe -r backend/requirements-dev.txt
.venv/Scripts/python -m uvicorn local:app --app-dir backend --port 8000
```

In another terminal:

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Use your StageCrew account on the local UI. Add localhost to Firebase Auth’s authorized domains when deploying a separate project. See [deployment details](docs/DEPLOYMENT.md) for project configuration and the email secret.

## Verify

```powershell
.venv/Scripts/python -m pytest -q
uv tool run ruff check backend tests scripts
uv tool run ruff format --check backend tests scripts
npm --prefix frontend run build
npm --prefix frontend run lint
npm --prefix frontend run format:check
npm --prefix frontend test
npm --prefix frontend audit --audit-level=high
```

The live test creates temporary QA accounts and real Firestore test events, calls Gemini, checks same-account persistence in a fresh session, verifies account isolation and changes a guest reply. Email sending is opt-in.

```powershell
.venv/Scripts/python scripts/smoke.py --url https://stagecrew.tech --replan
# Sends one real invitation to the address you supply.
.venv/Scripts/python scripts/smoke.py --url https://stagecrew.tech --send-test-to your-address@example.com
```

See [the validation record](docs/VALIDATION.md) for the checks actually run and [the submission review](docs/SUBMISSION_REVIEW.md) for coverage of the six evaluation parameters.

CI runs **40 backend tests and 13 frontend tests**, Python lint/format checks, ESLint (including React hook dependencies), Prettier, the production build and npm advisory checks. Tests cover restored authentication, signed-out access, guest RSVP failures, unresolved feedback, polling cleanup, worker leases, stale-job publishing and email retry idempotency. Cloud calls and email sending are mocked in the offline tests.

## Current boundaries

- Costs are planning estimates unless the organizer supplies a confirmed price. Vendor booking and payment are outside this application.
- Agent review allows up to three revisions. Every finding is explicitly rechecked and retained with its status, Workhorse response and reviewer reasoning. Open issues remain visible.
- Times use the venue’s local day in 24-hour format.
- Firebase authentication persists on the same browser and origin. Sign out on a shared device. Private browsing, disabled browser storage, revoked sessions or cleared site data can require sign-in again. Event data remains in Firestore.
- Earlier events owned by anonymous identities need an explicit ownership migration to appear under a registered account. They are never assigned to a different user automatically.
- Email **Sent** means Resend accepted the message. Inbox placement and delivery receipts are separate from RSVP state.
