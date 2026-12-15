export type Status =
  | "incomplete"
  | "in_progress"
  | "blocked"
  | "complete"
  | "cancelled";

export type Priority = "high" | "normal" | "low";

/** A short progress note on a todo, stamped when it was written. */
export type TodoUpdate = {
  /** RFC 3339 local time; empty when a hand-edited file left it out. */
  at: string;
  text: string;
};

/** A change to a todo's updates. `index` and `at` name an existing one. */
export type UpdateChange =
  | { kind: "add"; text: string }
  | { kind: "edit"; index: number; at: string; text: string }
  | { kind: "delete"; index: number; at: string };

export type Todo = {
  id: string;
  title: string;
  status: Status;
  priority: Priority;
  created: string;
  project: string | null;
  notes: string;
  /** Whether the notes were left open; null for todos saved before this was remembered. */
  notesOpen: boolean | null;
  /** Oldest first; the newest shows under the title. */
  updates: TodoUpdate[];
  filename: string;
  day: string;
};

export type TodoPatch = {
  title?: string;
  notes?: string;
  status?: Status;
  priority?: Priority;
  project?: string;
  notesOpen?: boolean;
};

export type PrepareToday = {
  today: string;
  moved: number;
  problems: string[];
};

export type DayTodos = {
  todos: Todo[];
  problems: string[];
  /** The day's own markdown note, empty when it has none. */
  note: string;
};
