// Where each lesson's tool lives on THIS computer, and how to start from one of its items.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const TOOLS = {
  'connect-ai-video-motion': { lesson: 2, install: 'npx connect-ai-video-motion install-skill', npx: 'npx connect-ai-video-motion', cli: 'bin/cli.mjs' },
  'connect-ai-motion': { lesson: 3, install: 'npx connect-ai-motion install-skill', npx: 'npx connect-ai-motion', cli: 'bin/cli.mjs' },
  'connect-ai-three': { lesson: 5, install: 'npx github:wonseokjung/connect-ai-three install', npx: 'npx github:wonseokjung/connect-ai-three', cli: 'bin/cli.mjs' },
  'connect-ai-blender': { lesson: 7, install: 'npx github:wonseokjung/connect-ai-blender install', npx: 'npx github:wonseokjung/connect-ai-blender', cli: 'bin/cli.mjs' },
  'connect-ai-slides-web': { lesson: 8, install: 'npx github:wonseokjung/connect-ai-slides-web install-skill', npx: 'npx github:wonseokjung/connect-ai-slides-web', cli: 'bin/cli.mjs' },
  'connect-ai-parts': { lesson: 9, install: '9강 자료실의 9강_3D부품킷.zip 을 풀고 CONNECT_AI_PARTS=<푼 폴더> 로 알려 주기', npx: null, cli: 'kit/tools/partskit.py', python: true },
};

const home = () => os.homedir();
const exists = (p) => { try { return fs.statSync(p).isFile() || fs.statSync(p).isDirectory(); } catch { return false; } };

function skillDirs(name) {
  const h = home();
  const claude = process.env.CLAUDE_CONFIG_DIR || path.join(h, '.claude');
  return [path.join(claude, 'skills', name), path.join(h, '.agents', 'skills', name), path.join(h, '.gemini', 'config', 'skills', name), path.join(h, '.cursor', 'skills', name)];
}

// returns { kit, cli, how } or null
export function findTool(name) {
  const t = TOOLS[name];
  if (!t) return null;
  const envKey = name.toUpperCase().replace(/-/g, '_').replace('CONNECT_AI_', 'CONNECT_AI_');
  const cands = [];
  if (process.env[envKey]) cands.push(process.env[envKey]);
  if (name === 'connect-ai-parts' && process.env.CONNECT_AI_PARTS) cands.push(process.env.CONNECT_AI_PARTS);
  for (const d of skillDirs(name)) {
    const marker = path.join(d, `.${name}.json`);
    try { const j = JSON.parse(fs.readFileSync(marker, 'utf8')); if (j.kit) cands.push(j.kit); } catch {}
  }
  const rt = path.join(home(), '.connect-ai', name);
  try {
    const vers = fs.readdirSync(rt).filter((v) => exists(path.join(rt, v, t.cli))).sort().reverse();
    for (const v of vers) cands.push(path.join(rt, v));
    if (exists(path.join(rt, t.cli))) cands.push(rt);
  } catch {}
  for (const k of cands) {
    const cli = path.join(k, t.cli);
    if (exists(cli)) return { kit: k, cli, how: t.python ? `python3 "${cli}"` : `node "${cli}"` };
  }
  return null;
}

export function toolLine(name) {
  const f = findTool(name);
  const t = TOOLS[name];
  if (f) return { installed: true, run: f.how, kit: f.kit };
  return { installed: false, run: t?.npx || null, install: t?.install || null };
}
