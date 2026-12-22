const STORAGE_KEY = "tarea.collapsedProjects";

/** Projects whose groups are collapsed. Kept by name, so a project stays collapsed on every day. */
export function getCollapsedProjects(): Set<string> {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (Array.isArray(stored)) {
      return new Set(stored.filter((name) => typeof name === "string"));
    }
  } catch {
    // Storage can be unavailable or hand-edited; start with everything open.
  }
  return new Set();
}

export function setCollapsedProjects(projects: Set<string>) {
  try {
    if (projects.size === 0) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify([...projects]));
  } catch {
    // The choice still applies for this session.
  }
}

const DAY_NOTE_KEY = "tarea.dayNoteCollapsed";

/** Whether day notes are collapsed. One choice for every day, like a collapsed project. */
export function getDayNoteCollapsed(): boolean {
  try {
    return localStorage.getItem(DAY_NOTE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setDayNoteCollapsed(collapsed: boolean) {
  try {
    if (collapsed) localStorage.setItem(DAY_NOTE_KEY, "true");
    else localStorage.removeItem(DAY_NOTE_KEY);
  } catch {
    // The choice still applies for this session.
  }
}
