import { parse } from 'smol-toml';

/**
 * Parse TOML into plain objects.
 *
 * smol-toml >= 1.8.1 builds tables with a null prototype (its fix for prototype
 * pollution). React refuses to pass such objects from Server to Client
 * Components, so every parsed value is copied into ordinary objects here.
 */
export function parseToml<T>(content: string): T {
  return toPlain(parse(content)) as T;
}

function toPlain(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(toPlain);
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    // Object.fromEntries defines own data properties, so a "__proto__" key stays inert.
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toPlain(item)]));
  }
  return value;
}
