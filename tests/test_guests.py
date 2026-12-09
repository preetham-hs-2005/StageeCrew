import pytest
from stageecrew.guests import recipients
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
