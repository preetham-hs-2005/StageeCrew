import { beforeEach, expect, it, vi } from "vitest";
const { auth } = vi.hoisted(() => ({
  auth: { authStateReady: vi.fn(), currentUser: null },
}));
vi.mock("../auth", () => ({ auth }));
import { api } from "../api";

beforeEach(() => {
  auth.currentUser = null;
  auth.authStateReady.mockResolvedValue();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => ({ events: [] }) }),
  );
});
it("waits for persistent identity restoration before sending an authenticated request", async () => {
  let restore;
  auth.authStateReady.mockReturnValue(
    new Promise((resolve) => {
      restore = resolve;
    }),
  );
  const pending = api("/events");
  expect(fetch).not.toHaveBeenCalled();
  auth.currentUser = {
    getIdToken: vi.fn().mockResolvedValue("restored-token"),
  };
  restore();
  await pending;
  expect(fetch).toHaveBeenCalledWith(
    "/api/events",
    expect.objectContaining({
      headers: expect.objectContaining({
        Authorization: "Bearer restored-token",
      }),
    }),
  );
});
it("does not send an organizer request after sign-out", async () => {
  await expect(api("/events")).rejects.toMatchObject({ status: 401 });
  expect(fetch).not.toHaveBeenCalled();
});
it("keeps guest RSVP independent of organizer authentication", async () => {
  await api("/r/event", { token: "private", reply: "Going" }, true);
  expect(auth.authStateReady).not.toHaveBeenCalled();
  expect(fetch.mock.calls[0][1].headers).not.toHaveProperty("Authorization");
});
it("preserves session-expiry errors so the caller can recover", async () => {
  auth.currentUser = { getIdToken: vi.fn().mockResolvedValue("expired") };
  fetch.mockResolvedValue({
    ok: false,
    status: 401,
    json: async () => ({ error: "Sign in again" }),
  });
  await expect(api("/events")).rejects.toMatchObject({
    status: 401,
    message: "Sign in again",
  });
});
