import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./design.css";
import App from "./App";

// Remove old deployment labels while preserving invitation fragments.
const url = new URL(window.location.href);
if (url.searchParams.has("release")) {
  url.searchParams.delete("release");
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
}

createRoot(document.getElementById("root")).render(<App />);
