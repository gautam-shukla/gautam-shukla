#!/usr/bin/env node
/**
 * Applies theme.json to all SVG templates (templates/*.svg -> assets/*.svg),
 * re-themes data-driven assets/stats.svg and assets/contrib.svg in place,
 * updates the skillicons.dev theme parameter in README.md, and rebuilds
 * assets/profile-avatar.svg.
 *
 * Usage:
 *   node scripts/apply-theme.mjs [--theme path/to/theme.json] [--skip-avatar]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildProfileAvatar } from './build-profile-image.mjs';
import { DEFAULT_THEME_PATH, loadTheme, renderTemplate } from './theme.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Re-theme an existing assets/stats.svg using semantic element roles so
 * live stats numbers stay intact even when running offline without GITHUB_TOKEN.
 */
export function rethemeStatsSvg(svg, c) {
  let out = svg;
  // Outer card background & border
  out = out.replace(
    /(<rect\b[^>]*x="0\.5"[^>]*\bfill=")[^"]+("[^>]*\bstroke=")[^"]+(")/,
    `$1${c['stats.background']}$2${c['stats.border']}$3`,
  );
  // Metric labels (letter-spacing="3")
  out = out.replace(
    /(<text\b[^>]*letter-spacing="3"[^>]*\bfill=")[^"]+(")/g,
    `$1${c['stats.label']}$2`,
  );
  // Metric values (font-size="46")
  out = out.replace(
    /(<text\b[^>]*font-size="46"[^>]*\bfill=")[^"]+(")/g,
    `$1${c['stats.value']}$2`,
  );
  // Vertical cell dividers
  out = out.replace(
    /(<line\b[^>]*\bstroke=")[^"]+(")/g,
    `$1${c['stats.divider']}$2`,
  );
  // Updated timestamp stamp
  out = out.replace(
    /(<text\b[^>]*font-size="8"[^>]*\bfill=")[^"]+(")/g,
    `$1${c['stats.stamp']}$2`,
  );
  // Bottom accent bar
  out = out.replace(
    /(<rect\b[^>]*height="3"[^>]*\bfill=")[^"]+(")/,
    `$1${c['stats.bottomBar']}$2`,
  );
  return out;
}

/**
 * Re-theme an existing assets/contrib.svg using semantic element roles so
 * contribution graph geometry stays intact offline.
 */
export function rethemeContribSvg(svg, c) {
  let out = svg;
  // Area gradient stops
  out = out.replace(
    /(<stop\b[^>]*offset="0"[^>]*\bstop-color=")[^"]+(")/,
    `$1${c['contrib.areaStart']}$2`,
  );
  out = out.replace(
    /(<stop\b[^>]*offset="1"[^>]*\bstop-color=")[^"]+(")/,
    `$1${c['contrib.areaEnd']}$2`,
  );
  // Outer card background & border
  out = out.replace(
    /(<rect\b[^>]*x="0\.5"[^>]*\bfill=")[^"]+("[^>]*\bstroke=")[^"]+(")/,
    `$1${c['contrib.background']}$2${c['contrib.border']}$3`,
  );
  // Title
  out = out.replace(
    /(<text\b[^>]*letter-spacing="4"[^>]*\bfill=")[^"]+(")/,
    `$1${c['contrib.title']}$2`,
  );
  // Total subtitle (letter-spacing="3")
  out = out.replace(
    /(<text\b[^>]*letter-spacing="3"[^>]*\bfill=")[^"]+(")/,
    `$1${c['contrib.subtitle']}$2`,
  );
  // Updated stamp (font-size="8.5")
  out = out.replace(
    /(<text\b[^>]*font-size="8\.5"[^>]*\bfill=")[^"]+(")/,
    `$1${c['contrib.stamp']}$2`,
  );
  // Horizontal grid lines (stroke-opacity="0.07")
  out = out.replace(
    /(<line\b[^>]*\bstroke=")[^"]+("[^>]*\bstroke-opacity="0\.07")/g,
    `$1${c['contrib.gridLine']}$2`,
  );
  // Baseline axis (stroke-opacity="0.2")
  out = out.replace(
    /(<line\b[^>]*\bstroke=")[^"]+("[^>]*\bstroke-opacity="0\.2")/g,
    `$1${c['contrib.axisLine']}$2`,
  );
  // Contribution trend line
  out = out.replace(
    /(<path\b[^>]*\bfill="none"[^>]*\bstroke=")[^"]+(")/,
    `$1${c['contrib.line']}$2`,
  );
  // Month labels (font-size="9")
  out = out.replace(
    /(<text\b[^>]*font-size="9"[^>]*\bfill=")[^"]+(")/g,
    `$1${c['contrib.monthLabel']}$2`,
  );
  // Bottom accent bar
  out = out.replace(
    /(<rect\b[^>]*height="3"[^>]*\bfill=")[^"]+(")/,
    `$1${c['contrib.bottomBar']}$2`,
  );
  return out;
}

/**
 * Update external skillicons.dev theme parameter in README.md if configured.
 */
export function updateReadmeSkillIcons(readmeText, skillIconsTheme) {
  if (!skillIconsTheme) return readmeText;
  return readmeText.replace(
    /(https:\/\/skillicons\.dev\/icons\?[^"']*?\btheme=)(?:dark|light)/g,
    `$1${skillIconsTheme}`,
  );
}

export function applyTheme({
  repoRoot = REPO_ROOT,
  themePath = path.join(repoRoot, 'theme.json'),
  skipAvatar = false,
} = {}) {
  const theme = loadTheme(themePath);
  const templatesDir = path.join(repoRoot, 'templates');
  const assetsDir = path.join(repoRoot, 'assets');

  if (!fs.existsSync(templatesDir)) {
    throw new Error(`Templates directory not found: ${templatesDir}`);
  }

  const templateFiles = fs.readdirSync(templatesDir).filter((f) => f.endsWith('.svg')).sort();
  let renderedCount = 0;

  for (const file of templateFiles) {
    const src = path.join(templatesDir, file);
    const dst = path.join(assetsDir, file);
    const tpl = fs.readFileSync(src, 'utf8');
    const rendered = renderTemplate(tpl, theme, `templates/${file}`);
    if (/\{\{[^}]+\}\}/.test(rendered)) {
      throw new Error(`Unresolved placeholder remaining in rendered assets/${file}`);
    }
    fs.writeFileSync(dst, rendered);
    renderedCount++;
  }

  const statsPath = path.join(assetsDir, 'stats.svg');
  if (fs.existsSync(statsPath)) {
    fs.writeFileSync(statsPath, rethemeStatsSvg(fs.readFileSync(statsPath, 'utf8'), theme.colors));
    renderedCount++;
  }

  const contribPath = path.join(assetsDir, 'contrib.svg');
  if (fs.existsSync(contribPath)) {
    fs.writeFileSync(contribPath, rethemeContribSvg(fs.readFileSync(contribPath, 'utf8'), theme.colors));
    renderedCount++;
  }

  const readmePath = path.join(repoRoot, 'README.md');
  if (fs.existsSync(readmePath) && theme.external.skillIconsTheme) {
    const current = fs.readFileSync(readmePath, 'utf8');
    const updated = updateReadmeSkillIcons(current, theme.external.skillIconsTheme);
    if (updated !== current) fs.writeFileSync(readmePath, updated);
  }

  let avatarPath = null;
  if (!skipAvatar && fs.existsSync(path.join(assetsDir, 'profile-image.svg'))) {
    avatarPath = buildProfileAvatar({
      inputPath: path.join(assetsDir, 'profile-image.svg'),
      outputPath: path.join(assetsDir, 'profile-avatar.svg'),
    });
  }

  return { theme, renderedCount, avatarPath };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let themePath = DEFAULT_THEME_PATH;
  let skipAvatar = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--theme' && args[i + 1]) {
      themePath = path.resolve(args[++i]);
    } else if (args[i] === '--skip-avatar') {
      skipAvatar = true;
    }
  }
  const { theme, renderedCount, avatarPath } = applyTheme({ themePath, skipAvatar });
  console.log(`Applied theme "${theme.name}" to ${renderedCount} SVG assets${avatarPath ? ' + rebuilt profile-avatar.svg' : ''}.`);
}
