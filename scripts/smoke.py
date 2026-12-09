"""Exercise the deployed app using registered QA organizers and a test guest.

Run manually from the repository root. This creates one event and runs real Gemini jobs.
Email delivery is requested only with the explicit --send-test-to option.
"""

import argparse
import json
import secrets
import time
from pathlib import Path
from uuid import uuid4

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


class Browser:
    def __init__(self, url, key, credentials=None):
        self.api = url.rstrip("/") + "/api"
        self.session = requests.Session()
        self.session.mount(
            "https://",
            HTTPAdapter(
                max_retries=Retry(
                    total=3,
                    backoff_factor=0.5,
                    allowed_methods={"GET"},
                    status_forcelist=(502, 503, 504),
                )
            ),
        )
        self.credentials = credentials or (
            f"qa-{uuid4().hex}@example.com",
            secrets.token_urlsafe(24),
        )
        action = "signInWithPassword" if credentials else "signUp"
        account = requests.post(
            f"https://identitytoolkit.googleapis.com/v1/accounts:{action}",
            params={"key": key},
            json={
                "returnSecureToken": True,
                "email": self.credentials[0],
                "password": self.credentials[1],
            },
            timeout=25,
        )
        account.raise_for_status()
        self.session.headers["Authorization"] = "Bearer " + account.json()["idToken"]

    def request(self, method, path, body=None):
        response = self.session.request(method, self.api + path, json=body, timeout=55)
        if not response.ok:
            raise RuntimeError(
                f"{method} {path} returned {response.status_code}: {response.text[:250]}"
            )
        return response.json()

    def wait(self, path):
        deadline = time.monotonic() + 540
        previous = None
        while time.monotonic() < deadline:
            event = self.request("GET", path)
            job = event["job"]
            stage = (job["kind"], job["role"], job["status"])
            if stage != previous:
                print(" / ".join(stage), flush=True)
                previous = stage
            if job["status"] == "done":
                return event
            check(job["status"] != "failed", job.get("error", "Run failed"))
            time.sleep(3)
        raise TimeoutError("The planning run did not finish.")


def run(url, replan, send_test_to=None):
    key = json.loads(
        (Path(__file__).resolve().parents[1] / "frontend/src/firebase-config.json").read_text(
            encoding="utf-8-sig"
        )
    )["apiKey"]
    host = Browser(url, key)
    host.request("POST", "/profile", {"display_name": "QA event organizer"})
    brief = {
        "title": "Campus design workshop",
        "kind": "Workshop",
        "date": "2026-12-19",
        "location": "Main auditorium",
        "guest_arrival": "10:00",
        "guests": 60,
        "budget": 15000,
    }
    event_id = host.request("POST", "/events", brief)["id"]
    path = "/events/" + event_id
    event = host.wait(path)
    returning = Browser(url, key, host.credentials)
    check(
        any(item["id"] == event_id for item in returning.request("GET", "/events")["events"]),
        "The same account could not reopen its Firestore event in a fresh session.",
    )
    check(4 <= len(event["questions"]) <= 5, "Expected four or five questions.")
    answer = (
        "The room is booked for ₹4,000, 09:00–15:00, with a projector and two volunteers. "
        "Lunch is ₹80 per attendee. Provide paper and pens. Focus on hands-on design."
    )
    host.request("POST", path + "/runs", {"answers": [answer for _ in event["questions"]]})
    event = host.wait(path)
    result = event["result"]
    check("feedback" in result and "review_history" in result, "Missing per-finding review record.")
    known_findings = set()
    for review_round in result["review_history"]:
        current_ids = {row["id"] for row in review_round["findings"]}
        check(known_findings <= current_ids, "A reviewer finding disappeared between rounds.")
        known_findings = current_ids
    check(
        result["issues"]
        == [row["issue"] for row in result["feedback"] if row["status"] != "resolved"],
        "The final open findings do not match the feedback record.",
    )
    check(
        {s["role"] for s in event["job"]["trace"]} == {"mastermind", "workhorse", "reviewer"},
        "Missing agent handoff.",
    )
    allocated = sum(x["amount"] for x in result["totals"]["items"])
    check(
        abs(brief["budget"] - allocated - result["totals"]["remaining"]) < 0.01,
        "Budget did not reconcile.",
    )
    check(result["plan"]["schedule"] and result["plan"]["checklist"], "Missing planning output.")
    address = send_test_to or "demo@example.com"
    people = host.request("POST", path + "/guests", {"emails": f"{address}, {address.upper()}"})[
        "guests"
    ]
    check(len(people) == 1 and people[0]["status"] == "Unsent", "Guest import was not unique.")
    if send_test_to:
        host.request("POST", path + "/guests/" + people[0]["id"] + "/send", {})
        sent = host.request("GET", path + "/guests")["guests"][0]
        check(sent["status"] == "Sent", "The email provider did not accept the invitation.")
        print("Test invitation accepted by the email provider.", flush=True)
    token = people[0]["token"]
    guest_api = host.api + "/r/" + event_id
    for reply in ("Going", "Maybe", "Going"):
        response = requests.post(guest_api, json={"token": token, "reply": reply}, timeout=30)
        response.raise_for_status()
        check(response.json()["reply"] == reply, "Guest reply did not update.")
        check(
            response.json()["time"] == event["invitation_time"] == "10:00",
            "Guest arrival time differs between the preview and RSVP page.",
        )
        rows = host.request("GET", path + "/guests")["guests"]
        check(
            len(rows) == 1 and rows[0]["reply"] == reply and rows[0]["replied_at"],
            "Organizer did not receive the RSVP.",
        )
    other = Browser(url, key)
    check(
        other.session.get(other.api + path + "/guests", timeout=30).status_code == 404,
        "Guest list accessible across organizers.",
    )
    check(
        requests.post(guest_api, json={"token": "invalid"}, timeout=30).status_code == 404,
        "Invalid invite accepted.",
    )
    if replan:
        host.request("POST", path + "/runs", {"confirmed": True})
        revised = host.wait(path)
        check(
            revised["result"]["headcount"] == 1 and revised["brief"]["guests"] == 60,
            "Confirmed replan changed the original brief.",
        )
        check(
            host.request("GET", path + "/guests")["guests"][0]["token"] == token,
            "Replan invalidated the invitation.",
        )
    print(
        "Passed account sign-in, Firestore persistence, planning, budget, guest isolation and RSVP checks.",
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="https://stagecrew.tech")
    parser.add_argument("--replan", action="store_true")
    parser.add_argument("--send-test-to", help="Send one real invitation to this address.")
    args = parser.parse_args()
    run(args.url, args.replan, args.send_test_to)
