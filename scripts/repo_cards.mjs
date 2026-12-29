#!/usr/bin/env node
// Generates the project cards for the profile README (profile/projects-wide/<repo>.svg).
// Run from github-profile/: node scripts/repo_cards.mjs
//
// Titles and taglines match the portfolio at https://gabrielefuoco.dev
// (portfolio/src/data/projects.ts; English tagline field).

import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const OUT_DIR = resolve(process.env.PINS_OUT || 'profile/projects-wide');

const W = 400;
const H = 166;
const PAD = 18;

const BG_TOP = '#0b0f19';
const BG_BOTTOM = '#101827';
const BORDER = '#223047';
const TITLE = '#f8fafc';
const DESC = '#94a3b8';
const META = '#94a3b8';
const ARROW = '#38bdf8';

const FONT = "'Segoe UI', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif";
const WRAP_COLS = 58;

const projects = [
  {
    repo: 'legal-graph-rag',
    titleLines: ['Legal GraphRAG'],
    tagline:
      'Hybrid RAG over Italian legislation: a deterministic Neo4j knowledge graph and TESEO semantics, fused with Vector + BM25 via Reciprocal Rank Fusion',
    language: 'Python',
    color: '#3572A5',
  },
  {
    repo: 'Spark-Data-Agent',
    titleLines: ['Spark Data Agent'],
    tagline:
      'Conversational agent over an Apache Spark Medallion lakehouse: AST-validated SQL with an allowlist, quarantined bad records and no write without human approval',
    language: 'Python',
    color: '#3572A5',
  },
  {
    repo: 'YACA',
    titleLines: ['Graph Recommendation Engine'],
    tagline:
      'A 76,497-title graph built from 14 edge types — co-viewing, semantics, cast, crew — with a dense student trained on the graph and a frozen SHA-256 recipe',
    language: 'Python',
    color: '#3572A5',
  },
  {
    repo: 'edu-agent',
    titleLines: ['Educator Assistant —', 'Telegram Multi-Agent'],
    tagline:
      'Multi-agent LangGraph assistant on Telegram for educators: voice transcription, agenda and session management, note diaries and DOCX export, with human-in-the-loop confirmation enforced in code',
    language: 'Python',
    color: '#3572A5',
  },
  {
    repo: 'Reddit-GraphRAG',
    titleLines: ['Reddit GraphRAG'],
    tagline:
      'From Reddit threads to a Neo4j knowledge graph: political entities and stance (for, against or neutral), 768-d embeddings, Leiden communities (γ = 1.5) and a GraphRAG answer with hierarchical retrieval',
    language: 'Python',
    color: '#3572A5',
  },
  {
    repo: 'High-Precision-Sports-Ball-Tracking',
    titleLines: ['Sports Ball Tracking — YOLO11'],
    tagline:
      'Ball detection and tracking in video: YOLO11s with a frozen P5 head and 1088 px input, then a post-processing pipeline that turns per-frame detections into a physically plausible trajectory',
    language: 'Jupyter Notebook',
    color: '#DA5B0B',
  },
];

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrap(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (((current ? `${current} ` : '') + word).length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function card(p) {
  const descLines = wrap(p.tagline, WRAP_COLS);
  const titleY = p.titleLines.length === 1 ? 34 : 26;
  const titleSvg = p.titleLines
    .map(
      (line, i) =>
        `<text x="${PAD}" y="${titleY + i * 19}" font-family="${FONT}" font-size="17" font-weight="700" fill="${TITLE}">${esc(line)}</text>`,
    )
    .join('\n  ');

  const descSvg = descLines
    .map(
      (line, i) =>
        `<text x="${PAD}" y="${69 + i * 17}" font-family="${FONT}" font-size="12" fill="${DESC}">${esc(line)}</text>`,
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(p.titleLines.join(' '))}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${BG_TOP}"/>
      <stop offset="1" stop-color="${BG_BOTTOM}"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="url(#bg)" stroke="${BORDER}"/>
  ${titleSvg}
  <text x="${W - PAD}" y="30" text-anchor="end" font-family="${FONT}" font-size="16" fill="${ARROW}">↗</text>
  ${descSvg}
  <circle cx="${PAD + 5}" cy="147" r="3.8" fill="${p.color}"/>
  <text x="${PAD + 16}" y="151" font-family="${FONT}" font-size="12" fill="${META}">${esc(p.language)}</text>
</svg>
`;
}

await mkdir(OUT_DIR, { recursive: true });
for (const p of projects) {
  const path = join(OUT_DIR, `${p.repo}.svg`);
  await writeFile(path, card(p), 'utf8');
  console.log(`wrote ${path} (${wrap(p.tagline, WRAP_COLS).length} desc lines)`);
}
