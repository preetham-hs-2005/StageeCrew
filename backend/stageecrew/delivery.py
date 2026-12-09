"""Optional email delivery. Guest links and attendance work independently."""

import html
import os
from datetime import UTC, datetime, timedelta

import requests
from google.cloud import firestore
from werkzeug.exceptions import Conflict, NotFound, ServiceUnavailable, TooManyRequests

from .guests import arrival_time
from .store import db

PUBLIC_URL = os.getenv("PUBLIC_URL", "https://stageecrew.web.app").rstrip("/")


def ready():
    return bool(os.getenv("RESEND_API_KEY"))


@firestore.transactional
def reserve_send(transaction, ref, event):
    guest = ref.get(transaction=transaction).to_dict()
    if not guest:
        raise NotFound("Guest not found.")
    if guest["status"] == "Sent":
        return None
    if guest["status"] == "Sending" and guest["lease_until"] > datetime.now(UTC):
        raise Conflict("This invite is being sent.")
    owner = event.get(transaction=transaction).get("owner")
    quota = (
        db()
        .collection("delivery_usage")
        .document(owner + "_" + datetime.now(UTC).date().isoformat())
    )
    used = (quota.get(transaction=transaction).to_dict() or {}).get("sends", 0)
    if used >= 1000:
        raise TooManyRequests("This organizer has reached the daily invitation limit.")
    invitation = guest.get("invitation") or compose(event, guest)
    transaction.set(quota, {"sends": used + 1})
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
    start = arrival_time(record)
    link = f"{PUBLIC_URL}/r/{event.id}#{guest['token']}"
    title = html.escape(brief["title"])
    venue = html.escape(brief.get("location") or "Venue to be confirmed")
    body = (
        '<div style="background:#f3f1fb;padding:40px 16px;font-family:Arial,sans-serif;color:#242135">'
        '<div style="max-width:520px;margin:auto;background:white;border-radius:16px;overflow:hidden">'
        '<div style="padding:24px 30px;background:#c5baff;font-size:22px;font-weight:bold">StageCrew</div>'
        '<div style="padding:30px"><p style="font-size:11px;letter-spacing:2px;color:#81758d">YOU’RE ON THE LIST</p>'
        f'<h1 style="font-size:36px;font-weight:500;letter-spacing:-1px">{title}</h1>'
        f'<p style="color:#81758d">{brief["date"]} · {html.escape(start)}</p>'
        f'<p style="color:#81758d">{venue}</p>'
        '<p style="margin:28px 0">A little something to look forward to. Let your host know if you can make it.</p>'
        f'<a href="{link}" style="display:inline-block;border-radius:30px;background:#4235ed;color:white;'
        'padding:15px 24px;text-decoration:none">View invitation &amp; RSVP</a>'
        '<p style="font-size:12px;color:#998ca5;margin-top:30px">Your personal link lets you change your reply anytime.</p>'
        "</div></div></div>"
    )
    return {
        "from": os.getenv("INVITE_FROM", "StageCrew <invites@stagecrew.tech>"),
        "to": [guest["email"]],
        "subject": f"You're invited to {brief['title']}",
        "html": body,
        "text": f"You're invited to {brief['title']} on {brief['date']} at {start}. "
        f"{brief.get('location') or 'Venue to be confirmed'}. RSVP: {link}",
    }


def send(event, guest_id):
    if not ready():
        raise ServiceUnavailable(
            "Email delivery is awaiting sender setup. Personal RSVP links are ready to share."
        )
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
