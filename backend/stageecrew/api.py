"""Organizer routes authenticate anonymous Firebase users; guest routes use private links."""

import re
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from firebase_admin import auth
from flask import Flask, g, jsonify, request
from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter
from pydantic import ValidationError
from werkzeug.exceptions import (
    BadRequest,
    HTTPException,
    NotFound,
    Unauthorized,
)

from . import delivery, guests
from .jobs import enqueue, local_dispatch
from .models import EventBrief
from .store import db, event_ref, job_ref

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 500_000


def payload():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise BadRequest("Send a JSON object.")
    return data


@app.before_request
def authenticate():
    if request.path.startswith("/api/r/") or request.path == "/api/health":
        return
    token = request.headers.get("Authorization", "").removeprefix("Bearer ")
    db()
    try:
        g.uid = auth.verify_id_token(token)["uid"]
    except (ValueError, auth.InvalidIdTokenError) as exc:
        raise Unauthorized("Your organizer session expired. Reload to reconnect.") from exc


@app.after_request
def private_response(response):
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.errorhandler(HTTPException)
def http_error(error):
    return jsonify(error=error.description), error.code


@app.errorhandler(ValidationError)
def input_error(error):
    issue = error.errors()[0]
    return jsonify(error=f"{'.'.join(map(str, issue['loc']))}: {issue['msg']}"), 400


def owned(event_id):
    snapshot = event_ref(event_id).get()
    if not snapshot.exists or snapshot.get("owner") != g.uid:
        raise NotFound("Event not found in this browser’s workspace.")
    return snapshot


@app.get("/api/health")
def health():
    return {"service": "StageeCrew", "status": "ok"}


@app.route("/api/events", methods=["POST", "GET"])
def events():
    if request.method == "GET":
        docs = db().collection("events").where(filter=FieldFilter("owner", "==", g.uid)).stream()
        return {
            "events": sorted(
                [
                    {
                        "id": d.id,
                        "brief": d.get("brief"),
                        "updated_at": d.get("updated_at").isoformat(),
                    }
                    for d in docs
                ],
                key=lambda d: d["updated_at"],
                reverse=True,
            )
        }
    brief = EventBrief.model_validate(payload()).model_dump(mode="json")
    ref = event_ref(uuid4().hex)
    job = enqueue(db().transaction(), ref, g.uid, "interview", [], brief=brief)
    local_dispatch(job)
    return {"id": ref.id}, 201


@app.get("/api/events/<event_id>")
def get_event(event_id):
    snapshot = owned(event_id)
    event = snapshot.to_dict()
    job = job_ref(event["active_job"]).get().to_dict()
    fields = ("kind", "status", "role", "trace", "error", "confirmed_only")
    stalled = job["status"] in {"queued", "running"} and job["created_at"] < datetime.now(
        UTC
    ) - timedelta(minutes=9)
    return {
        "id": event_id,
        **{k: v for k, v in event.items() if k != "owner"},
        "job": {**{k: job[k] for k in fields if k in job}, "stalled": stalled},
        "delivery_ready": bool(delivery.ready()),
    }


@app.post("/api/events/<event_id>/runs")
def new_run(event_id):
    event = owned(event_id)
    data = payload()
    kind = "plan" if event.to_dict().get("questions") else "interview"
    answers = data.get("answers", event.to_dict().get("answers", []))
    if not isinstance(answers, list):
        raise BadRequest("Provide answers as a list.")
    job = enqueue(
        db().transaction(),
        event.reference,
        g.uid,
        kind,
        answers,
        use_confirmed=data.get("confirmed") is True,
    )
    local_dispatch(job)
    return {"id": job}, 202


@app.route("/api/events/<event_id>/guests", methods=["GET", "POST"])
def guest_list(event_id):
    ref = owned(event_id).reference
    if request.method == "POST":
        data = payload()
        emails = guests.recipients(data.get("emails"))
        if len(emails) > 100:
            raise BadRequest("Import up to 100 addresses per request.")
        guests.prepare(ref, emails)
    return {"guests": guests.listing(ref)}


@app.post("/api/events/<event_id>/guests/<guest_id>/send")
def send_invite(event_id, guest_id):
    ref = owned(event_id).reference
    if not re.fullmatch("[0-9a-f]{64}", guest_id):
        raise NotFound()
    delivery.send(ref, guest_id, payload().get("code", ""))
    return {"status": "Sent"}


@app.route("/api/r/<event_id>", methods=["POST"])
def guest_rsvp(event_id):
    data = payload()
    ref = event_ref(event_id)
    guest = guests.lookup(ref, data.get("token"))
    reply = guest.get("reply")
    if "reply" in data:
        reply = data["reply"]
        if not isinstance(reply, str) or reply not in guests.REPLIES:
            raise BadRequest("Choose one of the three RSVP options.")
        guest.reference.update({"reply": reply, "replied_at": firestore.SERVER_TIMESTAMP})
    event = ref.get().to_dict()
    brief = event["brief"]
    slots = (event.get("result") or {}).get("plan", {}).get("schedule", [])
    return {
        "title": brief["title"],
        "date": brief["date"],
        "kind": brief["kind"],
        "location": brief.get("location"),
        "time": min((s["start"] for s in slots), default=""),
        "reply": reply,
    }
