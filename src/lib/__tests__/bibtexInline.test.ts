import { describe, it, expect } from 'vitest';
import { parseBibTeXInline } from '@/lib/bibtexInline';

const text = (s: string) => parseBibTeXInline(s).plainText;

describe('parseBibTeXInline', () => {
  it.each([
    ['O{\\u{g}}uzhan', 'Oğuzhan'],
    ['O{\\u g}uzhan', 'Oğuzhan'],
    ['Schr\\"{o}dinger', 'Schrödinger'],
    ["{\\'e}cole", 'école'],
    ["\\'{\\i}ndice", 'índice'],
    ['Fran\\c{c}ois', 'François'],
    ['Stra{\\ss}e', 'Straße'],
    ['Bj{\\o}rn', 'Bjørn'],
    ['Vision \\& Language', 'Vision & Language'],
    ['{{CLIP}} Under the Microscope', 'CLIP Under the Microscope'],
    ['a~b', 'a b'],
  ])('%s → %s', (input, expected) => expect(text(input)).toBe(expected));

  it('keeps \\emph as an em node', () => {
    expect(parseBibTeXInline('\\emph{A} b').nodes[0])
      .toEqual({ type: 'em', children: [{ type: 'text', text: 'A' }] });
  });
});
