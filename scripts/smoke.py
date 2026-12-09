"""Exercise the deployed app using disposable anonymous organizers and a test guest.

Run manually from the repository root. This creates one event and runs real Gemini jobs.
The test never requests email delivery.
"""

import argparse
import json
import time
from pathlib import Path

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


class Browser:
    def __init__(self, url, key):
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
        account = requests.post(
            "https://identitytoolkit.googleapis.com/v1/accounts:signUp",
            params={"key": key},
            json={"returnSecureToken": True},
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


def run(url, replan):
    key = json.loads(
        (Path(__file__).resolve().parents[1] / "frontend/src/firebase-config.json").read_text(
            encoding="utf-8-sig"
        )
    )["apiKey"]
    host = Browser(url, key)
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
    check(4 <= len(event["questions"]) <= 5, "Expected four or five questions.")
    answer = (
        "The room is booked for ₹4,000, 09:00–15:00, with a projector and two volunteers. "
        "Lunch is ₹80 per attendee. Provide paper and pens. Focus on hands-on design."
    )
    host.request("POST", path + "/runs", {"answers": [answer for _ in event["questions"]]})
    event = host.wait(path)
    result = event["result"]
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
    people = host.request(
        "POST", path + "/guests", {"emails": "demo@example.com, DEMO@example.com"}
    )["guests"]
    check(len(people) == 1 and people[0]["status"] == "Unsent", "Guest import was not unique.")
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
    print("Passed deployed planning, budget, guest isolation and RSVP checks.", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="https://stageecrew.web.app")
    parser.add_argument("--replan", action="store_true")
    args = parser.parse_args()
    run(args.url, args.replan)
