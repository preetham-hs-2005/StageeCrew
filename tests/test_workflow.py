"""The independent reviewer can return a draft, and open issues survive the final pass."""

import asyncio
from unittest.mock import AsyncMock, Mock

import pytest
from stageecrew import workflow
from stageecrew.models import Assignment, Plan, Review


@pytest.mark.parametrize("second_price,expected_open", [(80, False), (120, True)])
def test_revision_is_bounded_and_budget_findings_are_preserved(
    monkeypatch, second_price, expected_open
):
    def plan(price):
        return Plan.model_validate(
            {
                "summary": "One workshop session.",
                "schedule": [
                    {"start": "10:00", "end": "11:00", "activity": "Design", "owner": "Lead"}
                ],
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

    draft = AsyncMock(side_effect=[plan(150), plan(second_price)])
    reviewer = AsyncMock(return_value=Review(issues=[], summary="Review complete."))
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
    run = Mock(id="run")
    asyncio.run(
        workflow.run_work(
            run,
            {
                "event_id": "event",
                "brief": {"budget": 100, "guests": 60},
                "kind": "plan",
                "headcount": 1,
                "answers": [],
            },
        )
    )
    final = publish.call_args.args[-1]["result"]
    assert final["initial_findings"] and bool(final["issues"]) == expected_open
    assert draft.await_count == reviewer.await_count == 2
    revised_context = draft.await_args.args[0]
    assert revised_context["fix"] and revised_context["brief"]["guests"] == 1
    assert revised_context["original_guest_estimate"] == 60
