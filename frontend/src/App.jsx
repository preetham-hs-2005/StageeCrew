import { useEffect, useState } from "react";
import {
  CalendarDays,
  Menu,
  SlidersHorizontal,
  FolderOpen,
  Users,
  Plus,
  Command,
  ChevronRight,
} from "lucide-react";
import { Brand } from "./ui/Common";
import { navigate, usePath } from "./navigation";
import Rsvp from "./guests/Rsvp";
import EventList from "./pages/EventList";
import EventStudio from "./pages/EventStudio";
import StudioHome from "./pages/StudioHome";
export default function App() {
  const path = usePath(),
    [mobile, setMobile] = useState(false);
  useEffect(() => {
    setMobile(false);
  }, [path]);
  const invite = path.match(/^\/r\/([\da-f]{32})$/);
  if (invite) return <Rsvp id={invite[1]} />;
  const match = path.match(/^\/events\/([\da-f]{32})(\/guests)?$/);
  const library = path === "/events",
    guestsOpen = !!match?.[2];
  const page = library ? "My events" : guestsOpen ? "Guest list" : "Studio";
  function nav(path) {
    setMobile(false);
    navigate(path);
  }
  return (
    <div className="shell">
      {mobile && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={"sidebar " + (mobile ? "opened" : "")}>
        <button
          className="brand-home"
          onClick={() => nav("/")}
          aria-label="StageeCrew studio"
        >
          <Brand />
        </button>
        <div className="side-label">WORKSPACE</div>
        <nav>
          <button
            className={!library && !guestsOpen ? "selected" : ""}
            onClick={() => nav(match ? "/events/" + match[1] : "/")}
          >
            <SlidersHorizontal />
            Studio
          </button>
          <button
            className={library ? "selected" : ""}
            onClick={() => nav("/events")}
          >
            <FolderOpen />
            My events
          </button>
          {match && (
            <button
              className={guestsOpen ? "selected" : ""}
              onClick={() => nav("/events/" + match[1] + "/guests")}
            >
              <Users />
              Guest list
            </button>
          )}
        </nav>
        <button className="new-event" onClick={() => nav("/")}>
          <Plus size={17} />
          New event
        </button>
        <div className="side-bottom">
          <span className="console-icon">
            <Command size={17} />
          </span>
          <div>
            <strong>Organizer workspace</strong>
            <small>Saved in this browser</small>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div>
            <button
              className="mobile-menu iconbtn"
              onClick={() => setMobile(!mobile)}
              aria-label="Open navigation"
            >
              <Menu />
            </button>
            <span className="workspace-label">Workspace</span>
            <ChevronRight size={14} />
            <strong>{page}</strong>
          </div>
          <span className="today">
            <CalendarDays size={15} />
            {new Date().toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        </header>
        <div className="content">
          {library ? (
            <EventList />
          ) : match ? (
            <EventStudio key={match[1]} id={match[1]} guestsOpen={guestsOpen} />
          ) : path === "/" ? (
            <StudioHome />
          ) : (
            <div className="empty">
              <h1>Page not found</h1>
              <button className="primary" onClick={() => navigate("/")}>
                Open studio
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
