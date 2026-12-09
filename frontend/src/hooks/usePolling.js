import { useEffect } from "react";

export const POLL_INTERVAL = {
  active: 1800,
  idle: 12000,
  guests: 5000,
  hidden: 5000,
};

// Schedule after completion so slow requests never overlap. Discard late results.
export function usePolling({
  load,
  onData,
  onError,
  interval,
  enabled = true,
  restart = 0,
}) {
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    let timer;
    async function poll() {
      if (!live) return;
      let delay = POLL_INTERVAL.hidden;
      if (!document.hidden) {
        delay = typeof interval === "number" ? interval : POLL_INTERVAL.idle;
        try {
          const value = await load();
          if (!live) return;
          onData(value);
          if (typeof interval === "function") delay = interval(value);
        } catch (error) {
          if (!live) return;
          onError(error);
        }
      }
      if (live) timer = setTimeout(poll, delay);
    }
    void poll();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [load, onData, onError, interval, enabled, restart]);
}
