import { Network, Hammer, ScanEye } from "lucide-react";

export const crew = [
  {
    id: "mastermind",
    name: "Mastermind",
    role: "Strategy & assignments",
    action: "Breaks your brief into a working plan.",
    color: "#c56d1f",
    light: "#fff0da",
    icon: Network,
  },
  {
    id: "workhorse",
    name: "Workhorse",
    role: "Schedule, budget & checklist",
    action: "Builds the schedule, budget and checklist.",
    color: "#367f76",
    light: "#e1f1e9",
    icon: Hammer,
  },
  {
    id: "reviewer",
    name: "Devil’s Advocate",
    role: "Review & revisions",
    action: "Finds conflicts and sends fixes back.",
    color: "#8460ac",
    light: "#f0e9fa",
    icon: ScanEye,
  },
];
