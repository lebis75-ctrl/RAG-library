// Course search core: BM25 over words + Korean character pairs + a small Korean-English word list,
// optionally fused (reciprocal rank fusion) with a local embedding ranking. No network, no keys.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { libraryDocs } from './library.mjs';

export const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = path.join(KIT, 'data');

// my own work (`add`) lives next to the course index and is searched with it
export const MINE = process.env.CONNECT_AI_RAG_MINE || path.join(os.homedir(), '.connect-ai', 'rag', 'mine.json');
export function loadMine() {
  try { return JSON.parse(fs.readFileSync(MINE, 'utf8')); } catch { return { docs: [] }; }
}
let _index = null;
export function loadIndex() {
  if (!_index) {
    _index = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8'));
    _index.base = _index.docs.length;
    // 제이 도서관: every item of every pack (pulled ones with their real files and vectors)
    if (process.env.CONNECT_AI_RAG_NO_LIBRARY !== '1') {
      const lib = libraryDocs();
      if (lib.length) { _index.docs = _index.docs.concat(lib); _index.lessons['11'] = '제이 도서관'; }
    }
    const mine = loadMine().docs || [];
    if (mine.length) { _index.docs = _index.docs.concat(mine); _index.lessons['10'] = '10강 내 작업'; }
  }
  return _index;
}

let _lex = null;
function lexicon() {
  if (!_lex) _lex = JSON.parse(fs.readFileSync(path.join(DATA, 'lexicon.json'), 'utf8'));
  return _lex;
}

const HANGUL = /[가-힣]+/g;
const WORD = /[a-z0-9][a-z0-9.+#-]*/g;
const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'my', 'me', 'it', 'is', 'as', 'at', 'by', 'from', 'that', 'this', 'be', 'make', 'one', 'like', 'into', 'your', 'our', 'i', 'its', 'are', 'can', 'up',
  '만들어', '줘', '해', '해줘', '같은', '내', '좀', '하나', '그리고', '그걸', '이걸', '찾아', '예제', '수', '것', '거']);

// words (latin) + every 2-char window of each Hangul run (+ the run itself)
export function tokens(text) {
  const t = String(text || '').toLowerCase();
  const out = [];
  for (const w of t.match(WORD) || []) {
    const s = w.replace(/[.\-]+$/, '');
    if (s.length > 1 && !STOP.has(s)) out.push(s.endsWith('s') && s.length > 3 && !s.endsWith('ss') ? s.slice(0, -1) : s);
  }
  for (const run of t.match(HANGUL) || []) {
    if (STOP.has(run)) continue;
    if (run.length <= 2) out.push(run);
    else for (let i = 0; i < run.length - 1; i++) out.push(run.slice(i, i + 2));
  }
  return out;
}

// Korean words in the query -> extra English words from the course word list
export function expand(query) {
  const lex = lexicon();
  const q = String(query || '').toLowerCase();
  const extra = [];
  for (const [ko, en] of Object.entries(lex.ko)) if (q.includes(ko)) extra.push(en);
  for (const [en, syn] of Object.entries(lex.en)) if (new RegExp(`\\b${en}`).test(q)) extra.push(syn);
  return extra.join(' ');
}

const FIELDS = [['title', 3], ['titleKo', 3], ['titleEn', 2], ['tags', 2], ['kindKo', 1], ['packTitle', 0.3], ['say', 1.4], ['sayKo', 1.4], ['about', 1], ['aboutKo', 1], ['fields', 0.5], ['lessonKo', 0.5], ['lessonEn', 0.5], ['tool', 0.6], ['id', 1]];

let _bm = null;
function bm25Index() {
  if (_bm) return _bm;
  const { docs } = loadIndex();
  const tf = []; const df = new Map(); let total = 0;
  for (const d of docs) {
    const m = new Map(); let len = 0;
    for (const [f, w] of FIELDS) {
      const v = Array.isArray(d[f]) ? d[f].join(' ') : d[f];
      for (const tok of tokens(v)) { m.set(tok, (m.get(tok) || 0) + w); len += w; }
    }
    tf.push({ m, len });
    total += len;
    for (const k of m.keys()) df.set(k, (df.get(k) || 0) + 1);
  }
  _bm = { tf, df, avg: total / docs.length, N: docs.length };
  return _bm;
}

export function bm25(query, { k1 = 1.2, b = 0.75 } = {}) {
  const { tf, df, avg, N } = bm25Index();
  const qt = tokens(query);
  const ex = tokens(expand(query)).filter((t) => !qt.includes(t));
  const weight = new Map();
  for (const t of qt) weight.set(t, (weight.get(t) || 0) + 1);
  for (const t of ex) weight.set(t, (weight.get(t) || 0) + 0.7);
  const scores = new Float64Array(N);
  for (const [t, qw] of weight) {
    const n = df.get(t);
    if (!n) continue;
    const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
    for (let i = 0; i < N; i++) {
      const f = tf[i].m.get(t);
      if (!f) continue;
      scores[i] += qw * idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * tf[i].len / avg));
    }
  }
  return scores;
}

function rankOf(scores) {
  const idx = [...scores.keys()].filter((i) => scores[i] > 0).sort((a, b) => scores[b] - scores[a]);
  const r = new Map();
  idx.forEach((i, n) => r.set(i, n));
  return r;
}

// filters: lesson (number or list), type (string or list), tool
export function filterOk(d, f = {}) {
  if (f.lesson != null) {
    const ls = [].concat(f.lesson).map(Number);
    if (!ls.includes(d.lesson)) return false;
  }
  if (f.type) {
    const ts = [].concat(f.type).flatMap((x) => String(x).split(','));
    if (!ts.includes(d.type)) return false;
  }
  if (f.tool && d.tool !== f.tool) return false;
  if (f.kind) { const ks = String(f.kind).split(','); if (!ks.includes(d.kind)) return false; }
  if (f.pulled && d.type === 'library' && !d.pulled) return false;
  if (f.pack && d.pack !== f.pack) return false;
  if (f.preview && !d.thumb) return false;
  return true;
}

const ASSET_WORDS = /3d ?모델|모델|재질|텍스처|질감|hdri|환경광|에셋|도서관|소품|asset|model|material|texture|glb|gltf|prop|효과음|sfx|모캡|mocap/i;

// dense: Float32Array of cosine scores (same order as docs) or null
export const DENSE_WEIGHT = Number(process.env.CONNECT_AI_RAG_DENSE_WEIGHT || 0.6);
export function fuse(query, dense, { k = 8, filters = {}, rrf = 60, wDense = DENSE_WEIGHT } = {}) {
  const { docs } = loadIndex();
  const lexS = bm25(query);
  const lr = rankOf(lexS);
  const dr = dense ? rankOf(Float64Array.from(dense, (v) => (v > 0 ? v : 0))) : new Map();
  const out = [];
  // a mixed search (no library filter) leans to lessons unless the ask is about assets
  const assetAsk = filters.type === 'library' || filters.kind || filters.pack || ASSET_WORDS.test(query);
  for (let i = 0; i < docs.length; i++) {
    const d = docs[i];
    if (!filterOk(d, filters)) continue;
    let s = 0;
    if (lr.has(i)) s += 1 / (rrf + lr.get(i));
    if (dense && dr.has(i)) s += wDense / (rrf + dr.get(i));
    if (!s) continue;
    // small nudges: things you can see and run beat bare links
    if (d.thumb || d.previewWithheld) s *= 1.04;
    if (['example', 'recipe', 'practice'].includes(d.type)) s *= 1.1;
    if (d.type === 'memo') s *= 0.9;
    if (d.type === 'mine') s *= 1.2; // your own work first
    if (d.type === 'library' && d.pulled) s *= 1.05; // files already on this computer
    if (d.type === 'library' && !assetAsk) s *= 0.85;
    out.push({ i, score: s, lex: lexS[i], dense: dense ? dense[i] : null });
  }
  out.sort((a, b) => b.score - a.score);
  // variety: at most `perGroup` hits from the same lesson in the list (unless the user filtered)
  const perGroup = filters.lesson || filters.type || filters.kind || filters.pack ? Infinity : (filters.perGroup ?? 3);
  const seen = new Map(); const pick = []; const rest = [];
  for (const h of out) {
    const g = `${docs[h.i].lesson}`;
    const n = seen.get(g) || 0;
    if (n < perGroup) { pick.push(h); seen.set(g, n + 1); } else rest.push(h);
    if (pick.length >= k) break;
  }
  if (pick.length < k) pick.push(...rest.slice(0, k - pick.length));
  return pick.map((h) => ({ ...h, doc: docs[h.i] }));
}

// why a hit matched: the query words found in its fields
export function why(query, d) {
  const want = new Set([...tokens(query), ...tokens(expand(query))]);
  const hit = new Set();
  for (const [f] of FIELDS) {
    const v = Array.isArray(d[f]) ? d[f].join(' ') : d[f];
    const t = String(v || '').toLowerCase();
    for (const w of (t.match(WORD) || []).concat(t.match(HANGUL) || [])) {
      for (const tok of tokens(w)) if (want.has(tok)) hit.add(w);
    }
  }
  return [...hit].slice(0, 8);
}
