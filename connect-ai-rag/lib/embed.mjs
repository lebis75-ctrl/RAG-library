// Local meaning search (optional). Model: multilingual-e5-base (MIT, chosen by tests/eval.mjs over e5-small and bge-m3), run on this computer with
// transformers.js (Apache-2.0) and ONNX Runtime. Downloaded once (~290 MB) from Hugging Face, then offline.
// If the package or the model is not there, callers fall back to word search.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { DATA, loadIndex } from './search.mjs';

export const ENGINE = process.env.CONNECT_AI_RAG_ENGINE || path.join(os.homedir(), '.connect-ai', 'rag', 'engine');
export const ENGINE_PKG = '@huggingface/transformers@4.3.2';

// transformers.js from the kit's own node_modules, or from the engine folder `meaning on` fills
export async function loadEngine() {
  try {
    return await import('@huggingface/transformers');
  } catch {}
  const pj = path.join(ENGINE, 'package.json');
  if (!fs.existsSync(pj)) throw new Error('meaning engine not installed (run: connect-ai-rag meaning on)');
  const req = createRequire(pj);
  return await import(pathToFileURL(req.resolve('@huggingface/transformers')).href);
}

export const MODEL = 'Xenova/multilingual-e5-base';
export const DTYPE = 'q8';
export const CACHE = process.env.CONNECT_AI_RAG_MODELS || path.join(os.homedir(), '.connect-ai', 'rag', 'models');

let _pipe = null;
export async function embedder({ quiet = false, model = MODEL } = {}) {
  if (_pipe) return _pipe;
  const tf = await loadEngine();
  tf.env.cacheDir = CACHE;
  if (process.env.CONNECT_AI_RAG_OFFLINE === '1') tf.env.allowRemoteModels = false;
  fs.mkdirSync(CACHE, { recursive: true });
  const first = !fs.existsSync(path.join(CACHE, ...model.split('/')));
  if (first && !quiet) process.stderr.write(`  first time only: getting the meaning model ${model} into ${CACHE}\n`);
  _pipe = await tf.pipeline('feature-extraction', model, { dtype: DTYPE });
  return _pipe;
}

// e5 wants "query: " and "passage: " in front of the text
export async function embed(texts, kind = 'query', opts = {}) {
  const pipe = await embedder(opts);
  const e5 = /e5/i.test(opts.model || MODEL);
  const pre = !e5 ? '' : kind === 'query' ? 'query: ' : 'passage: ';
  const out = await pipe(texts.map((t) => pre + t), { pooling: 'mean', normalize: true });
  return out.tolist();
}

export function docText(d) {
  return [d.title, d.titleKo, d.titleEn, d.kindKo, d.about, d.aboutKo, d.say, d.sayKo, (d.tags || []).join(', '), d.lessonKo]
    .filter(Boolean).join(' . ').slice(0, 1200);
}

let _vec = null;
export function loadVectors() {
  if (_vec) return _vec;
  const metaF = path.join(DATA, 'vectors.json');
  if (!fs.existsSync(metaF)) return null;
  const meta = JSON.parse(fs.readFileSync(metaF, 'utf8'));
  const buf = fs.readFileSync(path.join(DATA, 'vectors.i8'));
  const { docs } = loadIndex();
  if (meta.count !== loadIndex().base) return null;
  _vec = { meta, v: new Int8Array(buf.buffer, buf.byteOffset, buf.length) };
  return _vec;
}

// cosine of the query against every document (same order as index.json), or null if unavailable
export async function denseScores(query, opts = {}) {
  const vec = loadVectors();
  if (!vec) return null;
  let q;
  try {
    [q] = await embed([query], 'query', { ...opts, model: vec.meta.model });
  } catch (e) {
    if (!opts.quiet) process.stderr.write(`  meaning search off (${String(e.message || e).split('\n')[0]}); word search only\n`);
    return null;
  }
  const { dim, count, scale } = vec.meta;
  const { docs } = loadIndex();
  const s = new Float32Array(docs.length);
  for (let i = count; i < docs.length; i++) {
    const v = docs[i].vec;
    if (v && v.length === q.length) { let dot = 0; for (let j = 0; j < v.length; j++) dot += q[j] * v[j]; s[i] = dot; continue; }
    const pv = docs[i]._v; // pulled 제이 도서관 pack vectors (int8)
    if (pv && pv.dim === q.length && pv.model === vec.meta.model) { let dot = 0; for (let j = 0; j < pv.dim; j++) dot += q[j] * pv.arr[pv.off + j]; s[i] = dot / pv.scale; }
  }
  for (let i = 0; i < count; i++) {
    let dot = 0;
    const o = i * dim;
    for (let j = 0; j < dim; j++) dot += q[j] * vec.v[o + j];
    s[i] = dot / scale;
  }
  return s;
}
