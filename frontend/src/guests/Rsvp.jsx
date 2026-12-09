import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Check, MapPin } from "lucide-react";
import { api, eventDate } from "../api";
import { Brand, Notice } from "../ui/Common";
export default function Rsvp({ id }) {
  const token = location.hash.slice(1),
    [invite, setInvite] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(true);
  const load = useCallback(
    async (reply) => {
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
    },
    [id, token],
  );
  useEffect(() => {
    load();
  }, [load]);
  return (
    <main
      className={
        "invitation-page " + (invite?.reply === "Going" ? "accepted" : "")
      }
    >
      <header>
        <Brand />
        <span>SOMETHING GOOD IS COMING.</span>
      </header>
      <div className="invitation-layout">
        <div className="invitation-message">
          <span className="eyebrow">SAVE A LITTLE SPACE IN YOUR DAY</span>
          <h1>
            You’re
            <br />
            <em>on the list.</em>
          </h1>
          <div className="invitation-sculpture" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </div>
        <section className="invitation-paper">
          <div className="paper-stub">
            <span>YOUR PERSONAL INVITATION</span>
            <span>StageCrew</span>
          </div>
          {invite ? (
            <>
              <span className="eyebrow">{invite.kind}</span>
              <h2>{invite.title}</h2>
              <p>
                <CalendarDays size={18} />
                {eventDate(invite.date)} · {invite.time}
              </p>
              <p>
                <MapPin size={18} />
                {invite.location || "Venue to be confirmed"}
              </p>
              <div className="paper-rule" />
              <h3>Will we see you there?</h3>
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
              <p className="reply-note" role="status">
                {invite.reply === "Awaiting"
                  ? "Your host would love to know."
                  : "You’re all set. Come back here to change your reply."}
              </p>
            </>
          ) : busy ? (
            <p>Opening your invitation…</p>
          ) : null}
          <Notice>{error}</Notice>
          <div className="paper-barcode" aria-hidden="true" />
        </section>
      </div>
      {invite?.reply === "Going" && (
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <i key={i} style={{ "--i": i }} />
          ))}
        </div>
      )}
    </main>
  );
}
