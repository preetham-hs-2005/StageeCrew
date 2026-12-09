import { initializeApp } from "@firebase/app";
import { getAuth, signInAnonymously } from "@firebase/auth";
import config from "./firebase-config.json";

const auth = getAuth(initializeApp(config));
let session;

async function organizer() {
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;
  session ??= signInAnonymously(auth).finally(() => {
    session = null;
  });
  return (await session).user;
}

export async function api(path, body, guest = false) {
  const headers = { "Content-Type": "application/json" };
  if (!guest)
    headers.Authorization =
      "Bearer " + (await (await organizer()).getIdToken());
  const response = await fetch("/api" + path, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      result.error || "The studio could not connect. Please try again.",
    );
    error.status = response.status;
    throw error;
  }
  return result;
}

export const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  })
    .format(value)
    .replace(/\.00$/, "");

export const eventDate = (value) =>
  new Date(value + "T12:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const inviteUrl = (eventId, token) =>
  location.origin + "/r/" + eventId + "#" + token;
