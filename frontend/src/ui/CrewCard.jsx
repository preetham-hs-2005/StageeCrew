import React from "react";
import { Radio, ChevronRight } from "lucide-react";
import { crew } from "../crew";
import { CardTitle } from "./Common";
export function CrewCard({ job, selected, setSelected }) {
  return (
    <section className="card crew-card">
      <CardTitle
        icon={Radio}
        title="Your crew"
        aside={<span className="counter">03</span>}
      />
      <div className="crew-members">
        {crew.map(({ id, name, role, color, light, icon: Icon }) => {
          const item = job?.trace?.filter((s) => s.role === id).at(-1);
          const active =
            ["running", "queued"].includes(job?.status) && job.role === id;
          return (
            <div className="crew-member" key={id}>
              <button
                aria-expanded={selected === id}
                onClick={() => setSelected(selected === id ? null : id)}
              >
                <span
                  className="role-icon"
                  style={{ color, background: light }}
                >
                  <Icon size={22} />
                </span>
                <span>
                  <strong>{name}</strong>
                  <small>{role}</small>
                </span>
                {active ? (
                  <span className="live-dot" />
                ) : (
                  <ChevronRight
                    className={selected === id ? "turn" : ""}
                    size={15}
                  />
                )}
              </button>
              {selected === id && (
                <p>
                  {item
                    ? [item.message, item.detail].filter(Boolean).join(" · ")
                    : crew.find((c) => c.id === id).action}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div className="crew-footer">
        <span className={job?.status === "running" ? "live-dot" : "idle-dot"} />
        {job?.status === "running"
          ? "Crew at work"
          : job?.status === "done"
            ? "Run complete"
            : "Ready for your brief"}
      </div>
    </section>
  );
}
