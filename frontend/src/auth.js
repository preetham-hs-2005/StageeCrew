import { initializeApp } from "@firebase/app";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
  sendPasswordResetEmail,
} from "@firebase/auth";
import { useEffect, useState } from "react";
import config from "./firebase-config.json";

export const auth = initializeAuth(initializeApp(config), {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});
export function useAccount() {
  const [state, setState] = useState({ user: auth.currentUser, ready: false });
  useEffect(
    () => onAuthStateChanged(auth, (user) => setState({ user, ready: true })),
    [],
  );
  return state;
}
export async function registerAccount(name, email, password) {
  const result = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(result.user, { displayName: name });
  return result.user;
}
export async function loginAccount(email, password) {
  return (await signInWithEmailAndPassword(auth, email, password)).user;
}
export function logoutAccount() {
  return signOut(auth);
}
export async function resetPassword(email) {
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    if (error.code !== "auth/user-not-found") throw error;
  }
}
export function authMessage(error) {
  const messages = {
    "auth/email-already-in-use":
      "An account already uses this email. Sign in or reset your password.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Use at least eight characters for your password.",
    "auth/invalid-credential": "Check your email and password, then try again.",
    "auth/user-not-found": "Check your email and password, then try again.",
    "auth/wrong-password": "Check your email and password, then try again.",
    "auth/too-many-requests":
      "Too many attempts. Please wait a little before trying again.",
    "auth/network-request-failed":
      "The sign-in service could not connect. Please try again.",
  };
  return (
    messages[error.code] ||
    error.message ||
    "Sign-in could not finish. Please try again."
  );
}
