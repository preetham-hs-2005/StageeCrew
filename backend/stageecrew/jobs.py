"""Reserve a planning run and submit it for background processing."""

import os
from datetime import UTC, datetime, timedelta
from threading import Thread
from uuid import uuid4

from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter
from werkzeug.exceptions import BadRequest, Conflict, Forbidden, TooManyRequests

from .store import db, job_ref


def confirmed(event):
    return sum(
        1
        for _ in event.collection("guests")
        .where(filter=FieldFilter("reply", "==", "Going"))
        .select([])
        .stream()
    )


@firestore.transactional
def enqueue(tx, ref, owner, kind, answers, brief=None, use_confirmed=False):
    snapshot = ref.get(transaction=tx)
    event = snapshot.to_dict() or {}
    if event and event["owner"] != owner:
        raise Forbidden()
    previous_id = event.get("active_job")
    if previous_id:
        previous = job_ref(previous_id).get(transaction=tx).to_dict()
        if (
            previous
            and previous["status"] in {"queued", "running"}
            and previous["created_at"] > datetime.now(UTC) - timedelta(minutes=9)
        ):
            raise Conflict("Your crew already has a run in progress.")
    brief = brief or event["brief"]
    headcount = confirmed(ref) if use_confirmed else brief["guests"]
    if headcount < 1:
        raise BadRequest("At least one guest must choose Going before replanning.")
    if kind == "plan":
        questions = event.get("questions", [])
        if (
            not questions
            or len(answers) != len(questions)
            or any(not isinstance(a, str) or not a.strip() or len(a) > 1200 for a in answers)
        ):
            raise BadRequest("Answer each crew question, or enter Unknown.")
    day = datetime.now(UTC).date().isoformat()
    usage = db().collection("daily_usage").document(owner + "_" + day)
    count = (usage.get(transaction=tx).to_dict() or {}).get("runs", 0)
    if count >= 50:
        raise TooManyRequests("This account has reached its daily planning limit.")
    tx.set(usage, {"runs": count + 1})
    job = job_ref(uuid4().hex)
    pairs = [
        {"question": q["prompt"], "answer": a} for q, a in zip(event.get("questions", []), answers)
    ]
    tx.set(
        job,
        {
            "kind": kind,
            "event_id": ref.id,
            "brief": brief,
            "headcount": headcount,
            "confirmed_only": use_confirmed,
            "answers": pairs,
            "status": "queued",
            "role": "mastermind",
            "trace": [],
            "created_at": firestore.SERVER_TIMESTAMP,
        },
    )
    tx.set(
        ref,
        {
            "owner": owner,
            "brief": brief,
            "active_job": job.id,
            "answers": answers,
            "updated_at": firestore.SERVER_TIMESTAMP,
        },
        merge=True,
    )
    return job.id


def local_dispatch(job):
    if os.getenv("LOCAL_WORKER") == "1":
        from .workflow import process_job

        Thread(target=process_job, args=(job,), daemon=True).start()
