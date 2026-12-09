import React from "react";
import { CircleHelp, ClipboardList, Sparkles } from "lucide-react";
import { CardTitle, Primary } from "../ui/Common";
export function BriefForm({ onSubmit, busy }) {
  return (
    <section className="card">
      <CardTitle
        icon={ClipboardList}
        title="Event brief"
        aside={<span className="micro">INTAKE</span>}
      />
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          onSubmit({
            ...data,
            guest_arrival: data.guest_arrival || null,
            budget: Number(data.budget),
            guests: Number(data.guests),
          });
        }}
      >
        <label className="wide">
          Event name
          <input
            name="title"
            placeholder="e.g. Campus design workshop"
            required
            maxLength={160}
          />
        </label>
        <label>
          Event type
          <select name="kind" required defaultValue="">
            <option value="" disabled>
              Select type
            </option>
            {[
              "Workshop",
              "College fest",
              "Conference",
              "Birthday party",
              "Concert",
              "Community meetup",
              "Wedding",
              "Other",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Event date
          <input type="date" name="date" required />
        </label>
        <label>
          Budget (₹)
          <input
            type="number"
            name="budget"
            placeholder="15,000"
            min="1"
            max="100000000"
            required
          />
        </label>
        <label>
          Expected guests
          <input
            type="number"
            name="guests"
            placeholder="60"
            min="1"
            max="100000"
            required
          />
        </label>
        <label>
          Venue or meeting link <small>Optional</small>
          <input
            name="location"
            placeholder="Venue name or online meeting link"
            maxLength={300}
          />
        </label>
        <label>
          Guest arrival time <small>Optional</small>
          <input type="time" name="guest_arrival" />
        </label>
        <div className="form-foot wide">
          <span>The crew will ask 4–5 follow-up questions.</span>
          <Primary busy={busy}>
            <Sparkles size={16} />
            Brief the crew
          </Primary>
        </div>
      </form>
    </section>
  );
}

export function InterviewForm({ event, busy, onSubmit }) {
  return (
    <section className="card">
      <CardTitle
        icon={CircleHelp}
        title="A few crew questions"
        aside={<span className="micro">MASTERMIND</span>}
      />
      <form
        className="interview"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(Array.from(new FormData(e.currentTarget).values()));
        }}
      >
        {event.questions.map((q, i) => (
          <label key={q.prompt}>
            {q.prompt}
            <input
              name={"answer" + i}
              required
              maxLength={1200}
              defaultValue={event.answers?.[i] || ""}
              placeholder={q.hint}
            />
          </label>
        ))}
        <div className="form-foot">
          <span>Enter “Unknown” for details still open.</span>
          <Primary busy={busy}>
            <Sparkles size={16} />
            Build my plan
          </Primary>
        </div>
      </form>
    </section>
  );
}
