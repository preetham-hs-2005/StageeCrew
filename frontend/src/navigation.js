import { useState, useEffect } from "react";
export function navigate(path) {
  if (location.pathname !== path) {
    history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }
  window.scrollTo({ top: 0, behavior: "instant" });
}
export function usePath() {
  const [path, set] = useState(location.pathname);
  useEffect(() => {
    const fn = () => set(location.pathname);
    window.addEventListener("popstate", fn);
    return () => window.removeEventListener("popstate", fn);
  }, []);
  return path.replace(/\/$/, "") || "/";
}
