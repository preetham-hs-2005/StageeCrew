"""Track every review finding across revisions without resolving it by omission."""

from copy import deepcopy

from .models import FeedbackFinding, Plan, Review


def reconcile(
    findings: list[FeedbackFinding], audit: Review, checks: list[str], plan: Plan, round_number: int
) -> list[FeedbackFinding]:
    ledger = deepcopy(findings)
    responses = {row.finding_id: row.action for row in plan.feedback_responses}
    reviews = {row.finding_id: row for row in audit.finding_reviews}
    for finding in ledger:
        finding["action"] = responses.get(finding["id"], finding.get("action", ""))
        review = reviews.get(finding["id"])
        if review:
            finding.update(status=review.status, reason=review.reason, reviewed_round=round_number)
        else:
            finding.update(
                status="open",
                reason="The reviewer did not explicitly verify this finding in the latest draft.",
            )

    by_text = {row["issue"].strip().casefold(): row for row in ledger}
    for issue in dict.fromkeys(checks + audit.issues):
        key = issue.strip().casefold()
        if key in by_text:
            finding = by_text[key]
            finding.update(
                status="open", reason="This finding is still present in the latest checks."
            )
        else:
            finding = {
                "id": f"F{len(ledger) + 1}",
                "issue": issue,
                "status": "open",
                "reason": "New finding awaiting a revision and independent verification.",
                "action": "",
                "raised_round": round_number,
            }
            ledger.append(finding)
            by_text[key] = finding
    return ledger
