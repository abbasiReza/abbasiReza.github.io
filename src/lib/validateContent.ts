import { ContentError } from './content';
import type { CardItem, CardPageConfig } from '@/types/page';

export interface NewsItem {
  date: string;
  content: string;
}

export interface TimelineItem {
  period: string;
  title: string;
  place: string;
  detail?: string;
}

export interface HeroConfig {
  /** One line under the name in the hero band. */
  tagline: string;
  role: string;
  /** Markdown file under content/ holding the bio (shown in the About block). */
  bio: string;
  /** JSON file under content/ with the CLIP sky data (scripts/clip-sky/make_sky.py). */
  sky: string;
}

export type Table = Record<string, unknown>;

// Every message reads "content/<file>: <path>: <problem>" so a web edit can be traced from the CI log.
export function fail(file: string, at: string, problem: string): never {
  throw new ContentError(`content/${file}: ${at}: ${problem}`);
}

export function asTable(value: unknown, file: string, at: string): Table {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    fail(file, at, 'expected a table');
  }
  return value as Table;
}

export function asArray(value: unknown, file: string, at: string): unknown[] {
  if (!Array.isArray(value)) {
    fail(file, at, `expected a list of [[${at}]] entries`);
  }
  return value;
}

export function requiredText(table: Table, key: string, file: string, at: string): string {
  const value = table[key];
  if (value === undefined || (typeof value === 'string' && !value.trim())) {
    fail(file, `${at}.${key}`, 'is missing');
  }
  if (typeof value !== 'string') {
    fail(file, `${at}.${key}`, 'must be text in quotes');
  }
  return value;
}

function optionalText(table: Table, key: string, file: string, at: string): string | undefined {
  const value = table[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    fail(file, `${at}.${key}`, 'must be text in quotes');
  }
  return value;
}

function withoutUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
}

export function validateNews(data: unknown, file: string): NewsItem[] {
  const root = asTable(data, file, '(file)');
  return asArray(root.news, file, 'news').map((raw, index) => {
    const at = `news[${index}]`;
    const item = asTable(raw, file, at);
    const date = requiredText(item, 'date', file, at);
    if (!/^\d{4}(-\d{2})?$/.test(date)) {
      fail(file, `${at}.date`, `expected "YYYY-MM" or "YYYY", got "${date}"`);
    }
    return { date, content: requiredText(item, 'content', file, at) };
  });
}

export function validateTimeline(data: unknown, file: string): TimelineItem[] {
  const root = asTable(data, file, '(file)');
  return asArray(root.items, file, 'items').map((raw, index) => {
    const at = `items[${index}]`;
    const item = asTable(raw, file, at);
    return withoutUndefined({
      period: requiredText(item, 'period', file, at),
      title: requiredText(item, 'title', file, at),
      place: requiredText(item, 'place', file, at),
      detail: optionalText(item, 'detail', file, at),
    });
  });
}

export function validateCardPage(data: unknown, file: string): CardPageConfig {
  const root = asTable(data, file, '(file)');
  const title = requiredText(root, 'title', file, '(file)');
  const description = optionalText(root, 'description', file, '(file)');

  const items = asArray(root.items, file, 'items').map((raw, index): CardItem => {
    const at = `items[${index}]`;
    const item = asTable(raw, file, at);
    const link = optionalText(item, 'link', file, at);
    if (link !== undefined && !/^(https?:\/\/|\/)/.test(link)) {
      fail(file, `${at}.link`, `must start with https://, http:// or /, got "${link}"`);
    }
    const tags = item.tags;
    if (tags !== undefined && !(Array.isArray(tags) && tags.every((tag) => typeof tag === 'string'))) {
      fail(file, `${at}.tags`, 'must be a list of text values');
    }
    return withoutUndefined({
      title: requiredText(item, 'title', file, at),
      subtitle: optionalText(item, 'subtitle', file, at),
      date: optionalText(item, 'date', file, at),
      content: optionalText(item, 'content', file, at),
      tags: tags as string[] | undefined,
      link,
      image: optionalText(item, 'image', file, at),
    });
  });

  return withoutUndefined({ type: 'card' as const, title, description, items });
}

export function validateHero(data: unknown, file: string): HeroConfig {
  const root = asTable(data, file, '(file)');
  const hero = asTable(root.hero, file, 'hero');
  return {
    tagline: requiredText(hero, 'tagline', file, 'hero'),
    role: requiredText(hero, 'role', file, 'hero'),
    bio: requiredText(hero, 'bio', file, 'hero'),
    sky: requiredText(hero, 'sky', file, 'hero'),
  };
}
