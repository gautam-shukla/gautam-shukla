#!/usr/bin/env node
/**
 * Builds assets/profile-avatar.svg from assets/profile-image.svg by resolving
 * external <image href="..."> references into self-contained data URIs so GitHub's
 * Camo image proxy renders the embedded portrait reliably.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

/**
 * Replace local <image href="..."> attributes in an SVG string with data URIs.
 *
 * @param {string} svgText
 * @param {(href: string) => string} resolveDataUri
 */
export function inlineSvgImages(svgText, resolveDataUri) {
  return svgText.replace(
    /(<image\b[^>]*?\bhref=)(["'])([^"']+)\2/g,
    (match, prefix, quote, href) => {
      if (/^(?:data:|https?:)/i.test(href)) return match;
      const dataUri = resolveDataUri(href);
      return `${prefix}${quote}${dataUri}${quote}`;
    },
  );
}

function toOptimizedDataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const tmpOut = path.join(os.tmpdir(), `avatar-${process.pid}-${Date.now()}.jpg`);

  try {
    execFileSync(
      'ffmpeg',
      ['-y', '-i', filePath, '-vf', "scale='min(348,iw)':-2:flags=lanczos", '-frames:v', '1', '-update', '1', '-q:v', '2', tmpOut],
      { stdio: 'ignore' },
    );
    const bytes = fs.readFileSync(tmpOut);
    return `data:image/jpeg;base64,${bytes.toString('base64')}`;
  } catch {
    const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
    const bytes = fs.readFileSync(filePath);
    return `data:${mime};base64,${bytes.toString('base64')}`;
  } finally {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
  }
}

export function buildProfileAvatar({
  inputPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'profile-image.svg'),
  outputPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'profile-avatar.svg'),
} = {}) {
  const svgDir = path.dirname(inputPath);
  const repoRoot = path.resolve(svgDir, '..');
  const sourceSvg = fs.readFileSync(inputPath, 'utf8');

  const bundledSvg = inlineSvgImages(sourceSvg, (href) => {
    const candidates = [path.resolve(svgDir, href), path.resolve(repoRoot, href)];
    const resolved = candidates.find((p) => fs.existsSync(p));
    if (!resolved) {
      throw new Error(`Referenced SVG image not found: ${href}`);
    }
    return toOptimizedDataUri(resolved);
  });

  fs.writeFileSync(outputPath, bundledSvg);
  return outputPath;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = buildProfileAvatar();
  console.log(`Built ${path.basename(out)} (${fs.statSync(out).size} bytes)`);
}
