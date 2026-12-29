#!/usr/bin/env node
// Generates the project cards for the profile README (profile/pins/<repo>.svg).
// Run from github-profile/: node scripts/repo_cards.mjs
//
// Titles match the portfolio at https://gabrielefuoco.dev (portfolio/src/data/projects.ts).

import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const OUT_DIR = resolve(process.env.PINS_OUT || 'profile/pins');

const W = 270;
const H = 112;
const PAD = 14;

const BG_TOP = '#0b0f19';
const BG_BOTTOM = '#101827';
const BORDER = '#223047';
const TITLE = '#f8fafc';
const DESC = '#94a3b8';
const META = '#94a3b8';
const ARROW = '#38bdf8';

const FONT = "'Segoe UI', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif";

const projects = [
  {
    repo: 'legal-graph-rag',
    titleLines: ['Legal GraphRAG'],
    lines: ['Hybrid GraphRAG over Italian legislation:', 'articles, cross-references, abrogations.'],
    language: 'Python',
    color: '#3572A5',
  },
  {
    repo: 'Spark-Data-Agent',
    titleLines: ['Spark Data Agent'],
    lines: ['Analytical agent over a Spark lakehouse', 'that validates every query before it runs.'],
    language: 'Python',
    color: '#3572A5',
  },
  {
    repo: 'YACA',
    titleLines: ['Graph Recommendation Engine'],
    lines: ['Recommendation engine for Stremio: local', 'graph and SQL instead of a discovery API.'],
    language: 'Python',
    color: '#3572A5',
  },
  {
    repo: 'edu-agent',
    titleLines: ['Educator Assistant —', 'Telegram Multi-Agent'],
    lines: ['Telegram multi-agent assistant for an', 'educator, with approval on every write.'],
    language: 'Python',
    color: '#3572A5',
  },
  {
    repo: 'Reddit-GraphRAG',
    titleLines: ['Reddit GraphRAG'],
    lines: ['GraphRAG over Reddit discussions:', 'entities, stances, community summaries.'],
    language: 'Python',
    color: '#3572A5',
  },
  {
    repo: 'High-Precision-Sports-Ball-Tracking',
    titleLines: ['Sports Ball Tracking — YOLO11'],
    lines: ['YOLO11s detector plus trajectory', 'post-processing under occlusion.'],
    language: 'Jupyter Notebook',
    color: '#DA5B0B',
  },
];

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function card(p) {
  const titleFirstY = p.titleLines.length === 1 ? 33 : 25;
  const titleSvg = p.titleLines
    .map(
      (line, i) =>
        `<text x="${PAD}" y="${titleFirstY + i * 15}" font-family="${FONT}" font-size="13.5" font-weight="700" fill="${TITLE}">${esc(line)}</text>`,
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(p.titleLines.join(' '))}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${BG_TOP}"/>
      <stop offset="1" stop-color="${BG_BOTTOM}"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="url(#bg)" stroke="${BORDER}"/>
  ${titleSvg}
  <text x="${W - PAD}" y="27" text-anchor="end" font-family="${FONT}" font-size="14" fill="${ARROW}">↗</text>
  <text x="${PAD}" y="62" font-family="${FONT}" font-size="10.5" fill="${DESC}">${esc(p.lines[0])}</text>
  <text x="${PAD}" y="76" font-family="${FONT}" font-size="10.5" fill="${DESC}">${esc(p.lines[1])}</text>
  <circle cx="${PAD + 4}" cy="96" r="3.2" fill="${p.color}"/>
  <text x="${PAD + 13}" y="100" font-family="${FONT}" font-size="10.5" fill="${META}">${esc(p.language)}</text>
</svg>
`;
}

await mkdir(OUT_DIR, { recursive: true });
for (const p of projects) {
  const path = join(OUT_DIR, `${p.repo}.svg`);
  await writeFile(path, card(p), 'utf8');
  console.log(`wrote ${path}`);
}
