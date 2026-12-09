"""Execute a persisted planning job and publish real progress for the stage view."""

import asyncio
import logging
import os
from datetime import UTC, datetime, timedelta

from google.cloud import firestore

from . import agents
from .budget import evaluate
from .feedback import reconcile
from .store import db, event_ref, job_ref

logger = logging.getLogger(__name__)
MAX_REVISIONS = 3


def now():
    return datetime.now(UTC)


@firestore.transactional
def claim(transaction, ref):
    job = ref.get(transaction=transaction).to_dict()
    if not job or job["status"] in {"done", "failed"}:
        return None
    if job.get("lease_until") and job["lease_until"] > now():
        return None
    transaction.update(ref, {"status": "running", "lease_until": now() + timedelta(minutes=8)})
    return job


@firestore.transactional
def publish(transaction, event, ref, event_fields, job_fields):
    """A delayed older job may finish, but only the active run can change the event."""
    active = event.get(transaction=transaction).get("active_job")
    transaction.update(ref, {"status": "done", "finished_at": now(), **job_fields})
    if active == ref.id:
        transaction.update(event, event_fields)


async def run_work(ref, job):
    event = event_ref(job["event_id"])
    context = {
        "brief": {**job["brief"], "guests": job["headcount"]},
        "original_guest_estimate": job["brief"]["guests"],
        "headcount": job["headcount"],
        "answers": job["answers"],
    }
    trace = []

    def stage(role, message, detail=None):
        trace.append(
            {
                "role": role,
                "message": message,
                "detail": detail or "",
                "at": now().isoformat(),
            }
        )
        ref.update({"role": role, "trace": trace})

    if job["kind"] == "interview":
        stage("mastermind", "Reading your event brief")
        questions = (await agents.interview(context["brief"])).model_dump()["questions"]
        publish(db().transaction(), event, ref, {"questions": questions}, {})
        return

    stage("mastermind", "Assigning the planning work")
    assignment = await agents.assignments(context)
    context["assignments"] = assignment.tasks
    stage("mastermind", "Assignments ready", "\n".join(assignment.tasks))
    stage(
        "workhorse",
        "Building the schedule, budget and checklist",
    )
    plan = await agents.draft(context)
    initial_findings = []
    findings = []
    review_history = []
    for attempt in range(MAX_REVISIONS + 1):
        totals, checks = evaluate(plan, context["brief"]["budget"])
        stage("workhorse", "Revised draft ready" if attempt else "First draft ready", plan.summary)
        stage(
            "reviewer",
            "Checking the revised plan" if attempt else "Auditing the first draft",
            plan.summary,
        )
        audit = await agents.review(
            {
                **context,
                "draft": plan.model_dump(),
                "budget_totals": totals,
                "computed_findings": checks,
                "review_findings": findings,
            }
        )
        findings = reconcile(findings, audit, checks, plan, attempt + 1)
        unresolved = [finding for finding in findings if finding["status"] != "resolved"]
        issues = [finding["issue"] for finding in unresolved]
        review_history.append(
            {"round": attempt + 1, "summary": audit.summary, "findings": findings}
        )
        if not attempt:
            initial_findings = issues
        if not issues:
            stop_reason = "passed"
            break
        if all(finding["status"] == "needs_input" for finding in unresolved):
            stop_reason = "needs_input"
            break
        if attempt == MAX_REVISIONS:
            stop_reason = "revision_limit"
            break
        stage("reviewer", "Returned draft for revision", "\n".join(issues))
        stage("workhorse", f"Revision {attempt + 1}: addressing every finding", "\n".join(issues))
        plan = await agents.draft(
            {
                **context,
                "first_draft": plan.model_dump(),
                "fix": issues,
                "review_findings": findings,
            }
        )
    stage(
        "reviewer",
        "All findings verified"
        if not issues
        else "Review finished with findings needing attention",
        audit.summary,
    )
    outcome = {
        "plan": plan.model_dump(),
        "totals": totals,
        "issues": issues,
        "review": audit.summary,
        "initial_findings": initial_findings,
        "feedback": findings,
        "review_history": review_history,
        "revision_count": attempt,
        "stop_reason": stop_reason,
        "headcount": context["headcount"],
        "run_id": ref.id,
    }
    publish(db().transaction(), event, ref, {"result": outcome}, {"result": outcome})


def process_job(job_id):
    os.environ.setdefault("GOOGLE_GENAI_USE_VERTEXAI", "true")
    os.environ.setdefault("GOOGLE_CLOUD_LOCATION", "global")
    os.environ.setdefault("GOOGLE_CLOUD_PROJECT", "stageecrew")
    ref = job_ref(job_id)
    job = claim(db().transaction(), ref)
    if job:
        try:
            asyncio.run(asyncio.wait_for(run_work(ref, job), timeout=390))
        except Exception:
            logger.exception("Planning job %s failed", ref.id)
            ref.update(
                {
                    "status": "failed",
                    "error": "The crew could not finish this run. Retry to start a fresh pass.",
                }
            )
