import React from "react";
import { Layers3, LoaderCircle } from "lucide-react";
import { CardTitle, Primary } from "../ui/Common";
export function RunStatus({ job, onRetry, busy }) {
  const failed = job.status === "failed",
    stalled = ["queued", "running"].includes(job.status) && job.stalled;
  return (
    <section className="card">
      <CardTitle
        icon={Layers3}
        title={failed || stalled ? "Run interrupted" : "Crew in session"}
      />
      <div className="run-body" aria-live="polite">
        {!failed && !stalled && <LoaderCircle className="spin" size={20} />}
        <strong>
          {failed
            ? job.error
            : stalled
              ? "This run timed out. Start a fresh pass."
              : job.trace?.at(-1)?.message || "Calling Mastermind"}
        </strong>
      </div>
      {!!job.trace?.length && (
        <ol className="trace">
          {job.trace.map((s, i) => (
            <li key={i}>
              <span />
              {s.message}
            </li>
          ))}
        </ol>
      )}
      {(failed || stalled) && (
        <div className="pad">
          <Primary busy={busy} onClick={onRetry}>
            Retry this run
          </Primary>
        </div>
      )}
    </section>
  );
}
