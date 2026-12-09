import { useState, useEffect } from "react";
import {
  CalendarDays,
  FolderOpen,
  Ticket,
  Plus,
  ChevronRight,
} from "lucide-react";
import { api, eventDate, money } from "../api";
import { CardTitle, Notice } from "../ui/Common";
import { navigate } from "../navigation";
import { Hero } from "../ui/Hero";
import { tilt, resetTilt } from "../ui/tilt";
export default function EventList() {
  const [events, setEvents] = useState(null),
    [selected, setSelected] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    api("/events")
      .then((r) => live && setEvents(r.events))
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, []);
  return (
    <>
      <Hero selected={selected} onSelect={setSelected} />
      <div className="page-intro">
        <div className="eyebrow">WORKSPACE</div>
        <h1>My events</h1>
        <p>Events saved in this browser’s organizer workspace.</p>
      </div>
      <section className="card">
        <CardTitle
          icon={FolderOpen}
          title="Event library"
          aside={
            <button className="secondary" onClick={() => navigate("/")}>
              <Plus size={15} />
              New event
            </button>
          }
        />
        <Notice>{error}</Notice>
        {events === null && !error ? (
          <p className="pad">Opening your library…</p>
        ) : events?.length ? (
          <div className="library">
            {events.map((e) => (
              <button
                className="dimensional event-pass"
                onPointerMove={tilt}
                onPointerLeave={resetTilt}
                key={e.id}
                onClick={() => navigate("/events/" + e.id)}
              >
                <span className="library-icon">
                  <Ticket />
                </span>
                <span>
                  <strong>{e.brief.title}</strong>
                  <small>
                    {eventDate(e.brief.date)} · {e.brief.guests} guests ·{" "}
                    {money(e.brief.budget)}
                  </small>
                </span>
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
        ) : !error ? (
          <div className="empty">
            <CalendarDays size={30} />
            <h3>Your first event starts here.</h3>
            <button className="primary" onClick={() => navigate("/")}>
              Create an event
            </button>
          </div>
        ) : null}
      </section>
    </>
  );
}
