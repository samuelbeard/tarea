import { openUrl } from "@tauri-apps/plugin-opener";
import type { MouseEvent } from "react";
import ReactMarkdown from "react-markdown";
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

/** Renders notes as markdown. Links open in the browser and don't start editing. */
export function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkSoftBreaks]}
      components={{
        a: ({ href, children }) => (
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
        ),
      }}
    >
      {children}
    </ReactMarkdown>
  );
}
