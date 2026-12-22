import { ArrowDown, MessageSquare, Plus } from "lucide-react";
import { useRef } from "react";
import { formatUpdateTime, formatWeekday } from "../dates";
import {
  buildHistory,
  type HistoryArrival,
  type HistoryStep,
} from "../history";
import { STATUSES } from "../status";
import type { Todo } from "../types";
import { Modal } from "./Modal";

type HistoryDialogProps = {
  todo: Todo;
  today: string;
  onClose: () => void;
};

/** "Mon, Dec 21", with the year when it isn't this one. */
function dayLabel(iso: string, today: string): string {
  const label = formatWeekday(iso);
  const year = iso.slice(0, 4);
  return year === today.slice(0, 4) ? label : `${label}, ${year}`;
}

function arrivalLabel(arrival: HistoryArrival): string {
  if (arrival.kind === "moved") return "Moved";
  if (arrival.kind === "unrecorded") return "Changed day outside Tarea";
  return arrival.count === 1
    ? "Carried forward"
    : `Carried forward ${arrival.count} times`;
}

/** The arrow between two boxes, saying how the todo got from one to the next. */
function Connector({
  arrival,
  today,
}: {
  arrival: HistoryArrival | null;
  today: string;
}) {
  // A run of carries has no single time.
  const at =
    !arrival ||
    arrival.kind === "unrecorded" ||
    (arrival.kind === "carried" && arrival.count > 1)
      ? ""
      : arrival.at;
  const time = formatUpdateTime(at, today);
  return (
    <div className="history-connector">
      {arrival ? (
        <p>
          {arrivalLabel(arrival)}
          {time ? <span className="history-time"> · {time}</span> : null}
        </p>
      ) : null}
      <ArrowDown
        size={14}
        aria-hidden="true"
      />
    </div>
  );
}

function Step({ step, today }: { step: HistoryStep; today: string }) {
  const time = formatUpdateTime(step.at, today);
  const Icon = step.kind === "status" ? STATUSES[step.status].icon : null;
  return (
    <li className="history-step">
      {step.kind === "status" ? (
        <span
          className="status-box"
          data-status={step.status}
        >
          {Icon ? (
            <Icon
              size={12}
              strokeWidth={3}
              aria-hidden="true"
            />
          ) : null}
        </span>
      ) : (
        <span className="history-note-icon">
          <MessageSquare
            size={14}
            aria-hidden="true"
          />
        </span>
      )}
      <span className={step.kind === "note" ? "history-note" : "history-status"}>
        {step.kind === "status" ? STATUSES[step.status].label : step.text}
      </span>
      {time ? <span className="history-time">{time}</span> : null}
    </li>
  );
}

/** Shows a todo's life as a flow: created, then each day it was on and what happened there. */
export function HistoryDialog({ todo, today, onClose }: HistoryDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const stops = buildHistory(todo);

  return (
    <Modal
      title="History"
      className="history-dialog"
      initialFocus={closeRef}
      onClose={onClose}
    >
      <p className="move-subject">{todo.title}</p>
      <div
        className="history-flow"
        role="region"
        aria-label={`History of ${todo.title}`}
        tabIndex={0}
      >
        <p className="history-start">
          <Plus
            size={14}
            aria-hidden="true"
          />
          Created
          <span className="history-time">{dayLabel(todo.created, today)}</span>
        </p>
        <ol>
          {stops.map((stop, index) => {
            const current = index === stops.length - 1;
            return (
              <li key={index}>
                <Connector
                  arrival={stop.arrival}
                  today={today}
                />
                <div
                  className={current ? "history-day is-current" : "history-day"}
                >
                  <h3>
                    {dayLabel(stop.day, today)}
                    {current ? <span className="history-now">Now</span> : null}
                  </h3>
                  {stop.steps.length > 0 ? (
                    <ol>
                      {stop.steps.map((step, stepIndex) => (
                        <Step
                          key={stepIndex}
                          step={step}
                          today={today}
                        />
                      ))}
                    </ol>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="modal-actions">
        <button
          ref={closeRef}
          type="button"
          className="secondary"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
