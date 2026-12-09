"""Production targets for Google Cloud Functions (2nd gen)."""

import functions_framework
from stageecrew.api import app


@functions_framework.http
def api(request):
    with app.request_context(request.environ):
        return app.full_dispatch_request()


@functions_framework.cloud_event
def plan_job(event):
    from stageecrew.workflow import process_job

    subject = event["subject"]
    prefix = "documents/jobs/"
    if subject.startswith(prefix):
        process_job(subject[len(prefix) :])
