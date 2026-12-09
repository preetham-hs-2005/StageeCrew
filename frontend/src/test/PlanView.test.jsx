import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
vi.mock("../api", () => ({ money: String }));
import { PlanView } from "../planning/PlanView";
it("shows unresolved review reasons and never announces a pass for open findings", async () => {
  const result = {
    headcount: 60,
    plan: { summary: "Workshop", schedule: [], assumptions: [] },
    totals: {},
    review: "One venue fact remains unknown",
    initial_findings: [],
    issues: ["Confirm access"],
    revision_count: 1,
    stop_reason: "needs_input",
    feedback: [
      {
        id: "F1",
        issue: "Confirm access",
        status: "needs_input",
        action: "Added a supplier confirmation task",
        reason: "Organizer must confirm the keys",
      },
    ],
    review_history: [],
  };
  render(<PlanView result={result} brief={{ budget: 15000 }} />);
  await userEvent.click(
    screen.getByRole("button", { name: "Review", exact: true }),
  );
  expect(screen.getByText("Needs your input")).toBeInTheDocument();
  expect(
    screen.getByText(/Organizer must confirm the keys/),
  ).toBeInTheDocument();
  expect(screen.queryByText("Review checks passed")).not.toBeInTheDocument();
});
