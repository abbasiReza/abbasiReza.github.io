/**
 * Highlighter marks in content: `==these words==` are drawn over with the yellow marker.
 *
 * A mark needs a non-space character right inside each `==`, and cannot contain `=`, so
 * `a == b`, `====` and an unclosed `==x` stay exactly as typed.
 */
const MARK = /==([^=\s](?:[^=]*[^=\s])?)==/g;

export interface TextPiece {
  text: string;
  marked: boolean;
}

/** Splits a string into plain and highlighted pieces, in order. */
export function splitHighlights(text: string): TextPiece[] {
  const pieces: TextPiece[] = [];
  let last = 0;
  for (const match of text.matchAll(MARK)) {
    if (match.index > last) {
      pieces.push({ text: text.slice(last, match.index), marked: false });
    }
    pieces.push({ text: match[1], marked: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    pieces.push({ text: text.slice(last), marked: false });
  }
  return pieces;
}

/**
 * Splits text around every occurrence of what a visitor searched for (any case), so the matches can
 * be highlighted. The query is plain text, never a pattern; a blank query marks nothing.
 */
export function splitMatches(text: string, query: string): TextPiece[] {
  const needle = query.trim();
  if (!text) return [];
  if (!needle) return [{ text, marked: false }];

  const pattern = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  const pieces: TextPiece[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) {
      pieces.push({ text: text.slice(last, match.index), marked: false });
    }
    pieces.push({ text: match[0], marked: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    pieces.push({ text: text.slice(last), marked: false });
  }
  return pieces;
}

/** The few Markdown tree fields this plugin reads; the full types live in mdast. */
interface MarkdownNode {
  type: string;
  value?: string;
  children?: MarkdownNode[];
  data?: { hName?: string };
}

function highlightChildren(node: MarkdownNode): void {
  if (!node.children) return;
  node.children = node.children.flatMap((child): MarkdownNode[] => {
    if (child.type !== 'text' || typeof child.value !== 'string') {
      highlightChildren(child);
      return [child];
    }
    return splitHighlights(child.value).map((piece) =>
      piece.marked
        ? { type: 'highlight', data: { hName: 'mark' }, children: [{ type: 'text', value: piece.text }] }
        : { type: 'text', value: piece.text },
    );
  });
}

/**
 * remark plugin for react-markdown: text such as `==words==` becomes a `<mark>` element. Only
 * plain words can be marked; code keeps its `==` because code is not a text node.
 */
export function remarkHighlight() {
  return (tree: MarkdownNode): void => highlightChildren(tree);
}
