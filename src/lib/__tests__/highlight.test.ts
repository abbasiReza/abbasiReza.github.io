import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import { describe, expect, it } from 'vitest';
import { remarkHighlight, splitHighlights, splitMatches } from '@/lib/highlight';

describe('splitHighlights', () => {
  it('splits a sentence into plain and marked pieces', () => {
    expect(splitHighlights('on ==vision-language models==: how')).toEqual([
      { text: 'on ', marked: false },
      { text: 'vision-language models', marked: true },
      { text: ': how', marked: false },
    ]);
  });

  it('handles a mark at the start, at the end, and two marks in a row', () => {
    expect(splitHighlights('==a== b ==c==')).toEqual([
      { text: 'a', marked: true },
      { text: ' b ', marked: false },
      { text: 'c', marked: true },
    ]);
  });

  it('leaves unbalanced, empty and spaced marks as they were typed', () => {
    const literal = 'a == b and ==== and ==x';
    expect(splitHighlights(literal)).toEqual([{ text: literal, marked: false }]);
    expect(splitHighlights('x == y == z')).toEqual([{ text: 'x == y == z', marked: false }]);
  });

  it('returns nothing for an empty string', () => {
    expect(splitHighlights('')).toEqual([]);
  });
});

describe('remarkHighlight', () => {
  const text = (value: string) => ({ type: 'text', value });

  it('turns ==words== inside a text node into a mark element', () => {
    const tree = { type: 'root', children: [{ type: 'paragraph', children: [text('x ==y== z')] }] };
    remarkHighlight()(tree);
    expect(tree.children[0].children).toEqual([
      text('x '),
      { type: 'highlight', data: { hName: 'mark' }, children: [text('y')] },
      text(' z'),
    ]);
  });

  it('reaches text nested in emphasis and links, and leaves code alone', () => {
    const tree = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'emphasis', children: [text('==deep==')] },
            { type: 'link', url: 'https://example.org', children: [text('a ==link==')] },
            { type: 'inlineCode', value: '==code==' },
          ],
        },
      ],
    };
    remarkHighlight()(tree);
    const [emphasis, link, code] = tree.children[0].children as Array<{ type: string; children?: unknown[]; value?: string }>;
    expect(emphasis.children).toEqual([{ type: 'highlight', data: { hName: 'mark' }, children: [text('deep')] }]);
    expect(link.children).toEqual([text('a '), { type: 'highlight', data: { hName: 'mark' }, children: [text('link')] }]);
    expect(code).toEqual({ type: 'inlineCode', value: '==code==' });
  });

  it('leaves a tree without marks unchanged', () => {
    const tree = { type: 'root', children: [{ type: 'paragraph', children: [text('plain')] }] };
    remarkHighlight()(tree);
    expect(tree.children[0].children).toEqual([text('plain')]);
  });
});

describe('splitMatches', () => {
  it("marks every occurrence, ignoring case, and keeps the text's own casing", () => {
    expect(splitMatches('CLIP and clip', 'clip')).toEqual([
      { text: 'CLIP', marked: true },
      { text: ' and ', marked: false },
      { text: 'clip', marked: true },
    ]);
  });

  it('returns the text unmarked for an empty or blank query', () => {
    expect(splitMatches('abc', '')).toEqual([{ text: 'abc', marked: false }]);
    expect(splitMatches('abc', '  ')).toEqual([{ text: 'abc', marked: false }]);
  });

  it('treats the query as plain text, not as a pattern', () => {
    expect(splitMatches('a.b (c)', '.')).toEqual([
      { text: 'a', marked: false },
      { text: '.', marked: true },
      { text: 'b (c)', marked: false },
    ]);
    expect(splitMatches('f(x)', '(x')).toEqual([
      { text: 'f', marked: false },
      { text: '(x', marked: true },
      { text: ')', marked: false },
    ]);
  });

  it('returns the text unmarked when nothing matches, and nothing for empty text', () => {
    expect(splitMatches('abc', 'z')).toEqual([{ text: 'abc', marked: false }]);
    expect(splitMatches('', 'x')).toEqual([]);
  });
});

describe('remarkHighlight inside react-markdown', () => {
  const render = (markdown: string) =>
    renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkHighlight] }, markdown));

  it('renders ==words== as <mark>, also inside emphasis and links, and leaves code alone', () => {
    expect(render('x ==y== *z ==w==* [a ==b==](https://example.org) `==c==`')).toBe(
      '<p>x <mark>y</mark> <em>z <mark>w</mark></em> <a href="https://example.org">a <mark>b</mark></a> <code>==c==</code></p>',
    );
  });

  it('renders Markdown without marks as before', () => {
    expect(render('a == b')).toBe('<p>a == b</p>');
  });
});
