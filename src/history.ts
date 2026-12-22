import type { Status, Todo } from "./types";

/** Something that happened while a todo was on one day. `at` is empty when the time isn't known. */
export type HistoryStep =
  | { kind: "status"; status: Status; at: string }
  | { kind: "note"; text: string; at: string };

/** How a todo reached a day. `count` is how many times in a row it carried forward to get there. */
export type HistoryArrival =
  | { kind: "moved"; at: string }
  | { kind: "carried"; at: string; count: number }
  /** The file changed day without Tarea recording it, such as in Finder. */
  | { kind: "unrecorded" };

export type HistoryStop = {
  day: string;
  /** Null for the first day known. */
  arrival: HistoryArrival | null;
  steps: HistoryStep[];
};

/**
 * Turns a todo's updates into the days it has been on, oldest first, with what happened on each.
 * Days it only passed through while carrying forward are folded into one arrival. The last stop
 * always matches the todo as it is now, even if its file was edited outside Tarea.
 */
export function buildHistory(todo: Todo): HistoryStop[] {
  let startDay = todo.day;
  let status = todo.status;
  for (const update of [...todo.updates].reverse()) {
    if ("moved" in update) startDay = update.moved.from;
    else if ("carried" in update) startDay = update.carried.from;
    else if ("status" in update) status = update.status.from;
  }

  let stop: HistoryStop = {
    day: startDay,
    arrival: null,
    steps: [{ kind: "status", status, at: "" }],
  };
  const stops = [stop];

  function arrive(day: string, arrival: HistoryArrival) {
    stop = { day, arrival, steps: [] };
    stops.push(stop);
  }

  for (const update of todo.updates) {
    const { at } = update;
    if ("text" in update) {
      stop.steps.push({ kind: "note", text: update.text, at });
    } else if ("status" in update) {
      status = update.status.to;
      stop.steps.push({ kind: "status", status, at });
    } else {
      const carried = "carried" in update;
      const { from, to } = carried ? update.carried : update.moved;
      if (from !== stop.day) arrive(from, { kind: "unrecorded" });
      if (
        carried &&
        stop.arrival?.kind === "carried" &&
        stop.steps.length === 0
      ) {
        stop.day = to;
        stop.arrival = { kind: "carried", at, count: stop.arrival.count + 1 };
      } else {
        arrive(
          to,
          carried ? { kind: "carried", at, count: 1 } : { kind: "moved", at },
        );
      }
    }
  }

  if (stop.day !== todo.day) arrive(todo.day, { kind: "unrecorded" });
  if (status !== todo.status) {
    stop.steps.push({ kind: "status", status: todo.status, at: "" });
  }
  return stops;
}
