#!/usr/bin/env node
// Generates profile/github-card.svg: profile stats + the animated contribution
// heatmap (snake) embedded in the same card.
//
// Data sources (no private data needed):
//   - github.com/users/<user>/contributions  -> 12-month contribution calendar + total
//   - GET /search/commits?q=author:<user>     -> public commits total
//   - GET /users/<user>                       -> public repos + account creation year
//   - SNAKE_SVG                               -> snk-generated animated heatmap (dark palette)
//
// Usage:
//   SNAKE_SVG=dist/snake.svg node scripts/github_stats.mjs
//   GITHUB_TOKEN=... SNAKE_SVG=dist/snake.svg node scripts/github_stats.mjs

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const USER = process.env.GITHUB_USER || 'gabrielefuoco';
const OUT = resolve(process.env.STATS_OUT || 'profile/github-card.svg');
const SNAKE_SVG = process.env.SNAKE_SVG || '';
const TOKEN = process.env.GITHUB_TOKEN || '';

const W = 820;
const PAD = 28;
const SNAKE_Y = 154;
const BOTTOM_PAD = 14;

const BG_TOP = '#0b0f19';
const BG_BOTTOM = '#101827';
const BORDER = '#223047';
const TEXT = '#f8fafc';
const MUTED = '#94a3b8';
const ACCENT_FROM = '#7dd3fc';
const ACCENT_TO = '#818cf8';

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

function parseSnake(raw) {
  const openMatch = raw.match(/<svg\b([^>]*)>/i);
  const closeAt = raw.lastIndexOf('</svg>');
  if (!openMatch || closeAt < 0) throw new Error('Invalid snake SVG');

  const attrs = openMatch[1];
  const viewBox = attrs.match(/\bviewBox="([^"]+)"/)?.[1];
  if (!viewBox) throw new Error('Snake SVG has no viewBox');

  const [, , vbWidth, vbHeight] = viewBox.trim().split(/\s+/).map(Number);
  if (!vbWidth || !vbHeight) throw new Error(`Invalid snake viewBox: ${viewBox}`);

  let inner = raw.slice(openMatch.index + openMatch[0].length, closeAt);
  inner = inner.replace(/<desc>[\s\S]*?<\/desc>/i, '').trim();

  return { viewBox, vbWidth, vbHeight, inner };
}

function buildSvg({ user, commits, totalContrib, streaks: s, snake }) {
  const statsData = [
    { value: totalContrib.toLocaleString('en-US'), label: 'contributions · last 12 months' },
    { value: commits.toLocaleString('en-US'), label: 'public commits' },
    { value: String(s.current), label: 'current streak · days' },
    { value: String(s.longest), label: 'longest streak · days' },
  ];
  const contentW = W - PAD * 2;
  const colW = contentW / statsData.length;
  const stats = statsData
    .map((h, i) => {
      const cx = PAD + colW * (i + 0.5);
      return (
        `<text x="${n(cx)}" y="121" text-anchor="middle" font-family="${FONT}" font-size="42" font-weight="700" fill="url(#num)">${esc(h.value)}</text>` +
        `<text x="${n(cx)}" y="145" text-anchor="middle" font-family="${FONT}" font-size="12" fill="${MUTED}">${esc(h.label)}</text>`
      );
    })
    .join('');

  const snakeW = contentW;
  const snakeH = (snakeW * snake.vbHeight) / snake.vbWidth;
  const H = Math.ceil(SNAKE_Y + snakeH + BOTTOM_PAD);

  const joinedYear = new Date(user.created_at).getUTCFullYear();
  const rightMeta = `${user.public_repos} public repos · since ${joinedYear}`;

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

  <text x="${PAD}" y="42" font-family="${FONT}" font-size="20" font-weight="700" fill="${TEXT}">${esc(USER)}</text>
  <text x="${W - PAD}" y="41" text-anchor="end" font-family="${FONT}" font-size="12" fill="${MUTED}">${esc(rightMeta)}</text>

  <line x1="${PAD}" y1="59" x2="${W - PAD}" y2="59" stroke="${BORDER}" stroke-width="1"/>

  ${stats}

  <svg x="${PAD}" y="${SNAKE_Y}" width="${n(snakeW)}" height="${n(snakeH)}" viewBox="${snake.viewBox}" preserveAspectRatio="xMidYMid meet">
    ${snake.inner}
  </svg>
</svg>
`;
}

async function main() {
  if (!SNAKE_SVG) throw new Error('SNAKE_SVG env var is required (path to snk SVG)');

  const [user, search, html, snakeRaw] = await Promise.all([
    getJson(`https://api.github.com/users/${USER}`),
    // Unauthenticated on purpose: the search must count public commits only,
    // the same for a local run and for the workflow's GITHUB_TOKEN.
    getJson(`https://api.github.com/search/commits?q=author:${USER}&per_page=1`, false),
    getText(`https://github.com/users/${USER}/contributions`),
    readFile(resolve(SNAKE_SVG), 'utf8'),
  ]);

  const { days, total } = parseCalendar(html);
  if (!days.length || !Number.isFinite(total)) throw new Error('Could not parse contribution calendar');

  const commits = Number(search.total_count ?? NaN);
  if (!Number.isFinite(commits)) throw new Error('Could not read commit total');

  const svg = buildSvg({
    user,
    commits,
    totalContrib: total,
    streaks: streaks(days),
    snake: parseSnake(snakeRaw),
  });

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, svg, 'utf8');
  const { current, longest } = streaks(days);
  console.log(
    `Wrote ${OUT}: ${total} contributions (12m), ${commits} commits, streak ${current}/${longest}, ${days.length} days`,
  );
}

await main();
