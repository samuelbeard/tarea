import { openUrl } from "@tauri-apps/plugin-opener";
import {
  createContext,
  useContext,
  useMemo,
  type ComponentProps,
  type MouseEvent,
} from "react";
import ReactMarkdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";

/** Schemes a note's link may open; anything else, such as `file:`, is ignored. */
const OPENABLE = /^(https?|mailto):/i;

type MdNode = { type: string; value?: string; children?: MdNode[] };

/**
 * Turns each single newline inside text into a line break, so notes show the
 * lines they were typed on rather than joining them, as plain markdown would.
 */
function remarkSoftBreaks() {
  const walk = (node: MdNode) => {
    if (!node.children) return;
    node.children = node.children.flatMap((child) => {
      if (child.type !== "text" || !child.value?.includes("\n")) {
        walk(child);
        return [child];
      }
      return child.value.split(/\r?\n/).flatMap((line, index) => {
        const text: MdNode = { type: "text", value: line };
        return index === 0 ? [text] : [{ type: "break" }, text];
      });
    });
  };
  return (tree: MdNode) => walk(tree);
}

/** A task list item's box: where its `x` or space sits in the source, and whether it's ticked. */
type TaskBox = { offset: number; checked: boolean };

/** Set by each task list item for the checkbox inside it; null outside one. */
const TaskBoxContext = createContext<TaskBox | null>(null);

/** A list marker, the space after it, then `[ ]`, `[x]` or `[X]`. */
const TASK_MARKER = /^(?:[-*+]|\d{1,9}[.)])[ \t]+\[([ xX])\]/;

/** Finds the box of the list item starting at `start`, or null if it doesn't begin with one. */
function taskBoxAt(source: string, start: number | undefined): TaskBox | null {
  if (start === undefined) return null;
  const match = TASK_MARKER.exec(source.slice(start));
  if (!match) return null;
  return {
    offset: start + match[0].length - 2,
    checked: match[1] !== " ",
  };
}

/** The notes being shown, and how to save a ticked or unticked box; null when boxes can't be clicked. */
type TaskSource = { source: string; onChange: (next: string) => void } | null;

const TaskSourceContext = createContext<TaskSource>(null);

/** Marks a task item that is ticked, and tells the checkbox inside it where its mark is. */
function ListItem({ node, className, children, ...props }: ExtraProps & ComponentProps<"li">) {
  const tasks = useContext(TaskSourceContext);
  const box =
    tasks && className?.includes("task-list-item")
      ? taskBoxAt(tasks.source, node?.position?.start.offset)
      : null;
  const classes = [className, box?.checked ? "is-checked" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <li
      {...props}
      className={classes || undefined}
    >
      <TaskBoxContext.Provider value={box}>{children}</TaskBoxContext.Provider>
    </li>
  );
}

/** A task list checkbox that rewrites its own `[ ]` or `[x]` when clicked. */
function TaskCheckbox({ node: _node, ...props }: ExtraProps & ComponentProps<"input">) {
  const tasks = useContext(TaskSourceContext);
  const box = useContext(TaskBoxContext);
  if (props.type !== "checkbox" || !tasks || !box) {
    return <input {...props} />;
  }
  return (
    <input
      {...props}
      type="checkbox"
      className="task-checkbox"
      checked={box.checked}
      disabled={false}
      onMouseDown={(event) => event.stopPropagation()}
      onChange={() => {
        const mark = box.checked ? " " : "x";
        const { source } = tasks;
        tasks.onChange(
          source.slice(0, box.offset) + mark + source.slice(box.offset + 1),
        );
      }}
    />
  );
}

function Link({ href, children }: ExtraProps & ComponentProps<"a">) {
  return (
    <a
      href={href}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        event.stopPropagation();
        if (!href || !OPENABLE.test(href)) return;
        void openUrl(href).catch(() => undefined);
      }}
    >
      {children}
    </a>
  );
}

/** Keeps a press on a box's own scrollbar from reaching the notes, which would start editing. */
function keepScrollbarPress(event: MouseEvent<HTMLElement>) {
  const box = event.currentTarget;
  if (event.target !== box) return;
  const bottom = box.getBoundingClientRect().top + box.clientTop + box.clientHeight;
  if (event.clientY >= bottom) event.stopPropagation();
}

/** A table in a frame that scrolls sideways when the table is wider than the notes. */
function Table({ node: _node, ...props }: ExtraProps & ComponentProps<"table">) {
  return (
    <div
      className="table-frame"
      onMouseDown={keepScrollbarPress}
    >
      <table {...props} />
    </div>
  );
}

function CodeBlock({ node: _node, ...props }: ExtraProps & ComponentProps<"pre">) {
  return (
    <pre
      {...props}
      onMouseDown={keepScrollbarPress}
    />
  );
}

/** Kept the same between renders, so a clicked checkbox keeps its focus when the notes change. */
const COMPONENTS: Components = {
  li: ListItem,
  input: TaskCheckbox,
  a: Link,
  table: Table,
  pre: CodeBlock,
};
const REMARK_PLUGINS = [remarkGfm, remarkSoftBreaks];

type MarkdownProps = {
  children: string;
  /**
   * Called with the whole source after a task checkbox is clicked, with only that box's
   * mark changed. Without it, checkboxes are shown but can't be clicked.
   */
  onChange?: (next: string) => void;
};

/**
 * Renders notes as markdown. Links open in the browser, and they and task checkboxes don't
 * start editing.
 */
export function Markdown({ children, onChange }: MarkdownProps) {
  const tasks = useMemo(
    () => (onChange ? { source: children, onChange } : null),
    [children, onChange],
  );
  return (
    <TaskSourceContext.Provider value={tasks}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        components={COMPONENTS}
      >
        {children}
      </ReactMarkdown>
    </TaskSourceContext.Provider>
  );
}
