import { lazy, Suspense } from "react";
import { AudioLines, MousePointer2 } from "lucide-react";
import { eventDate } from "../api";
const Stage = lazy(() => import("./Stage"));
export function Hero({ event, active, onSelect }) {
  return (
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow">
          <span className="onair" />
          PRODUCTION STUDIO
        </div>
        <h1>
          {event ? (
            event.brief.title
          ) : (
            <>
              Set the <em>stage.</em>
            </>
          )}
        </h1>
        <p>
          {event ? (
            <>
              {event.brief.kind} <b>·</b> {eventDate(event.brief.date)} <b>·</b>{" "}
              {event.brief.guests} planned guests
            </>
          ) : (
            "Your brief. Three AI agents. One event plan."
          )}
        </p>
        <div className="hero-foot">
          <AudioLines size={17} /> STAGEECREW LIVE STUDIO
        </div>
      </div>
      <div className="stage-wrap">
        <Suspense fallback={<div className="stage-canvas fallback" />}>
          <Stage active={active} onSelect={onSelect} />
        </Suspense>
        <span className="stage-caption">
          <MousePointer2 size={11} /> INTERACTIVE STAGE
        </span>
      </div>
    </section>
  );
}
