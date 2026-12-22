import {
  useLayoutEffect,
  useRef,
  type ComponentProps,
} from "react";

type NoteEditorProps = Omit<
  ComponentProps<"textarea">,
  "value" | "ref" | "autoFocus" | "rows" | "className"
> & {
  value: string;
  /** Height in pixels of the note this replaces, so opening it doesn't shrink it; 0 for a new note. */
  noteHeight: number;
  className?: string;
};

/**
 * A focused text box for notes that is as tall as the note it replaces and grows to show every
 * line. A hidden copy of the text sets its height (see `.note-editor` in App.css).
 */
export function NoteEditor({
  value,
  noteHeight,
  className,
  ...props
}: NoteEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // Focusing normally scrolls to the caret, which would jump away from the line clicked in a
  // long note. Scroll only when the editor is out of view altogether.
  useLayoutEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.focus({ preventScroll: true });
    const pane = field.closest(".todo-scroll")?.getBoundingClientRect();
    const box = field.getBoundingClientRect();
    if (pane && (box.bottom <= pane.top || box.top >= pane.bottom)) {
      field.scrollIntoView({ block: "nearest" });
    }
  }, []);

  return (
    <div
      className={["note-editor", className].filter(Boolean).join(" ")}
      // The trailing space gives a final empty line its height.
      data-value={`${value} `}
      style={noteHeight > 0 ? { minHeight: noteHeight } : undefined}
    >
      <textarea
        {...props}
        ref={ref}
        value={value}
        rows={1}
      />
    </div>
  );
}
