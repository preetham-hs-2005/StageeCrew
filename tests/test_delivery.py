from unittest.mock import Mock

from stageecrew.delivery import compose, ready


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
