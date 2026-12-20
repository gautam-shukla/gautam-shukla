#!/usr/bin/env node
/**
 * Regenerates assets/stats.svg and assets/contrib.svg from the GitHub GraphQL API.
 * Usage:  GITHUB_TOKEN=xxx node scripts/gen-stats.mjs [login]
 * Local:  GITHUB_TOKEN=$(gh auth token) node scripts/gen-stats.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildContributionGeometry } from './contribution-graph.mjs';
import { loadTheme } from './theme.mjs';

const LOGIN = process.argv[2] || process.env.GH_LOGIN || 'gautam-shukla';
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) { console.error('GITHUB_TOKEN is required'); process.exit(1); }

const { colors } = loadTheme();
const SERIF = "Georgia, 'Times New Roman', serif";
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const query = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    repositories(privacy: PUBLIC, ownerAffiliations: OWNER, first: 100, orderBy: {field: STARGAZERS, direction: DESC}) {
      totalCount
      nodes { stargazerCount }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-readme' },
  body: JSON.stringify({ query, variables: { login: LOGIN } }),
});
if (!res.ok) { console.error('API error', res.status, await res.text()); process.exit(1); }
const payload = await res.json();
if (payload.errors) console.error(JSON.stringify(payload.errors));
const user = payload.data?.user;
if (!user) { console.error('user not found'); process.exit(1); }

const days = user.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays);
const total = user.contributionsCollection.contributionCalendar.totalContributions;
const stars = user.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0);
const repos = user.repositories.totalCount;
const followers = user.followers.totalCount;

// current streak
let streak = 0;
for (let i = days.length - 1; i >= 0; i--) {
  if (days[i].contributionCount > 0) streak++;
  else if (i === days.length - 1) continue; // today may be 0
  else break;
}

const fmt = (n) => n.toLocaleString('en-US');
const stamp = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).toUpperCase();

/* ------------------------------------------------------------ stats card */
const cells = [
  ['CONTRIBUTIONS', fmt(total)],
  ['DAY STREAK', fmt(streak)],
  ['REPOSITORIES', fmt(repos)],
  ['STARS', fmt(stars)],
  ['FOLLOWERS', fmt(followers)],
];

const SW = 920, SH = 168, cw = SW / cells.length;
const statsSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}" role="img" aria-label="GitHub statistics">
  <title>GitHub statistics</title>
  <rect x="0.5" y="0.5" width="${SW - 1}" height="${SH - 1}" fill="${colors['stats.background']}" stroke="${colors['stats.border']}"/>
  ${cells.map((c, i) => `
  <g>
    <text x="${cw * i + cw / 2}" y="46" text-anchor="middle" font-family="${MONO}" font-size="9.5" letter-spacing="3" fill="${colors['stats.label']}">${c[0]}</text>
    <text x="${cw * i + cw / 2}" y="108" text-anchor="middle" font-family="${SERIF}" font-size="46" fill="${colors['stats.value']}">${c[1]}</text>
    ${i ? `<line x1="${cw * i}" y1="34" x2="${cw * i}" y2="134" stroke="${colors['stats.divider']}"/>` : ''}
  </g>`).join('')}
  <text x="14" y="${SH - 12}" font-family="${MONO}" font-size="8" letter-spacing="1.6" fill="${colors['stats.stamp']}">UPDATED ${stamp}</text>
  <rect x="0" y="${SH - 3}" width="${SW}" height="3" fill="${colors['stats.bottomBar']}"/>
</svg>`;

/* ------------------------------------------------------- contribution graph */
const GW = 920, GH = 260;
const padL = 40, padR = 24, padT = 66, padB = 40;
const plotW = GW - padL - padR, plotH = GH - padT - padB;
const { days: graphDays, x, y, line, area } = buildContributionGeometry(days, {
  padL, padT, plotW, plotH,
});

const months = [];
let lastMonth = -1;
graphDays.forEach((d, i) => {
  const date = new Date(d.date + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return;
  const m = date.getUTCMonth();
  if (m !== lastMonth) { months.push({ i, label: date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase() }); lastMonth = m; }
});

const contribSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${GW}" height="${GH}" viewBox="0 0 ${GW} ${GH}" role="img" aria-label="Contribution activity">
  <title>Contribution activity — ${fmt(total)} in the last year</title>
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${colors['contrib.areaStart']}" stop-opacity="0.38"/>
      <stop offset="1" stop-color="${colors['contrib.areaEnd']}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="${GW - 1}" height="${GH - 1}" fill="${colors['contrib.background']}" stroke="${colors['contrib.border']}"/>
  <text x="${padL}" y="32" font-family="${MONO}" font-size="10" letter-spacing="4" fill="${colors['contrib.title']}">CONTRIBUTION ACTIVITY</text>
  <text x="${GW - padR}" y="32" text-anchor="end" font-family="${MONO}" font-size="10" letter-spacing="3" fill="${colors['contrib.subtitle']}">${fmt(total)} IN THE LAST YEAR</text>
  <text x="${GW - padR}" y="52" text-anchor="end" font-family="${MONO}" font-size="8.5" letter-spacing="2" fill="${colors['contrib.stamp']}" fill-opacity="0.8">UPDATED ${stamp}</text>
  ${[0.25, 0.5, 0.75, 1].map(f => `<line x1="${padL}" y1="${(padT + plotH - f * plotH).toFixed(1)}" x2="${GW - padR}" y2="${(padT + plotH - f * plotH).toFixed(1)}" stroke="${colors['contrib.gridLine']}" stroke-opacity="0.07"/>`).join('')}
  <line x1="${padL}" y1="${padT + plotH}" x2="${GW - padR}" y2="${padT + plotH}" stroke="${colors['contrib.axisLine']}" stroke-opacity="0.2"/>
  <path d="${area}" fill="url(#fade)"/>
  <path d="${line}" fill="none" stroke="${colors['contrib.line']}" stroke-width="1.4" stroke-linejoin="round"/>
  ${months.map(m => `<text x="${x(m.i).toFixed(1)}" y="${GH - 14}" font-family="${MONO}" font-size="9" letter-spacing="1.5" fill="${colors['contrib.monthLabel']}">${m.label}</text>`).join('\n  ')}
  <rect x="0" y="${GH - 3}" width="${GW}" height="3" fill="${colors['contrib.bottomBar']}"/>
</svg>`;

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
fs.writeFileSync(path.join(out, 'stats.svg'), statsSvg);
fs.writeFileSync(path.join(out, 'contrib.svg'), contribSvg);
console.log(`stats.svg + contrib.svg written — ${fmt(total)} contributions, ${stars} stars, ${repos} repos, ${followers} followers, streak ${streak}d`);
