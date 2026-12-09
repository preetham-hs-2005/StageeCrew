import { lazy, Suspense, useRef, useState } from "react";
import { Aperture, Camera, Hand, Maximize2, Pause, Play } from "lucide-react";
import { eventDate } from "../api";
import { crew } from "../crew";
const Stage = lazy(() => import("./Stage"));
const cues = ["Ember", "Ultraviolet", "Aurora"];
export function Hero({ event, active, selected, onSelect }) {
  const [look, setLook] = useState("Ember"),
    [shot, setShot] = useState("Wide"),
    [shotRequest, setShotRequest] = useState(0),
    [paused, setPaused] = useState(false);
  const container = useRef(null);
  const member = crew.find((person) => person.id === (selected || active));
  function camera(name) {
    onSelect(null);
    setShot(name);
    setShotRequest((n) => n + 1);
  }
  async function expand() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await container.current?.requestFullscreen?.();
  }
  return (
    <section
      className={"arena" + (event ? " arena-event" : "")}
      data-look={look}
      ref={container}
    >
      <div className="arena-main">
        <div className="arena-copy">
          <span className="arena-kicker">
            <i />
            Production studio
          </span>
          <h1>
            {event ? (
              event.brief.title
            ) : (
              <>
                Set the
                <br />
                <em>stage.</em>
              </>
            )}
          </h1>
          <p>
            {event ? (
              <>
                {event.brief.kind} · {eventDate(event.brief.date)} ·{" "}
                {event.brief.guests} guests
              </>
            ) : (
              "Build your event with a crew of three AI agents."
            )}
          </p>
          <div className="crew-select" aria-label="Spotlight a crew member">
            {crew.map(({ id, name, icon: Icon }) => (
              <button
                key={id}
                title={name}
                aria-label={"Spotlight " + name}
                aria-pressed={selected === id}
                onClick={() => onSelect(selected === id ? null : id)}
              >
                <Icon size={16} />
              </button>
            ))}
            <span aria-live="polite">
              {member ? member.name : "Spotlight your crew"}
            </span>
          </div>
        </div>
        <div className="arena-view">
          <Suspense
            fallback={
              <div className="arena-poster" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
            }
          >
            <Stage
              active={active}
              selected={selected}
              onSelect={onSelect}
              shot={shot}
              shotRequest={shotRequest}
              paused={paused}
              look={look}
            />
          </Suspense>
          <div className="orbit-hint">
            <Hand size={13} />
            Drag to orbit
          </div>
          <div className="scene-tools">
            <button
              onClick={() => setPaused(!paused)}
              aria-label={paused ? "Play stage motion" : "Pause stage motion"}
              title={paused ? "Play stage motion" : "Pause stage motion"}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
            {document.fullscreenEnabled && (
              <button
                onClick={expand}
                aria-label="Toggle fullscreen stage"
                title="Fullscreen stage"
              >
                <Maximize2 size={15} />
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="arena-desk">
        <div className="desk-group">
          <span>
            <Camera size={14} />
            Camera
          </span>
          <div>
            {["Wide", "Front", "Overhead"].map((name) => (
              <button
                key={name}
                aria-pressed={shot === name}
                onClick={() => camera(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="desk-group">
          <span>
            <Aperture size={14} />
            Lighting
          </span>
          <div>
            {cues.map((cue) => (
              <button
                key={cue}
                aria-pressed={look === cue}
                onClick={() => setLook(cue)}
              >
                <i data-cue={cue} />
                {cue}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
