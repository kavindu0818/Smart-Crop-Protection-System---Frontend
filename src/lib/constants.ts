import type { AnimalClass, Severity } from "./types";

export const severityFor = (a: AnimalClass | string): Severity => {
  if (a === "elephant" || a === "wild_boar") return "critical";
  if (a === "bird" || a === "monkey") return "warning";
  return "info";
};

export const animalLabel: Record<string, string> = {
  elephant: "Elephant",
  deer: "Deer",
  cow: "Cow",
  wild_boar: "Wild Boar",
  monkey: "Monkey",
  bird: "Bird",
  human: "Human",
};

export const severityColor = (s: Severity | string) => {
  if (s === "critical") return "bg-status-critical text-white";
  if (s === "warning") return "bg-status-warning text-white";
  return "bg-status-info text-white";
};
