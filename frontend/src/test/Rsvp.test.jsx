import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
vi.mock("../api", () => ({ api: vi.fn(), eventDate: (value) => value }));
import { api } from "../api";
import Rsvp from "../guests/Rsvp";
const invite = {
  title: "Design workshop",
  kind: "Workshop",
  date: "2026-12-19",
  time: "10:00",
  reply: "Awaiting",
};
beforeEach(() => {
  window.location.hash = "personal-token";
  api.mockResolvedValue(invite);
});
it("saves a guest reply with the personal token and shows the saved choice", async () => {
  render(<Rsvp id="event" />);
  await screen.findByRole("heading", { name: "Design workshop" });
  api.mockResolvedValue({ ...invite, reply: "Going" });
  await userEvent.click(
    screen.getByRole("button", { name: "Going", exact: true }),
  );
  expect(api).toHaveBeenLastCalledWith(
    "/r/event",
    { token: "personal-token", reply: "Going" },
    true,
  );
  expect(
    await screen.findByRole("button", { name: "Going", pressed: true }),
  ).toBeInTheDocument();
});
it("keeps the previous reply when saving fails and permits a retry", async () => {
  api.mockResolvedValue({ ...invite, reply: "Maybe" });
  render(<Rsvp id="event" />);
  await screen.findByRole("button", { name: "Maybe", pressed: true });
  api.mockRejectedValueOnce(new Error("Could not save your reply"));
  await userEvent.click(
    screen.getByRole("button", { name: "Going", exact: true }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not save your reply",
  );
  expect(
    screen.getByRole("button", { name: "Maybe", pressed: true }),
  ).toBeEnabled();
});
