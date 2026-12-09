import { useEffect, useState } from "react";
import { Plus, Menu, X } from "lucide-react";
import { Brand } from "./ui/Common";
import { navigate, usePath } from "./navigation";
import Rsvp from "./guests/Rsvp";
import EventList from "./pages/EventList";
import EventStudio from "./pages/EventStudio";
import StudioHome from "./pages/StudioHome";
export default function App() {
  const path = usePath(),
    [menu, setMenu] = useState(false);
  useEffect(() => {
    setMenu(false);
  }, [path]);
  const invite = path.match(/^\/r\/([\da-f]{32})$/);
  if (invite) return <Rsvp id={invite[1]} />;
  const match = path.match(/^\/events\/([\da-f]{32})(\/guests)?$/);
  return (
    <div className="app">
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
      <main>
        {path === "/" ? (
          <StudioHome />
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
