"""Optional email delivery. Guest links and attendance work independently."""

import html
import os
from datetime import UTC, datetime, timedelta
from hmac import compare_digest

import requests
from google.cloud import firestore
from werkzeug.exceptions import Conflict, Forbidden, NotFound, ServiceUnavailable

from .store import db

PUBLIC_URL = os.getenv("PUBLIC_URL", "https://stageecrew.web.app").rstrip("/")


def ready():
    return all(os.getenv(key) for key in ("RESEND_API_KEY", "INVITE_FROM", "INVITE_SEND_CODE"))


@firestore.transactional
def reserve_send(transaction, ref, event):
    guest = ref.get(transaction=transaction).to_dict()
    if not guest:
        raise NotFound("Guest not found.")
    if guest["status"] == "Sent":
        return None
    if guest["status"] == "Sending" and guest["lease_until"] > datetime.now(UTC):
        raise Conflict("This invite is being sent.")
    invitation = guest.get("invitation") or compose(event, guest)
    transaction.update(
        ref,
        {
            "status": "Sending",
            "invitation": invitation,
            "lease_until": datetime.now(UTC) + timedelta(minutes=2),
        },
    )
    return invitation


def compose(event, guest):
    record = event.get().to_dict()
    brief = record["brief"]
    slots = (record.get("result") or {}).get("plan", {}).get("schedule", [])
    start = min((slot["start"] for slot in slots), default="Time to be confirmed")
    link = f"{PUBLIC_URL}/r/{event.id}#{guest['token']}"
    body = (
        f"<h1>{html.escape(brief['title'])}</h1><p>You’re invited on {brief['date']}.</p>"
        f"<p>{html.escape(brief.get('location') or 'Venue to be confirmed')}</p>"
        f"<p>{html.escape(start)}</p>"
        f'<p><a href="{link}">View invitation and RSVP</a></p>'
    )
    return {
        "from": os.environ["INVITE_FROM"],
        "to": [guest["email"]],
        "subject": f"You're invited to {brief['title']}",
        "html": body,
    }


def send(event, guest_id, code):
    if not ready():
        raise ServiceUnavailable(
            "Email delivery is awaiting sender setup. Personal RSVP links are ready to share."
        )
    if not isinstance(code, str) or not compare_digest(
        code.encode(), os.environ["INVITE_SEND_CODE"].encode()
    ):
        raise Forbidden("Enter the organizer send code.")
    ref = event.collection("guests").document(guest_id)
    payload = reserve_send(db().transaction(), ref, event)
    if not payload:
        return
    try:
        response = requests.post(
            "https://api.resend.com/emails",
            json=payload,
            timeout=12,
            headers={
                "Authorization": "Bearer " + os.environ["RESEND_API_KEY"],
                "Idempotency-Key": f"invite/{event.id}/{guest_id}",
            },
        )
        response.raise_for_status()
    except requests.RequestException as exc:
        ref.update({"status": "Failed"})
        raise ServiceUnavailable(
            "The sender could not accept this invite. Retry from the guest list."
        ) from exc
    ref.update({"status": "Sent"})
