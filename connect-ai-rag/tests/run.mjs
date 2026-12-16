// node tests/run.mjs : offline checks (no model needed)
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { loadIndex, fuse, tokens } from '../lib/search.mjs';
const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const { docs } = loadIndex();
t('index has every lesson 1-9', () => { for (const l of [1, 2, 3, 5, 6, 7, 8, 9]) assert(docs.some((d) => d.lesson === l), `lesson ${l}`); });
t('ids unique', () => assert.equal(new Set(docs.map((d) => d.id)).size, docs.length));
t('9강 has the Chase AI steps 0-9 with credit', () => { for (let n = 0; n <= 9; n++) { const d = docs.find((x) => x.id === `L9:v3/step-${n}`); assert(d && /Chase AI/.test(d.credit), `step ${n}`); } });
t('no 2강 stills and no X screenshots ship as thumbs (face gate)', () => assert(!docs.some((d) => d.thumb && (d.thumb.startsWith('L2_') || d.thumb.startsWith('L8_community_')))));
const catF = path.join(kit, 'data/catalog.json');
if (fs.existsSync(catF)) {
  const cat = JSON.parse(fs.readFileSync(catF, 'utf8')).items; const packs = JSON.parse(fs.readFileSync(path.join(kit, 'data/packs.json'), 'utf8'));
  t('catalog: every pack item names a pack in packs.json', () => { const ids = new Set(packs.map((p) => p.id)); for (const c of cat) if (c.pack) assert(ids.has(c.pack), c.id); });
  t('catalog is searchable before any pull', () => { const h = fuse('나무 바닥 재질', null, { k: 5, filters: { type: 'library' } }); assert(h.length && h.every((x) => x.doc.type === 'library')); });
  t('map.js lists every core + library item', () => { const m = fs.readFileSync(path.join(kit, 'data/map.js'), 'utf8'); const j = JSON.parse(m.slice(m.indexOf('=') + 1, m.lastIndexOf(';'))); assert.equal(j.items.length, loadIndex().base + cat.length); });
}
t('every core thumb file exists', () => { for (const d of docs) if (d.thumb && d.type !== 'library') assert(fs.existsSync(path.join(kit, 'data/thumbs', d.thumb)), d.thumb); });
t('vectors match index', () => { const m = JSON.parse(fs.readFileSync(path.join(kit, 'data/vectors.json'))); assert.equal(m.count, loadIndex().base); assert.equal(fs.statSync(path.join(kit, 'data/vectors.i8')).size, m.count * m.dim); });
t('korean tokens make pairs', () => assert.deepEqual(tokens('카드뉴스'), ['카드', '드뉴', '뉴스']));
const top5 = (q) => fuse(q, null, { k: 5 }).map((h) => h.doc.id);
t('word search: bakery carousel', () => assert(top5('빵집 할인 카드뉴스').includes('L8:recipe/card/shop-promo')));
t('word search: espresso teardown', () => assert(top5('에스프레소 머신 분해').includes('L9:example/coffee')));
t('word search: english', () => assert(top5('gold fractal title background').includes('L7:example/03-gold-fractal')));
t('filters', () => { const h = fuse('로고', null, { k: 20, filters: { lesson: [7], type: 'example' } }); assert(h.length && h.every((x) => x.doc.lesson === 7 && x.doc.type === 'example')); });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rag-test-'));
const env = { ...process.env, HOME: tmp, CLAUDE_CONFIG_DIR: path.join(tmp, '.claude') };
t('adapt 9강 parts example (no tools needed)', () => {
  const r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'adapt', 'L9:example/lamp', path.join(tmp, 'my-lamp'), '--say', 'my desk lamp'], { env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  for (const f of ['parts.json', 'shot.json', 'ADAPT.md', 'from.json', 'from_preview.jpg']) assert(fs.existsSync(path.join(tmp, 'my-lamp', f)), f);
});
t('adapt a practice writes PROMPT.md', () => {
  const r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'adapt', 'L8:practice/1', path.join(tmp, 'p1')], { env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); assert(fs.readFileSync(path.join(tmp, 'p1/PROMPT.md'), 'utf8').includes('milestone'));
});
t('add my own folder, then find it', () => {
  const e2 = { ...env, CONNECT_AI_RAG_MINE: path.join(tmp, 'mine.json') };
  let r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'add', path.join(tmp, 'my-lamp'), '--title', 'Walnut desk lamp', '--say', 'my walnut desk lamp, exploded'], { env: e2, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'find', 'walnut lamp', '--words', '--json'], { env: e2, encoding: 'utf8' });
  assert.equal(JSON.parse(r.stdout).hits[0].id, 'L10:mine/walnut-desk-lamp');
});
t('add-pack (folder) -> find --lib -> use copies the file with credit', () => {
  const pk = path.join(tmp, 'packsrc', 'test-pack');
  fs.mkdirSync(path.join(pk, 'files', 'lib_test_teapot'), { recursive: true });
  fs.writeFileSync(path.join(pk, 'files', 'lib_test_teapot', 'teapot.glb'), 'glTF-test');
  const sha = require('node:crypto').createHash('sha256').update('glTF-test').digest('hex');
  fs.writeFileSync(path.join(pk, 'manifest.json'), JSON.stringify({ id: 'test-pack', title: 'Test pack', count: 1, items: [{ id: 'lib:test:teapot', main: 'files/lib_test_teapot/teapot.glb', files: [{ path: 'files/lib_test_teapot/teapot.glb', size: 9, sha256: sha }], license: 'CC-BY-4.0', credit: 'Ada (test)' }] }));
  fs.writeFileSync(path.join(pk, 'index.json'), JSON.stringify({ pack: 'test-pack', docs: [{ id: 'lib:test:teapot', lesson: 11, lessonKo: '제이 도서관', type: 'library', kind: 'model', kindKo: '3D 모델', title: 'Zanzibar teapot', tags: ['teapot', '주전자'], license: 'CC-BY-4.0', credit: 'Ada (test)', pack: 'test-pack' }] }));
  const e3 = { ...env, CONNECT_AI_RAG_LIBRARY: path.join(tmp, 'lib') };
  let r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'add-pack', path.join(tmp, 'packsrc')], { env: e3, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'find', 'zanzibar 주전자', '--lib', '--words', '--json'], { env: e3, encoding: 'utf8' });
  const h = JSON.parse(r.stdout).hits[0]; assert.equal(h.id, 'lib:test:teapot'); assert.equal(h.pulled, true);
  r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'use', 'lib:test:teapot', path.join(tmp, 'proj')], { env: e3, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert(fs.existsSync(path.join(tmp, 'proj/assets/lib_test_teapot/teapot.glb')));
  assert(fs.readFileSync(path.join(tmp, 'proj/CREDITS.md'), 'utf8').includes('Ada (test)'));
  assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'proj/from.json'), 'utf8')).assets[0].license, 'CC-BY-4.0');
});
t('add-pack refuses a file that does not match its sha256', () => {
  fs.writeFileSync(path.join(tmp, 'packsrc', 'test-pack', 'files', 'lib_test_teapot', 'teapot.glb'), 'tampered!');
  const r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'add-pack', path.join(tmp, 'packsrc')], { env: { ...env, CONNECT_AI_RAG_LIBRARY: path.join(tmp, 'lib2') }, encoding: 'utf8' });
  assert.notEqual(r.status, 0);
});
t('add my models: one item per file (model, HDRI, texture folder), then find --type mine', () => {
  const src = path.join(tmp, 'my-models'); fs.mkdirSync(path.join(src, 'textures'), { recursive: true }); fs.mkdirSync(path.join(src, 'car'), { recursive: true });
  fs.writeFileSync(path.join(src, 'Red_Sports-Car.glb'), 'glTF-fake'); fs.writeFileSync(path.join(src, 'studio_sunset.hdr'), '#?RADIANCE fake');
  fs.writeFileSync(path.join(src, 'car', 'old_truck.gltf'), '{}'); fs.writeFileSync(path.join(src, 'car', 'old_truck_basecolor.png'), 'png');
  fs.writeFileSync(path.join(src, 'textures', 'oak_floor.png'), 'png');
  const e4 = { ...env, CONNECT_AI_RAG_MINE: path.join(tmp, 'mine4.json'), CONNECT_AI_RAG_MINE_DIR: path.join(tmp, 'mine4') };
  let r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'add', src, '--no-thumbs'], { env: e4, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const m = JSON.parse(fs.readFileSync(path.join(tmp, 'mine4.json'), 'utf8')).docs;
  const by = Object.fromEntries(m.map((d) => [d.title, d]));
  assert.deepEqual(Object.keys(by).sort(), ['Red Sports Car', 'oak floor', 'old truck', 'studio sunset']); // the png next to the truck is its texture
  assert.equal(by['Red Sports Car'].kind, 'model'); assert.equal(by['studio sunset'].kind, 'hdri'); assert.equal(by['oak floor'].kind, 'material');
  assert.equal(by['Red Sports Car'].file, path.join(src, 'Red_Sports-Car.glb')); // referenced, not copied
  r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'add', src, '--no-thumbs'], { env: e4, encoding: 'utf8' });
  assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'mine4.json'), 'utf8')).docs.length, 4, 'adding again keeps the same items');
  r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'find', 'red sports car', '--type', 'mine', '--words', '--json'], { env: e4, encoding: 'utf8' });
  assert.equal(JSON.parse(r.stdout).hits[0].id, by['Red Sports Car'].id);
  r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'use', by['old truck'].id, path.join(tmp, 'proj4')], { env: e4, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert(fs.readdirSync(path.join(tmp, 'proj4', 'assets')).some((d) => fs.existsSync(path.join(tmp, 'proj4', 'assets', d, 'old_truck_basecolor.png'))), 'gltf comes with its textures');
  r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'add', path.join(src, 'Red_Sports-Car.glb'), '--copy', '--no-thumbs', '--title', 'My red car'], { env: e4, encoding: 'utf8' });
  const c = JSON.parse(fs.readFileSync(path.join(tmp, 'mine4.json'), 'utf8')).docs.find((d) => d.title === 'My red car');
  assert(c && c.file.startsWith(path.join(tmp, 'mine4')) && fs.existsSync(c.file), '--copy puts the file under mine/'); assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'mine4.json'), 'utf8')).docs.length, 4, 'same source file = same item, updated');
});
t('mine on the map: map_state carries 내 자료, the viewer adds a 내 자료 cluster near its kind', () => {
  const e4 = { ...env, CONNECT_AI_RAG_MINE: path.join(tmp, 'mine4.json'), CONNECT_AI_RAG_HOME: path.join(tmp, 'home4') };
  const r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'map', 'red car', '--no-open'], { env: e4, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const stJs = fs.readFileSync(path.join(tmp, 'home4', 'map_state.js'), 'utf8');
  const win = {}; new Function('window', stJs)(win);
  assert(win.RAG_STATE.mine.length === 4 && win.RAG_STATE.mine.some((d) => d.kindKo === '3D 모델'));
  // run the viewer's own addMine block on the real map data
  const html = fs.readFileSync(path.join(kit, 'viewer/map.html'), 'utf8');
  const block = html.slice(html.indexOf('(function addMine(){'), html.indexOf('var C=M.clusters||[]'));
  const mj = fs.readFileSync(path.join(kit, 'data/map.js'), 'utf8'); const M = JSON.parse(mj.slice(mj.indexOf('=') + 1, mj.lastIndexOf(';')));
  const n0 = M.items.length; const nc0 = M.clusters.length;
  new Function('window', 'M', block)({ RAG_STATE: win.RAG_STATE }, M);
  assert.equal(M.items.length, n0 + win.RAG_STATE.mine.length);
  const mc = M.clusters.slice(nc0); assert(mc.length >= 3 && mc.every((c) => c.group === 'mine' && c.label.startsWith('내 자료')));
  const car = M.items.find((it) => it[5] === 'My red car'); assert(car && car[14] === 1 && /use .* --open/.test(car[9]));
  // placed near the library 3D models, not at the origin
  const lib = M.items.slice(0, n0).filter((it) => it[10] && it[6] === '3D 모델'); const cx = lib.reduce((a, it) => a + it[0], 0) / lib.length, cy = lib.reduce((a, it) => a + it[1], 0) / lib.length, cz = lib.reduce((a, it) => a + it[2], 0) / lib.length;
  assert(Math.hypot(car[0] - cx, car[1] - cy, car[2] - cz) < 0.35, 'near the 3D model cluster');
});
t('install-skill into a fresh HOME, then remove', () => {
  fs.mkdirSync(path.join(tmp, '.claude'), { recursive: true });
  let r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'install-skill'], { env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const sk = fs.readFileSync(path.join(tmp, '.claude/skills/connect-ai-rag/SKILL.md'), 'utf8');
  assert(!sk.includes('<kit>') && sk.includes(path.join(tmp, '.connect-ai')));
  assert(fs.existsSync(path.join(tmp, '.connect-ai/connect-ai-rag')));
  r = spawnSync(process.execPath, [path.join(kit, 'bin/cli.mjs'), 'remove-skill'], { env, encoding: 'utf8' });
  assert(!fs.existsSync(path.join(tmp, '.claude/skills/connect-ai-rag')));
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${n} passed`);
