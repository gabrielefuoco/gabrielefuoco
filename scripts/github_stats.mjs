#!/usr/bin/env node
// Generates profile/github-stats.svg from public GitHub data.
//
// Data sources (no private data needed):
//   - github.com/users/<user>/contributions  -> 12-month contribution calendar + total
//   - GET /search/commits?q=author:<user>     -> public commits total
//   - GET /users/<user>                       -> public repos + account creation year
//
// Usage:
//   node scripts/github_stats.mjs
//   GITHUB_TOKEN=... node scripts/github_stats.mjs   (higher API rate limit)
//   STATS_OUT=/path/to/out.svg node scripts/github_stats.mjs

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const USER = process.env.GITHUB_USER || 'gabrielefuoco';
const OUT = resolve(process.env.STATS_OUT || 'profile/github-stats.svg');
const TOKEN = process.env.GITHUB_TOKEN || '';

const W = 820;
const H = 316;
const PAD = 28;

const CELL = 11;
const GAP = 3.2;
const STRIDE = CELL + GAP;

const BG_TOP = '#0b0f19';
const BG_BOTTOM = '#101827';
const BORDER = '#223047';
const TEXT = '#f8fafc';
const MUTED = '#94a3b8';
const DIMMER = '#64748b';
const ACCENT_FROM = '#7dd3fc';
const ACCENT_TO = '#818cf8';
const HEAT = ['#172033', '#1e3a5f', '#2563a8', '#38bdf8', '#a5f3fc'];

const FONT = "'Segoe UI', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif";

async function getJson(url, useAuth = true) {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': `${USER}-profile-stats`,
      ...(useAuth && TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
    },
  });
  if (!res.ok) throw new Error(`GET ${url} -> HTTP ${res.status}`);
  return res.json();
}

async function getText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; profile-stats)' } });
  if (!res.ok) throw new Error(`GET ${url} -> HTTP ${res.status}`);
  return res.text();
}

function esc(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function n(value) {
  return Number(value).toFixed(1).replace(/\.0$/, '');
}

function parseCalendar(html) {
  const days = [];
  for (const tag of html.match(/<td\b[^>]*\bContributionCalendar-day\b[^>]*>/g) ?? []) {
    const date = tag.match(/\bdata-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    const level = Number(tag.match(/\bdata-level="(\d)"/)?.[1] ?? 0);
    if (date) days.push({ date, level: Math.min(4, Math.max(0, level)) });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  const match = html.match(/([\d,]+)\s+contributions?\s+in the last year/i);
  const total = match ? Number(match[1].replace(/,/g, '')) : NaN;
  return { days, total };
}

function streaks(days) {
  let longest = 0;
  let run = 0;
  for (const day of days) {
    if (day.level > 0) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }
  let current = 0;
  for (let i = days.length - 1; i >= 0 && days[i].level > 0; i -= 1) current += 1;
  return { current, longest };
}

function buildSvg({ user, commits, totalContrib, days, streaks: s }) {
  const DAY_MS = 86_400_000;
  const times = days.map((d) => Date.parse(`${d.date}T00:00:00Z`));
  const firstMs = new Date(times[0]).getUTCDay(); // first week starts on Sunday
  const gridStart = times[0] - firstMs * DAY_MS;
  const weeks = Math.floor((times[times.length - 1] - gridStart) / DAY_MS / 7) + 1;

  const gridW = weeks * STRIDE - GAP;
  const gridX = (W - gridW) / 2;
  const gridY = 193;

  const monthLabels = [];
  for (const day of days) {
    if (!day.date.endsWith('-01')) continue;
    const t = Date.parse(`${day.date}T00:00:00Z`);
    const col = Math.floor((t - gridStart) / DAY_MS / 7);
    const label = new Date(t).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    monthLabels.push({ label, x: gridX + col * STRIDE });
  }

  let cells = '';
  for (let i = 0; i < days.length; i += 1) {
    const t = times[i];
    const col = Math.floor((t - gridStart) / DAY_MS / 7);
    const row = new Date(t).getUTCDay();
    const x = gridX + col * STRIDE;
    const y = gridY + row * STRIDE;
    cells += `<rect x="${n(x)}" y="${n(y)}" width="${CELL}" height="${CELL}" rx="2.4" fill="${HEAT[days[i].level]}"/>`;
  }

  const headers = [
    { value: totalContrib.toLocaleString('en-US'), label: 'contributions · last 12 months' },
    { value: commits.toLocaleString('en-US'), label: 'public commits' },
    { value: String(s.current), label: 'current streak · days' },
    { value: String(s.longest), label: 'longest streak · days' },
  ];
  const colW = (W - PAD * 2) / headers.length;
  const stats = headers
    .map((h, i) => {
      const cx = PAD + colW * (i + 0.5);
      return (
        `<text x="${n(cx)}" y="120" text-anchor="middle" font-family="${FONT}" font-size="38" font-weight="700" fill="url(#num)">${esc(h.value)}</text>` +
        `<text x="${n(cx)}" y="143" text-anchor="middle" font-family="${FONT}" font-size="11.5" fill="${MUTED}">${esc(h.label)}</text>`
      );
    })
    .join('');

  const joinedYear = new Date(user.created_at).getUTCFullYear();
  const rightMeta = `${user.public_repos} public repos · since ${joinedYear}`;

  const months = monthLabels
    .map(
      (m) =>
        `<text x="${n(m.x)}" y="184" font-family="${FONT}" font-size="10" fill="${DIMMER}">${esc(m.label)}</text>`,
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="GitHub activity of ${esc(USER)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${BG_TOP}"/>
      <stop offset="1" stop-color="${BG_BOTTOM}"/>
    </linearGradient>
    <linearGradient id="num" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${ACCENT_FROM}"/>
      <stop offset="1" stop-color="${ACCENT_TO}"/>
    </linearGradient>
  </defs>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="url(#bg)" stroke="${BORDER}"/>

  <text x="${PAD}" y="44" font-family="${FONT}" font-size="20" font-weight="700" fill="${TEXT}">${esc(USER)}</text>
  <text x="${W - PAD}" y="43" text-anchor="end" font-family="${FONT}" font-size="12" fill="${MUTED}">${esc(rightMeta)}</text>

  <line x1="${PAD}" y1="61" x2="${W - PAD}" y2="61" stroke="${BORDER}" stroke-width="1"/>

  ${stats}

  <line x1="${PAD}" y1="159" x2="${W - PAD}" y2="159" stroke="${BORDER}" stroke-width="1"/>

  ${months}
  <g shape-rendering="geometricPrecision">
    ${cells}
  </g>
</svg>
`;
}

async function main() {
  const [user, search, html] = await Promise.all([
    getJson(`https://api.github.com/users/${USER}`),
    // Unauthenticated on purpose: the search must count public commits only,
    // the same for a local run and for the workflow's GITHUB_TOKEN.
    getJson(`https://api.github.com/search/commits?q=author:${USER}&per_page=1`, false),
    getText(`https://github.com/users/${USER}/contributions`),
  ]);

  const { days, total } = parseCalendar(html);
  if (!days.length || !Number.isFinite(total)) throw new Error('Could not parse contribution calendar');

  const commits = Number(search.total_count ?? NaN);
  if (!Number.isFinite(commits)) throw new Error('Could not read commit total');

  const svg = buildSvg({
    user,
    commits,
    totalContrib: total,
    days,
    streaks: streaks(days),
  });

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, svg, 'utf8');
  const { current, longest } = streaks(days);
  console.log(
    `Wrote ${OUT}: ${total} contributions (12m), ${commits} commits, streak ${current}/${longest}, ${days.length} days`,
  );
}

await main();
