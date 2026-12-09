"""Every reviewer finding survives until explicitly verified against a later draft."""

import asyncio
from unittest.mock import AsyncMock, Mock

import pytest
from stageecrew import workflow
from stageecrew.models import Assignment, Plan, Review


def plan(price=80):
    return Plan.model_validate(
        {
            "summary": "One workshop session.",
            "schedule": [{"start": "10:00", "end": "11:00", "activity": "Design", "owner": "Lead"}],
            "expenses": [
                {
                    "item": "Materials",
                    "quantity": 1,
                    "unit_price": price,
                    "essential": True,
                    "basis": "Estimated",
                }
            ],
            "checklist": [{"action": "Buy materials", "owner": "Lead", "when": "Day before"}],
            "assumptions": [],
        }
    )


@pytest.fixture
def execute(monkeypatch):
    def run(reviews, price=80):
        draft = AsyncMock(return_value=plan(price))
        reviewer = AsyncMock(side_effect=reviews)
        publish = Mock()
        monkeypatch.setattr(
            workflow.agents,
            "assignments",
            AsyncMock(return_value=Assignment(tasks=["Schedule", "Budget", "Checklist"])),
        )
        monkeypatch.setattr(workflow.agents, "draft", draft)
        monkeypatch.setattr(workflow.agents, "review", reviewer)
        monkeypatch.setattr(workflow, "db", Mock())
        monkeypatch.setattr(workflow, "event_ref", Mock())
        monkeypatch.setattr(workflow, "publish", publish)
        asyncio.run(
            workflow.run_work(
                Mock(id="run"),
                {
                    "event_id": "event",
                    "brief": {"budget": 100, "guests": 60},
                    "kind": "plan",
                    "headcount": 1,
                    "answers": [],
                },
            )
        )
        return publish.call_args.args[-1]["result"], draft, reviewer

    return run


def review(issues=(), resolved=(), needs_input=()):
    return Review.model_validate(
        {
            "issues": list(issues),
            "summary": "Independent review.",
            "finding_reviews": [
                {
                    "finding_id": key,
                    "status": "resolved",
                    "reason": "Verified the correction in the checklist.",
                }
                for key in resolved
            ]
            + [
                {
                    "finding_id": key,
                    "status": "needs_input",
                    "reason": "The organizer must confirm venue access with the supplier.",
                }
                for key in needs_input
            ],
        }
    )


def test_new_findings_trigger_further_revisions_and_all_old_findings_are_rechecked(execute):
    result, draft, reviewer = execute(
        [
            review(["Confirm access"]),
            review(["Assign cleanup"], ["F1"]),
            review(["Add emergency contact"], ["F1", "F2"]),
            review(resolved=["F1", "F2", "F3"]),
        ]
    )
    assert result["stop_reason"] == "passed" and not result["issues"]
    assert draft.await_count == reviewer.await_count == 4
    assert result["revision_count"] == 3 and len(result["feedback"]) == 3
    assert result["initial_findings"] == ["Confirm access"]
    assert len(result["review_history"][0]["findings"]) == 1
    context = draft.await_args.args[0]
    assert len(context["review_findings"]) == 3
    assert context["brief"]["guests"] == 1 and context["original_guest_estimate"] == 60


def test_omitting_an_old_finding_never_silently_resolves_it(execute):
    result, draft, reviewer = execute([review(["Assign cleanup"])] + [review()] * 3)
    assert result["stop_reason"] == "revision_limit"
    assert result["issues"] == ["Assign cleanup"]
    assert "did not explicitly verify" in result["feedback"][0]["reason"]
    assert draft.await_count == reviewer.await_count == 4


def test_current_python_findings_override_a_models_claim_that_they_are_resolved(execute):
    result, _, _ = execute([review()] + [review(resolved=["F1"])] * 3, price=150)
    assert result["issues"] == ["Expenses exceed the budget by ₹50.00."]
    assert result["feedback"][0]["status"] == "open"
    assert result["stop_reason"] == "revision_limit"


def test_missing_host_facts_are_explicit_and_stop_repeating_identical_revisions(execute):
    result, draft, reviewer = execute(
        [review(["Confirm venue access"]), review(needs_input=["F1"])]
    )
    assert result["stop_reason"] == "needs_input"
    assert result["feedback"][0]["status"] == "needs_input"
    assert "organizer must confirm" in result["feedback"][0]["reason"]
    assert draft.await_count == reviewer.await_count == 2


def test_a_clean_first_draft_does_not_trigger_unnecessary_model_calls(execute):
    result, draft, reviewer = execute([review()])
    assert result["stop_reason"] == "passed" and result["revision_count"] == 0
    assert result["feedback"] == []
    assert draft.await_count == reviewer.await_count == 1
