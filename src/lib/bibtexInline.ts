import type { BibTeXInlineNode } from '@/types/publication';

const commandTypes: Record<string, Exclude<BibTeXInlineNode['type'], 'text'>> = {
  emph: 'em',
  textit: 'em',
  textbf: 'strong',
  textsc: 'smallCaps',
  textsuperscript: 'sup',
  textsubscript: 'sub',
};

// LaTeX accent commands → Unicode combining marks.
const ACCENT_MARKS: Record<string, string> = {
  "'": '́',
  '`': '̀',
  '^': '̂',
  '"': '̈',
  '~': '̃',
  '=': '̄',
  '.': '̇',
  u: '̆',
  v: '̌',
  H: '̋',
  c: '̧',
  k: '̨',
  r: '̊',
  d: '̣',
  b: '̱',
};

// LaTeX commands that stand for a single letter.
const SPECIAL_LETTERS: Record<string, string> = {
  ss: 'ß',
  o: 'ø',
  O: 'Ø',
  ae: 'æ',
  AE: 'Æ',
  oe: 'œ',
  OE: 'Œ',
  aa: 'å',
  AA: 'Å',
  l: 'ł',
  L: 'Ł',
  i: 'ı',
  j: 'ȷ',
};

// An accent on a dotless i/j (\'{\i}) means the ordinary letter.
const DOTTED: Record<string, string> = { 'ı': 'i', 'ȷ': 'j' };

interface ParseResult {
  nodes: BibTeXInlineNode[];
  index: number;
}

function applyAccent(base: string, mark: string): string {
  if (!base) {
    return mark;
  }
  const first = DOTTED[base[0]] ?? base[0];
  return (first + mark + base.slice(1)).normalize('NFC');
}

// Reads the argument of an accent command: a {group}, a letter command (\i), or one character.
function readAccentArgument(value: string, index: number, skipSpaces: boolean): { base: string; index: number } {
  let cursor = index;
  if (skipSpaces) {
    while (value[cursor] === ' ') {
      cursor += 1;
    }
  }

  if (value[cursor] === '{') {
    const group = parseNodes(value, cursor + 1, true);
    return { base: flattenBibTeXInlineNodes(group.nodes), index: group.index };
  }

  if (value[cursor] === '\\') {
    const { command, index: afterCommand } = readCommand(value, cursor + 1);
    return { base: SPECIAL_LETTERS[command] ?? command, index: afterCommand };
  }

  return { base: value[cursor] ?? '', index: Math.min(cursor + 1, value.length) };
}

export interface ParsedBibTeXInline {
  plainText: string;
  nodes: BibTeXInlineNode[];
}

function normalizeBibTeXInput(value: string): string {
  return value.replace(/^["']|["']$/g, '');
}

function pushText(nodes: BibTeXInlineNode[], text: string) {
  if (!text) return;

  const last = nodes[nodes.length - 1];
  if (last?.type === 'text') {
    last.text += text;
    return;
  }

  nodes.push({ type: 'text', text });
}

function readCommand(value: string, index: number): { command: string; index: number } {
  let cursor = index;
  let command = '';

  while (cursor < value.length && /[A-Za-z]/.test(value[cursor])) {
    command += value[cursor];
    cursor += 1;
  }

  if (!command && cursor < value.length) {
    command = value[cursor];
    cursor += 1;
  }

  return { command, index: cursor };
}

function parseGroup(value: string, index: number): ParseResult | null {
  if (value[index] !== '{') {
    return null;
  }

  return parseNodes(value, index + 1, true);
}

function parseNodes(value: string, startIndex: number, stopAtBrace: boolean): ParseResult {
  const nodes: BibTeXInlineNode[] = [];
  let index = startIndex;

  while (index < value.length) {
    const char = value[index];

    if (char === '}' && stopAtBrace) {
      return { nodes, index: index + 1 };
    }

    if (char === '{') {
      const parsedGroup = parseGroup(value, index);
      if (parsedGroup) {
        nodes.push(...parsedGroup.nodes);
        index = parsedGroup.index;
        continue;
      }
    }

    if (char === '\\') {
      const { command, index: afterCommand } = readCommand(value, index + 1);

      if (command === 'cite') {
        const citationGroup = parseGroup(value, afterCommand);
        index = citationGroup?.index ?? afterCommand;
        continue;
      }

      const accentMark = ACCENT_MARKS[command];
      if (accentMark) {
        const argument = readAccentArgument(value, afterCommand, /^[A-Za-z]/.test(command));
        pushText(nodes, applyAccent(argument.base, accentMark));
        index = argument.index;
        continue;
      }

      const specialLetter = SPECIAL_LETTERS[command];
      if (specialLetter) {
        pushText(nodes, specialLetter);
        index = value.startsWith('{}', afterCommand) ? afterCommand + 2 : afterCommand;
        continue;
      }

      const nodeType = commandTypes[command];
      if (nodeType && value[afterCommand] === '{') {
        const parsedGroup = parseGroup(value, afterCommand);
        if (parsedGroup) {
          nodes.push({ type: nodeType, children: parsedGroup.nodes });
          index = parsedGroup.index;
          continue;
        }
      }

      pushText(nodes, command ? command : '\\');
      index = afterCommand;
      continue;
    }

    if (char === '~') {
      pushText(nodes, ' ');
      index += 1;
      continue;
    }

    pushText(nodes, char);
    index += 1;
  }

  return { nodes, index };
}

function compactWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function flattenBibTeXInlineNodes(nodes: BibTeXInlineNode[]): string {
  return nodes.map((node) => {
    if (node.type === 'text') {
      return node.text;
    }
    return flattenBibTeXInlineNodes(node.children);
  }).join('');
}

export function parseBibTeXInline(value?: string): ParsedBibTeXInline {
  if (!value) {
    return { plainText: '', nodes: [] };
  }

  const parsed = parseNodes(normalizeBibTeXInput(value), 0, false);
  const plainText = compactWhitespace(flattenBibTeXInlineNodes(parsed.nodes));

  return {
    plainText,
    nodes: parsed.nodes,
  };
}
