# StageeCrew

StageeCrew is an AI event production studio. An organizer opens the site, answers questions about the event, watches three agents prepare and review a plan, and shares personal RSVP links. The browser keeps the organizer session across refreshes.

**[Open the deployed studio](https://stageecrew.web.app)**

The stage can be orbited by dragging, viewed from three camera presets, and lit in Ember, Ultraviolet or Aurora. Select a crew sculpture to spotlight an agent. The budget and guest dashboard include rotatable 3D allocation charts with selectable categories. Event cards and the guest invitation respond to pointer movement. A saved Going reply triggers a confetti animation. Motion controls and the device’s reduced-motion preference govern the animated stage.

## Try the judge’s flow

1. Create a workshop for 60 guests with a ₹15,000 budget. Give it a name, date and venue.
2. Answer Mastermind’s four or five follow-up questions. For a concrete budget example, specify a ₹4,000 room and lunch at ₹80 per guest.
3. Open the schedule, budget, checklist and review. The budget shows quantities, unit costs, essential costs, confirmed or estimated prices, and remaining funds. For the room and lunch alone, ₹6,200 remains.
4. Open **Guest list**, enter an email address, and choose **Prepare personal links**. Open the personal link in another browser or on a phone. Change the reply from Going to Maybe and watch the organizer’s totals update.
5. Change the reply back to Going and choose **Replan for confirmed**. The crew works from the confirmed headcount and keeps the original estimate and guest links.

**Delivery status.** Personal links and RSVP tracking work on the public deployment. The email provider decision is open. An optional Resend adapter is included. The live portal marks invitations Unsent until a sender is configured and accepts a send request.

## How the crew works

| Role | Responsibility |
| --- | --- |
| Mastermind | Reads the brief, interviews the organizer, then assigns the schedule, budget and checklist work. |
| Workhorse | Produces structured event data and revises a draft when the reviewer flags issues. |
| Devil’s Advocate | Compares the plan to the answers, headcount, timing and computed totals. Reviews the revised draft once and exposes any remaining findings. |

Each role runs as a Google ADK `LlmAgent` backed by Gemini on Vertex AI. Pydantic validates model responses. Python calculates budget amounts in paise, detects overlapping programme slots and flags overspending independently of Gemini. Firestore records real agent handoffs. The three-dimensional stage and activity panel follow those recorded states.

## Repository layout

```text
backend/
  main.py                HTTP and Firestore Cloud Function entry points
  local.py               Uvicorn entry point for local development
  stageecrew/
    api.py               Organizer and guest HTTP endpoints
    jobs.py              Queueing, concurrency checks and local dispatch
    workflow.py          Agent handoffs, revision loop and result persistence
    agents.py            ADK roles, instructions and Gemini calls
    models.py            Typed event and plan contracts
    budget.py            Independent money and schedule checks
    guests.py            Guest import and private invitation lookup
    delivery.py          Optional email sender and idempotent send handling
    store.py             Firebase Admin and Firestore references
frontend/src/
  pages/                 Organizer studio and event library
  planning/              Intake, follow-up questions, plan and review
  guests/                Host guest list and mobile RSVP page
  ui/                    Shared controls and interactive Three.js stage
scripts/                 Deployment and opt-in live verification
tests/                   Offline regression tests
```

## Runtime and data boundaries

Firebase Hosting serves the React/Vite frontend and routes `/api/**` to the Python API Cloud Function. Firebase anonymous authentication identifies each organizer without a sign-in screen. Clearing browser storage or opening a different browser creates a separate workspace.

- **Events** hold the original brief, follow-up answers, active job and latest plan.
- **Jobs** hold an immutable input snapshot, progress trace and final output. A Firestore creation event starts the private planner function. Reloading the browser reconnects to the run. A transaction prevents a superseded job from overwriting a newer event plan.
- **Guests** belong to an event. Reimporting an address preserves its invitation token and RSVP. Each guest link contains a random token in the URL fragment. The guest endpoint returns that event’s invitation details and that guest’s current reply.
- **Access** is checked in the API. Browser clients have no direct Firestore access. Gemini calls use the runtime service account. The committed Firebase web config identifies the public browser app.

## Run locally

Use Python 3.12, Node.js 22.12+ or 24, and a Google Cloud account with access to the project’s Firestore and Vertex AI resources. The Vite development server forwards `/api` to Uvicorn. Local development against the configured project creates real event records and uses Gemini.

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

## Deploy and verify

The established project is `stageecrew`, with Firebase Hosting, anonymous auth, Firestore Native in `us-central1`, two second-generation Python Cloud Functions, and Vertex AI. Use an account with deployment access for both CLIs. The runtime service account has Firestore and Vertex AI access. Eventarc can invoke the private worker.

```powershell
./scripts/deploy.ps1
.venv/Scripts/python -m pytest -q
npm --prefix frontend run build
```

The optional live test creates a test event and uses Gemini. It exercises the deployed interview, drafting and review, rupee arithmetic, duplicate guest import, changed RSVP, guest-list isolation, invalid links and confirmed-headcount replanning. Its test email address receives no message.

```powershell
.venv/Scripts/python scripts/smoke.py --replan
```

### Optional email delivery

To activate the included adapter after choosing Resend, configure the verified sender address in `INVITE_FROM` and bind `RESEND_API_KEY` and `INVITE_SEND_CODE` from Google Secret Manager to the **API function**. The organizer provides the send code only when sending. These values belong on the server. Each recipient has an independent delivery status and a stable provider idempotency key. “Sent” means the provider accepted the message. The guest’s RSVP is tracked separately.
