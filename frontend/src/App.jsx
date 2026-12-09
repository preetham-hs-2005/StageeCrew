import { useEffect, useState } from "react";
import { Plus, Menu, X } from "lucide-react";
import { Brand } from "./ui/Common";
import { navigate, usePath } from "./navigation";
import Rsvp from "./guests/Rsvp";
import EventList from "./pages/EventList";
import EventStudio from "./pages/EventStudio";
import StudioHome from "./pages/StudioHome";
import AuthPage from "./pages/AuthPage";
import { useAccount, logoutAccount } from "./auth";
export default function App() {
  const path = usePath(),
    [menu, setMenu] = useState(false);
  const { user, ready } = useAccount();
  useEffect(() => {
    setMenu(false);
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [path]);
  useEffect(() => {
    const title =
      path === "/login"
        ? "Sign in"
        : path === "/register"
          ? "Create account"
          : path === "/reset-password"
            ? "Reset password"
            : path === "/events"
              ? "My events"
              : path.startsWith("/r/")
                ? "Your invitation"
                : path.startsWith("/events/")
                  ? path.endsWith("/guests") ? "Guest list" : "Event plan"
                  : "";
    document.title = title ? title + " | StageCrew" : "StageCrew";
  }, [path]);
  const invite = path.match(/^\/r\/([\da-f]{32})$/);
  if (invite) return <Rsvp id={invite[1]} />;
  const match = path.match(/^\/events\/([\da-f]{32})(\/guests)?$/);
  return (
    <div className="app">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <header className="navigation">
        <button
          className="brand-home"
          onClick={() => navigate("/")}
          aria-label="StageCrew home"
        >
          <Brand />
        </button>
        <button
          className="mobile-toggle"
          aria-label="Toggle navigation"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
        <nav className={menu ? "open" : ""}>
          <button
            aria-current={path === "/" ? "page" : undefined}
            onClick={() => navigate("/")}
          >
            The experience
          </button>
          <button
            aria-current={path === "/events" ? "page" : undefined}
            onClick={() => navigate("/events")}
          >
            My events
          </button>
          {user ? (
            <button
              className="account-button"
              onClick={async () => {
                await logoutAccount();
                navigate("/login");
              }}
            >
              Sign out
            </button>
          ) : (
            <button
              className="account-button"
              onClick={() => navigate("/login")}
            >
              Sign in
            </button>
          )}
          <button
            className="nav-create"
            onClick={() => {
              if (path !== "/") {
                navigate("/");
                setTimeout(
                  () =>
                    document
                      .getElementById("create-event")
                      ?.scrollIntoView({ behavior: "smooth" }),
                  100,
                );
              } else
                document
                  .getElementById("create-event")
                  ?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            Create an event <Plus size={16} />
          </button>
        </nav>
      </header>
      <main id="main-content" tabIndex={-1}>
        {["/login", "/register", "/reset-password"].includes(path) ? (
          <AuthPage
            key={path}
            mode={
              path === "/register"
                ? "register"
                : path === "/reset-password"
                  ? "reset"
                  : "login"
            }
          />
        ) : path === "/" ? (
          <StudioHome user={user} />
        ) : !ready ? (
          <div className="empty" role="status">
            Connecting your account…
          </div>
        ) : (path === "/events" || match) && !user ? (
          <AuthPage returnTo={path} />
        ) : path === "/events" ? (
          <EventList />
        ) : match ? (
          <EventStudio key={match[1]} id={match[1]} guestsOpen={!!match[2]} />
        ) : (
          <section className="empty">
            <h1>Page not found</h1>
            <button className="primary" onClick={() => navigate("/")}>
              Back to StageCrew
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
