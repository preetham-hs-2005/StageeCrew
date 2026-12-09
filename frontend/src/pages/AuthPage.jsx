import { useState } from "react";
import { Eye, EyeOff, KeyRound, Mail, UserRound } from "lucide-react";
import {
  auth,
  authMessage,
  loginAccount,
  registerAccount,
  resetPassword,
} from "../auth";
import { api } from "../api";
import { navigate } from "../navigation";
import { Notice, Primary } from "../ui/Common";

export default function AuthPage({ mode = "login", returnTo }) {
  const registering = mode === "register",
    resetting = mode === "reset";
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [visible, setVisible] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    const values = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (resetting) {
        await resetPassword(values.email);
        setSuccess(
          "If an account uses this email, you’ll receive a password reset link.",
        );
        return;
      }
      if (registering) {
        if (values.password !== values.confirm) {
          setError("Your passwords don’t match.");
          return;
        }
        await registerAccount(
          values.name.trim(),
          values.email,
          values.password,
        );
      } else await loginAccount(values.email, values.password);
      await api("/profile", {
        display_name: auth.currentUser.displayName || values.name || "",
      });
      navigate(returnTo || (registering ? "/" : "/events"));
      if (registering && !returnTo)
        setTimeout(
          () => document.getElementById("create-event")?.scrollIntoView(),
          0,
        );
    } catch (e) {
      setError(authMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="auth-page">
      <div className="auth-intro">
        <span className="eyebrow">YOUR PLANS, WHEREVER YOU ARE</span>
        <h1>
          {registering ? (
            <>
              Good company.
              <br />
              <em>Great events.</em>
            </>
          ) : resetting ? (
            <>
              A fresh start.
              <br />
              <em>We’ve got you.</em>
            </>
          ) : (
            <>
              Welcome
              <br />
              <em>back, planner.</em>
            </>
          )}
        </h1>
        <p>
          Sign in to access your events, plans and guest lists from Firestore on
          any device.
        </p>
        <div className="auth-art" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="auth-card">
        <span className="eyebrow">STAGECREW ACCOUNT</span>
        <h2>
          {registering
            ? "Join the crew"
            : resetting
              ? "Reset your password"
              : "Sign in"}
        </h2>
        <p>
          {registering
            ? "Create an account to plan your next gathering."
            : resetting
              ? "Enter the email you use for StageCrew."
              : "Your next great event is waiting."}
        </p>
        <Notice>{error}</Notice>
        {success && (
          <p className="auth-success" role="status">
            {success}
          </p>
        )}
        <form onSubmit={submit}>
          {registering && (
            <label>
              Your name
              <div className="auth-input">
                <UserRound size={17} />
                <input
                  name="name"
                  autoComplete="name"
                  required
                  minLength={1}
                  maxLength={120}
                  placeholder="Alex Morgan"
                />
              </div>
            </label>
          )}
          <label>
            Email address
            <div className="auth-input">
              <Mail size={17} />
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="you@example.com"
              />
            </div>
          </label>
          {!resetting && (
            <>
              <label>
                Password
                <div className="auth-input">
                  <KeyRound size={17} />
                  <input
                    name="password"
                    type={visible ? "text" : "password"}
                    autoComplete={
                      registering ? "new-password" : "current-password"
                    }
                    required
                    minLength={registering ? 8 : undefined}
                    maxLength={128}
                    placeholder={
                      registering ? "At least 8 characters" : "Your password"
                    }
                  />
                  <button
                    type="button"
                    aria-label={visible ? "Hide password" : "Show password"}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>
              {registering && (
                <label>
                  Confirm password
                  <input
                    name="confirm"
                    type={visible ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    placeholder="Enter it once more"
                  />
                </label>
              )}
            </>
          )}
          {!registering && !resetting && (
            <button
              className="text-link"
              type="button"
              onClick={() => navigate("/reset-password")}
            >
              Forgot your password?
            </button>
          )}
          <Primary busy={busy}>
            {registering
              ? "Create account"
              : resetting
                ? "Send reset link"
                : "Sign in to StageCrew"}
          </Primary>
        </form>
        <div className="auth-switch">
          {registering
            ? "Already have an account?"
            : resetting
              ? "Remembered it?"
              : "New to StageCrew?"}{" "}
          <button
            className="text-link"
            onClick={() =>
              navigate(registering || resetting ? "/login" : "/register")
            }
          >
            {registering || resetting ? "Sign in" : "Create an account"}
          </button>
        </div>
        <p className="auth-note">
          Stay signed in on this device until you sign out. Your events and
          guest lists are saved in Firestore.
        </p>
      </div>
    </section>
  );
}
