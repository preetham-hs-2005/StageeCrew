"""HTTP authorization and input checks run without cloud access or model calls."""

from unittest.mock import Mock

import pytest
from stageecrew import api


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(api, "db", lambda: None)

    def verify(token):
        if token != "valid-organizer-token":
            raise ValueError("Invalid token")
        return {"uid": "organizer-one"}

    monkeypatch.setattr(api.auth, "verify_id_token", verify)
    api.app.config.update(TESTING=True)
    return api.app.test_client()


@pytest.fixture
def headers():
    return {"Authorization": "Bearer valid-organizer-token"}


def test_private_routes_require_a_valid_session(client):
    response = client.get("/api/events")
    assert response.status_code == 401
    assert response.json["error"]
    assert "no-store" in response.headers["Cache-Control"]


def test_anonymous_tokens_cannot_use_registered_account_routes(client, monkeypatch, headers):
    monkeypatch.setattr(
        api.auth,
        "verify_id_token",
        lambda token: {"uid": "old-anonymous-user", "firebase": {"sign_in_provider": "anonymous"}},
    )
    assert client.get("/api/events", headers=headers).status_code == 401


def test_profile_is_saved_under_the_verified_uid_and_email(client, monkeypatch, headers):
    doc = Mock()
    doc.get.return_value.to_dict.return_value = {
        "display_name": "Alex",
        "email": "alex@example.com",
    }
    database = Mock()
    database.collection.return_value.document.return_value = doc
    monkeypatch.setattr(api, "db", lambda: database)
    monkeypatch.setattr(
        api.auth,
        "verify_id_token",
        lambda token: {"uid": "organizer-one", "email": "alex@example.com"},
    )
    response = client.post(
        "/api/profile", json={"display_name": "Alex", "email": "spoof@example.com"}, headers=headers
    )
    assert response.status_code == 200
    database.collection.assert_called_with("users")
    database.collection.return_value.document.assert_called_with("organizer-one")
    saved = doc.create.call_args.args[0]
    assert saved["email"] == "alex@example.com" and saved["display_name"] == "Alex"
    assert "created_at" in saved


@pytest.mark.parametrize(
    "path,method",
    [
        ("/api/events/other/guests", "get"),
        ("/api/events/other/guests/" + "a" * 64 + "/send", "post"),
        ("/api/events/other/runs", "post"),
    ],
)
def test_an_organizer_cannot_read_or_mutate_another_event(
    client, headers, monkeypatch, path, method
):
    snapshot = Mock(exists=True)
    snapshot.get.return_value = "different-owner"
    monkeypatch.setattr(api, "event_ref", Mock(return_value=Mock(get=Mock(return_value=snapshot))))
    response = getattr(client, method)(path, json={}, headers=headers)
    assert response.status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        [],
        {"title": "Lab", "kind": "Workshop", "date": "2026-12-19", "budget": -1, "guests": 60},
        {"title": "Lab", "kind": "Workshop", "date": "2026-12-19", "budget": 100, "guests": 0},
        {"title": "Lab", "kind": "Workshop", "date": "invalid", "budget": 100, "guests": 1},
    ],
)
def test_invalid_event_intake_is_rejected_before_a_job_is_created(
    client, headers, monkeypatch, body
):
    enqueue = Mock()
    monkeypatch.setattr(api, "enqueue", enqueue)
    response = client.post("/api/events", json=body, headers=headers)
    assert response.status_code == 400
    enqueue.assert_not_called()


def test_invalid_invitation_token_returns_404_without_owner_auth(client, monkeypatch):
    monkeypatch.setattr(api, "event_ref", Mock())
    response = client.post("/api/r/event", json={"token": "invalid", "reply": "Going"})
    assert response.status_code == 404


def test_guest_can_only_submit_the_supported_response_values(client, monkeypatch):
    guest = Mock()
    guest.get.return_value = "Awaiting"
    monkeypatch.setattr(api.guests, "lookup", Mock(return_value=guest))
    monkeypatch.setattr(api, "event_ref", Mock())
    response = client.post("/api/r/event", json={"token": "test-token", "reply": "owner"})
    assert response.status_code == 400
    guest.reference.update.assert_not_called()


@pytest.mark.parametrize("body", [{"answers": "text"}, {"confirmed": "true"}, {"answers": [123]}])
def test_typed_run_payloads_reject_ambiguous_types(client, headers, monkeypatch, body):
    event = Mock()
    event.to_dict.return_value = {"questions": ["When?"], "answers": ["10:00"]}
    monkeypatch.setattr(api, "owned", Mock(return_value=event))
    enqueue = Mock()
    monkeypatch.setattr(api, "enqueue", enqueue)
    assert client.post("/api/events/event/runs", json=body, headers=headers).status_code == 400
    enqueue.assert_not_called()


def test_null_rsvp_cannot_clear_an_existing_guest_reply(client, monkeypatch):
    lookup = Mock()
    monkeypatch.setattr(api.guests, "lookup", lookup)
    assert client.post("/api/r/event", json={"token": "valid", "reply": None}).status_code == 400
    lookup.assert_not_called()
