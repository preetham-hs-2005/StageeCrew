import pytest
from stageecrew.guests import arrival_time, recipients
from werkzeug.exceptions import BadRequest


def test_addresses_are_normalized_and_deduplicated_in_input_order():
    assert recipients("Alex@Example.com, sam@example.org\nALEX@example.com") == [
        "alex@example.com",
        "sam@example.org",
    ]


@pytest.mark.parametrize("value", ["", "broken-address", "ok@example.com, invalid", None])
def test_invalid_import_is_rejected_before_guest_creation(value):
    with pytest.raises(BadRequest):
        recipients(value)


def test_invite_time_uses_the_host_then_the_guest_programme_and_never_staff_setup():
    event = {
        "brief": {},
        "result": {"plan": {"schedule": [{"start": "09:00", "activity": "Setup"}]}},
    }
    assert arrival_time(event) == "Time to be confirmed"
    event["result"]["plan"]["guest_arrival"] = "10:00"
    assert arrival_time(event) == "10:00"
    event["brief"]["guest_arrival"] = "10:15"
    assert arrival_time(event) == "10:15"
