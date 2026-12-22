import { useSyncExternalStore } from "react";

/** The first day of a calendar week, numbered as `Date.getDay()` does. */
export type WeekStart = 0 | 1 | 6;

export const WEEK_STARTS: { id: WeekStart; label: string }[] = [
  { id: 1, label: "Monday" },
  { id: 0, label: "Sunday" },
  { id: 6, label: "Saturday" },
];

const WEEK_START_KEY = "tarea.weekStart";
const AUTO_UPDATE_KEY = "tarea.autoUpdateCheck";

function readWeekStart(): WeekStart {
  try {
    const stored = localStorage.getItem(WEEK_START_KEY);
    if (stored === "0") return 0;
    if (stored === "6") return 6;
  } catch {
    // Storage can be unavailable; fall back to Monday.
  }
  return 1;
}

let weekStart = readWeekStart();
const weekStartListeners = new Set<() => void>();

export function setWeekStart(next: WeekStart) {
  weekStart = next;
  try {
    if (next === 1) localStorage.removeItem(WEEK_START_KEY);
    else localStorage.setItem(WEEK_START_KEY, String(next));
  } catch {
    // The choice still applies for this session.
  }
  for (const listener of weekStartListeners) listener();
}

function subscribeWeekStart(listener: () => void) {
  weekStartListeners.add(listener);
  return () => {
    weekStartListeners.delete(listener);
  };
}

/** The chosen first day of the week; calendars using it redraw when it changes. */
export function useWeekStart(): WeekStart {
  return useSyncExternalStore(subscribeWeekStart, () => weekStart);
}

/** Whether to look for a new version at launch. Checking from the menu always works. */
export function autoUpdateCheckEnabled(): boolean {
  try {
    return localStorage.getItem(AUTO_UPDATE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setAutoUpdateCheckEnabled(enabled: boolean) {
  try {
    if (enabled) localStorage.removeItem(AUTO_UPDATE_KEY);
    else localStorage.setItem(AUTO_UPDATE_KEY, "off");
  } catch {
    // Storage is unavailable, so the next launch checks as usual.
  }
}
