from stageecrew.budget import evaluate
from stageecrew.models import Expense, Plan, Slot, Task


def draft(expenses, schedule=None):
    return Plan(
        summary="Workshop",
        assumptions=[],
        expenses=expenses,
        schedule=schedule
        or [Slot(start="10:00", end="11:00", activity="Design lab", owner="Lead")],
        checklist=[Task(action="Open room", owner="Host", when="09:00")],
    )


def cost(item, quantity, price, essential=True):
    return Expense(
        item=item, quantity=quantity, unit_price=price, essential=essential, basis="Estimated"
    )


def test_budget_floor_distinguishes_essential_and_discretionary_costs():
    plan = draft([cost("Room", 1, 4000), cost("Lunch", 60, 80), cost("Posters", 1, 200, False)])
    totals, issues = evaluate(plan, 15000)
    assert totals["essential"] == 8800
    assert totals["after_essentials"] == 6200
    assert totals["remaining"] == 6000
    assert not issues


def test_rounds_each_unit_to_paise_before_multiplication():
    totals, _ = evaluate(draft([cost("Materials", 3, 1.005)]), 10)
    assert totals["items"][0]["unit_price"] == 1.01
    assert totals["allocated"] == 3.03


def test_validator_reports_shortfall_and_schedule_overlap():
    plan = draft(
        [cost("Room", 1, 100)],
        [
            Slot(start="09:00", end="10:00", activity="Welcome", owner="Host"),
            Slot(start="09:30", end="10:30", activity="Session", owner="Host"),
        ],
    )
    totals, issues = evaluate(plan, 90)
    assert totals["remaining"] == -10
    assert len(issues) == 2
