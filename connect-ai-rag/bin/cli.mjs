#!/usr/bin/env node
// connect-ai-rag: one search over everything the 비주얼 바이브코딩 course collected (lessons 1-9) and Jay's library,
// and a start folder from the hit you pick, ready for that lesson's tool. Local only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { KIT, DATA, MINE, loadIndex, loadMine, fuse, why } from '../lib/search.mjs';
import { TOOLS, findTool, toolLine } from '../lib/tools.mjs';
import { install, remove, plan, VERSION, NAME } from '../lib/install.mjs';
import { LIB, HOME_RAG, ASK_MB, packsMeta, pulled, addPack, download, useItem, libThumb, setConfig, config, human, safeId } from '../lib/library.mjs';

const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'help';
const args = argv.slice(cmd === 'help' && !argv[0] ? 0 : 1);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d = null) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const OPTS_WITH_VALUE = new Set(['--lesson', '--type', '--k', '--say', '--agent', '--out', '--tool', '--title', '--tags', '--kind', '--pack', '--base', '--drive', '--license', '--credit']);
const pos = args.filter((a, i) => !a.startsWith('--') && !OPTS_WITH_VALUE.has(args[i - 1]));

const GOLD = process.stdout.isTTY ? '\x1b[38;2;214;137;42m' : '';
const DIM = process.stdout.isTTY ? '\x1b[2m' : '';
const RST = process.stdout.isTTY ? '\x1b[0m' : '';
const banner = () => console.log(`\n${GOLD}CONNECT AI LAB · AI BUSINESS · RAG 검색 AI 에이전트${RST}  ${DIM}connect-ai-rag ${VERSION} · 비주얼 바이브코딩 10강${RST}\n`);

function openFile(p) {
  const c = process.platform === 'darwin' ? ['open', [p]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', p]] : ['xdg-open', [p]];
  spawnSync(c[0], c[1], { stdio: 'ignore' });
}

const thumbPath = (d) => (d.type === 'library' ? libThumb(d) : d.preview ? d.preview : d.thumb ? path.join(DATA, 'thumbs', d.thumb) : null);
const typeKo = { library: '제이 도서관', mine: '내 작업', catalog: '카탈로그', example: '예제', community: '커뮤니티', recipe: '레시피', block: '블록', practice: '실습', prompt: '교재 프롬프트', assignment: '숙제', memo: '참고 메모' };

function startLine(d) {
  if (d.type === 'library') {
    if (!d.pack) return { line: d.note || d.url || '', tl: null };
    if (d.pulled) return { line: `npx connect-ai-rag use ${d.id} <프로젝트 폴더>`, tl: null };
    const m = packsMeta().find((p) => p.id === d.pack);
    return { line: `npx connect-ai-rag pull ${d.pack}${m ? `   (${human(m.bytes)}, 그다음 use ${d.id} <프로젝트 폴더>)` : ''}`, tl: null };
  }
  const tl = TOOLS[d.tool] ? toolLine(d.tool) : null;
  let line = d.use || '';
  if (tl?.installed && tl.run) line = line.replace(/npx (github:wonseokjung\/)?connect-ai-[a-z-]+(@[0-9.]+)?/g, tl.run).replace(/node <kit>\/bin\/cli\.mjs/g, tl.run);
  else if (tl?.run) line = line.replace(/node <kit>\/bin\/cli\.mjs/g, tl.run);
  return { line, tl };
}

async function search(q) {
  const filters = { lesson: opt('lesson') ? opt('lesson').split(',').map(Number) : null, type: flag('lib') ? 'library' : opt('type'), tool: opt('tool'), kind: opt('kind'), pack: opt('pack'), pulled: flag('pulled') };
  let dense = null; let mode = 'words';
  if (!flag('words')) {
    try {
      const E = await import('../lib/embed.mjs');
      dense = await E.denseScores(q, { quiet: flag('json') });
      if (dense) mode = 'words + meaning';
    } catch { dense = null; }
  }
  const hits = fuse(q, dense, { k: Number(opt('k', 8)), filters });
  return { hits, mode };
}

function printHit(n, h, q) {
  const d = h.doc;
  const { line, tl } = startLine(d);
  const tag = d.type === 'library' ? `제이 도서관 · ${d.kindKo || d.kind || ''}` : `${d.lessonKo.split(' ')[0]} · ${typeKo[d.type] || d.type}`;
  console.log(`${GOLD}${String(n).padStart(2)}${RST}  [${tag}]  ${d.titleKo || d.title}   ${DIM}${d.id}${RST}`);
  if (d.type === 'library' && d.pack) console.log(`    묶음: ${d.pack} ${d.pulled ? '(받음)' : `(아직 안 받음)`}`);
  const say = d.sayKo || d.say;
  if (say) console.log(`    말하기: ${say.replace(/\s+/g, ' ').slice(0, 160)}`);
  else if (d.aboutKo || d.about) console.log(`    무엇: ${(d.aboutKo || d.about).replace(/\s+/g, ' ').slice(0, 160)}`);
  const tp = d.thumb ? thumbPath(d) : null;
  if (tp) console.log(`    미리보기: ${tp}`);
  if (line) console.log(`    시작: ${line}`);
  if (tl && !tl.installed && tl.install) console.log(`    ${DIM}도구 없음 → 설치: ${tl.install}${RST}`);
  if (d.credit || d.url) console.log(`    ${DIM}출처: ${[d.credit, d.url, d.license].filter(Boolean).join(' · ').slice(0, 160)}${RST}`);
  const w = why(q, d);
  if (w.length) console.log(`    ${DIM}맞은 말: ${w.join(', ')}${RST}`);
}

function hitsPage(q, hits, out) {
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cards = hits.map((h, i) => {
    const d = h.doc; const t = thumbPath(d);
    return `<div class="c">${t ? `<img src="file://${esc(t)}">` : '<div class="n">no preview</div>'}<b>${i + 1}. ${esc(d.titleKo || d.title)}</b><small>${esc(d.lessonKo)} · ${esc(typeKo[d.type] || d.type)} · ${esc(d.id)}</small><p>${esc((d.sayKo || d.say || d.aboutKo || d.about || '').slice(0, 220))}</p><code>${esc(startLine(d).line)}</code></div>`;
  }).join('\n');
  fs.writeFileSync(out, `<!doctype html><meta charset="utf-8"><title>${esc(q)}</title><style>body{background:#0b0b0b;color:#eee;font:14px/1.5 -apple-system,Pretendard,sans-serif;margin:32px}h1{font-weight:300;color:#D6892A}h1 small{color:#888;font-size:14px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:18px}.c{background:#151515;border:1px solid #2a2a2a;border-radius:10px;padding:12px}.c img{width:100%;border-radius:6px}.n{height:160px;display:grid;place-items:center;color:#555;border:1px dashed #333;border-radius:6px}small{display:block;color:#D6892A;margin:4px 0}p{color:#bbb;margin:6px 0}code{display:block;color:#9ad;font-size:12px;white-space:pre-wrap}</style><h1>${esc(q)} <small>CONNECT AI LAB · RAG 검색 AI 에이전트</small></h1><div class="g">${cards}</div>`);
  return out;
}

// ---------------------------------------------------------------- adapt
function writeJSON(f, o) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n'); }
function run(how, extra, cwd) {
  const parts = how.match(/"[^"]+"|\S+/g).map((s) => s.replace(/^"|"$/g, ''));
  const r = spawnSync(parts[0], [...parts.slice(1), ...extra], { cwd, encoding: 'utf8' });
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') };
}

function adapt(id, folder, mySay) {
  const { docs } = loadIndex();
  const d = docs.find((x) => x.id === id);
  if (!d) { console.error(`  없는 id: ${id}  (find 로 먼저 찾기)`); process.exit(1); }
  const dir = path.resolve(folder);
  fs.mkdirSync(dir, { recursive: true });
  const t = findTool(d.tool);
  const next = []; const made = []; let ran = null;
  const kindOf = d.ref?.kind || '';
  const name = path.basename(dir);
  const parent = path.dirname(dir);

  if (d.lesson === 5 && d.type === 'catalog') {
    if (t) { ran = run(t.how, ['use', kindOf, dir], parent); }
    if (!t || !ran.ok) { writeJSON(path.join(dir, 'spec.json'), d.starter); made.push('spec.json'); }
    next.push(`${toolLine(d.tool).run} make ${dir}`);
  } else if (d.lesson === 5 && d.type === 'example') {
    const ex = d.ref.path.split('/')[1].replace(/^\d\d-/, '');
    if (t) ran = run(t.how, ['example', ex, '--copy', dir], parent);
    next.push(t ? `${t.how} make ${dir}  (또는 index.html 을 브라우저로)` : `${TOOLS[d.tool].npx} example ${ex} --copy ${dir}`);
  } else if (d.lesson === 7 && d.type === 'catalog') {
    if (t) ran = run(t.how, ['new', dir, '--from', kindOf], parent);
    if (!t || !ran.ok) { writeJSON(path.join(dir, 'shot.json'), { render: {}, steps: [d.starter] }); made.push('shot.json'); }
    next.push(`${toolLine(d.tool).run} validate ${dir}/shot.json`, `${toolLine(d.tool).run} render ${dir} --draft`);
  } else if (d.lesson === 7 && d.type === 'example') {
    const ex = d.ref.path.split('/')[1];
    if (t) ran = run(t.how, ['example', ex, '--copy', dir], parent);
    next.push(`${toolLine(d.tool).run} render ${dir} --draft`);
  } else if (d.lesson === 8 && d.type === 'recipe') {
    if (t) ran = run(t.how, ['make', kindOf, dir], parent);
    next.push(`data.js 의 글자, 색, 숫자를 내 것으로`, `${toolLine(d.tool).run} shot ${dir}`, `${toolLine(d.tool).run} check ${dir}`);
  } else if ((d.lesson === 2 || d.lesson === 3 || d.lesson === 8) && d.starter) {
    if (d.lesson === 3) {
      if (t) ran = run(t.how, ['new', dir], parent);
      const sb = path.join(dir, 'storyboard.json');
      let story = { style: 'connect', bg: 'remotion/bg-noise-contour', sound: false, beats: [] };
      try { story = JSON.parse(fs.readFileSync(sb, 'utf8')); } catch {}
      story.beats = [{ id: 'b1', say: mySay || d.starter.text || d.title, ...d.starter }];
      writeJSON(sb, story); made.push('storyboard.json');
      if (!fs.existsSync(path.join(dir, 'script.md'))) fs.writeFileSync(path.join(dir, 'script.md'), (mySay || d.title) + '\n');
      next.push(`${toolLine(d.tool).run} check ${dir}`, `${toolLine(d.tool).run} run ${dir}`);
    } else if (d.lesson === 2) {
      writeJSON(path.join(dir, 'plan.snippet.json'), [{ ...d.starter, at: 1.0 }]); made.push('plan.snippet.json');
      next.push(`내 영상 하나를 ${dir}/input/ 에 두고: ${toolLine(d.tool).run} plan <project>`, `plan.json 에 plan.snippet.json 의 줄을 넣고: ${toolLine(d.tool).run} run <project>`);
    } else {
      writeJSON(path.join(dir, 'scene.snippet.json'), d.starter); made.push('scene.snippet.json');
      next.push(`story.json 의 scenes 에 scene.snippet.json 넣기`, `${toolLine(d.tool).run} build <project>`, `${toolLine(d.tool).run} record <project>`);
    }
  } else if (d.lesson === 9 && d.starterFile) {
    fs.copyFileSync(path.join(DATA, d.starterFile), path.join(dir, 'parts.json')); made.push('parts.json');
    const shot = path.join(DATA, d.starterFile.replace('.parts.json', '.shot.json'));
    if (fs.existsSync(shot)) { fs.copyFileSync(shot, path.join(dir, 'shot.json')); made.push('shot.json'); }
    const pk = t ? t.how : 'python3 <9강킷>/kit/tools/partskit.py';
    next.push(`${pk} check ${dir}`, `${pk} build ${dir}`, `${pk} stills ${dir} --draft`, `${pk} web ${dir} "<제목>" "<한 줄>"`);
  } else {
    const p = [d.sayKo, d.say].filter(Boolean).join('\n\n');
    fs.writeFileSync(path.join(dir, 'PROMPT.md'), `# ${d.titleKo || d.title}\n\n${p || d.about || ''}\n`); made.push('PROMPT.md');
    if (d.type === 'community') next.push(d.use || '출처를 열어 보고 우리 도구로 다시 만들기 (크레딧 유지)');
    else next.push('PROMPT.md 의 문장을 내 것으로 바꿔서 에이전트에게 붙여 넣기');
  }

  if (thumbPath(d) && fs.existsSync(thumbPath(d))) { fs.copyFileSync(thumbPath(d), path.join(dir, 'from_preview' + path.extname(thumbPath(d)))); made.push('from_preview' + path.extname(thumbPath(d))); }
  writeJSON(path.join(dir, 'from.json'), { id: d.id, title: d.title, lesson: d.lessonKo, tool: d.tool, type: d.type, credit: d.credit, url: d.url, license: d.license, mySay: mySay || null, adaptedAt: new Date().toISOString() });
  made.push('from.json');
  const md = [`# 시작점: ${d.titleKo || d.title}`, '', `- 찾은 것: ${d.id} (${d.lessonKo}, ${typeKo[d.type] || d.type})`,
    d.say || d.sayKo ? `- 원래 문장: ${(d.sayKo || d.say).replace(/\s+/g, ' ').slice(0, 300)}` : null,
    mySay ? `- 내 문장: ${mySay}` : null,
    d.fields ? `- 바꿀 수 있는 칸: ${d.fields.slice(0, 600)}` : null,
    d.credit || d.url ? `- 출처: ${[d.credit, d.url, d.license].filter(Boolean).join(' · ')}` : null,
    '', '## 다음', ...next.map((x, i) => `${i + 1}. \`${x}\``),
    t ? '' : `\n도구가 이 컴퓨터에 없어요. 설치: \`${TOOLS[d.tool]?.install || '-'}\``].filter((x) => x !== null).join('\n');
  fs.writeFileSync(path.join(dir, 'ADAPT.md'), md + '\n'); made.push('ADAPT.md');
  return { d, dir, made, next, ran, tool: t };
}

// ---------------------------------------------------------------- commands
const HELP = `  npx connect-ai-rag install-skill            내 AI 에이전트(Claude Code, Codex, Cursor, Gemini CLI, Antigravity)에게 이 검색을 가르치기
  npx connect-ai-rag find "<찾는 말>"          1~9강 + 제이 도서관에서 찾기 (--lesson 5,7  --type example,recipe  --lib  --kind model,material,hdri  --pulled  --k 8  --words  --json  --page)
  npx connect-ai-rag show <id>                 한 항목 전부 (미리보기 파일, 시작 명령, 바꿀 칸, 출처)
  npx connect-ai-rag adapt <id> <폴더> [--say "<내 문장>"]   그 항목에서 시작하는 폴더 만들기 (그 강의 도구가 있으면 도구로)
  npx connect-ai-rag open ["<찾는 말>"]         미리보기 그림으로 고르는 화면
  npx connect-ai-rag add <파일|폴더> [--copy]     내 모델 · HDRI · 텍스처를 검색과 지도에 더하기 (파일마다 하나, 미리보기 자동) · 프로젝트 폴더 하나로: --one --title "<이름>"
  npx connect-ai-rag mine [rm <id>]            내가 더한 것 보기, 빼기
  npx connect-ai-rag meaning on|status|off     뜻 검색 켜기 (모델 ~290 MB 한 번 받기, 그다음 오프라인)
  npx connect-ai-rag doctor                    이 컴퓨터에 있는 강의 도구, 뜻 검색 상태
  npx connect-ai-rag stats                     강의별, 종류별 개수
  npx connect-ai-rag map ["<찾는 말>"]          전부를 3D 별자리 지도로 보기 (강의 + 제이 도서관)
  npx connect-ai-rag packs                     제이 도서관 묶음 목록 (크기, 개수, 라이선스, 받았는지)
  npx connect-ai-rag pull all --yes            제이 도서관 전부 받기 (약 63 GB, sha256 확인, 끊기면 이어 받기) · 하나만: pull <묶음>
  npx connect-ai-rag add-pack <zip|폴더> [...]   드라이브에서 받은 zip 더하기 (폴더를 주면 안의 묶음 zip 전부)
  npx connect-ai-rag use <id> <프로젝트 폴더> [--open]   도서관 파일을 내 프로젝트로 복사 + 출처(from.json, CREDITS.md), --open 은 폴더 열기
  npx connect-ai-rag remove-skill              이 도구가 깐 것만 지우기`;

async function main() {
  if (cmd === 'help' || flag('help')) { banner(); console.log(HELP + '\n'); return; }

  if (cmd === 'install-skill' || cmd === 'install') {
    banner();
    const only = opt('agent') ? opt('agent').split(',') : null;
    const r = install({ only });
    console.log(`  킷: ${r.runtime}`);
    if (!r.done.length) console.log('  AI 에이전트를 못 찾았어요. --agent claude 처럼 골라 주세요.');
    for (const t of r.done) console.log(`  ${t.skipped ? '건너뜀' : '설치'}: ${t.labels.join(', ')} → ${t.dest}${t.skipped ? ` (${t.skipped})` : ''}`);
    console.log(`\n  에이전트에게: "10강 RAG 로 [만들고 싶은 것] 같은 예제 찾아서 내 것으로 바꿔 줘"`);
    console.log(`  터미널에서: npx connect-ai-rag find "금색 로고 오프닝"\n`);
    return;
  }
  if (cmd === 'remove-skill') { banner(); for (const p of remove()) console.log(`  지움: ${p}`); return; }

  if (cmd === 'stats') {
    const { docs, lessons } = loadIndex();
    const c = {}; const t = {};
    for (const d of docs) { c[d.lesson] = (c[d.lesson] || 0) + 1; t[d.type] = (t[d.type] || 0) + 1; }
    banner();
    for (const [k, v] of Object.entries(c)) console.log(`  ${lessons[k].padEnd(36)} ${v}`);
    console.log('');
    for (const [k, v] of Object.entries(t)) console.log(`  ${(typeKo[k] || k).padEnd(12)} ${v}`);
    const lib = docs.filter((d) => d.type === 'library');
    const kinds = {}; for (const d of lib) kinds[d.kindKo || d.kind] = (kinds[d.kindKo || d.kind] || 0) + 1;
    if (lib.length) console.log(`\n  제이 도서관 ${lib.length} (받은 것 ${lib.filter((d) => d.pulled).length}): ${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
    console.log(`\n  전체 ${docs.length} · 미리보기 ${docs.filter((d) => d.thumb && thumbPath(d)).length}\n`);
    return;
  }

  if (cmd === 'find' || cmd === 'search') {
    const q = pos.join(' ');
    if (!q) { console.error('  find "<찾는 말>"'); process.exit(1); }
    const t0 = Date.now();
    const { hits, mode } = await search(q);
    if (flag('json')) {
      console.log(JSON.stringify({ query: q, mode, hits: hits.map((h) => ({ id: h.doc.id, score: +h.score.toFixed(5), lesson: h.doc.lessonKo, type: h.doc.type, kind: h.doc.kind, pack: h.doc.pack, pulled: h.doc.type === 'library' ? !!h.doc.pulled : undefined, license: h.doc.license, title: h.doc.titleKo || h.doc.title, say: h.doc.sayKo || h.doc.say || null, preview: thumbPath(h.doc), start: startLine(h.doc).line, credit: h.doc.credit || null, url: h.doc.url || null, why: why(q, h.doc) })) }, null, 2));
      return;
    }
    banner();
    console.log(`  "${q}"  ${DIM}(${mode}, ${Date.now() - t0} ms, ${loadIndex().docs.length}개 중)${RST}\n`);
    hits.forEach((h, i) => { printHit(i + 1, h, q); console.log(''); });
    if (!hits.length) console.log('  못 찾았어요. 다른 말로, 또는 영어로 한 번 더.');
    if (flag('page')) { const f = hitsPage(q, hits, path.resolve(opt('out', 'rag-hits.html'))); console.log(`  그림으로: ${f}`); openFile(f); }
    console.log(`  ${DIM}고른 다음: npx connect-ai-rag adapt <id> <폴더> --say "<내 문장>"${RST}\n`);
    return;
  }

  if (cmd === 'show') {
    const d = loadIndex().docs.find((x) => x.id === pos[0]);
    if (!d) { console.error(`  없는 id: ${pos[0]}`); process.exit(1); }
    if (flag('json')) { console.log(JSON.stringify({ ...d, preview: thumbPath(d), start: startLine(d).line }, null, 2)); return; }
    banner(); printHit('', { doc: d }, '');
    if (d.fields) console.log(`    바꿀 칸: ${d.fields.slice(0, 700)}`);
    if (d.starter) console.log(`    시작 JSON: ${JSON.stringify(d.starter).slice(0, 700)}`);
    if (d.command) console.log(`    명령(실습 원본): ${d.command}`);
    console.log('');
    return;
  }

  if (cmd === 'adapt' || cmd === 'use') {
    const [id, folder] = pos;
    const ld = loadIndex().docs.find((x) => x.id === id);
    if (ld && ld.type === 'library') return useCmd(ld, folder);
    if (ld && ld.type === 'mine' && ld.file && cmd === 'use') return useMine(ld, folder);
    if (cmd === 'use' && !ld) { console.error(`  없는 id: ${id}  (find 로 먼저 찾기)`); process.exit(1); }
    if (!id || !folder) { console.error('  adapt <id> <폴더> [--say "<내 문장>"]'); process.exit(1); }
    banner();
    const r = adapt(id, folder, opt('say'));
    console.log(`  ${r.d.titleKo || r.d.title} (${r.d.id}) → ${r.dir}`);
    if (r.ran) console.log(`  ${r.d.tool} ${r.ran.ok ? '로 시작 폴더를 만들었어요' : '실행이 실패해서 시작 JSON 만 적었어요'}${r.ran.ok ? '' : `\n${r.ran.out.split('\n').slice(-6).join('\n')}`}`);
    else if (!r.tool && TOOLS[r.d.tool]) console.log(`  ${r.d.tool} 가 이 컴퓨터에 없어요. 설치: ${TOOLS[r.d.tool].install}`);
    console.log(`  만든 파일: ${r.made.join(', ')}`);
    console.log('  다음:'); r.next.forEach((x, i) => console.log(`    ${i + 1}. ${x}`));
    console.log('');
    return;
  }

  if (cmd === 'add') {
    // my own work joins the search. Asset files (models, HDRIs, textures): one item per file. A project folder: one item (--one)
    const src = pos[0] && path.resolve(pos[0]);
    if (!src || !fs.existsSync(src)) { console.error('  add <파일 또는 폴더> [--title "<이름>"] [--copy] [--one] [--files] [--no-thumbs] [--tags a,b]'); process.exit(1); }
    const Mi = await import('../lib/mine.mjs');
    if (!flag('one') && (flag('files') || Mi.hasAssets(src))) return addFiles(src, Mi);
    banner();
    const dir = fs.statSync(src).isDirectory() ? src : path.dirname(src);
    const files = [];
    const walk = (d, depth = 0) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.') || ['node_modules', 'frames', 'vendor', 'mp'].includes(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory() && depth < 3) walk(p, depth + 1); else if (e.isFile()) files.push(p); } };
    fs.statSync(src).isDirectory() ? walk(src) : files.push(src);
    let from = null; try { from = JSON.parse(fs.readFileSync(path.join(dir, 'from.json'), 'utf8')); } catch {}
    const pics = files.filter((f) => /\.(jpe?g|png|webp)$/i.test(f) && !/from_preview/.test(f));
    const vids = files.filter((f) => /\.(mp4|mov)$/i.test(f));
    const thumbs = path.join(path.dirname(MINE), 'mine_thumbs'); fs.mkdirSync(thumbs, { recursive: true });
    const slug = (opt('title') || path.basename(dir)).toLowerCase().replace(/[^a-z0-9가-힣]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';
    let preview = pics.find((f) => /sheet|hero|card|poster|still/i.test(f)) || pics[0] || null;
    if (!preview && vids[0]) { const t = path.join(thumbs, `${slug}.jpg`); const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', '1', '-i', vids[0], '-frames:v', '1', '-vf', 'scale=400:-2', t]); if (r.status === 0) preview = t; }
    const doc = { id: `L10:mine/${slug}`, lesson: 10, lessonKo: '10강 내 작업', lessonEn: 'My own work', type: 'mine', tool: from?.tool || 'mine',
      title: opt('title') || path.basename(dir), say: opt('say') || from?.mySay || null, tags: opt('tags') ? opt('tags').split(',') : [],
      about: [from ? `started from ${from.id} (${from.title})` : null, `files: ${files.map((f) => path.relative(dir, f)).slice(0, 30).join(', ')}`].filter(Boolean).join('. '),
      credit: from?.credit || null, url: from?.url || null, license: from?.license || null, path: dir, preview, use: `내 폴더: ${dir}`, addedAt: new Date().toISOString() };
    for (const k of Object.keys(doc)) if (doc[k] == null) delete doc[k];
    try { const E = await import('../lib/embed.mjs'); await E.loadEngine(); const v = E.loadVectors(); if (v) [doc.vec] = await E.embed([E.docText(doc)], 'passage', { model: v.meta.model, quiet: true }); } catch {}
    const mine = loadMine(); mine.docs = (mine.docs || []).filter((x) => x.id !== doc.id).concat([doc]);
    fs.mkdirSync(path.dirname(MINE), { recursive: true }); fs.writeFileSync(MINE, JSON.stringify(mine));
    console.log(`  더했어요: ${doc.id}  (${doc.title})${doc.vec ? ' · 뜻 검색 포함' : ''}`);
    if (preview) console.log(`  미리보기: ${preview}`);
    console.log(`  내 작업 ${mine.docs.length}개 · ${MINE}\n  찾기: npx connect-ai-rag find "<말>" --type mine\n`);
    return;
  }

  if (cmd === 'mine') {
    const mine = loadMine();
    if (pos[0] === 'rm' && pos[1]) { mine.docs = (mine.docs || []).filter((x) => x.id !== pos[1]); fs.writeFileSync(MINE, JSON.stringify(mine)); console.log(`  뺐어요: ${pos[1]}`); return; }
    banner(); for (const d of mine.docs || []) console.log(`  ${d.id}  ${d.title}  ${DIM}${d.path}${RST}`);
    if (!(mine.docs || []).length) console.log('  아직 없어요. 만든 폴더를 더하기: npx connect-ai-rag add <폴더> --title "<이름>"');
    console.log('');
    return;
  }

  if (cmd === 'open') {
    const f = path.join(KIT, 'viewer', 'index.html');
    const q = pos.join(' ');
    const url = q ? `${f}#${encodeURIComponent(q)}` : f;
    console.log(`  ${url}`);
    if (process.platform === 'darwin' && q) spawnSync('open', ['-u', `file://${f}#${encodeURIComponent(q)}`], { stdio: 'ignore' });
    else openFile(f);
    return;
  }

  if (cmd === 'meaning') {
    const E = await import('../lib/embed.mjs');
    const sub = pos[0] || 'status';
    if (sub === 'on') {
      banner();
      fs.mkdirSync(E.ENGINE, { recursive: true });
      const pj = path.join(E.ENGINE, 'package.json');
      if (!fs.existsSync(pj)) fs.writeFileSync(pj, JSON.stringify({ name: 'connect-ai-rag-engine', private: true, type: 'module' }));
      console.log(`  뜻 검색 엔진 설치: ${E.ENGINE_PKG} → ${E.ENGINE} (한 번만, 몇 분)`);
      const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
      const r = spawnSync(npm, ['i', E.ENGINE_PKG, '--no-audit', '--no-fund', '--loglevel', 'error'], { cwd: E.ENGINE, stdio: 'inherit', shell: process.platform === 'win32' });
      if (r.status !== 0) { console.log('  설치 실패. 단어 검색은 그대로 돼요.'); process.exit(1); }
      const s = await E.denseScores('금색 로고', {});
      console.log(s ? '  뜻 검색 켜짐. 이제 find 가 단어 + 뜻으로 찾아요.\n' : '  엔진은 깔렸는데 벡터 파일이 없어요.\n');
      return;
    }
    if (sub === 'off') { fs.rmSync(E.ENGINE, { recursive: true, force: true }); console.log('  뜻 검색 엔진을 지웠어요 (모델 파일은 ' + E.CACHE + ' 에 남아요).'); return; }
    let engine = false; try { await E.loadEngine(); engine = true; } catch {}
    const v = E.loadVectors();
    console.log(`  엔진: ${engine ? '있음' : '없음 (npx connect-ai-rag meaning on)'} · 벡터: ${v ? `${v.meta.count} x ${v.meta.dim} ${v.meta.model}` : '없음'} · 모델 폴더: ${E.CACHE}`);
    return;
  }

  if (cmd === 'doctor') {
    banner();
    console.log(`  node ${process.version}  ${Number(process.versions.node.split('.')[0]) >= 18 ? 'OK' : '18 이상 필요'}`);
    const { docs } = loadIndex();
    console.log(`  색인: ${docs.length}개 · 미리보기 ${docs.filter((d) => d.thumb).length}개`);
    for (const [n, t] of Object.entries(TOOLS)) {
      const f = findTool(n);
      console.log(`  ${String(t.lesson).padStart(2)}강 ${n.padEnd(24)} ${f ? `있음 ${DIM}${f.kit}${RST}` : `없음 ${DIM}→ ${t.install}${RST}`}`);
    }
    const E = await import('../lib/embed.mjs');
    let engine = false; try { await E.loadEngine(); engine = true; } catch {}
    console.log(`  뜻 검색: ${engine && E.loadVectors() ? '켜짐' : '꺼짐 (단어 검색만. 켜기: npx connect-ai-rag meaning on)'}`);
    const P = pulled();
    console.log(`  제이 도서관: 묶음 ${packsMeta().length}개 중 ${Object.keys(P).length}개 받음 · ${LIB}`);
    const p = plan();
    console.log(`  에이전트: ${p.targets.length ? p.targets.map((t) => t.labels.join('/')).join(', ') : '못 찾음'}\n`);
    return;
  }

  if (cmd === 'packs') {
    banner();
    const P = pulled(); const ms = packsMeta();
    let tot = 0; let got = 0;
    for (const m of ms) {
      tot += m.bytes; if (P[m.id]) got += m.bytes;
      console.log(`  ${P[m.id] ? GOLD + '받음' + RST : '    '}  ${m.id.padEnd(22)} ${human(m.bytes).padStart(9)}  ${String(m.count).padStart(5)}개  ${DIM}${m.title} · ${Object.keys(m.licenses).join(', ')}${RST}`);
    }
    console.log(`\n  묶음 ${ms.length}개 · 전체 ${human(tot)} · 받은 것 ${Object.keys(P).length}개 ${human(got)} · ${LIB}`);
    console.log(`  받기: npx connect-ai-rag pull <묶음>   |   자료실에서 받은 zip: npx connect-ai-rag add-pack <zip>\n`);
    return;
  }

  if (cmd === 'add-pack') {
    if (!pos.length) { console.error('  add-pack <zip 또는 풀린 폴더> [...]'); process.exit(1); }
    banner();
    // a folder that is not a pack itself (e.g. the whole Drive folder, downloaded and unzipped) = every pack zip inside it
    const known = new Set(packsMeta().map((m) => m.file));
    const isPackDir = (d) => fs.existsSync(path.join(d, 'manifest.json')) || fs.readdirSync(d).some((n) => fs.existsSync(path.join(d, n, 'manifest.json')));
    const zipsIn = (d, depth = 0) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const q = path.join(d, e.name);
      if (e.isDirectory() && depth < 3 && !e.name.startsWith('.')) return zipsIn(q, depth + 1);
      return e.isFile() && known.has(e.name) ? [q] : [];
    });
    const list = pos.flatMap((p) => (fs.existsSync(p) && fs.statSync(p).isDirectory() && !isPackDir(p) ? zipsIn(path.resolve(p)) : [p]));
    if (!list.length) { console.error(`  묶음 zip 이 없어요: ${pos.join(' ')}`); process.exit(1); }
    if (list.length > 1) console.log(`  묶음 ${list.length}개를 더할게요`);
    const P0 = pulled();
    for (const p of list) {
      const m = packsMeta().find((x) => x.file === path.basename(p));
      if (m && P0[m.id] && !flag('force')) { console.log(`  이미 있어요: ${m.id}`); continue; }
      try { const r = addPack(p); console.log(`  더했어요: ${r.id} · ${r.title} · ${r.count}개 (파일 ${r.files}개 sha256 확인) → ${r.dest}`); }
      catch (e) { console.error(`  실패: ${p}: ${e.message}`); process.exitCode = 1; }
    }
    console.log(`  찾기: npx connect-ai-rag find "<말>" --lib\n`);
    return;
  }

  if (cmd === 'pull') {
    banner();
    const ms = packsMeta(); const P = pulled();
    const want = pos[0] === 'all' ? ms : ms.filter((m) => pos.includes(m.id) || pos.some((x) => m.id.startsWith(x + '-')));
    if (!want.length) { console.error(`  없는 묶음: ${pos.join(' ')}  (목록: npx connect-ai-rag packs)`); process.exit(1); }
    const todo = want.filter((m) => !P[m.id] || flag('force'));
    const bytes = todo.reduce((a, m) => a + m.bytes, 0);
    console.log(`  받을 것: ${todo.map((m) => m.id).join(', ') || '없음 (이미 받음)'} · ${human(bytes)}`);
    if (bytes > ASK_MB * 1e6 && !flag('yes')) { console.log(`  ${ASK_MB} MB 가 넘어요. 받으려면 --yes 를 붙여 주세요.\n`); process.exit(2); }
    // room for the biggest zip while it unpacks + everything unpacked
    try { fs.mkdirSync(HOME_RAG, { recursive: true }); const st = fs.statfsSync(HOME_RAG); const free = st.bavail * st.bsize; const need = bytes + Math.max(0, ...todo.map((m) => m.bytes));
      if (free < need) { console.log(`  빈 공간이 모자라요: 필요 ${human(need)} · 남은 공간 ${human(free)}. 공간을 비운 뒤 같은 명령을 다시 써 주세요 (받은 것은 건너뛰어요).\n`); process.exit(2); } } catch {}
    let n = 0;
    for (const m of todo) {
      if (todo.length > 1) console.log(`  [${++n}/${todo.length}] ${m.id} · ${human(m.bytes)}`);
      try {
        const f = await download(m);
        const r = addPack(f);
        if (!flag('keep-zip')) fs.rmSync(f, { force: true });
        console.log(`  ${GOLD}받음${RST} ${r.id} · ${r.count}개 → ${r.dest}`);
      } catch (e) {
        if (e.code === 'NOSOURCE') { console.log(`  ${m.id}: 받을 주소가 아직 없어요. 강의 자료실(구글 드라이브)에서 ${m.file} 을 받은 뒤:\n    npx connect-ai-rag add-pack ~/Downloads/${m.file}`); process.exitCode = 2; continue; }
        console.error(`  ${m.id}: ${e.message}`); process.exitCode = 1;
      }
    }
    console.log('');
    return;
  }

  if (cmd === 'source') {
    // where pull downloads from: a base URL (folder with the zips) or Google Drive file ids per pack
    if (opt('base')) setConfig({ baseUrl: opt('base') });
    if (opt('drive')) { const [id, fid] = opt('drive').split('='); setConfig({ drive: { ...(config().drive || {}), [id]: fid } }); }
    if (flag('clear')) setConfig({ baseUrl: null, drive: {} });
    console.log(JSON.stringify(config(), null, 2));
    return;
  }

  if (cmd === 'map') {
    const f = path.join(KIT, 'viewer', 'map.html');
    fs.mkdirSync(HOME_RAG, { recursive: true });
    const st = path.join(HOME_RAG, 'map_state.js');
    // 내 자료 go on the map too: placed by meaning next to their nearest lesson items when vectors exist, else by kind
    const mineDocs = (loadMine().docs || []);
    let near = {};
    try {
      const withVec = mineDocs.filter((d) => Array.isArray(d.vec) && d.vec.length);
      if (withVec.length) {
        const E = await import('../lib/embed.mjs'); const V = E.loadVectors(); const base = loadIndex().docs.slice(0, V ? V.meta.count : 0);
        if (V) for (const d of withVec) {
          if (d.vec.length !== V.meta.dim) continue;
          const sc = []; for (let i = 0; i < V.meta.count; i++) { let s = 0; const o = i * V.meta.dim; for (let j = 0; j < V.meta.dim; j++) s += V.v[o + j] * d.vec[j]; sc.push([s, i]); }
          sc.sort((a, b) => b[0] - a[0]); near[d.id] = sc.slice(0, 5).map((x) => base[x[1]].id);
        }
      }
    } catch { near = {}; }
    const mineOut = mineDocs.map((d) => ({ id: d.id, title: d.title, kind: d.kind || null, kindKo: d.kindKo || (d.kind ? null : '내 작업'), about: d.about || '', tags: d.tags || [],
      preview: d.preview || null, file: d.file || d.path || null, license: d.license || '', credit: d.credit || '', near: near[d.id] || null }));
    fs.writeFileSync(st, `window.RAG_STATE=${JSON.stringify({ pulled: pulled(), home: HOME_RAG, mine: mineOut })};\n`);
    const url = `file://${f}?state=${encodeURIComponent('file://' + st)}${pos.length ? '#q=' + encodeURIComponent(pos.join(' ')) : ''}`;
    console.log(`  ${url}`);
    if (!flag('no-open')) {
      if (process.platform === 'darwin') spawnSync('open', ['-u', url], { stdio: 'ignore' });
      else openFile(f);
    }
    return;
  }

  console.error(`  모르는 명령: ${cmd}\n`); console.log(HELP); process.exit(1);
}

async function addFiles(src, Mi) {
  banner();
  const assets = Mi.assetFiles(src);
  if (!assets.length) { console.error('  더할 파일이 없어요 (glb, gltf, fbx, obj, blend, usdz, stl, hdr, exr, 그림 파일)'); process.exit(1); }
  const blender = flag('no-thumbs') ? null : Mi.findBlender();
  const mine = loadMine(); mine.docs = mine.docs || [];
  const taken = new Set(mine.docs.map((d) => d.id));
  let E = null; try { E = await import('../lib/embed.mjs'); await E.loadEngine(); if (!E.loadVectors()) E = null; } catch { E = null; }
  const folderTag = fs.statSync(src).isDirectory() ? path.basename(src) : null;
  const made = [];
  console.log(`  ${assets.length}개 파일 · ${flag('copy') ? '복사해서' : '제자리에 두고'} 더할게요${flag('no-thumbs') ? '' : blender ? ' · 미리보기: 블렌더' : ' · 블렌더가 없어서 3D 미리보기는 건너뛰어요'}`);
  for (const a of assets) {
    const title = assets.length === 1 && opt('title') ? opt('title') : Mi.titleOf(a.file);
    // the same file added again keeps its id
    const prev = mine.docs.find((d) => d.srcFile === a.file);
    let slug = Mi.slugOf(title); let id = `L10:mine/${slug}`;
    if (prev) id = prev.id; else { let k = 2; while (taken.has(id)) id = `L10:mine/${slug}-${k++}`; }
    taken.add(id); slug = id.split('/').pop();
    const file = flag('copy') ? Mi.copyAsset(a.file, path.join(Mi.MINE_DIR, 'files', slug)) : a.file;
    const preview = flag('no-thumbs') ? null : Mi.makeThumb({ ...a, file }, path.join(Mi.MINE_DIR, 'thumbs', `${slug}.jpg`), { blender, log: (m) => console.log(m) });
    const doc = { id, lesson: 10, lessonKo: '10강 내 자료', lessonEn: 'My own files', type: 'mine', tool: 'mine', kind: a.kind, kindKo: a.kindKo,
      title, say: opt('say') || null, tags: [...(opt('tags') ? opt('tags').split(',') : []), folderTag, path.extname(a.file).slice(1).toLowerCase(), a.kindKo].filter(Boolean),
      about: `${a.kindKo} · ${path.basename(a.file)}${folderTag ? ` · ${folderTag}` : ''}`, license: opt('license') || null, credit: opt('credit') || null,
      file, srcFile: a.file, copied: flag('copy') || undefined, path: path.dirname(file), preview, use: `npx connect-ai-rag use ${id} ./my-project --open`, addedAt: new Date().toISOString() };
    for (const k of Object.keys(doc)) if (doc[k] == null) delete doc[k];
    if (E) { try { [doc.vec] = await E.embed([E.docText(doc)], 'passage', { model: E.loadVectors().meta.model, quiet: true }); } catch {} }
    mine.docs = mine.docs.filter((x) => x.id !== id).concat([doc]);
    made.push(doc);
    console.log(`  더했어요: ${id}  ${title} (${a.kindKo})${preview ? '' : '  · 미리보기 없음'}`);
  }
  fs.mkdirSync(path.dirname(MINE), { recursive: true }); fs.writeFileSync(MINE, JSON.stringify(mine));
  console.log(`\n  내 자료 ${mine.docs.length}개 · ${MINE}${E ? ' · 뜻 검색 포함' : ''}`);
  console.log(`  찾기: npx connect-ai-rag find "${made[0].title}" --type mine   · 지도: npx connect-ai-rag map "${made[0].title}"\n`);
}

function useMine(d, folder) {
  if (!folder) { console.error('  use <id> <프로젝트 폴더> [--open]'); process.exit(1); }
  banner();
  if (!d.file || !fs.existsSync(d.file)) { console.log(`  ${d.title}: 파일이 없어요 (${d.file || d.path}). 옮겼다면 다시 add 해 주세요.\n`); process.exit(2); }
  const into = path.join(path.resolve(folder), 'assets', safeId(d.id));
  fs.mkdirSync(into, { recursive: true });
  const ext = path.extname(d.file).slice(1).toLowerCase();
  if (['gltf', 'obj'].includes(ext)) fs.cpSync(path.dirname(d.file), into, { recursive: true, filter: (s) => !path.basename(s).startsWith('.') });
  else fs.copyFileSync(d.file, path.join(into, path.basename(d.file)));
  console.log(`  ${d.title} (${d.id}) → ${into}`);
  console.log(`  주 파일: ${path.join(into, path.basename(d.file))}`);
  if (flag('open')) { openFile(into); console.log(`  폴더를 열었어요: ${into}`); }
  console.log('');
}

function useCmd(d, folder) {
  if (!folder) { console.error('  use <id> <프로젝트 폴더>'); process.exit(1); }
  banner();
  if (!d.pack) { console.log(`  ${d.title}: 파일은 묶음에 없어요. ${d.note || ''} ${d.url || ''}\n`); process.exit(2); }
  if (!d.pulled) {
    const m = packsMeta().find((p) => p.id === d.pack);
    console.log(`  ${d.title} 은 묶음 ${d.pack} 에 있어요 (아직 안 받음${m ? `, ${human(m.bytes)}` : ''}).\n  먼저: npx connect-ai-rag pull ${d.pack}${m && m.bytes > ASK_MB * 1e6 ? ' --yes' : ''}   또는 자료실 zip: npx connect-ai-rag add-pack <${m ? m.file : d.pack + '.zip'}>\n`);
    process.exit(2);
  }
  const r = useItem(d, folder);
  console.log(`  ${d.title} (${d.id}) → ${r.into}`);
  console.log(`  주 파일: ${r.main}  (파일 ${r.files}개)`);
  console.log(`  출처: ${[r.entry.credit, r.entry.license, r.entry.url].filter(Boolean).join(' · ')}  → from.json, CREDITS.md 에 적었어요`);
  if (/BY/.test(r.entry.license || '')) console.log(`  ${GOLD}CC BY: 영상 설명란이나 페이지 아래에 출처 한 줄을 꼭 넣어 주세요.${RST}`);
  // --open: show the copied folder in Finder / Explorer
  if (flag('open')) { openFile(r.into); console.log(`  폴더를 열었어요: ${r.into}`); }
  console.log('');
}

main().catch((e) => { console.error(e.stack || e); process.exit(1); });
