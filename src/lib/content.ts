import fs from 'fs';
import path from 'path';
import { TomlError } from 'smol-toml';
import { parseToml } from './toml';

/** A content file under content/ that the site cannot use. The message names the file. */
export class ContentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentError';
  }
}

const DEFAULT_CONTENT_DIR = 'content';

function normalizeLocale(locale: string): string {
  return locale.trim().replace('_', '-').toLowerCase();
}

function getCandidateFilePaths(filename: string, locale?: string): string[] {
  const candidates: string[] = [];

  if (locale) {
    candidates.push(path.join(process.cwd(), `${DEFAULT_CONTENT_DIR}_${normalizeLocale(locale)}`, filename));
  }

  candidates.push(path.join(process.cwd(), DEFAULT_CONTENT_DIR, filename));

  return candidates;
}

function readFirstAvailableFile(filename: string, locale?: string): string {
  const candidates = getCandidateFilePaths(filename, locale);

  for (const filePath of candidates) {
    try {
      return fs.readFileSync(filePath, 'utf-8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error(`Error loading file ${filePath}:`, error);
      }
    }
  }

  if (locale) {
    console.warn(`Missing localized file \"${filename}\" for locale \"${locale}\", and no fallback found in content/.`);
  } else {
    console.warn(`Missing file \"${filename}\" in content/.`);
  }

  return '';
}

export function getMarkdownContent(filename: string, locale?: string): string {
  return readFirstAvailableFile(filename, locale);
}

export function getBibtexContent(filename: string, locale?: string): string {
  return readFirstAvailableFile(filename, locale);
}

/** A content file another content file points at (e.g. cv.toml's `source`); missing or empty fails the build. */
export function requireReferencedFile(filename: string, from: string, field: string, locale?: string): string {
  const text = readFirstAvailableFile(filename, locale);
  if (!text.trim()) {
    throw new ContentError(`content/${from}: ${field}: "${filename}" is missing or empty`);
  }
  return text;
}

/** A file under public/ that a content file links to (e.g. cv.toml's `pdf`); a missing one fails the build. */
export function requirePublicFile(
  publicPath: string,
  from: string,
  field: string,
  publicDir: string = path.join(process.cwd(), 'public'),
): string {
  if (!fs.existsSync(path.join(publicDir, publicPath))) {
    throw new ContentError(`content/${from}: ${field}: "${publicPath}" not found in public/`);
  }
  return publicPath;
}

/**
 * Parse a TOML file's text, turning syntax errors into a ContentError that names
 * the file, line and column (shown in the GitHub Actions log when a web edit breaks a file).
 */
export function parseTomlOrThrow<T>(content: string, filename: string): T {
  try {
    return parseToml<T>(content);
  } catch (error) {
    if (error instanceof TomlError) {
      const reason = error.message.split('\n')[0];
      throw new ContentError(`content/${filename} (line ${error.line}, column ${error.column}): ${reason}`);
    }
    throw error;
  }
}

/** Returns null only when the file does not exist; malformed TOML throws. */
export function getTomlContent<T>(filename: string, locale?: string): T | null {
  const content = readFirstAvailableFile(filename, locale);
  if (!content) {
    return null;
  }

  return parseTomlOrThrow<T>(content, filename);
}

export function requireTomlContent<T>(filename: string, locale?: string): T {
  const data = getTomlContent<T>(filename, locale);
  if (data === null) {
    throw new ContentError(`content/${filename}: file not found`);
  }
  return data;
}

export function getPageConfig<T = unknown>(pageName: string, locale?: string): T | null {
  return getTomlContent<T>(`${pageName}.toml`, locale);
}

/** Parse a JSON content file, turning syntax errors into a ContentError that names the file. */
export function parseJsonOrThrow<T>(content: string, filename: string): T {
  try {
    return JSON.parse(content) as T;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ContentError(`content/${filename}: invalid JSON (${error.message})`);
    }
    throw error;
  }
}

export function requireJsonContent<T>(filename: string, locale?: string): T {
  const content = readFirstAvailableFile(filename, locale);
  if (!content) {
    throw new ContentError(`content/${filename}: file not found`);
  }
  return parseJsonOrThrow<T>(content, filename);
}
