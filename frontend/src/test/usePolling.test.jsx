import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePolling } from "../hooks/usePolling";
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
});
afterEach(() => vi.useRealTimers());
it("does not overlap slow requests and discards results after unmount", async () => {
  let complete;
  const load = vi.fn(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  const onData = vi.fn(),
    onError = vi.fn();
  const { unmount } = renderHook(() =>
    usePolling({ load, onData, onError, interval: 1000 }),
  );
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(load).toHaveBeenCalledTimes(1);
  unmount();
  await act(async () => complete({ id: "late-event" }));
  expect(onData).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});
it("skips network reads in hidden tabs and resumes when visible", async () => {
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  const load = vi.fn().mockResolvedValue({ id: "event" }),
    onData = vi.fn(),
    onError = vi.fn();
  renderHook(() => usePolling({ load, onData, onError, interval: 1000 }));
  expect(load).not.toHaveBeenCalled();
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(onData).toHaveBeenCalledWith({ id: "event" });
});
