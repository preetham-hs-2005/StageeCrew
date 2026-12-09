import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  path: "/events",
  account: { user: null, ready: false },
}));
vi.mock("../auth", () => ({
  useAccount: () => state.account,
  logoutAccount: vi.fn(),
}));
vi.mock("../navigation", () => ({
  usePath: () => state.path,
  navigate: vi.fn(),
}));
vi.mock("../pages/EventList", () => ({ default: () => <h1>Saved events</h1> }));
vi.mock("../pages/EventStudio", () => ({ default: () => <h1>Saved plan</h1> }));
vi.mock("../pages/StudioHome", () => ({ default: () => <h1>Home</h1> }));
vi.mock("../pages/AuthPage", () => ({
  default: () => <h1>Account sign in</h1>,
}));
vi.mock("../guests/Rsvp", () => ({ default: () => <h1>Guest invitation</h1> }));
import App from "../App";
beforeEach(() => {
  state.path = "/events";
  state.account = { user: null, ready: false };
});
it("waits for restored auth before showing private event content", () => {
  render(<App />);
  expect(screen.getByRole("status")).toHaveTextContent(
    "Connecting your account",
  );
  expect(screen.queryByText("Saved events")).not.toBeInTheDocument();
  expect(screen.queryByText("Account sign in")).not.toBeInTheDocument();
});
it("opens the event library when a persistent session is restored", () => {
  state.account = { user: { uid: "organizer" }, ready: true };
  render(<App />);
  expect(
    screen.getByRole("heading", { name: "Saved events" }),
  ).toBeInTheDocument();
  expect(document.title).toBe("My events | StageCrew");
});
it("removes private content when the account signs out", () => {
  state.account = { user: { uid: "organizer" }, ready: true };
  const { rerender } = render(<App />);
  state.account = { user: null, ready: true };
  rerender(<App />);
  expect(screen.queryByText("Saved events")).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Account sign in" }),
  ).toBeInTheDocument();
});
it("lets guests open invitations while organizer auth is unresolved", () => {
  state.path = "/r/" + "a".repeat(32);
  render(<App />);
  expect(
    screen.getByRole("heading", { name: "Guest invitation" }),
  ).toBeInTheDocument();
});
