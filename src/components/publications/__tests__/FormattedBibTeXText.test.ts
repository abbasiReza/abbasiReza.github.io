import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import FormattedBibTeXText from '@/components/publications/FormattedBibTeXText';
import type { BibTeXInlineNode } from '@/types/publication';

function render(nodes: BibTeXInlineNode[]): string {
  return renderToStaticMarkup(createElement(FormattedBibTeXText, { nodes, fallback: 'fallback' }));
}

describe('FormattedBibTeXText', () => {
  it('sets \\textsc{} text in small capitals with the class the stylesheet defines', () => {
    expect(render([{ type: 'smallCaps', children: [{ type: 'text', text: 'Clip' }] }])).toBe('<span class="smallcaps">Clip</span>');
  });

  it('keeps emphasis, strong, superscript and subscript as plain elements', () => {
    expect(
      render([
        { type: 'em', children: [{ type: 'text', text: 'a' }] },
        { type: 'strong', children: [{ type: 'text', text: 'b' }] },
        { type: 'sup', children: [{ type: 'text', text: 'c' }] },
        { type: 'sub', children: [{ type: 'text', text: 'd' }] },
      ]),
    ).toBe('<em>a</em><strong>b</strong><sup>c</sup><sub>d</sub>');
  });

  it('falls back to the plain title when there are no nodes', () => {
    expect(render([])).toBe('fallback');
  });
});
