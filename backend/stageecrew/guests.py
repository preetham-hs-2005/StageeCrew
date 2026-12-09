"""Guest import, ownership-scoped listing and private RSVP links."""

import hashlib
import re
import secrets

from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter
from werkzeug.exceptions import BadRequest, NotFound

from .store import db

REPLIES = {"Going", "Maybe", "Can't go"}
EMAIL = re.compile(r"[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+")


def recipients(raw):
    if not isinstance(raw, str) or len(raw) > 150_000:
        raise BadRequest("Provide a list of email addresses.")
    emails = list(dict.fromkeys(s.strip().lower() for s in re.split(r"[,;\s]+", raw) if s.strip()))
    if not emails or any(len(s) > 254 or not EMAIL.fullmatch(s) for s in emails):
        raise BadRequest("Check each address, then separate addresses with commas or new lines.")
    return emails


def arrival_time(event):
    proposed = (event.get("result") or {}).get("plan", {}).get("guest_arrival")
    return event["brief"].get("guest_arrival") or proposed or "Time to be confirmed"


@firestore.transactional
def create_missing(transaction, addresses):
    snapshots = db().get_all(list(addresses), transaction=transaction)
    existing = {item.id for item in snapshots if item.exists}
    for ref, address in addresses.items():
        if ref.id not in existing:
            transaction.create(
                ref,
                {
                    "email": address,
                    "token": secrets.token_urlsafe(32),
                    "status": "Unsent",
                    "reply": "Awaiting",
                    "replied_at": None,
                },
            )


def prepare(event, emails):
    collection = event.collection("guests")
    addresses = {
        collection.document(hashlib.sha256(address.encode()).hexdigest()): address
        for address in emails
    }
    create_missing(db().transaction(), addresses)


def listing(event):
    return [
        {
            "id": doc.id,
            **{
                k: v
                for k, v in doc.to_dict().items()
                if k in {"email", "token", "status", "reply", "replied_at"}
            },
        }
        for doc in event.collection("guests").order_by("email").stream()
    ]


def lookup(event, token):
    if not isinstance(token, str) or not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        raise NotFound("This invitation link is invalid.")
    matches = list(
        event.collection("guests").where(filter=FieldFilter("token", "==", token)).limit(1).stream()
    )
    if not matches:
        raise NotFound("This invitation link is invalid.")
    return matches[0]
