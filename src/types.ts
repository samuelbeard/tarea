export type Status =
  | "incomplete"
  | "in_progress"
  | "blocked"
  | "complete"
  | "cancelled";

export type Priority = "high" | "normal" | "low";

/** RFC 3339 local time; empty when a hand-edited file left it out. */
type Stamped = { at: string };

/** A short progress note the user wrote on a todo. */
export type TodoNoteUpdate = Stamped & { text: string };

/** A change recorded for the user. `carried` is an unfinished todo moving to today by itself. */
export type TodoEventUpdate = Stamped &
  (
    | { status: { from: Status; to: Status } }
    | { moved: { from: string; to: string } }
    | { carried: { from: string; to: string } }
  );

/** One entry in a todo's history. */
export type TodoUpdate = TodoNoteUpdate | TodoEventUpdate;

/** A change to a todo's notes in `updates`. `index` (in the whole list) and `at` name an existing one. */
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
  /** The whole history, oldest first. The newest note shows under the title; recorded changes show only in the history. */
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

/** What happens to unfinished todos on past days when Tarea opens or a new day starts. */
export type CarryForward = "automatic" | "ask" | "never";

export type PrepareToday = {
  today: string;
  moved: number;
  /** Unfinished todos on past days, counted only when Tarea should ask before moving them. */
  waiting: number;
  problems: string[];
};

/** A day that has something on it, and what. */
export type DaySummary = {
  date: string;
  hasTodos: boolean;
  hasNote: boolean;
};

export type DayTodos = {
  todos: Todo[];
  problems: string[];
  /** The day's own markdown note, empty when it has none. */
  note: string;
};
