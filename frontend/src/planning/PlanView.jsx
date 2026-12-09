import { lazy, Suspense, useState } from "react";
import {
  CalendarDays,
  Wallet,
  ClipboardList,
  ScanEye,
  Ticket,
  Check,
} from "lucide-react";
import { CardTitle } from "../ui/Common";
import { money } from "../api";
const SpatialChart = lazy(() => import("../ui/SpatialChart"));
export function PlanView({ result, brief, job }) {
  const [section, setSection] = useState("Schedule");
  const plan = result.plan,
    t = result.totals;
  return (
    <section className="card plan">
      <CardTitle
        icon={Ticket}
        title="Event plan"
        aside={<span className="tag">{result.headcount} guests</span>}
      />
      <p className="summary">{plan.summary}</p>
      <div className="tabs">
        {[
          ["Schedule", CalendarDays],
          ["Budget", Wallet],
          ["Checklist", ClipboardList],
          ["Review", ScanEye],
        ].map(([s, Icon]) => (
          <button
            key={s}
            aria-pressed={section === s}
            className={section === s ? "current" : ""}
            onClick={() => setSection(s)}
          >
            <Icon size={15} />
            {s}
          </button>
        ))}
      </div>
      <div className="plan-body">
        {section === "Schedule" && (
          <div className="timeline">
            {plan.schedule.map((s, i) => (
              <div key={i}>
                <time>
                  {s.start}
                  <small>{s.end}</small>
                </time>
                <i />
                <section>
                  <strong>{s.activity}</strong>
                  <small>{s.owner}</small>
                </section>
              </div>
            ))}
          </div>
        )}
        {section === "Budget" && (
          <>
            <Suspense
              fallback={
                <div className="chart-loading">Opening budget model…</div>
              }
            >
              <SpatialChart
                items={[
                  ...t.items.map((x) => ({ item: x.item, amount: x.amount })),
                  ...(t.remaining > 0
                    ? [{ item: "Unallocated", amount: t.remaining }]
                    : []),
                ]}
              />
            </Suspense>
            <div className="metrics">
              <div>
                <small>Total budget</small>
                <strong>{money(brief.budget)}</strong>
              </div>
              <div>
                <small>Essential costs</small>
                <strong>{money(t.essential)}</strong>
              </div>
              <div>
                <small>After essentials</small>
                <strong>{money(t.after_essentials)}</strong>
              </div>
            </div>
            <div className="budget-list">
              {t.items.map((x, i) => (
                <div key={i}>
                  <section>
                    <strong>{x.item}</strong>
                    <small>
                      {x.quantity} × {money(x.unit_price)} · {x.basis}
                      {x.essential ? " · Essential" : ""}
                    </small>
                  </section>
                  <b>{money(x.amount)}</b>
                </div>
              ))}
            </div>
            <div className="balance">
              <span>Remaining after all costs</span>
              <strong>{money(t.remaining)}</strong>
            </div>
          </>
        )}
        {section === "Checklist" && (
          <ul className="tasks">
            {plan.checklist.map((s, i) => (
              <li key={i}>
                <ClipboardList size={17} />
                <div>
                  <strong>{s.action}</strong>
                  <small>
                    {s.owner} · {s.when}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        )}
        {section === "Review" && (
          <>
            <h3>Devil’s Advocate</h3>
            <p>{result.review}</p>
            {result.feedback && (
              <section
                className="feedback-record"
                aria-label="Review findings and responses"
              >
                <h4>Every finding, followed through</h4>
                <p>
                  {result.revision_count} revision
                  {result.revision_count === 1 ? "" : "s"}
                  {" · "}
                  {result.review_history?.length || 1} independent review
                  {result.review_history?.length === 1 ? "" : "s"}
                </p>
                {result.stop_reason === "revision_limit" && (
                  <p role="status">
                    The automatic revision limit was reached. The findings below
                    still need attention.
                  </p>
                )}
                {result.stop_reason === "needs_input" && (
                  <p role="status">
                    The remaining findings need organizer decisions or confirmed
                    information.
                  </p>
                )}
                <ol>
                  {result.feedback.map((finding) => (
                    <li key={finding.id}>
                      <strong>
                        {finding.id} · {finding.issue}
                      </strong>
                      <span className="feedback-status">
                        {finding.status === "resolved"
                          ? "Verified resolved"
                          : finding.status === "needs_input"
                            ? "Needs your input"
                            : "Still open"}
                      </span>
                      <p>
                        <b>Workhorse response</b>{" "}
                        {finding.action || "No revision response recorded yet."}
                      </p>
                      <p>
                        <b>Reviewer verification</b> {finding.reason}
                      </p>
                    </li>
                  ))}
                </ol>
                {!!result.review_history?.length && (
                  <details>
                    <summary>Review rounds</summary>
                    {result.review_history.map((round) => (
                      <div key={round.round}>
                        <h4>Round {round.round}</h4>
                        <p>{round.summary}</p>
                        <ul>
                          {round.findings.map((finding) => (
                            <li key={finding.id}>
                              {finding.id} · {finding.status.replace("_", " ")}{" "}
                              · {finding.reason}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </details>
                )}
              </section>
            )}
            {!!result.initial_findings?.length && (
              <details>
                <summary>Why the first draft was sent back</summary>
                <ul>
                  {result.initial_findings.map((finding) => (
                    <li key={finding}>{finding}</li>
                  ))}
                </ul>
              </details>
            )}
            {result.issues.length ? (
              <>
                <h4>Open findings</h4>
                <ul>
                  {result.issues.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="passed">
                <Check size={16} /> Review checks passed
              </p>
            )}
            {plan.assumptions.length > 0 && (
              <>
                <h4>Assumptions to confirm</h4>
                <ul>
                  {plan.assumptions.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </>
            )}
            {job?.kind === "plan" && (
              <details>
                <summary>Agent activity</summary>
                {job.trace.map((s, i) => (
                  <p key={i}>
                    <strong>{s.message}</strong>
                    <br />
                    {s.detail}
                  </p>
                ))}
              </details>
            )}
          </>
        )}
      </div>
    </section>
  );
}
