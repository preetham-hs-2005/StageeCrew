import React, { lazy, Suspense, useState } from "react";
import { Copy, Mail, RefreshCw, Send, Ticket, Users } from "lucide-react";
import { api, eventDate, inviteUrl } from "../api";
import { CardTitle, Notice, Primary } from "../ui/Common";
const SpatialChart = lazy(() => import("../ui/SpatialChart"));

export default function Guests({ event, rows, refresh, replan, busy }) {
  const [list, setList] = useState(""),
    [working, setWorking] = useState(false),
    [error, setError] = useState(""),
    [code, setCode] = useState(""),
    [copied, setCopied] = useState("");
  const counts = Object.fromEntries(
    ["Going", "Maybe", "Can't go", "Awaiting"].map((r) => [
      r,
      rows.filter((x) => x.reply === r).length,
    ]),
  );
  const base = "/events/" + event.id + "/guests";
  async function prepare(e) {
    e.preventDefault();
    setWorking(true);
    setError("");
    try {
      const addresses = [
        ...new Set(
          list
            .split(/[,;\s]+/)
            .filter(Boolean)
            .map((s) => s.toLowerCase()),
        ),
      ];
      if (
        !addresses.length ||
        addresses.some((s) => !/^\S+@[^\s@]+\.[^\s@]+$/.test(s))
      )
        throw Error("Check each email address before preparing invitations.");
      for (let i = 0; i < addresses.length; i += 50)
        await api(base, { emails: addresses.slice(i, i + 50).join(",") });
      setList("");
    } catch (e) {
      setError(e.message);
    } finally {
      await refresh();
      setWorking(false);
    }
  }
  async function send(pending = rows.filter((g) => g.status !== "Sent")) {
    setWorking(true);
    setError("");
    try {
      const failures = [];
      for (const guest of pending) {
        try {
          await api(base + "/" + guest.id + "/send", { code });
        } catch (e) {
          if (e.status === 403 || e.status === 401) throw e;
          failures.push(guest.email);
        }
      }
      if (failures.length)
        setError("Retry delivery for: " + failures.join(", "));
    } catch (e) {
      setError(e.message);
    } finally {
      await refresh();
      setWorking(false);
    }
  }
  async function copy(g) {
    try {
      await navigator.clipboard.writeText(inviteUrl(event.id, g.token));
      setCopied(g.id);
    } catch {
      setError("Open the personal link and copy it from the address bar.");
    }
  }
  return (
    <div className="stack">
      <section className="card">
        <CardTitle
          icon={Users}
          title="Guest list"
          aside={<span className="counter">{rows.length}</span>}
        />
        <div className="pad">
          {rows.length > 0 && (
            <Suspense fallback={null}>
              <SpatialChart
                items={Object.entries(counts).map(([item, amount]) => ({
                  item,
                  amount,
                }))}
                format={(n) => String(n) + " guests"}
                label="Live guest response distribution"
              />
            </Suspense>
          )}
          <div className="metrics guest-counts">
            {Object.entries(counts).map(([key, num]) => (
              <div key={key}>
                <small>{key}</small>
                <strong>{num}</strong>
              </div>
            ))}
          </div>
          <div className="replan">
            <span>
              <strong>{event.brief.guests} planned</strong> · {counts.Going}{" "}
              confirmed
            </span>
            <button
              className="secondary"
              disabled={busy || !counts.Going || !event.result}
              onClick={replan}
            >
              <RefreshCw size={14} />
              Replan for confirmed
            </button>
          </div>
        </div>
      </section>
      <section className="card">
        <CardTitle icon={Mail} title="Prepare invitations" />
        <form onSubmit={prepare} className="pad stack">
          <label>
            Guest email addresses
            <textarea
              rows={3}
              value={list}
              onChange={(e) => setList(e.target.value)}
              placeholder="alex@example.com, sam@example.com"
              required
            />
          </label>
          <div className="invite-preview">
            <Ticket size={19} />
            <div>
              <small>INVITATION PREVIEW</small>
              <strong>{event.brief.title}</strong>
              <span>
                {eventDate(event.brief.date)}
                {" · " +
                  (event.invitation_time || "Time to be confirmed")} ·{" "}
                {event.brief.location || "Venue to be confirmed"}
              </span>
            </div>
          </div>
          <Primary busy={working}>
            <Ticket size={15} />
            Prepare personal links
          </Primary>
        </form>
      </section>
      <section className="card">
        <CardTitle icon={Send} title="Invitations & replies" />
        <div className="pad">
          <Notice>{error}</Notice>
          {!rows.length ? (
            <p className="subtle">
              Add guest emails above to create individual RSVP links.
            </p>
          ) : (
            <>
              <p className="subtle">
                {event.delivery_ready
                  ? "Send invitations individually from your connected sender."
                  : "Email sender setup is pending. You can share each personal RSVP link now."}
              </p>
              {event.delivery_ready && (
                <div className="send-row">
                  <label>
                    Organizer send code
                    <input
                      type="password"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </label>
                  <Primary
                    busy={working}
                    onClick={() => send()}
                    disabled={!code || rows.every((g) => g.status === "Sent")}
                  >
                    Send pending invites
                  </Primary>
                </div>
              )}
              <div className="guest-rows">
                {rows.map((g) => (
                  <div key={g.id}>
                    <section>
                      <strong>{g.email}</strong>
                      <small>
                        {g.status} ·{" "}
                        {g.replied_at
                          ? new Date(g.replied_at).toLocaleString()
                          : "No reply yet"}
                      </small>
                    </section>
                    <span className="tag">{g.reply}</span>
                    {g.status === "Failed" && event.delivery_ready && (
                      <button
                        className="secondary"
                        disabled={working || !code}
                        onClick={() => send([g])}
                      >
                        Retry send
                      </button>
                    )}
                    <a
                      href={inviteUrl(event.id, g.token)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open
                    </a>
                    <button
                      className="iconbtn"
                      onClick={() => copy(g)}
                      aria-label={"Copy link for " + g.email}
                    >
                      <Copy size={14} />
                      {copied === g.id ? "Copied" : ""}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
