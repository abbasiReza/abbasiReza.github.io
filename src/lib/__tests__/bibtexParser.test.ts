import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { parseBibTeX, BibTeXValidationError } from '@/lib/bibtexParser';

const options = {
  highlightNames: ['Reza Abbasi'],
  publicDir: fileURLToPath(new URL('./fixtures/public', import.meta.url)),
};
const parse = (bib: string) => parseBibTeX(bib, undefined, options);

const full = `@inproceedings{abbasi2025clip,
  title = {CLIP Under the Microscope},
  author = {Abbasi, Reza and Rohban, Mohammad Hossein},
  booktitle = {CVPR},
  year = {2025},
  abbr = {CVPR},
  pdf = {https://example.org/paper.pdf},
  arxiv = {2401.00001},
  html = {https://example.org/project},
  award = {Oral},
  video = {/papers/teaser.mp4},
  selected = {true},
  preview = {teaser.webp},
  description = {One-line takeaway.}
}`;

function errorOf(bib: string): BibTeXValidationError {
  try {
    parse(bib);
  } catch (error) {
    if (error instanceof BibTeXValidationError) return error;
    throw error;
  }
  throw new Error('expected a BibTeXValidationError');
}

describe('parseBibTeX', () => {
  it('maps site fields', () => {
    const [pub] = parse(full);
    expect(pub.abbr).toBe('CVPR');
    expect(pub.arxivId).toBe('2401.00001');
    expect(pub.awards).toEqual(['Oral']);
    expect(pub.selected).toBe(true);
    expect(pub.preview).toBe('teaser.webp');
    expect(pub.pdfUrl).toBe('https://example.org/paper.pdf');
    expect(pub.projectUrl).toBe('https://example.org/project');
    expect(pub.video).toBe('/papers/teaser.mp4');
    expect(pub.description).toBe('One-line takeaway.');
  });

  it('marks equal contribution and highlights own name', () => {
    const [pub] = parse(`@inproceedings{k, title={T}, booktitle={B}, year={2023},
      author={Azizmalayeri*, Mohammad and Abbasi*, Reza and Rohban, Mohammad Hossein}}`);
    expect(pub.authors[0]).toEqual({ name: 'Mohammad Azizmalayeri', isHighlighted: false, isEqualContribution: true });
    expect(pub.authors[1]).toEqual({ name: 'Reza Abbasi', isHighlighted: true, isEqualContribution: true });
    expect(pub.authors[2].isEqualContribution).toBeFalsy();
  });

  it('types workshop papers', () => {
    const pubs = parse(`
@inproceedings{w, title={W}, author={A, B}, booktitle={ICCV Workshop}, year={2023}, keywords={CLIP, Workshop}}
@inproceedings{c, title={C}, author={A, B}, booktitle={CVPR}, year={2023}}
@article{j, title={J}, author={A, B}, journal={TMLR}, year={2023}}`);
    const typeOf = (id: string) => pubs.find((p) => p.id === id)?.type;
    expect(typeOf('w')).toBe('workshop');
    expect(typeOf('c')).toBe('conference');
    expect(typeOf('j')).toBe('journal');
  });

  it('strips site-only fields from copied BibTeX', () => {
    const [pub] = parse(full.replace('Abbasi, Reza', 'Abbasi*, Reza'));
    expect(pub.bibtex).toContain('title = {CLIP Under the Microscope}');
    expect(pub.bibtex).toContain('author = {Abbasi, Reza and Rohban, Mohammad Hossein}');
    expect(pub.bibtex).not.toMatch(/\b(abbr|selected|preview|arxiv|award|video|html|pdf|description)\s*=|\*/);
  });

  it('reads field names and entry types case-insensitively', () => {
    const [pub] = parse('@InProceedings{k, Title={T}, Author={Abbasi, Reza}, BookTitle={B}, Year={2024}}');
    expect(pub.title).toBe('T');
    expect(pub.type).toBe('conference');
    expect(pub.conference).toBe('B');
    expect(pub.authors[0].isHighlighted).toBe(true);
  });

  it('ignores @comment and @preamble blocks', () => {
    const pubs = parse('@comment{jabref-meta: databaseType:bibtex;}\n@preamble{"x"}\n@article{k, title={T}, author={A, B}, journal={J}, year={2024}}');
    expect(pubs.map((p) => p.id)).toEqual(['k']);
  });

  it('accepts a minimal entry', () => {
    const [pub] = parse('@article{k, title={T}, author={Abbasi, Reza}, journal={J}, year={2024}}');
    expect(pub.title).toBe('T');
    expect(pub.journal).toBe('J');
    expect(pub.preview).toBeUndefined();
    expect(pub.description).toBeUndefined();
  });

  it('allows preprints without a venue', () => {
    expect(parse('@misc{p, title={T}, author={A, B}, year={2025}}')).toHaveLength(1);
  });

  it('sorts by year then month', () => {
    const pubs = parse(`
@article{nomonth, title={A}, author={X, Y}, journal={J}, year={2024}}
@article{mar, title={B}, author={X, Y}, journal={J}, year={2024}, month=mar}
@article{y2025, title={C}, author={X, Y}, journal={J}, year={2025}}`);
    expect(pubs.map((p) => p.id)).toEqual(['y2025', 'mar', 'nomonth']);
  });

  describe('rejects invalid entries with a readable message', () => {
    it('names a missing year', () => {
      const error = errorOf('@article{k, title={T}, author={A, B}, journal={J}}');
      expect(error.message).toContain('content/publications.bib');
      expect(error.message).toContain('entry "k"');
      expect(error.message).toMatch(/year/);
    });

    it('names a non-numeric year', () => {
      expect(errorOf('@article{k, title={T}, author={A, B}, journal={J}, year={in press}}').message).toMatch(/year/);
    });

    it('names a missing venue', () => {
      expect(errorOf('@inproceedings{k, title={T}, author={A, B}, year={2024}}').message).toMatch(/venue/);
    });

    it('names a missing preview file', () => {
      expect(errorOf('@article{k, title={T}, author={A, B}, journal={J}, year={2024}, preview={missing.webp}}').message)
        .toContain('missing.webp');
    });

    it('names duplicate keys', () => {
      const bib = '@article{dup, title={T}, author={A, B}, journal={J}, year={2024}}\n'
        + '@article{dup, title={U}, author={A, B}, journal={J}, year={2023}}';
      expect(errorOf(bib).message).toMatch(/duplicate/);
    });

    it('collects every problem', () => {
      expect(errorOf('@article{k, author={A, B}, journal={J}}').problems).toHaveLength(2);
    });
  });
});
