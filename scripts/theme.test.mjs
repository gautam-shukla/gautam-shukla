import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveTheme, loadTheme, renderTemplate } from './theme.mjs';
import { rethemeStatsSvg, rethemeContribSvg, updateReadmeSkillIcons } from './apply-theme.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('resolves @token references and normalizes hex colors to uppercase', () => {
  const theme = resolveTheme({
    name: 'Test',
    colors: {
      primary: '#0ea5e9',
      card: { accentBar: '@primary', border: '#1e293b' },
      button: { border: '@card.accentBar' },
    },
  });
  assert.equal(theme.colors.primary, '#0EA5E9');
  assert.equal(theme.colors['card.accentBar'], '#0EA5E9');
  assert.equal(theme.colors['button.border'], '#0EA5E9');
  assert.equal(theme.colors['card.border'], '#1E293B');
});

test('detects circular token references', () => {
  assert.throws(
    () => resolveTheme({ colors: { a: '@b', b: '@a' } }),
    /Circular theme token reference/,
  );
});

test('rejects unknown token references and invalid hex colors', () => {
  assert.throws(
    () => resolveTheme({ colors: { a: '@missing' } }),
    /Unknown theme color token/,
  );
  assert.throws(
    () => resolveTheme({ colors: { a: 'not-a-color' } }),
    /Invalid hex color/,
  );
});

test('renderTemplate substitutes tokens and throws on unknown placeholders', () => {
  const theme = resolveTheme({ colors: { primary: '#123456' } });
  assert.equal(renderTemplate('<rect fill="{{primary}}"/>', theme), '<rect fill="#123456"/>');
  assert.throws(
    () => renderTemplate('<rect fill="{{nope}}"/>', theme, 'test.svg'),
    /Unknown color token/,
  );
});

test('every template in templates/ has zero hardcoded hex colors and renders cleanly', () => {
  const theme = loadTheme();
  const templatesDir = path.join(REPO_ROOT, 'templates');
  const files = fs.readdirSync(templatesDir).filter((f) => f.endsWith('.svg'));
  assert.ok(files.length >= 20, `expected at least 20 templates, found ${files.length}`);

  for (const file of files) {
    const tpl = fs.readFileSync(path.join(templatesDir, file), 'utf8');
    const leftover = (tpl.match(/#[0-9a-fA-F]{3,8}\b/g) || []).filter((h) => !/^#\d+$/.test(h));
    assert.deepEqual(leftover, [], `hardcoded hex color in templates/${file}: ${leftover.join(', ')}`);

    const rendered = renderTemplate(tpl, theme, `templates/${file}`);
    assert.equal(/\{\{[^}]+\}\}/.test(rendered), false, `unresolved token in ${file}`);
  }
});

test('rethemeStatsSvg and rethemeContribSvg preserve content while applying new colors', () => {
  const theme = resolveTheme({
    colors: {
      primary: '#00B4D8',
      background: '#0B132B',
      text: '#E0FBFC',
      textMuted: '#8D99AE',
      border: '#1C2541',
      stats: {
        background: '@background',
        border: '@border',
        label: '@primary',
        value: '@text',
        divider: '@border',
        stamp: '@textMuted',
        bottomBar: '@primary',
      },
      contrib: {
        background: '@background',
        border: '@border',
        title: '@primary',
        subtitle: '@textMuted',
        stamp: '@textMuted',
        gridLine: '@text',
        axisLine: '@text',
        areaStart: '@primary',
        areaEnd: '@primary',
        line: '@primary',
        monthLabel: '@textMuted',
        bottomBar: '@primary',
      },
    },
  });

  const statsOut = rethemeStatsSvg(fs.readFileSync(path.join(REPO_ROOT, 'assets', 'stats.svg'), 'utf8'), theme.colors);
  assert.ok(statsOut.includes('#00B4D8'));
  assert.ok(statsOut.includes('#0B132B'));
  assert.ok(statsOut.includes('CONTRIBUTIONS'));
  assert.ok(!statsOut.includes('#C1121F'));

  const contribOut = rethemeContribSvg(fs.readFileSync(path.join(REPO_ROOT, 'assets', 'contrib.svg'), 'utf8'), theme.colors);
  assert.ok(contribOut.includes('#00B4D8'));
  assert.ok(contribOut.includes('#0B132B'));
  assert.ok(contribOut.includes('CONTRIBUTION ACTIVITY'));
  assert.ok(!contribOut.includes('#C1121F'));
});

test('updateReadmeSkillIcons updates skillicons.dev theme parameter', () => {
  const md = '<img src="https://skillicons.dev/icons?i=js,ts&theme=dark&perline=8"/>';
  assert.equal(
    updateReadmeSkillIcons(md, 'light'),
    '<img src="https://skillicons.dev/icons?i=js,ts&theme=light&perline=8"/>',
  );
});
