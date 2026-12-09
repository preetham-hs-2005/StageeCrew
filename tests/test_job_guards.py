"""Exercise transaction decisions offline; Firestore supplies atomic conflict retries."""

from datetime import UTC, datetime, timedelta
from unittest.mock import Mock

import pytest
from stageecrew import jobs, workflow
from werkzeug.exceptions import Conflict


def test_duplicate_worker_delivery_cannot_claim_an_active_lease():
    ref = Mock()
    ref.get.return_value.to_dict.return_value = {
        "status": "running",
        "lease_until": datetime.now(UTC) + timedelta(minutes=5),
    }
    transaction = Mock()
    assert workflow.claim.to_wrap(transaction, ref) is None
    transaction.update.assert_not_called()


def test_expired_worker_lease_can_be_reclaimed():
    ref = Mock()
    ref.get.return_value.to_dict.return_value = {
        "status": "running",
        "lease_until": datetime.now(UTC) - timedelta(seconds=1),
    }
    transaction = Mock()
    assert workflow.claim.to_wrap(transaction, ref)
    assert transaction.update.call_args.args[1]["lease_until"] > datetime.now(UTC)


@pytest.mark.parametrize("status", ["done", "failed"])
def test_finished_jobs_cannot_be_claimed_again(status):
    ref = Mock()
    ref.get.return_value.to_dict.return_value = {"status": status}
    transaction = Mock()
    assert workflow.claim.to_wrap(transaction, ref) is None
    transaction.update.assert_not_called()


def test_delayed_older_job_cannot_overwrite_the_active_event():
    event, old_job, transaction = Mock(), Mock(id="old-job"), Mock()
    event.get.return_value.get.return_value = "new-job"
    workflow.publish.to_wrap(transaction, event, old_job, {"result": "old-plan"}, {})
    assert transaction.update.call_count == 1
    assert transaction.update.call_args.args[0] is old_job
    assert transaction.update.call_args.args[1]["status"] == "done"


def test_a_second_planning_request_is_rejected_before_any_writes(monkeypatch):
    event, transaction, previous = Mock(), Mock(), Mock()
    event.get.return_value.to_dict.return_value = {"owner": "host", "active_job": "active"}
    previous.get.return_value.to_dict.return_value = {
        "status": "running",
        "created_at": datetime.now(UTC),
    }
    monkeypatch.setattr(jobs, "job_ref", Mock(return_value=previous))
    with pytest.raises(Conflict):
        jobs.enqueue.to_wrap(transaction, event, "host", "plan", [])
    transaction.set.assert_not_called()
