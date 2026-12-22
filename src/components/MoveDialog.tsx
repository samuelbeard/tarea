import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDays,
  addMonths,
  cursorFromISO,
  formatLong,
  formatMonth,
  formatWeekday,
  monthGrid,
  parseISO,
  weekdayLabels,
  type MonthCursor,
} from "../dates";
import { useWeekStart } from "../preferences";
import type { Todo } from "../types";
import { Modal } from "./Modal";

type MoveDialogProps = {
  todo: Todo;
  today: string;
  /** Days that already have todos, marked with a dot. */
  busyDays: string[];
  onMove: (id: string, toDate: string) => Promise<void>;
  onClose: () => void;
};

/** Ready-made choices above the calendar, leaving out repeats and the todo's own day. */
function quickPicks(today: string, current: string) {
  const weekday = (parseISO(today).getDay() + 6) % 7; // Monday is 0.
  const picks = [
    // Only a todo left on a past day can come to today. There's room for three picks.
    ...(current < today ? [{ label: "Today", iso: today }] : []),
    { label: "Tomorrow", iso: addDays(today, 1) },
    { label: "Next week", iso: addDays(today, 7 - weekday) },
    ...(current < today
      ? []
      : [{ label: "In a week", iso: addDays(today, 7) }]),
  ];
  return picks.filter(
    (pick, index) =>
      pick.iso !== current &&
      picks.findIndex((other) => other.iso === pick.iso) === index,
  );
}

/** Picks a future day for a todo, or today for one left on a past day. Choosing a day moves it straight away. */
export function MoveDialog({
  todo,
  today,
  busyDays,
  onMove,
  onClose,
}: MoveDialogProps) {
  const weekStart = useWeekStart();
  const earliest = todo.day < today ? today : addDays(today, 1);
  const start = todo.day > today ? todo.day : earliest;
  const [cursor, setCursor] = useState<MonthCursor>(() =>
    cursorFromISO(start),
  );
  const [focused, setFocused] = useState(
    start === todo.day ? addDays(start, 1) : start,
  );
  const [busy, setBusy] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const initialFocus = useRef<HTMLButtonElement>(null);
  const focusPending = useRef(false);
  const marked = useMemo(() => new Set(busyDays), [busyDays]);
  const cells = monthGrid(cursor.year, cursor.month, weekStart);
  const weeks = Array.from({ length: cells.length / 7 }, (_, row) =>
    cells.slice(row * 7, row * 7 + 7),
  );
  const shown = cells.some((cell) => cell.iso === focused);
  const picks = quickPicks(today, todo.day);
  // Nothing before this month can be chosen, so there's no going back to it.
  const canGoBack =
    cursor.year * 12 + cursor.month >
    cursorFromISO(earliest).year * 12 + cursorFromISO(earliest).month;

  function allowed(iso: string) {
    return iso >= earliest && iso !== todo.day;
  }

  // Arrow keys move focus between days; once the day renders, focus follows it.
  useEffect(() => {
    if (!focusPending.current) return;
    const cell = gridRef.current?.querySelector<HTMLElement>(
      `[data-iso="${focused}"]`,
    );
    if (!cell) return;
    focusPending.current = false;
    cell.focus();
  });

  async function choose(iso: string) {
    if (busy || !allowed(iso)) return;
    setBusy(true);
    try {
      await onMove(todo.id, iso);
      onClose();
    } catch {
      // The pane shows the error.
      setBusy(false);
    }
  }

  function shiftMonth(delta: number) {
    setCursor((current) => addMonths(current.year, current.month, delta));
  }

  function onGridKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const from = (event.target as HTMLElement).dataset.iso;
    if (!from || event.metaKey || event.ctrlKey || event.altKey) return;
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    let next = addDays(from, step);
    if (next < earliest) return;
    // Step over the todo's own day rather than stopping on it.
    if (next === todo.day) next = addDays(next, Math.sign(step));
    setFocused(next);
    setCursor(cursorFromISO(next));
    focusPending.current = true;
  }

  return (
    <Modal
      title="Move to another day"
      className="move-dialog"
      initialFocus={initialFocus}
      locked={busy}
      onClose={onClose}
    >
      <p className="move-subject">{todo.title}</p>
      {picks.length > 0 ? (
        <div className="move-picks">
          {picks.map((pick) => (
            <button
              key={pick.label}
              type="button"
              className="move-pick"
              disabled={busy}
              onClick={() => void choose(pick.iso)}
            >
              <span>{pick.label}</span>
              <span className="move-pick-date">{formatWeekday(pick.iso)}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div className="move-calendar">
        <div className="month-nav">
          <button
            type="button"
            className="nav-button"
            aria-label="Previous month"
            disabled={!canGoBack}
            onClick={() => shiftMonth(-1)}
          >
            <ChevronLeft
              size={20}
              aria-hidden="true"
            />
          </button>
          <p
            className="month-label"
            aria-live="polite"
          >
            {formatMonth(cursor.year, cursor.month)}
          </p>
          <button
            type="button"
            className="nav-button"
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
          >
            <ChevronRight
              size={20}
              aria-hidden="true"
            />
          </button>
        </div>
        <div
          ref={gridRef}
          className="move-grid"
          role="grid"
          aria-label={formatMonth(cursor.year, cursor.month)}
          onKeyDown={onGridKeyDown}
        >
          <div
            className="move-grid-row"
            role="row"
          >
            {weekdayLabels(weekStart).map((label) => (
              <span
                key={label}
                className="move-weekday"
                role="columnheader"
                aria-label={label}
                title={label}
              >
                <span aria-hidden="true">{label.slice(0, 3)}</span>
              </span>
            ))}
          </div>
          {weeks.map((week) => (
            <div
              key={week[0].iso}
              className="move-grid-row"
              role="row"
            >
              {week.map((cell) => {
                const enabled = allowed(cell.iso);
                const hasTodos = marked.has(cell.iso);
                // One Tab stop: the focused day when it's on show, else the first that can be picked.
                const tabStop = shown
                  ? cell.iso === focused
                  : cell.iso ===
                    cells.find((other) => other.inMonth && allowed(other.iso))
                      ?.iso;
                const className = [
                  "move-day",
                  cell.inMonth ? "" : "is-outside",
                  cell.iso === today ? "is-today" : "",
                  cell.iso === todo.day ? "is-current" : "",
                  hasTodos ? "has-todos" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                const label = [
                  formatLong(cell.iso),
                  cell.iso === todo.day ? "already on this day" : "",
                  hasTodos ? "has todos" : "",
                ]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <span
                    key={cell.iso}
                    role="gridcell"
                  >
                    <button
                      ref={tabStop ? initialFocus : undefined}
                      type="button"
                      className={className}
                      data-iso={cell.iso}
                      tabIndex={tabStop ? 0 : -1}
                      disabled={!enabled || busy}
                      aria-label={label}
                      title={formatLong(cell.iso)}
                      aria-current={cell.iso === today ? "date" : undefined}
                      onFocus={() => setFocused(cell.iso)}
                      onClick={() => void choose(cell.iso)}
                    >
                      {Number(cell.iso.slice(-2))}
                    </button>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="modal-actions">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
    </Modal>
  );
}
