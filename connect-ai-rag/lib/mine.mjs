// 내 자료: the user's own models, HDRIs and textures join the search and the map, one item per file.
// Files stay where they are (referenced) unless --copy puts them under ~/.connect-ai/rag/mine/files/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { MINE } from './search.mjs';

export const MINE_DIR = process.env.CONNECT_AI_RAG_MINE_DIR || path.join(path.dirname(MINE), 'mine');
export const MODEL_EXT = ['glb', 'gltf', 'fbx', 'obj', 'blend', 'usdz', 'usd', 'usda', 'usdc', 'stl', 'dae', 'ply', '3ds'];
export const HDRI_EXT = ['hdr', 'exr'];
export const TEX_EXT = ['png', 'jpg', 'jpeg', 'webp', 'tif', 'tiff', 'tga', 'ktx2'];
const ext = (f) => path.extname(f).slice(1).toLowerCase();
const SKIP_DIRS = new Set(['node_modules', '.git', 'frames', 'vendor', 'mp', '__MACOSX']);

export const KIND = {
  model: { kind: 'model', kindKo: '3D 모델' },
  hdri: { kind: 'hdri', kindKo: 'HDRI' },
  material: { kind: 'material', kindKo: '재질' },
};

function walk(dir, depth = 0, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory() && depth < 5) walk(p, depth + 1, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

/** the asset files in a folder (or one file): models and HDRIs always; images only where no model sits in the same folder
 *  (images next to a model are its textures or its preview) */
export function assetFiles(src) {
  const files = fs.statSync(src).isDirectory() ? walk(src) : [src];
  const modelDirs = new Set(files.filter((f) => MODEL_EXT.includes(ext(f))).map((f) => path.dirname(f)));
  const out = [];
  for (const f of files) {
    const e = ext(f);
    if (MODEL_EXT.includes(e)) { if (e === 'blend' && /\.blend\d+$/.test(f)) continue; out.push({ file: f, ...KIND.model }); }
    else if (HDRI_EXT.includes(e)) out.push({ file: f, ...KIND.hdri });
    else if (TEX_EXT.includes(e) && (!modelDirs.has(path.dirname(f)) || files.length === 1)) out.push({ file: f, ...KIND.material });
  }
  return out;
}

/** a folder holds assets (→ one item per file) or is a project folder (→ one item, the old way) */
export const hasAssets = (src) => assetFiles(src).some((a) => a.kind !== 'material') || (fs.statSync(src).isFile() && assetFiles(src).length > 0);

const GENERIC = /^(model|scene|mesh|untitled|index|object|export|asset|file|main|base|default)[\s_\-.]*\d*$/i;
export function titleOf(file) {
  // model.glb / scene.gltf say nothing: the folder name does
  let b = path.basename(file, path.extname(file));
  if (GENERIC.test(b)) b = path.basename(path.dirname(file));
  return b.replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim() || path.basename(file);
}
export function slugOf(s) {
  return s.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'item';
}

export function findBlender() {
  const c = [process.env.BLENDER, '/Applications/Blender.app/Contents/MacOS/Blender', path.join(os.homedir(), 'Applications/Blender.app/Contents/MacOS/Blender'), 'C:\\Program Files\\Blender Foundation\\Blender\\blender.exe'].filter(Boolean);
  for (const p of c) if (fs.existsSync(p)) return p;
  if (process.platform === 'win32') { // C:\Program Files\Blender Foundation\Blender 4.x\blender.exe, newest first
    const root = 'C:\\Program Files\\Blender Foundation';
    try { for (const d of fs.readdirSync(root).sort().reverse()) { const p = path.join(root, d, 'blender.exe'); if (fs.existsSync(p)) return p; } } catch {}
  }
  const w = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['blender'], { encoding: 'utf8' });
  return w.status === 0 ? w.stdout.split(/\r?\n/)[0].trim() || null : null;
}

// one small Blender script for every model type: import, frame, render a 320 px still with Workbench (fast, no GPU needed)
const BLENDER_PY = `
import bpy, sys, math, mathutils
argv = sys.argv[sys.argv.index('--') + 1:]
src, out = argv[0], argv[1]
e = src.lower().rsplit('.', 1)[-1]
if e == 'blend':
    bpy.ops.wm.open_mainfile(filepath=src)
    for o in list(bpy.data.objects):
        if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    imp = {'glb': lambda: bpy.ops.import_scene.gltf(filepath=src), 'gltf': lambda: bpy.ops.import_scene.gltf(filepath=src),
           'fbx': lambda: bpy.ops.import_scene.fbx(filepath=src), 'obj': lambda: bpy.ops.wm.obj_import(filepath=src),
           'stl': lambda: bpy.ops.wm.stl_import(filepath=src), 'ply': lambda: bpy.ops.wm.ply_import(filepath=src),
           'dae': lambda: bpy.ops.wm.collada_import(filepath=src)}
    if e in ('usd', 'usda', 'usdc', 'usdz'): bpy.ops.wm.usd_import(filepath=src)
    else: imp[e]()
sc = bpy.context.scene
meshes = [o for o in sc.objects if o.type == 'MESH']
if not meshes: sys.exit(3)
pts = [o.matrix_world @ mathutils.Vector(c) for o in meshes for c in o.bound_box]
lo = mathutils.Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = mathutils.Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
ctr, r = (lo + hi) / 2, max((hi - lo).length / 2, 1e-4)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 50
d = r / math.sin(math.radians(17)) * 1.05
direc = mathutils.Vector((1.0, -1.2, 0.8)).normalized()
cam.location = ctr + direc * d
cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.clip_end = d * 10
sc.render.engine = 'BLENDER_WORKBENCH'
sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'
try: sh.show_cavity = True
except Exception: pass
sc.render.resolution_x = sc.render.resolution_y = 320; sc.render.resolution_percentage = 100
sc.render.film_transparent = False
if sc.world is None: sc.world = bpy.data.worlds.new('w')
sc.world.color = (0.97, 0.96, 0.94)
sc.render.image_settings.file_format = 'JPEG'
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
`;

/** a preview picture for one asset, or null. Same-name picture next to it wins; else Blender (models) or ffmpeg (images, HDRIs) */
export function makeThumb(a, outJpg, { blender = undefined, log = () => {} } = {}) {
  const base = path.join(path.dirname(a.file), path.basename(a.file, path.extname(a.file)));
  for (const e of ['jpg', 'jpeg', 'png', 'webp']) if (a.kind !== 'material' && fs.existsSync(`${base}.${e}`)) return `${base}.${e}`;
  fs.mkdirSync(path.dirname(outJpg), { recursive: true });
  if (a.kind === 'model') {
    const bl = blender === undefined ? findBlender() : blender;
    if (!bl) return null;
    const py = path.join(os.tmpdir(), `rag-thumb-${process.pid}.py`);
    fs.writeFileSync(py, BLENDER_PY);
    const r = spawnSync(bl, ['-b', '--factory-startup', '-noaudio', '--python', py, '--', a.file, outJpg], { encoding: 'utf8', timeout: 90000 });
    fs.rmSync(py, { force: true });
    if (fs.existsSync(outJpg)) return outJpg;
    log(`  미리보기 못 만듦 (${path.basename(a.file)}): ${(r.stderr || r.stdout || '').trim().split('\n').slice(-1)[0] || r.error?.message || ''}`);
    return null;
  }
  // images and HDRIs: ffmpeg reads png/jpg/webp/tif/tga/hdr/exr
  const vf = a.kind === 'hdri' ? 'scale=480:-2,format=rgb24' : 'scale=320:320:force_original_aspect_ratio=decrease';
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', a.file, '-frames:v', '1', '-vf', vf, outJpg], { encoding: 'utf8', timeout: 60000 });
  if (r.status === 0 && fs.existsSync(outJpg)) return outJpg;
  if (a.kind === 'material' && /\.(png|jpe?g|webp)$/i.test(a.file)) return a.file;
  return null;
}

/** copy what a file needs: the file, and for gltf/obj the folder around it (bin, textures) */
export function copyAsset(file, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  if (['gltf', 'obj'].includes(ext(file))) {
    fs.cpSync(path.dirname(file), destDir, { recursive: true, filter: (s) => !path.basename(s).startsWith('.') });
    return path.join(destDir, path.basename(file));
  }
  const t = path.join(destDir, path.basename(file)); fs.copyFileSync(file, t); return t;
}

/** files that `use` copies for a 내 자료 item */
export function filesOf(doc) {
  const f = doc.file;
  if (!f || !fs.existsSync(f)) return [];
  if (['gltf', 'obj'].includes(ext(f))) return walk(path.dirname(f));
  return [f];
}
