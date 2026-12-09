import React, { useEffect, useState } from "react";
import { CalendarDays, Check, MapPin, Ticket } from "lucide-react";
import { api, eventDate } from "../api";
import { Brand, Notice } from "../ui/Common";

export default function Rsvp({ id }) {
  const token = location.hash.slice(1),
    [invite, setInvite] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(true);
  async function load(reply) {
    setBusy(true);
    setError("");
    try {
      setInvite(
        await api("/r/" + id, { token, ...(reply ? { reply } : {}) }, true),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    load();
  }, [id, token]);
  return (
    <main className="rsvp-page">
      <Brand />
      <section className="ticket">
        <div className="ticket-top">
          <Ticket size={28} />
          <span>PERSONAL INVITATION</span>
        </div>
        {invite ? (
          <>
            <p className="eyebrow">{invite.kind}</p>
            <h1>{invite.title}</h1>
            <p>
              <CalendarDays size={17} />
              {eventDate(invite.date)} {invite.time && " · " + invite.time}
            </p>
            <p>
              <MapPin size={17} />
              {invite.location || "Venue to be confirmed"}
            </p>
            <div className="ticket-tear" />
            <h2>Can you make it?</h2>
            <div className="rsvp-options">
              {["Going", "Maybe", "Can't go"].map((r) => (
                <button
                  key={r}
                  disabled={busy}
                  aria-pressed={invite.reply === r}
                  className={invite.reply === r ? "chosen" : ""}
                  onClick={() => load(r)}
                >
                  {invite.reply === r && <Check size={16} />} {r}
                </button>
              ))}
            </div>
            <span className="reply-note" role="status">
              {invite.reply === "Awaiting"
                ? "Choose a response to let the organizer know."
                : "Response saved. Reopen this link to change it."}
            </span>
          </>
        ) : busy ? (
          <p>Opening your invitation…</p>
        ) : null}
        <Notice>{error}</Notice>
      </section>
    </main>
  );
}
