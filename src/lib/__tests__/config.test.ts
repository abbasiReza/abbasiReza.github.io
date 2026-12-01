import { describe, expect, it } from 'vitest';
import { parseConfig } from '@/lib/config';
import { ContentError, requirePublicFile, requireReferencedFile } from '@/lib/content';

const valid = `
[site]
title = "Reza Abbasi"
description = "d"
favicon = "/favicon.svg"

[author]
name = "Reza Abbasi"
title = "PhD Student"
institution = "EPFL"
avatar = "/avatar2.webp"

[social]

[features]
enable_likes = false

[[navigation]]
title = "CV"
type = "page"
target = "cv"
href = "/cv/"
`;

describe('parseConfig', () => {
  it('returns the site configuration', () => {
    expect(parseConfig(valid, 'config.toml').author.name).toBe('Reza Abbasi');
  });

  it('names the file, line and column of a TOML syntax error', () => {
    expect(() => parseConfig(valid.replace('title = "Reza Abbasi"', 'title = "Reza Abbasi'), 'config.toml')).toThrow(
      /^content\/config\.toml \(line \d+, column \d+\)/,
    );
  });

  it('requires the site title and the author name', () => {
    expect(() => parseConfig(valid.replace('[author]\nname = "Reza Abbasi"', '[author]'), 'config.toml')).toThrow(/author\.name/);
    expect(() => parseConfig(valid.replace('[site]\ntitle = "Reza Abbasi"', '[site]'), 'config.toml')).toThrow(/site\.title/);
  });

  it('requires each navigation entry to have a title, a known type, a target and an href', () => {
    expect(() => parseConfig(valid.replace('target = "cv"\n', ''), 'config.toml')).toThrow(/navigation\[0\]\.target/);
    expect(() => parseConfig(valid.replace('type = "page"', 'type = "pages"'), 'config.toml')).toThrow(/navigation\[0\]\.type/);
  });
});

describe('files that content files point at', () => {
  it('returns a referenced content file', () => {
    expect(requireReferencedFile('bio.md', 'cv.toml', 'source')).toMatch(/EPFL/);
  });

  it('fails, naming both files, when the referenced file is missing', () => {
    expect(() => requireReferencedFile('missing.md', 'cv.toml', 'source')).toThrow(ContentError);
    expect(() => requireReferencedFile('missing.md', 'cv.toml', 'source')).toThrow(
      /^content\/cv\.toml: source: "missing\.md" is missing or empty$/,
    );
  });

  it('checks that a linked file exists in public/', () => {
    expect(requirePublicFile('/avatar2.webp', 'cv.toml', 'pdf')).toBe('/avatar2.webp');
    expect(() => requirePublicFile('/nope.pdf', 'cv.toml', 'pdf')).toThrow(/^content\/cv\.toml: pdf: "\/nope\.pdf" not found in public\/$/);
  });
});
