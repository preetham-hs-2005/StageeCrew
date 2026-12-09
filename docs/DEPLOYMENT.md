# Setup and deployment

## Deployed resources

| Setting | Value |
| --- | --- |
| Primary website | https://stagecrew.tech |
| Sender | StageCrew <invites@stagecrew.tech> |
| Google Cloud project ID | stageecrew |
| Project display name | StageCrew |
| Hosting site ID | stageecrew |
| Firestore database / location | (default) / us-central1 |
| API function | stageecrew-api, Python 3.12, second generation |
| Planner function | stageecrew-planner, Python 3.12, second generation |
| Runtime service account | stageecrew-app@stageecrew.iam.gserviceaccount.com |
| Gemini model default | gemini-3.1-flash-lite through Vertex AI |
| Secret | RESEND_API_KEY |

The Firebase fallback hostname continues to resolve. The canonical link, invitation default, smoke-test default and project documentation use stagecrew.tech.

## Custom domain

The custom domain belongs to the Firebase Hosting site in the established project. DNS points the apex A record to 199.36.158.100, with the ownership TXT record hosting-site=stageecrew. Firebase serves the HTTPS certificate and manages renewal.

Check HTTPS, the SPA entry route and the API independently.

```powershell
Invoke-WebRequest https://stagecrew.tech
Invoke-RestMethod https://stagecrew.tech/api/health
Resolve-DnsName stagecrew.tech -Type A
```

Firebase Authentication must include stagecrew.tech in its authorized domains. The deployed project has email/password sign-in enabled and anonymous sign-in disabled.

## Required access

Use a project with billing and these services enabled.

- Firebase Hosting, Authentication and Firestore
- Cloud Functions, Cloud Run, Cloud Build, Artifact Registry and Eventarc
- Vertex AI and Secret Manager

The runtime service account needs Firestore and Vertex AI access. The API function’s service account needs Secret Manager access to the Resend key. Eventarc’s trigger identity needs permission to invoke the private planner.

The registered Auth account UID is the owner key for profile and event records. Browser clients have no direct Firestore permissions.

## Email configuration

The stagecrew.tech sending domain must be verified in Resend. The API function binds the existing RESEND_API_KEY secret and uses INVITE_FROM=StageCrew <invites@stagecrew.tech> plus PUBLIC_URL=https://stagecrew.tech.

Add secret values through Secret Manager or stdin. Keep secret values out of source files, command arguments and committed output. The browser’s Firebase web config is public application configuration and grants no Firestore data access.

A recipient is marked Sent when Resend accepts the request. The application maintains the RSVP separately. A failed request can be retried using the same idempotency key.

## Redeploy this project

The deployment script updates the established resources. It preserves the account-based data model and binds the existing email secret to the API function.

```powershell
./scripts/deploy.ps1
# Target one part when appropriate.
./scripts/deploy.ps1 -Target backend
./scripts/deploy.ps1 -Target hosting
```

The frontend uses a committed lockfile. Functions use pinned direct Python dependencies in backend/requirements.txt.

## Local development

1. Use Python 3.12, Node.js 24 and the Google Cloud CLI.
2. Authenticate Application Default Credentials with a project-authorized account.
3. Install backend/requirements-dev.txt in a virtual environment.
4. Start Uvicorn using backend/local.py.
5. Run npm ci and npm run dev in frontend.
6. Sign in with a Firebase email/password account. Localhost must be an authorized Auth domain.

The local worker dispatches the same planning logic in a thread. Hosted planning uses the Firestore event trigger. Both modes use Firestore and real Gemini calls with the configured project.

## Verify a release

```powershell
.venv/Scripts/python -m pytest -q
uv tool run ruff check backend tests scripts
uv tool run ruff format --check backend tests scripts
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix frontend audit --audit-level=high
.venv/Scripts/python scripts/smoke.py --url https://stagecrew.tech --replan
```

The smoke test creates QA Auth accounts and Firestore records. Generated QA credentials stay in process memory and are never written to the repo. Email sending happens only when --send-test-to is explicitly supplied.

Run the UI accessibility scan in a Playwright CLI session. It initializes axe on the current origin and scans the current screen. Firebase restores the persistent account session after the scanner’s initial reload.

```powershell
npx --package @playwright/cli playwright-cli -s=review open https://stagecrew.tech --browser=chrome
npx --package @playwright/cli playwright-cli -s=review run-code --filename=scripts/audit-ui.js
```

Navigate through the app, sign in and run the scan on the screens under review. Its JSON output includes violations and items requiring manual review. Automated checks are complemented by keyboard, reduced-motion, mobile-layout and real-flow checks.

## Operational limits

The API allows up to 50 planning runs and 1,000 invitation attempts per account per UTC day. Hosting API requests are short-lived. Long agent work runs in the private function. The function deployment bounds the number of instances.

Firebase sign-in persists after refresh and browser reopening on the same browser profile and origin. IndexedDB is preferred, with SDK-managed localStorage as a fallback. Sign-out, account/session invalidation, private browsing or cleared/disabled storage can require sign-in again. Event data remains in Firestore and is never stored in a client event cache. Older anonymous-owned events require a verified ownership migration before they can appear under a registered account.

The review workflow permits three revisions and four independent reviews. Every finding is retained and explicitly verified. Items needing host information or still unresolved at the limit remain visible with reasons. Existing saved plans keep their original review history; newly generated plans use the expanded review workflow.
