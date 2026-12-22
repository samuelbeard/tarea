import { ChevronRight, PencilLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getDayNoteCollapsed, setDayNoteCollapsed } from "../collapsed";
import { Markdown } from "./Markdown";
import { NoteEditor } from "./NoteEditor";

type DayNoteProps = {
  /** The day the note belongs to; switching days drops any unsaved draft. */
  day: string;
  note: string;
  onSave: (note: string) => Promise<void>;
  /** Bumped to ask for the note to be opened for editing. */
  editRequest: number;
};

/** General notes for the whole day, shown above its todos and saved as the day's note.md. */
export function DayNote({ day, note, onSave, editRequest }: DayNoteProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note);
  const [collapsed, setCollapsed] = useState(getDayNoteCollapsed);
  const viewRef = useRef<HTMLDivElement>(null);
  /** The note's height when editing began, which the editor starts from. */
  const [noteHeight, setNoteHeight] = useState(0);

  useEffect(() => {
    if (!editing) setDraft(note);
  }, [note, editing]);

  const handledEditRequest = useRef(editRequest);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  /** Set when the editor is closed from the keyboard, so focus lands on the edit button. */
  const refocus = useRef(false);

  useEffect(() => {
    setEditing(false);
    refocus.current = false;
  }, [day]);

  useEffect(() => {
    if (editRequest === handledEditRequest.current) return;
    handledEditRequest.current = editRequest;
    startEditing();
  }, [editRequest]);

  // The button can appear only once the save lands, so this checks after every render.
  useEffect(() => {
    if (editing || !refocus.current || !editButtonRef.current) return;
    refocus.current = false;
    editButtonRef.current.focus();
  });

  // Saves when typing pauses, so quitting mid-edit loses at most a moment of typing. The save
  // reloads `note`, which the effect above leaves alone while editing.
  useEffect(() => {
    if (!editing || draft.trim() === note) return;
    const timer = window.setTimeout(() => {
      void onSave(draft).catch(() => undefined);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [editing, draft, note]);

  function startEditing() {
    refocus.current = false;
    setNoteHeight(viewRef.current?.offsetHeight ?? 0);
    setCollapsed(false);
    setDayNoteCollapsed(false);
    setEditing(true);
  }

  function commit() {
    setEditing(false);
    if (draft.trim() === note) return;
    void onSave(draft).catch(() => setDraft(note));
  }

  function toggle() {
    const shut = !collapsed;
    if (shut && editing) commit();
    setCollapsed(shut);
    setDayNoteCollapsed(shut);
  }

  if (!editing && !note.trim()) return null;

  return (
    <section
      className="day-note-group"
      aria-labelledby="day-note-heading"
    >
      <h2 className="project-heading">
        <button
          type="button"
          id="day-note-heading"
          className="project-toggle day-note-toggle"
          aria-label="Day note"
          aria-expanded={!collapsed}
          aria-controls="day-note-body"
          title={collapsed ? "Show day note" : "Hide day note"}
          // Keeps focus in the editor until the click, which saves it before collapsing.
          onMouseDown={(event) => event.preventDefault()}
          onClick={toggle}
        >
          <ChevronRight
            size={12}
            strokeWidth={2.5}
            aria-hidden="true"
          />
          <PencilLine
            size={14}
            aria-hidden="true"
          />
        </button>
      </h2>
      {collapsed ? null : <div id="day-note-body">{renderBody()}</div>}
    </section>
  );

  function renderBody() {
    if (editing) {
      return (
        <NoteEditor
          className="day-note-editor"
          value={draft}
          noteHeight={noteHeight}
          placeholder="Notes for the day"
          aria-label="Notes for the day"
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (
              event.key === "Escape" ||
              (event.key === "Enter" && event.metaKey)
            ) {
              event.preventDefault();
              refocus.current = true;
              event.currentTarget.blur();
            }
          }}
        />
      );
    }
    return (
      <>
        <div
          ref={viewRef}
          className="notes-view day-note"
          onMouseDown={(event) => {
            if ((event.target as HTMLElement).closest("a")) return;
            event.preventDefault();
            startEditing();
          }}
        >
          <Markdown>{note}</Markdown>
        </div>
        {/* Clicking the note edits it; this is the keyboard way in. */}
        <button
          ref={editButtonRef}
          type="button"
          className="text-button reveal-on-focus"
          onClick={startEditing}
        >
          Edit notes for the day
        </button>
      </>
    );
  }
}
