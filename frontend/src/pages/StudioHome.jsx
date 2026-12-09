import { useState } from "react";
import { Hero } from "../ui/Hero";
import { CrewCard } from "../ui/CrewCard";
import { BriefForm } from "../planning/Intake";
import { Notice } from "../ui/Common";
import { api } from "../api";
import { navigate } from "../navigation";
export default function StudioHome() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [selected, setSelected] = useState(null);
  async function create(brief) {
    setBusy(true);
    setError("");
    try {
      const result = await api("/events", brief);
      navigate("/events/" + result.id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Hero selected={selected} onSelect={setSelected} />
      <div className="workspace-grid">
        <div className="stack">
          <Notice>{error}</Notice>
          <BriefForm busy={busy} onSubmit={create} />
        </div>
        <aside>
          <CrewCard selected={selected} setSelected={setSelected} />
        </aside>
      </div>
    </>
  );
}
