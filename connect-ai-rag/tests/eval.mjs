// Retrieval check: 30 course questions with the documents a teacher would want. Prints hit@1, hit@5, MRR
// for word search, meaning search and both together.   node tests/eval.mjs [--no-dense]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadIndex, fuse } from '../lib/search.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--library')) {
  // 제이 도서관: top 5 of a library-only search must hold an item of the right kind whose title has one of the words
  const lev = JSON.parse(fs.readFileSync(path.join(here, 'eval_library.json'), 'utf8'));
  let E2 = null; try { E2 = await import('../lib/embed.mjs'); if (!E2.loadVectors()) E2 = null; } catch {}
  const rows = { word: [], both: [] };
  for (const { q, kind, any } of lev) {
    const ok = (d) => d.kind === kind && any.some((w) => (d.title || '').toLowerCase().includes(w));
    const sc = (list) => { const r = list.findIndex((h) => ok(h.doc)); return { h1: r === 0 ? 1 : 0, h5: r >= 0 && r < 5 ? 1 : 0, rr: r >= 0 ? 1 / (r + 1) : 0 }; };
    rows.word.push(sc(fuse(q, null, { k: 10, filters: { type: 'library' } })));
    const dense = E2 ? await E2.denseScores(q, { quiet: true }) : null;
    if (dense) rows.both.push(sc(fuse(q, dense, { k: 10, filters: { type: 'library' } })));
    if (process.argv.includes('--misses') && !rows.word.at(-1).h5) console.log('  miss:', q, '->', fuse(q, null, { k: 3, filters: { type: 'library' } }).map((h) => h.doc.title).join(' | '));
  }
  for (const [m, r] of Object.entries(rows)) if (r.length) { const a = (k) => (r.reduce((s, x) => s + x[k], 0) / r.length).toFixed(2); console.log(`library ${m.padEnd(5)} hit@1 ${a('h1')}  hit@5 ${a('h5')}  MRR ${a('rr')}  (${r.length} questions)`); }
  process.exit(0);
}
const ev = JSON.parse(fs.readFileSync(path.join(here, process.argv.includes('--holdout') ? 'eval_holdout.json' : 'eval.json'), 'utf8'));
const noDense = process.argv.includes('--no-dense');
let E = null;
if (!noDense) { try { E = await import('../lib/embed.mjs'); if (!E.loadVectors()) E = null; } catch { E = null; } }
const { docs } = loadIndex();
const modes = { word: [], meaning: [], both: [] };
function score(list, want) {
  const r = list.findIndex((h) => want.includes(h.doc.id));
  return { h1: r === 0 ? 1 : 0, h5: r >= 0 && r < 5 ? 1 : 0, rr: r >= 0 ? 1 / (r + 1) : 0, top: list[0]?.doc.id };
}
for (const { q, want } of ev) {
  const dense = E ? await E.denseScores(q, { quiet: true }) : null;
  modes.word.push(score(fuse(q, null, { k: 10 }), want));
  if (dense) {
    const order = [...dense.keys()].sort((a, b) => dense[b] - dense[a]).slice(0, 10).map((i) => ({ doc: docs[i] }));
    modes.meaning.push(score(order, want));
    modes.both.push(score(fuse(q, dense, { k: 10 }), want));
    for (const w of [0.3, 0.45, 0.6, 0.8, 1.0]) (modes[`both w${w}`] ||= []).push(score(fuse(q, dense, { k: 10, wDense: w }), want));
  }
}
for (const [m, rows] of Object.entries(modes)) {
  if (!rows.length) continue;
  const avg = (k) => (rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(2);
  console.log(`${m.padEnd(8)} hit@1 ${avg('h1')}  hit@5 ${avg('h5')}  MRR ${avg('rr')}  (${rows.length} questions)`);
}
if (process.argv.includes('--misses')) ev.forEach((e, i) => { const r = (modes.both[i] || modes.word[i]); if (!r.h5) console.log('  miss:', e.q, '->', r.top); });
