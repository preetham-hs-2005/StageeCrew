import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { MoveDown, Sparkles } from "lucide-react";
import { BriefForm } from "../planning/Intake";
import { Notice } from "../ui/Common";
import { api } from "../api";
import { navigate } from "../navigation";
const ScrollScene = lazy(() => import("../ui/ScrollScene"));
const chapters = [
  {
    tag: "A little less chaos. A lot more event.",
    title: (
      <>
        Good things
        <br />
        start with
        <br />
        <em>a plan.</em>
      </>
    ),
    body: "An idea, a date, a room full of people. Meet the AI crew that brings it all together.",
  },
  {
    tag: "A crew with different points of view.",
    title: (
      <>
        Three minds.
        <br />
        <em>One vision.</em>
      </>
    ),
    body: "Mastermind sets the direction. Workhorse connects every detail. Devil’s Advocate asks the questions that matter.",
  },
  {
    tag: "Make room for what matters.",
    title: (
      <>
        Big ideas.
        <br />
        <em>Clear numbers.</em>
      </>
    ),
    body: "Follow every rupee from your budget to the room, the meals and the little things that make a great event.",
  },
  {
    tag: "From your idea to their calendar.",
    title: (
      <>
        Send the invite.
        <br />
        <em>Bring them in.</em>
      </>
    ),
    body: "Personal invitations. One-tap RSVPs. A guest list that keeps up with every yes, maybe and change of plan.",
  },
];
export default function StudioHome({ user }) {
  const track = useRef(null),
    progress = useRef(0);
  const [chapter, setChapter] = useState(0),
    [paused, setPaused] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    function scroll() {
      const r = track.current.getBoundingClientRect();
      progress.current = Math.max(
        0,
        Math.min(1, -r.top / (r.height - innerHeight)),
      );
      setChapter(Math.min(3, Math.floor(progress.current * 4)));
      track.current.style.setProperty("--scroll", progress.current);
    }
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
    };
  }, []);
  async function create(brief) {
    setBusy(true);
    setError("");
    try {
      const r = await api("/events", brief);
      navigate("/events/" + r.id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function start() {
    document.getElementById("create-event").scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <>
      <section className="story-track" ref={track}>
        <div className="story-pin">
          <div className="story-mast">
            <span>EVENT PLANNING, WITH COMPANY.</span>
            <span>
              SCROLL TO EXPLORE <MoveDown size={13} />
            </span>
          </div>
          <div className="story-copy" key={chapter}>
            <p className="eyebrow">{chapters[chapter].tag}</p>
            <h1>{chapters[chapter].title}</h1>
            <p className="story-description">{chapters[chapter].body}</p>
            <button className="primary" onClick={start}>
              Let’s make it happen <Sparkles size={16} />
            </button>
          </div>
          <div className="story-visual">
            <Suspense fallback={<div className="scene-fallback" />}>
              <ScrollScene progress={progress} paused={paused} />
            </Suspense>
          </div>
          <div className="story-bottom">
            <span className="story-folio">
              {
                ["THE IDEA", "THE CREW", "THE NUMBERS", "THE INVITATION"][
                  chapter
                ]
              }
            </span>
            <div className="story-dots">
              {chapters.map((c, i) => (
                <button
                  key={i}
                  aria-label={
                    "Scroll to " +
                    ["the idea", "the crew", "the budget", "invitations"][i]
                  }
                  aria-current={chapter === i ? "step" : undefined}
                  onClick={() =>
                    window.scrollTo({
                      top:
                        track.current.offsetTop +
                        ((track.current.offsetHeight - innerHeight) * i) / 3,
                      behavior: matchMedia("(prefers-reduced-motion: reduce)")
                        .matches
                        ? "instant"
                        : "smooth",
                    })
                  }
                />
              ))}
            </div>
            <button
              className="motion-control"
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
            >
              {paused ? "Resume motion" : "Pause motion"}
            </button>
          </div>
        </div>
      </section>
      <section className="create-section" id="create-event">
        <div className="create-copy">
          <span className="eyebrow">YOUR NEXT GREAT GATHERING</span>
          <h2>
            Okay.
            <br />
            What’s the
            <br />
            <em>occasion?</em>
          </h2>
          <p>
            Give us the basics. Your crew will ask a few good questions, then
            get to work.
          </p>
          <div className="crew-credit">
            <span>M</span>
            <span>W</span>
            <span>D</span>
            <small>Three agents, on your team.</small>
          </div>
        </div>
        <div className="create-form">
          <Notice>{error}</Notice>
          {user ? (
            <BriefForm busy={busy} onSubmit={create} />
          ) : (
            <section className="create-account-prompt">
              <span className="eyebrow">A SPACE FOR YOUR NEXT EVENT</span>
              <h3>Your crew is ready.</h3>
              <p>
                Create an account to save your plans and bring them with you on
                every device.
              </p>
              <button className="primary" onClick={() => navigate("/register")}>
                Create an account
              </button>
              <button className="text-link" onClick={() => navigate("/login")}>
                Already a member? Sign in
              </button>
            </section>
          )}
        </div>
      </section>
      <footer className="site-footer">
        <strong>Made for getting together.</strong>
        <span>StageCrew · Plans with people in mind.</span>
      </footer>
    </>
  );
}
