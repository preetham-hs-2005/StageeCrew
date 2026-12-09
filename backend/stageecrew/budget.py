from decimal import ROUND_HALF_UP, Decimal

from .models import Plan


def evaluate(plan: Plan, budget: int) -> tuple[dict, list[str]]:
    """Compute totals in paise. A negative balance remains visible to the host."""
    essential = allocated = 0
    items = []
    for expense in plan.expenses:
        unit_paise = int(
            (Decimal(str(expense.unit_price)) * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP)
        )
        amount = unit_paise * expense.quantity
        allocated += amount
        if expense.essential:
            essential += amount
        items.append(
            {
                **expense.model_dump(),
                "unit_price": unit_paise / 100,
                "amount": amount / 100,
            }
        )

    cap = budget * 100
    totals = {
        "items": items,
        "essential": essential / 100,
        "allocated": allocated / 100,
        "after_essentials": (cap - essential) / 100,
        "remaining": (cap - allocated) / 100,
    }
    issues = []
    if allocated > cap:
        issues.append(f"Expenses exceed the budget by ₹{(allocated - cap) / 100:,.2f}.")
    previous_end = ""
    for slot in sorted(plan.schedule, key=lambda s: s.start):
        if slot.end <= slot.start:
            issues.append(f"{slot.activity} must finish after it starts.")
        if slot.start < previous_end:
            issues.append(f"{slot.activity} overlaps an earlier main-programme activity.")
        previous_end = max(previous_end, slot.end)
    return totals, issues
