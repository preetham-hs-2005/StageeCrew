from unittest.mock import Mock

import pytest
import requests
from stageecrew import delivery
from stageecrew.delivery import compose, ready
from werkzeug.exceptions import ServiceUnavailable


def test_invitation_uses_stagecrew_sender_and_escapes_event_content(monkeypatch):
    monkeypatch.setenv("INVITE_FROM", "StageCrew <invites@stagecrew.tech>")
    event = Mock(id="launch")
    event.get.return_value.to_dict.return_value = {
        "brief": {
            "title": "<script>Launch</script>",
            "date": "2026-12-19",
            "location": "Design & ideas",
            "guest_arrival": "10:00",
        }
    }
    email = compose(event, {"email": "guest@example.com", "token": "private"})
    assert email["from"] == "StageCrew <invites@stagecrew.tech>"
    assert email["to"] == ["guest@example.com"]
    assert "&lt;script&gt;" in email["html"] and "<script>" not in email["html"]
    assert "10:00" in email["html"] and "/r/launch#private" in email["text"]


def test_delivery_is_ready_when_the_server_key_is_present(monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    assert not ready()
    monkeypatch.setenv("RESEND_API_KEY", "test")
    assert ready()


def test_an_already_sent_invitation_is_not_reserved_again():
    ref, transaction = Mock(), Mock()
    ref.get.return_value.to_dict.return_value = {"status": "Sent"}
    assert delivery.reserve_send.to_wrap(transaction, ref, Mock()) is None
    transaction.set.assert_not_called()
    transaction.update.assert_not_called()


def test_network_retry_reuses_the_provider_idempotency_key(monkeypatch):
    monkeypatch.setenv("RESEND_API_KEY", "test-only")
    monkeypatch.setattr(delivery, "db", Mock())
    monkeypatch.setattr(delivery, "reserve_send", Mock(return_value={"to": ["guest@example.com"]}))
    event = Mock(id="event-one")
    guest = event.collection.return_value.document.return_value
    post = Mock(side_effect=[requests.Timeout("Provider timed out"), Mock()])
    monkeypatch.setattr(delivery.requests, "post", post)
    with pytest.raises(ServiceUnavailable):
        delivery.send(event, "guest-one")
    guest.update.assert_called_with({"status": "Failed"})
    delivery.send(event, "guest-one")
    guest.update.assert_called_with({"status": "Sent"})
    assert [call.kwargs["headers"]["Idempotency-Key"] for call in post.call_args_list] == [
        "invite/event-one/guest-one",
        "invite/event-one/guest-one",
    ]
