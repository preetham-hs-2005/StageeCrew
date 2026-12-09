import { useState, useEffect } from "react";
import { Plus, CalendarDays, ChevronRight } from "lucide-react";
import { api, eventDate, money } from "../api";
import { Notice } from "../ui/Common";
import { navigate } from "../navigation";
export default function EventList() {
  const [events, setEvents] = useState(null),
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
    <div className="event-library">
      <header className="library-heading">
        <div>
          <span className="eyebrow">A LITTLE SOMETHING TO LOOK FORWARD TO</span>
          <h1>
            Your plans.
            <br />
            <em>Taking shape.</em>
          </h1>
          <p>Your events are saved to your account in Firestore.</p>
        </div>
        <button className="primary" onClick={() => navigate("/")}>
          Make another plan <Plus size={17} />
        </button>
      </header>
      <Notice>{error}</Notice>
      {!events && !error ? (
        <div className="empty">Gathering your events…</div>
      ) : events?.length ? (
        <div className="event-grid">
          {events.map((e, i) => (
            <button
              className="event-poster"
              key={e.id}
              onClick={() => navigate("/events/" + e.id)}
              style={{
                "--poster":
                  i % 3 === 0 ? "#c8ff72" : i % 3 === 1 ? "#c5baff" : "#d9e7ff",
              }}
            >
              <div className="poster-top">
                <span>{e.brief.kind}</span>
                <ChevronRight size={22} />
              </div>
              <div className="poster-art" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
              <h2>{e.brief.title}</h2>
              <div className="poster-bottom">
                <span>{eventDate(e.brief.date)}</span>
                <span>
                  {e.brief.guests} people · {money(e.brief.budget)}
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : !error ? (
        <section className="empty">
          <CalendarDays size={30} />
          <h2>Room for your first event.</h2>
          <button className="primary" onClick={() => navigate("/")}>
            Let’s get started
          </button>
        </section>
      ) : null}
    </div>
  );
}
