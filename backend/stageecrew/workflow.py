"""Execute a persisted planning job and publish real progress for the stage view."""

import asyncio
import logging
import os
from datetime import UTC, datetime, timedelta

from google.cloud import firestore

from . import agents
from .budget import evaluate
from .store import db, event_ref, job_ref

logger = logging.getLogger(__name__)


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
    for attempt in range(2):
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
            }
        )
        issues = list(dict.fromkeys(checks + audit.issues))
        if not issues or attempt == 1:
            break
        initial_findings = issues
        stage("reviewer", "Returned draft for revision", "\n".join(issues))
        stage("workhorse", "Revising the flagged items", "\n".join(issues))
        plan = await agents.draft({**context, "first_draft": plan.model_dump(), "fix": issues})
    stage("reviewer", "Review complete", audit.summary)
    outcome = {
        "plan": plan.model_dump(),
        "totals": totals,
        "issues": issues,
        "review": audit.summary,
        "initial_findings": initial_findings,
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
