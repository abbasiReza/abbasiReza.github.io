import fs from 'fs';
import path from 'path';
import { Author, Publication, PublicationType, ResearchArea } from '@/types/publication';
import { getConfig } from './config';
import { getRuntimeI18nConfig } from './i18n/config';
import { parseBibTeXInline } from './bibtexInline';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const bibtexParse = require('./vendor/bibtexParse');

export interface ParseBibTeXOptions {
  /** Names to highlight as the site owner. Defaults to the author names in content/config.toml. */
  highlightNames?: string[];
  /** Directory holding papers/<preview>. Defaults to <cwd>/public. */
  publicDir?: string;
}

/** Thrown when content/publications.bib has entries the site cannot render. Lists every problem. */
export class BibTeXValidationError extends Error {
  readonly problems: string[];

  constructor(problems: string[]) {
    super(`content/publications.bib:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
    this.name = 'BibTeXValidationError';
    this.problems = problems;
  }
}

interface RawEntry {
  entryType: string;
  citationKey: string;
  entryTags: Record<string, string>;
}

// Site-only fields: used for rendering, never shown in the copied BibTeX.
const SITE_FIELDS = ['selected', 'preview', 'description', 'keywords', 'code', 'abbr', 'pdf', 'arxiv', 'html', 'award', 'video'];

// Blocks the parser returns that are not publications.
const NON_ENTRY_TYPES = new Set(['comment', 'preamble', 'string']);

// Entry types whose venue field is required.
const VENUE_FIELD: Record<string, string> = {
  article: 'journal',
  inproceedings: 'booktitle',
  conference: 'booktitle',
  incollection: 'booktitle',
};

// Map BibTeX entry types to our publication types
const typeMapping: Record<string, PublicationType> = {
  article: 'journal',
  inproceedings: 'conference',
  conference: 'conference',
  incollection: 'book-chapter',
  book: 'book',
  phdthesis: 'thesis',
  mastersthesis: 'thesis',
  techreport: 'technical-report',
  unpublished: 'preprint',
  misc: 'preprint',
};

// Convert month names to numbers
const monthMapping: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, september: 9, sept: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

const ENTRY_HEAD = /@\s*\w+\s*\{\s*([^,\s{}]+)\s*,/g;

/** "line 12 (entry "abbasi2025clip")" for a character offset: its line, and the entry it falls in. */
function locate(content: string, offset: number): string {
  const before = content.slice(0, Math.max(0, offset));
  const line = before.split('\n').length;
  const key = [...before.matchAll(ENTRY_HEAD)].at(-1)?.[1];
  return key ? `line ${line} (entry "${key}")` : `line ${line}`;
}

/**
 * Entries whose { and } do not balance, reported at the entry's first line. An unclosed brace makes
 * the parser swallow the following entries and fail somewhere else, so this check runs first.
 */
function unbalancedEntries(content: string): string[] {
  const starts = [...content.matchAll(/^[ \t]*@/gm)].map((match) => match.index ?? 0);
  return starts.flatMap((start, i) => {
    const chunk = content.slice(start, starts[i + 1] ?? content.length);
    let depth = 0;
    for (let k = 0; k < chunk.length; k += 1) {
      if (chunk[k] === '\\') k += 1;
      else if (chunk[k] === '{') depth += 1;
      else if (chunk[k] === '}') depth -= 1;
    }
    return depth === 0 ? [] : [`${locate(content, start + chunk.indexOf(',') + 1)}: its { and } do not balance (a brace is missing or extra)`];
  });
}

/** The vendored parser, with its syntax errors turned into one located, short message. */
function parseEntriesOrThrow(content: string): RawEntry[] {
  try {
    return bibtexParse.toJSON(content) as RawEntry[];
  } catch (error) {
    const offset = (error as { pos?: unknown } | null)?.pos;
    if (error instanceof Error && typeof offset === 'number') {
      throw new BibTeXValidationError([`${locate(content, offset)}: ${error.message}`]);
    }
    throw error;
  }
}

export function parseBibTeX(bibtexContent: string, locale?: string, options: ParseBibTeXOptions = {}): Publication[] {
  const highlightNames = options.highlightNames ?? getHighlightNames(locale);
  const publicDir = options.publicDir ?? path.join(process.cwd(), 'public');

  const unbalanced = unbalancedEntries(bibtexContent);
  if (unbalanced.length > 0) {
    throw new BibTeXValidationError(unbalanced);
  }

  const entries = parseEntriesOrThrow(bibtexContent)
    .filter((entry) => entry.entryTags && !NON_ENTRY_TYPES.has(entry.entryType.toLowerCase()))
    .map((entry) => ({ ...entry, entryTags: lowercaseKeys(entry.entryTags) }));

  const problems = validateEntries(entries, publicDir);
  if (problems.length > 0) {
    throw new BibTeXValidationError(problems);
  }

  return entries.map((entry, index) => {
    const tags = entry.entryTags;

    // Parse authors
    const authors = parseAuthors(tags.author || '', highlightNames);

    // Parse year and month
    const year = parseInt(tags.year);
    const monthStr = tags.month?.toLowerCase() || '';
    const month = monthMapping[monthStr] || (parseInt(monthStr) || undefined);

    // Parse tags/keywords
    const keywords = tags.keywords?.split(',').map((k: string) => k.trim()) || [];

    // Determine type; workshop papers are @inproceedings tagged with the "workshop" keyword
    const baseType = typeMapping[entry.entryType.toLowerCase()] || 'journal';
    const isWorkshop = baseType === 'conference' && keywords.some((k) => k.toLowerCase() === 'workshop');
    const type: PublicationType = isWorkshop ? 'workshop' : baseType;

    // Parse selected field (convert string to boolean)
    const selected = tags.selected === 'true' || tags.selected === 'yes';

    // Parse preview field (remove braces if present)
    const preview = tags.preview?.replace(/[{}]/g, '');
    const title = parseBibTeXInline(tags.title);

    const publication: Publication = {
      id: entry.citationKey || tags.id || `pub-${index}`,
      title: title.plainText,
      titleNodes: title.nodes,
      authors,
      year,
      month: monthMapping[monthStr] ? String(month) : tags.month,
      type,
      status: 'published',
      tags: keywords,
      keywords,
      researchArea: detectResearchArea(tags.title, keywords),

      // Optional fields
      journal: optionalText(tags.journal),
      conference: optionalText(tags.booktitle),
      volume: tags.volume,
      issue: tags.number,
      pages: tags.pages,
      doi: tags.doi,
      url: tags.url,
      code: tags.code,
      abstract: optionalText(tags.abstract),
      description: optionalText(tags.description || tags.note),
      selected,
      preview,
      abbr: optionalText(tags.abbr),
      pdfUrl: tags.pdf,
      arxivId: tags.arxiv,
      projectUrl: tags.html,
      video: tags.video,
      awards: tags.award ? tags.award.split(',').map((award) => cleanBibTeXString(award)).filter(Boolean) : undefined,

      // Store original BibTeX (excluding custom fields)
      bibtex: reconstructBibTeX(entry, SITE_FIELDS),
    };

    // Clean up undefined fields
    Object.keys(publication).forEach(key => {
      if (publication[key as keyof Publication] === undefined) {
        delete publication[key as keyof Publication];
      }
    });

    return publication;
  }).sort((a: Publication, b: Publication) => {
    // Sort by year (descending), then by month if available
    if (b.year !== a.year) return b.year - a.year;

    // For month comparison, treat missing months as January (1) to ensure they appear last within the year
    const monthA = typeof a.month === 'string' ?
      (monthMapping[a.month.toLowerCase()] || parseInt(a.month) || 1) :
      (a.month || 1);
    const monthB = typeof b.month === 'string' ?
      (monthMapping[b.month.toLowerCase()] || parseInt(b.month) || 1) :
      (b.month || 1);

    // Sort by month descending (December to January)
    return monthB - monthA;
  });
}

function lowercaseKeys(tags: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(tags).map(([key, value]) => [key.toLowerCase(), value]));
}

function validateEntries(entries: RawEntry[], publicDir: string): string[] {
  const problems: string[] = [];
  const keyCounts = new Map<string, number>();
  entries.forEach((entry) => keyCounts.set(entry.citationKey, (keyCounts.get(entry.citationKey) ?? 0) + 1));

  keyCounts.forEach((count, key) => {
    if (count > 1) {
      problems.push(`entry "${key}": duplicate citation key (used by ${count} entries)`);
    }
  });

  entries.forEach((entry) => {
    const tags = entry.entryTags;
    const label = `entry "${entry.citationKey || '(no key)'}"`;

    if (!tags.title?.trim()) {
      problems.push(`${label}: missing title`);
    }
    if (!tags.author?.trim()) {
      problems.push(`${label}: missing author`);
    }
    if (!/^\d{4}$/.test(tags.year?.trim() ?? '')) {
      problems.push(`${label}: missing or invalid year (expected 4 digits, got "${tags.year ?? ''}")`);
    }

    const venueField = VENUE_FIELD[entry.entryType.toLowerCase()];
    if (venueField && !tags[venueField]?.trim()) {
      problems.push(`${label}: missing venue (${venueField})`);
    }

    const preview = tags.preview?.replace(/[{}]/g, '').trim();
    if (preview && !fs.existsSync(path.join(publicDir, 'papers', preview))) {
      problems.push(`${label}: preview "${preview}" not found in public/papers/`);
    }
  });

  return problems;
}

function getHighlightNames(locale?: string): string[] {
  const names = new Set<string>();
  const baseConfig = getConfig();
  const runtimeI18n = getRuntimeI18nConfig(baseConfig.i18n);

  const addName = (name?: string) => {
    const cleaned = cleanBibTeXString(name).trim();
    if (cleaned) {
      names.add(cleaned);
    }
  };

  addName(baseConfig.author.name);

  if (runtimeI18n.enabled) {
    runtimeI18n.locales.forEach((localeCode) => {
      const localizedConfig = getConfig(localeCode);
      addName(localizedConfig.author.name);
    });
  }

  if (locale) {
    const currentLocaleConfig = getConfig(locale);
    addName(currentLocaleConfig.author.name);
  }

  return Array.from(names);
}

function normalizePersonNameForMatch(name: string): string {
  return name.toLowerCase().replace(/[\s.,'’`"()\-_/]/g, '');
}

function buildNameVariants(name: string): Set<string> {
  const variants = new Set<string>();
  const cleaned = cleanBibTeXString(name).toLowerCase().trim();

  if (!cleaned) {
    return variants;
  }

  variants.add(cleaned);

  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 2) {
    variants.add(`${parts[1]} ${parts[0]}`);
  }

  return variants;
}

function parseAuthors(authorsStr: string, highlightNames: string[]): Author[] {
  if (!authorsStr) return [];

  const highlightTextCandidates = new Set<string>();
  const highlightNormalizedCandidates = new Set<string>();

  highlightNames.forEach((name) => {
    const variants = buildNameVariants(name);
    variants.forEach((variant) => {
      highlightTextCandidates.add(variant);
      highlightNormalizedCandidates.add(normalizePersonNameForMatch(variant));
    });
  });

  const highlightTextList = Array.from(highlightTextCandidates);
  const highlightNormalizedList = Array.from(highlightNormalizedCandidates);

  // Split by "and" and clean up
  return authorsStr
    .split(/\sand\s/)
    .map(author => {
      // Clean up the author name
      let name = author.trim();

      // "*" marks equal contribution
      const isEqualContribution = name.includes('*');

      // Remove markers from name
      name = name.replace(/[*#†]/g, '');

      // Handle "Last, First" format
      if (name.includes(',')) {
        const parts = name.split(',').map(p => p.trim());
        name = `${parts[1]} ${parts[0]}`;
      }

      name = cleanBibTeXString(name);

      // Check if this is the site owner (to highlight)
      const lowerName = name.toLowerCase();
      const normalizedName = normalizePersonNameForMatch(lowerName);
      const isHighlighted =
        highlightTextList.some((candidate) => lowerName.includes(candidate)) ||
        highlightNormalizedList.some((candidate) => normalizedName.includes(candidate));

      return {
        name,
        isHighlighted,
        isEqualContribution,
      };
    })
    .filter(author => author.name);
}

function cleanBibTeXString(str?: string): string {
  if (!str) return '';

  return parseBibTeXInline(str).plainText;
}

function optionalText(str?: string): string | undefined {
  return cleanBibTeXString(str) || undefined;
}

function detectResearchArea(title: string, keywords: string[]): ResearchArea {
  const text = (title + ' ' + keywords.join(' ')).toLowerCase();

  if (text.includes('healthcare') || text.includes('medical') || text.includes('health')) {
    return 'ai-healthcare';
  }
  if (text.includes('signal') || text.includes('processing')) {
    return 'signal-processing';
  }
  if (text.includes('reliability') || text.includes('fault') || text.includes('diagnosis')) {
    return 'reliability-engineering';
  }
  if (text.includes('quantum')) {
    return 'quantum-computing';
  }
  if (text.includes('neural') || text.includes('spiking')) {
    return 'neural-networks';
  }
  if (text.includes('transformer') || text.includes('attention')) {
    return 'transformer-architectures';
  }

  return 'machine-learning';
}

function reconstructBibTeX(entry: RawEntry, excludeFields: string[] = []): string {
  const { entryType, citationKey, entryTags } = entry;

  let bibtex = `@${entryType}{${citationKey},\n`;

  Object.entries(entryTags).forEach(([key, value]) => {
    // Skip excluded fields
    if (!excludeFields.includes(key.toLowerCase())) {
      let cleanValue = value;

      // Clean author field by removing marker symbols
      if (key.toLowerCase() === 'author') {
        cleanValue = value.replace(/[#*†]/g, '');
      }

      bibtex += `  ${key} = {${cleanValue}},\n`;
    }
  });

  // Remove trailing comma and newline
  bibtex = bibtex.slice(0, -2) + '\n';
  bibtex += '}';

  return bibtex;
}
