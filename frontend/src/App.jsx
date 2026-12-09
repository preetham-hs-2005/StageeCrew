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
import { resolveRoute } from "./routes";

function PageContent({ route, path, user, ready }) {
  if (route.protected && !ready)
    return (
      <div className="empty" role="status">
        Connecting your account…
      </div>
    );
  if (route.protected && !user) return <AuthPage returnTo={path} />;
  switch (route.page) {
    case "auth":
      return <AuthPage key={path} mode={route.mode} />;
    case "home":
      return <StudioHome user={user} />;
    case "events":
      return <EventList />;
    case "event":
      return (
        <EventStudio
          key={route.eventId}
          id={route.eventId}
          guestsOpen={route.guestsOpen}
        />
      );
    default:
      return (
        <section className="empty">
          <h1>Page not found</h1>
          <button className="primary" onClick={() => navigate("/")}>
            Back to StageCrew
          </button>
        </section>
      );
  }
}

export default function App() {
  const path = usePath(),
    [menu, setMenu] = useState(false);
  const { user, ready } = useAccount();
  const route = resolveRoute(path);
  useEffect(() => {
    setMenu(false);
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [path]);
  useEffect(() => {
    document.title = route.title;
  }, [route.title]);
  if (route.page === "invitation") return <Rsvp id={route.eventId} />;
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
        <PageContent route={route} path={path} user={user} ready={ready} />
      </main>
    </div>
  );
}
