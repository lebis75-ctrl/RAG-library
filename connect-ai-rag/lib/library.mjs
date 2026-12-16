// 제이 도서관 packs: the real files (3D models, materials, HDRI, code-made example videos, motion kit code) come as
// per-category zips from the course 자료실 (Google Drive) or any base URL. The kit itself only carries the catalog
// (what is in each pack, so search can say which pack to get) and data/packs.json (sizes, sha256).
// Packs land in ~/.connect-ai/rag/library/<pack>/ and join the same search. Nothing is uploaded anywhere.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(KIT, 'data');
export const HOME_RAG = process.env.CONNECT_AI_RAG_HOME || path.join(os.homedir(), '.connect-ai', 'rag');
export const LIB = process.env.CONNECT_AI_RAG_LIBRARY || path.join(HOME_RAG, 'library');
const CONFIG = path.join(HOME_RAG, 'config.json');
export const ASK_MB = 500; // bigger downloads need --yes (the agent asks the user first)

export const safeId = (id) => String(id).replace(/[^A-Za-z0-9._-]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
const readJSON = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
export const human = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`);

export function packsMeta() { return readJSON(path.join(DATA, 'packs.json'), []); }
export function config() { return readJSON(CONFIG, {}); }
export function setConfig(patch) { const c = { ...config(), ...patch }; fs.mkdirSync(HOME_RAG, { recursive: true }); fs.writeFileSync(CONFIG, JSON.stringify(c, null, 2)); return c; }

// pulled packs: { id: absDir }
export function pulled() {
  const out = {};
  try {
    for (const e of fs.readdirSync(LIB, { withFileTypes: true })) {
      if (e.isDirectory() && !e.name.startsWith('.') && fs.existsSync(path.join(LIB, e.name, 'manifest.json'))) out[e.name] = path.join(LIB, e.name);
    }
  } catch {}
  return out;
}

// library docs for search: the catalog (every item, pulled or not) with pulled packs' full docs on top
export function libraryDocs() {
  const cat = readJSON(path.join(DATA, 'catalog.json'), { items: [] }).items || [];
  const P = pulled();
  const full = new Map();
  for (const [pid, dir] of Object.entries(P)) {
    const idx = readJSON(path.join(dir, 'index.json'), { docs: [] });
    let vec = null;
    const vm = readJSON(path.join(dir, 'vectors.json'));
    if (vm && fs.existsSync(path.join(dir, 'vectors.i8'))) {
      const b = fs.readFileSync(path.join(dir, 'vectors.i8'));
      vec = { meta: vm, v: new Int8Array(b.buffer, b.byteOffset, b.length) };
    }
    idx.docs.forEach((d, i) => {
      d.packDir = dir; d.pulled = true;
      if (vec && vec.meta.ids?.[i] === d.id) d._v = { arr: vec.v, off: i * vec.meta.dim, dim: vec.meta.dim, scale: vec.meta.scale, model: vec.meta.model };
      full.set(d.id, d);
    });
  }
  const docs = [];
  for (const c of cat) {
    const f = full.get(c.id);
    if (f) { docs.push(f); full.delete(c.id); continue; }
    docs.push({ lesson: 11, lessonKo: '제이 도서관', lessonEn: 'Jay library', type: 'library', tool: 'library', ...c, pulled: false });
  }
  for (const d of full.values()) docs.push(d); // packs newer than this kit's catalog
  return docs;
}

export function libThumb(d) {
  if (!d.thumb) return null;
  if (d.packDir) return path.join(d.packDir, d.thumb);
  return null;
}

// ---------------------------------------------------------------- verify + add a downloaded pack
function sha256File(f) {
  const h = crypto.createHash('sha256');
  const fd = fs.openSync(f, 'r'); const buf = Buffer.alloc(1 << 22);
  let n; while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(buf.subarray(0, n));
  fs.closeSync(fd);
  return h.digest('hex');
}

function extract(zip, into) {
  fs.mkdirSync(into, { recursive: true });
  // bsdtar reads zip on macOS and Windows 10+; Linux GNU tar does not, so try unzip there
  let r = spawnSync('tar', ['-xf', zip, '-C', into], { encoding: 'utf8' });
  if (r.status !== 0) r = spawnSync('unzip', ['-q', '-o', zip, '-d', into], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`could not unzip ${zip}: ${(r.stderr || '').slice(0, 300)}`);
}

// zip file or an already unzipped folder -> LIB/<id>/ after checking every file against the manifest
export function addPack(src, { log = console.log } = {}) {
  src = path.resolve(src);
  if (!fs.existsSync(src)) throw new Error(`없는 파일: ${src}`);
  fs.mkdirSync(LIB, { recursive: true });
  let dir = src; let tmp = null;
  if (fs.statSync(src).isFile()) {
    const meta = packsMeta().find((p) => p.file === path.basename(src));
    if (meta) {
      log(`  확인 중 (sha256): ${path.basename(src)} ${human(fs.statSync(src).size)}`);
      const got = sha256File(src);
      if (got !== meta.sha256) throw new Error(`sha256 이 달라요 (${got.slice(0, 12)} ≠ ${meta.sha256.slice(0, 12)}). 다시 받아 주세요.`);
    } else log(`  ${path.basename(src)} 은 이 킷의 묶음 목록에 없어요. 안의 manifest 로만 확인할게요.`);
    tmp = path.join(LIB, `.unzip-${process.pid}`);
    fs.rmSync(tmp, { recursive: true, force: true });
    extract(src, tmp);
    const inner = fs.readdirSync(tmp).filter((n) => fs.existsSync(path.join(tmp, n, 'manifest.json')));
    if (!inner.length) throw new Error('manifest.json 이 없는 zip 이에요 (connect-ai-rag 묶음이 아님)');
    dir = path.join(tmp, inner[0]);
  } else if (!fs.existsSync(path.join(dir, 'manifest.json'))) {
    const inner = fs.readdirSync(dir).filter((n) => fs.existsSync(path.join(dir, n, 'manifest.json')));
    if (!inner.length) throw new Error('manifest.json 이 없는 폴더예요');
    dir = path.join(dir, inner[0]);
  }
  const man = readJSON(path.join(dir, 'manifest.json'));
  let files = 0; const bad = [];
  for (const it of man.items) for (const f of it.files) {
    const p = path.join(dir, f.path);
    if (!fs.existsSync(p) || fs.statSync(p).size !== f.size) { bad.push(f.path); continue; }
    if (sha256File(p) !== f.sha256) bad.push(f.path);
    files++;
  }
  if (bad.length) { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); throw new Error(`파일 ${bad.length}개가 manifest 와 달라요: ${bad.slice(0, 3).join(', ')}`); }
  const dest = path.join(LIB, man.id);
  if (path.resolve(dir) !== path.resolve(dest)) {
    fs.rmSync(dest, { recursive: true, force: true });
    // a zip we unpacked ourselves is moved; the user's own folder is copied and left as it was
    if (tmp) { try { fs.renameSync(dir, dest); } catch { fs.cpSync(dir, dest, { recursive: true }); } }
    else fs.cpSync(dir, dest, { recursive: true });
  }
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
  return { id: man.id, title: man.title, count: man.count, files, dest };
}

// ---------------------------------------------------------------- download (base URL or Google Drive file id), resumable
export function sourceFor(meta) {
  const c = config();
  const drive = (c.drive || {})[meta.id] || meta.driveId;
  if (drive) return { url: `https://drive.usercontent.google.com/download?id=${encodeURIComponent(drive)}&export=download&confirm=t`, kind: 'drive' };
  const base = process.env.CONNECT_AI_RAG_BASE_URL || c.baseUrl;
  if (base) return { url: `${base.replace(/\/+$/, '')}/${encodeURIComponent(meta.file)}`, kind: 'url' };
  return null;
}

export async function download(meta, { log = console.log } = {}) {
  const src = sourceFor(meta);
  if (!src) throw Object.assign(new Error('받을 주소가 없어요'), { code: 'NOSOURCE' });
  const dlDir = path.join(LIB, '.downloads'); fs.mkdirSync(dlDir, { recursive: true });
  const final = path.join(dlDir, meta.file); const part = final + '.part';
  if (fs.existsSync(final) && fs.statSync(final).size === meta.bytes) return final;
  for (let attempt = 1; attempt <= 5; attempt++) {
    const have = fs.existsSync(part) ? fs.statSync(part).size : 0;
    let res;
    try { res = await fetch(src.url, { headers: have ? { Range: `bytes=${have}-` } : {}, redirect: 'follow' }); }
    catch (e) { log(`  연결 실패 (${e.cause?.code || e.message}), 다시 ${attempt}/5`); await new Promise((r) => setTimeout(r, 1500 * attempt)); continue; }
    if (/text\/html/.test(res.headers.get('content-type') || '')) {
      throw Object.assign(new Error('드라이브가 파일 대신 안내 페이지를 줬어요 (하루 받기 한도이거나 권한). 브라우저로 받은 뒤 add-pack 을 쓰거나, 드라이브에서 「내 드라이브에 사본 만들기」 후 그 사본을 받아 주세요.'), { code: 'HTML' });
    }
    if (!(res.status === 200 || res.status === 206)) throw new Error(`HTTP ${res.status} ${src.url}`);
    const append = res.status === 206 && have > 0;
    const out = fs.createWriteStream(part, { flags: append ? 'a' : 'w' });
    let got = append ? have : 0; let last = 0;
    try {
      for await (const chunk of res.body) {
        if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
        got += chunk.length;
        if (process.stdout.isTTY && Date.now() - last > 500) { process.stdout.write(`\r  받는 중 ${meta.file}  ${human(got)} / ${human(meta.bytes)}   `); last = Date.now(); }
      }
      await new Promise((r) => out.end(r));
    } catch (e) {
      await new Promise((r) => out.end(r));
      log(`\n  끊김 (${e.message}). 이어 받기 ${attempt}/5`); continue;
    }
    if (process.stdout.isTTY) process.stdout.write('\n');
    if (fs.statSync(part).size >= meta.bytes) { fs.renameSync(part, final); return final; }
    log(`  아직 ${human(fs.statSync(part).size)} / ${human(meta.bytes)}, 이어 받기 ${attempt}/5`);
  }
  throw new Error('다섯 번 이어 받아도 끝나지 않았어요. 같은 명령을 다시 쓰면 받은 곳부터 이어 받아요.');
}

// ---------------------------------------------------------------- use: copy the real files of one item into a project
export function useItem(doc, project) {
  const man = readJSON(path.join(doc.packDir, 'manifest.json'));
  const it = man.items.find((x) => x.id === doc.id);
  if (!it) throw new Error(`${doc.id} 가 ${doc.pack} manifest 에 없어요`);
  const sid = safeId(doc.id);
  const into = path.join(path.resolve(project), 'assets', sid);
  for (const f of it.files) {
    const rel = f.path.replace(/^files\/[^/]+\//, '');
    const t = path.join(into, rel);
    fs.mkdirSync(path.dirname(t), { recursive: true });
    fs.copyFileSync(path.join(doc.packDir, f.path), t);
  }
  const main = path.join(into, it.main.replace(/^files\/[^/]+\//, ''));
  // credits travel with the project: from.json keeps one entry per item used, CREDITS.md one line each
  const fj = path.join(path.resolve(project), 'from.json');
  let from = readJSON(fj, null);
  const entry = { id: doc.id, title: doc.title, pack: doc.pack, license: it.license, credit: it.credit, url: it.url, file: path.relative(path.resolve(project), main), usedAt: new Date().toISOString() };
  if (!from) from = { assets: [] };
  if (!Array.isArray(from.assets)) from.assets = [];
  from.assets = from.assets.filter((a) => a.id !== doc.id).concat([entry]);
  fs.writeFileSync(fj, JSON.stringify(from, null, 2) + '\n');
  const cm = path.join(path.resolve(project), 'CREDITS.md');
  const line = `- ${doc.title} · ${it.credit || '-'} · ${it.license}${it.url ? ` · ${it.url}` : ''}`;
  const prev = fs.existsSync(cm) ? fs.readFileSync(cm, 'utf8') : '# Credits\n\n';
  if (!prev.includes(line)) fs.writeFileSync(cm, prev + line + '\n');
  return { into, main, files: it.files.length, entry };
}

export { DATA as LIB_DATA };
