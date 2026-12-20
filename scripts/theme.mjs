/**
 * Loads and resolves theme.json for build-time SVG and README theming.
 * Supports @token references (e.g. "@primary", "@card.border") with cycle detection.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_THEME_PATH = path.join(REPO_ROOT, 'theme.json');

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

function flattenColors(obj, prefix = '', out = {}) {
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenColors(value, fullKey, out);
    } else if (typeof value === 'string') {
      out[fullKey] = value;
    } else {
      throw new Error(`Invalid theme value at colors.${fullKey}: expected string or object`);
    }
  }
  return out;
}

/**
 * Resolve all @token references inside a theme object into validated hex color strings.
 *
 * @param {object} rawTheme
 * @returns {{ name: string, description: string, colors: Record<string, string>, raw: object, external: object }}
 */
export function resolveTheme(rawTheme) {
  if (!rawTheme || typeof rawTheme !== 'object' || !rawTheme.colors || typeof rawTheme.colors !== 'object') {
    throw new Error('theme.json must contain a "colors" object');
  }

  const flat = flattenColors(rawTheme.colors);
  const resolved = {};

  function resolveKey(key, stack = []) {
    if (key in resolved) return resolved[key];
    if (!(key in flat)) {
      throw new Error(`Unknown theme color token: "${key}"${stack.length ? ` (referenced by ${stack.join(' -> ')})` : ''}`);
    }
    if (stack.includes(key)) {
      throw new Error(`Circular theme token reference: ${[...stack, key].join(' -> ')}`);
    }

    const value = flat[key].trim();
    if (value.startsWith('@')) {
      const target = value.slice(1);
      const next = resolveKey(target, [...stack, key]);
      resolved[key] = next;
      return next;
    }

    if (!HEX_COLOR_RE.test(value)) {
      throw new Error(`Invalid hex color "${value}" for token "colors.${key}"`);
    }

    const normalized = value.toUpperCase();
    resolved[key] = normalized;
    return normalized;
  }

  for (const key of Object.keys(flat)) {
    resolveKey(key);
  }

  return {
    name: rawTheme.name || 'Custom Theme',
    description: rawTheme.description || '',
    colors: resolved,
    external: rawTheme.external && typeof rawTheme.external === 'object' ? rawTheme.external : {},
    raw: rawTheme,
  };
}

/**
 * Load and resolve a theme JSON file.
 *
 * @param {string} [themePath]
 */
export function loadTheme(themePath = DEFAULT_THEME_PATH) {
  const raw = JSON.parse(fs.readFileSync(themePath, 'utf8'));
  return resolveTheme(raw);
}

/**
 * Replace all {{token}} placeholders in a template string with resolved theme colors.
 * Throws if any placeholder references an unknown token.
 *
 * @param {string} templateText
 * @param {{ colors: Record<string, string> }} theme
 * @param {string} [label]
 */
export function renderTemplate(templateText, theme, label = 'template') {
  return templateText.replace(/\{\{([a-zA-Z0-9_.]+)\}\}/g, (_match, token) => {
    const key = token.startsWith('colors.') ? token.slice('colors.'.length) : token;
    if (!(key in theme.colors)) {
      throw new Error(`Unknown color token "{{${token}}}" in ${label}`);
    }
    return theme.colors[key];
  });
}
