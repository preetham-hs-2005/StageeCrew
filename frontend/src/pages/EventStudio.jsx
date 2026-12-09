import { useState, useCallback } from "react";
import { Users, ListMusic } from "lucide-react";
import { api } from "../api";
import { navigate } from "../navigation";
import { eventDate, money } from "../api";
import { CrewCard } from "../ui/CrewCard";
import { InterviewForm } from "../planning/Intake";
import { RunStatus } from "../planning/RunStatus";
import { PlanView } from "../planning/PlanView";
import { Notice } from "../ui/Common";
import Guests from "../guests/Guests";
import { usePolling, POLL_INTERVAL } from "../hooks/usePolling";

const eventInterval = (event) =>
  ["running", "queued"].includes(event.job.status)
    ? POLL_INTERVAL.active
    : POLL_INTERVAL.idle;
export default function EventStudio({ id, guestsOpen }) {
  const [event, setEvent] = useState(null),
    [rows, setRows] = useState([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [pollVersion, setPollVersion] = useState(0),
    [selected, setSelected] = useState(null);
  const url = "/events/" + id;
  const loadEvent = useCallback(() => api(url), [url]);
  const loadGuests = useCallback(() => api(url + "/guests"), [url]);
  const receiveGuests = useCallback((value) => setRows(value.guests), []);
  const receiveError = useCallback((error) => setError(error.message), []);
  usePolling({
    load: loadEvent,
    onData: setEvent,
    onError: receiveError,
    interval: eventInterval,
    restart: pollVersion,
  });
  usePolling({
    load: loadGuests,
    onData: receiveGuests,
    onError: receiveError,
    interval: POLL_INTERVAL.guests,
    enabled: guestsOpen,
  });
  const refreshGuests = useCallback(async () => {
    try {
      receiveGuests(await loadGuests());
    } catch (e) {
      receiveError(e);
    }
  }, [loadGuests, receiveGuests, receiveError]);
  async function run(answers, confirmed = false) {
    setBusy(true);
    setError("");
    try {
      await api(url + "/runs", { answers, confirmed });
      setEvent(await api(url));
      setPollVersion((v) => v + 1);
      if (guestsOpen) navigate(url);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!event)
    return (
      <div className="pad">
        <Notice>{error}</Notice>
        {error ? (
          <button className="secondary" onClick={() => navigate("/events")}>
            Open my events
          </button>
        ) : (
          "Opening your event…"
        )}
      </div>
    );
  const job = event.job,
    running = ["queued", "running"].includes(job.status);
  return (
    <div className="event-workspace">
      <header className="event-heading">
        <div>
          <span className="eyebrow">{event.brief.kind} / YOUR EVENT</span>
          <h1>{event.brief.title}</h1>
          <p>
            {eventDate(event.brief.date)} ·{" "}
            {event.brief.location || "Venue to be confirmed"}
          </p>
        </div>
        <div className="event-stat">
          <strong>{money(event.brief.budget)}</strong>
          <span>event budget</span>
          <strong>{event.brief.guests}</strong>
          <span>planned guests</span>
        </div>
      </header>
      <div className="view-switch">
        <button
          className={!guestsOpen ? "active" : ""}
          onClick={() => navigate(url)}
        >
          <ListMusic size={16} />
          Event plan
        </button>
        <button
          className={guestsOpen ? "active" : ""}
          onClick={() => navigate(url + "/guests")}
        >
          <Users size={16} />
          Guest list
        </button>
      </div>
      <div className="workspace-grid">
        <div className="stack">
          <Notice>{error}</Notice>
          {guestsOpen ? (
            <Guests
              event={event}
              rows={rows}
              refresh={refreshGuests}
              replan={() => run(event.answers, true)}
              busy={busy || running}
            />
          ) : (
            <>
              {(running || job.status === "failed") && (
                <RunStatus
                  job={job}
                  busy={busy}
                  onRetry={() => run(event.answers || [], job.confirmed_only)}
                />
              )}
              {!running &&
                job.status === "done" &&
                job.kind === "interview" &&
                Array.isArray(event.questions) && (
                  <InterviewForm
                    key={id}
                    event={event}
                    busy={busy}
                    onSubmit={run}
                  />
                )}
              {event.result && (
                <PlanView result={event.result} brief={event.brief} job={job} />
              )}
            </>
          )}
        </div>
        <aside>
          <CrewCard job={job} selected={selected} setSelected={setSelected} />
        </aside>
      </div>
    </div>
  );
}
