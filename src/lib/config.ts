import fs from 'fs';
import path from 'path';
import { ContentError, parseTomlOrThrow } from './content';
import { parseToml } from './toml';
import { asArray, asTable, fail, requiredText } from './validateContent';
import type { I18nConfig } from '@/types/i18n';

export interface SiteConfig {
  site: {
    title: string;
    description: string;
    favicon: string;
    /** Canonical origin, e.g. https://abbasireza.github.io (used for sitemap, robots and social cards). */
    url?: string;
    last_updated?: string;
  };
  author: {
    name: string;
    title: string;
    institution: string;
    avatar: string;
  };
  social: {
    email?: string;
    location?: string;
    location_url?: string;
    location_details?: string[];
    google_scholar?: string;
    orcid?: string;
    github?: string;
    linkedin?: string;
    [key: string]: string | string[] | undefined;
  };
  features: {
    enable_likes: boolean;
    enable_one_page_mode?: boolean;
  };
  navigation: Array<{
    title: string;
    type: 'section' | 'page' | 'link';
    target: string;
    href: string;
  }>;
  sections?: Array<{
    id: string;
    type: 'markdown' | 'publications' | 'list' | 'cards';
    source?: string;
    title?: string;
    filter?: string;
    limit?: number;
  }>;
  i18n?: I18nConfig;
}

const DEFAULT_CONTENT_DIR = 'content';

function normalizeLocale(locale: string): string {
  return locale.trim().replace('_', '-').toLowerCase();
}

const NAVIGATION_TYPES = new Set(['section', 'page', 'link']);

/**
 * Parses and checks content/config.toml. A syntax error names the file, line and column; a missing
 * site title, author name or navigation field names the field, so a web edit can be traced.
 */
export function parseConfig(text: string, file: string): SiteConfig {
  const root = asTable(parseTomlOrThrow<unknown>(text, file), file, '(file)');
  requiredText(asTable(root.site, file, 'site'), 'title', file, 'site');
  requiredText(asTable(root.author, file, 'author'), 'name', file, 'author');
  asArray(root.navigation, file, 'navigation').forEach((raw, index) => {
    const at = `navigation[${index}]`;
    const item = asTable(raw, file, at);
    requiredText(item, 'title', file, at);
    const type = requiredText(item, 'type', file, at);
    if (!NAVIGATION_TYPES.has(type)) {
      fail(file, `${at}.type`, `must be section, page or link, got "${type}"`);
    }
    requiredText(item, 'target', file, at);
    requiredText(item, 'href', file, at);
  });
  return root as unknown as SiteConfig;
}

function readConfigText(configPath: string): string | null {
  try {
    return fs.readFileSync(configPath, 'utf-8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

function readConfigFromPath(configPath: string): Partial<SiteConfig> | null {
  const text = readConfigText(configPath);
  return text === null ? null : parseToml<Partial<SiteConfig>>(text);
}

function mergeConfig(base: SiteConfig, localized?: Partial<SiteConfig> | null): SiteConfig {
  if (!localized) return base;

  return {
    ...base,
    site: {
      ...base.site,
      ...(localized.site || {}),
    },
    author: {
      ...base.author,
      ...(localized.author || {}),
    },
    social: {
      ...base.social,
      ...(localized.social || {}),
    },
    features: base.features,
    navigation: localized.navigation || base.navigation,
    sections: localized.sections || base.sections,
    // i18n is always sourced from default content/config.toml
    i18n: base.i18n,
  };
}

function getDefaultConfig(): SiteConfig {
  const text = readConfigText(path.join(process.cwd(), DEFAULT_CONTENT_DIR, 'config.toml'));
  if (text === null) {
    throw new ContentError('content/config.toml is missing');
  }
  return parseConfig(text, 'config.toml');
}

export function getConfig(locale?: string): SiteConfig {
  try {
    const baseConfig = getDefaultConfig();

    if (!locale) {
      return baseConfig;
    }

    const normalizedLocale = normalizeLocale(locale);
    const localizedPath = path.join(process.cwd(), `${DEFAULT_CONTENT_DIR}_${normalizedLocale}`, 'config.toml');
    const localizedConfig = readConfigFromPath(localizedPath);

    return mergeConfig(baseConfig, localizedConfig);
  } catch (error) {
    // Content mistakes already name the file and the field: let them through unchanged.
    if (error instanceof ContentError) throw error;
    console.error('Error loading config:', error);
    throw new Error('Failed to load configuration');
  }
}

const DEFAULT_SITE_URL = 'https://abbasireza.github.io';

/** The site origin without a trailing slash. */
export function getSiteUrl(config: SiteConfig): string {
  return (config.site.url || DEFAULT_SITE_URL).replace(/\/+$/, '');
}
