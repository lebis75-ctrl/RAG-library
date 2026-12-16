// Skill install: copy the kit to ~/.connect-ai/connect-ai-rag/<version>/ and the skill folder into each
// AI agent found on this computer. Nothing else is changed (no agent settings files).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { KIT } from './search.mjs';

export const NAME = 'connect-ai-rag';
const pkg = JSON.parse(fs.readFileSync(path.join(KIT, 'package.json'), 'utf8'));
export const VERSION = pkg.version;

export function agents(home = os.homedir(), env = process.env) {
  const claude = env.CLAUDE_CONFIG_DIR || path.join(home, '.claude');
  const shared = path.join(home, '.agents', 'skills');
  return [
    { key: 'claude', label: 'Claude Code', detect: [claude], skills: path.join(claude, 'skills') },
    { key: 'codex', label: 'Codex', detect: [env.CODEX_HOME || path.join(home, '.codex')], skills: shared },
    { key: 'cursor', label: 'Cursor', detect: [path.join(home, '.cursor')], skills: shared },
    { key: 'gemini', label: 'Gemini CLI', detect: [path.join(home, '.gemini', 'settings.json'), path.join(home, '.gemini', 'skills')], skills: shared },
    { key: 'antigravity', label: 'Antigravity', detect: [path.join(home, '.gemini', 'config'), path.join(home, '.gemini', 'antigravity')], skills: path.join(home, '.gemini', 'config', 'skills') },
  ];
}

const exists = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };

export function plan({ only = null, home = os.homedir() } = {}) {
  const list = agents(home).filter((a) => (only ? only.includes(a.key) : a.detect.some(exists)));
  const seen = new Map();
  for (const a of list) {
    if (seen.has(a.skills)) seen.get(a.skills).labels.push(a.label);
    else seen.set(a.skills, { labels: [a.label], dest: path.join(a.skills, NAME) });
  }
  return { runtime: path.join(home, '.connect-ai', NAME, VERSION), targets: [...seen.values()] };
}

function copyDir(src, dst, skip) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (skip(e.name)) continue;
    const s = path.join(src, e.name); const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d, skip);
    else if (e.isFile()) fs.copyFileSync(s, d);
  }
}

export function install({ only = null, home = os.homedir() } = {}) {
  const p = plan({ only, home });
  if (path.resolve(KIT) !== path.resolve(p.runtime)) {
    fs.rmSync(p.runtime, { recursive: true, force: true });
    copyDir(KIT, p.runtime, (n) => ['node_modules', '.git', 'work', 'out'].includes(n));
  }
  const skillSrc = path.join(KIT, 'skill', NAME, 'SKILL.md');
  const body = fs.readFileSync(skillSrc, 'utf8').replaceAll('<kit>', p.runtime);
  const done = [];
  for (const t of p.targets) {
    const mk = path.join(t.dest, `.${NAME}.json`);
    if (exists(t.dest) && !exists(mk)) { done.push({ ...t, skipped: 'folder exists and is not ours' }); continue; }
    fs.mkdirSync(t.dest, { recursive: true });
    fs.writeFileSync(path.join(t.dest, 'SKILL.md'), body);
    fs.writeFileSync(mk, JSON.stringify({ package: NAME, version: VERSION, kit: p.runtime, run: `node "${path.join(p.runtime, 'bin/cli.mjs')}"`, installedAt: new Date().toISOString() }, null, 2));
    done.push(t);
  }
  return { ...p, done };
}

export function remove({ home = os.homedir() } = {}) {
  const out = [];
  for (const a of agents(home)) {
    const dest = path.join(a.skills, NAME);
    if (exists(path.join(dest, `.${NAME}.json`))) { fs.rmSync(dest, { recursive: true, force: true }); out.push(dest); }
  }
  const rt = path.join(home, '.connect-ai', NAME);
  if (exists(rt)) { fs.rmSync(rt, { recursive: true, force: true }); out.push(rt); }
  return [...new Set(out)];
}
