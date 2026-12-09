// Shared path and schema rules for tools/mobile/stage.mjs and validate-stage.mjs.
//
// Everything that touches the filesystem goes through here, so the two scripts cannot disagree about what a safe path
// is. The rules exist because the reviewer of #67 was right: an unrestricted --out joined to an unvalidated entry can
// delete a checkout or read outside the intended roots.
//
// A path in the allowlist is a canonical relative POSIX path: no backslash, no drive letter, no leading slash, no "."
// or ".." segment, no empty segment, no trailing slash, no control characters, no NUL, and already in Unicode NFC so
// two spellings of the same name cannot slip past the duplicate and case checks.
import fs from 'node:fs';
import path from 'node:path';

export const MARKER = '.stage-owner'; // written into a staging directory by stage.mjs; its presence is what allows a rewrite
export const SEGMENT = /^[A-Za-z0-9._@+-]+$/;

export const LICENCES = ['project', 'documented', 'conditional', 'undocumented'];
export const PROFILES = {
  local: ['project', 'documented', 'conditional'],
  upload: ['project', 'documented'],
  release: ['project', 'documented'],
};

/* One relative path. Returns null when it is fine, or the reason it is not. */
export function checkRel(p) {
  if (typeof p !== 'string' || !p) return 'is not a non-empty string';
  if (p.length > 400) return 'is longer than 400 characters';
  if (p !== p.normalize('NFC')) return 'is not Unicode NFC';
  if (p.includes('\\')) return 'contains a backslash';
  if (p.includes('\0') || /[\u0000-\u001f]/.test(p)) return 'contains a control character';
  if (path.isAbsolute(p) || /^[A-Za-z]:/.test(p)) return 'is absolute';
  if (p.startsWith('/')) return 'starts with a slash';
  if (p.endsWith('/')) return 'ends with a slash';
  if (p.includes('//')) return 'has an empty segment';
  const segs = p.split('/');
  for (const s of segs) {
    if (s === '.' || s === '..') return 'has a "." or ".." segment';
    if (!SEGMENT.test(s)) return `has a segment "${s}" with characters outside [A-Za-z0-9._@+-]`;
  }
  return null;
}

/* The whole list: every path valid, no duplicates, no two entries that differ only by case or by Unicode normalisation. */
export function checkEntries(entries, what = 'entry') {
  const problems = [];
  if (!Array.isArray(entries)) return [`${what}s is not an array`];
  const seen = new Map(), folded = new Map();
  for (const e of entries) {
    const p = e && e.path;
    const bad = checkRel(p);
    if (bad) { problems.push(`${what} ${JSON.stringify(p)} ${bad}`); continue; }
    if (seen.has(p)) problems.push(`${what} ${p} appears twice`);
    seen.set(p, e);
    const key = p.toLowerCase();
    if (folded.has(key) && folded.get(key) !== p) problems.push(`${what}s ${folded.get(key)} and ${p} differ only by case`);
    folded.set(key, p);
  }
  return problems;
}

/* A file inside root, with every path component checked and no symlink anywhere. Throws with the reason. */
export function sourceFile(root, rel) {
  const bad = checkRel(rel);
  if (bad) throw new Error(`refusing ${JSON.stringify(rel)}: ${bad}`);
  let cur = path.resolve(root);
  const segs = rel.split('/');
  for (const s of segs) {
    cur = path.join(cur, s);
    let st;
    try { st = fs.lstatSync(cur); } catch (e) { throw new Error(`${rel}: ${e.code === 'ENOENT' ? 'does not exist' : e.message}`); }
    if (st.isSymbolicLink()) throw new Error(`${rel}: ${path.relative(root, cur)} is a symlink`);
    if (cur !== path.join(path.resolve(root), ...segs) && !st.isDirectory()) throw new Error(`${rel}: ${path.relative(root, cur)} is not a directory`);
  }
  const st = fs.lstatSync(cur);
  if (!st.isFile()) throw new Error(`${rel}: not a regular file`);
  return cur;
}

/* Everything present under dir, relative and POSIX, refusing symlinks and non-regular files. */
export function walkFiles(dir, { skip = new Set() } = {}) {
  const out = [];
  const walk = (abs, rel) => {
    for (const name of fs.readdirSync(abs).sort()) {
      if (skip.has(name)) continue;
      const a = path.join(abs, name), r = rel ? `${rel}/${name}` : name;
      const st = fs.lstatSync(a);
      if (st.isSymbolicLink()) throw new Error(`staged tree contains a symlink: ${r}`);
      if (st.isDirectory()) walk(a, r);
      else if (st.isFile()) out.push(r);
      else throw new Error(`staged tree contains a non-regular file: ${r}`);
    }
  };
  walk(dir, '');
  return out;
}

/* The output directory and the manifest must be ours to write, and must not touch the source tree or the checkout. */
export function guardTargets({ root, outDir, manifestPath }) {
  const R = path.resolve(root), O = path.resolve(outDir), M = path.resolve(manifestPath);
  const rel = p => path.relative(R, p) || '.';
  const inside = (child, parent) => child === parent || child.startsWith(parent + path.sep);
  if (!fs.existsSync(R) || !fs.statSync(R).isDirectory()) throw new Error(`source root ${R} is not a directory`);
  if (O === path.parse(O).root) throw new Error('refusing the filesystem root as --out');
  if (inside(R, O)) throw new Error(`refusing --out ${O}: it contains the source root`);
  if (O === R) throw new Error('refusing --out: it is the source root');
  if (!inside(O, R)) throw new Error(`refusing --out ${O}: it is outside the source root, so a wrong argument could touch another tree`);
  if (rel(O).split(path.sep)[0] === '.git') throw new Error('refusing --out inside .git');
  if (inside(M, O)) throw new Error(`refusing --manifest ${M}: it is inside the staged tree`);
  if (M === O) throw new Error('refusing --manifest: it is the output directory');
  if (M === R || !inside(M, R)) throw new Error(`refusing --manifest ${M}: it is not inside the source root`);
  if (fs.existsSync(M) && !fs.lstatSync(M).isFile()) throw new Error(`refusing --manifest ${M}: it is not a regular file`);
  // an existing output directory is rewritten only if we made it
  if (fs.existsSync(O)) {
    const st = fs.lstatSync(O);
    if (st.isSymbolicLink()) throw new Error(`refusing --out ${O}: it is a symlink`);
    if (!st.isDirectory()) throw new Error(`refusing --out ${O}: it is not a directory`);
    if (!fs.existsSync(path.join(O, MARKER))) throw new Error(`refusing --out ${O}: it exists and was not created by this tool (no ${MARKER}); delete it yourself if it is disposable`);
    if (fs.existsSync(path.join(O, '.git'))) throw new Error(`refusing --out ${O}: it looks like a git checkout`);
  }
  return { root: R, outDir: O, manifestPath: M, relOut: rel(O), relManifest: rel(M) };
}

/* Create (or recreate) the staging directory and mark it as ours. Only the marked directory is ever removed. */
export function prepareOut(outDir) {
  if (fs.existsSync(outDir)) {
    if (!fs.existsSync(path.join(outDir, MARKER))) throw new Error(`refusing to remove ${outDir}: not created by this tool`);
    for (const name of fs.readdirSync(outDir)) fs.rmSync(path.join(outDir, name), { recursive: true, force: true });
  } else fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, MARKER), 'created by tools/mobile/stage.mjs\n');
}

/* A directory the validator is willing to read: ours, not a symlink, not the source root or an ancestor. */
export function guardStaged({ root, dir }) {
  const R = path.resolve(root), D = path.resolve(dir);
  const inside = (child, parent) => child === parent || child.startsWith(parent + path.sep);
  if (!fs.existsSync(D)) throw new Error(`no staged tree at ${D}`);
  const st = fs.lstatSync(D);
  if (st.isSymbolicLink() || !st.isDirectory()) throw new Error(`${D} is not a directory`);
  if (inside(R, D)) throw new Error(`refusing to read ${D}: it contains the source root`);
  if (!fs.existsSync(path.join(D, MARKER))) throw new Error(`${D} has no ${MARKER}: it is not a staging directory this tool made`);
  return D;
}

/* The version metadata, read from the source tree so the manifest cannot disagree with it. */
export function sourceVersions(root) {
  const read = p => fs.readFileSync(path.join(root, p), 'utf8');
  const appVersion = (read('js/app.js').match(/const APP_VERSION = "([^"]+)"/) || [])[1] || null;
  const shellCache = (read('sw.js').match(/const SHELL_CACHE = "([^"]+)"/) || [])[1] || null;
  let contentVersion = null;
  try { contentVersion = JSON.parse(read('content/manifest.json')).contentVersion || null; } catch (e) {}
  return { appVersion, shellCache, contentVersion };
}

/* Licence metadata: the value must be one we know, and the reference must point at something a reader can check. */
export function checkLicence(entry) {
  if (!LICENCES.includes(entry.licence)) return `licence ${JSON.stringify(entry.licence)} is not one of ${LICENCES.join(', ')}`;
  const ref = entry.noticeRef;
  if (typeof ref !== 'string' || !ref.trim()) return 'noticeRef is empty';
  if (entry.licence === 'project' && !/^project\b/.test(ref)) return `a project entry must say "project: …", not ${JSON.stringify(ref)}`;
  if ((entry.licence === 'documented' || entry.licence === 'conditional') && !/^NOTICE\.md §\S+/.test(ref)) return `a ${entry.licence} entry must point at "NOTICE.md §…", not ${JSON.stringify(ref)}`;
  if (entry.licence === 'undocumented' && ref !== 'none') return 'an undocumented entry must say noticeRef "none"';
  return null;
}
