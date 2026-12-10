// Shared path and schema rules for tools/mobile/stage.mjs and validate-stage.mjs.
//
// Everything that touches the filesystem goes through here, so the two scripts cannot disagree about what a safe path
// is. The rules exist because the reviewer of #67 was right twice: an unrestricted --out joined to an unvalidated entry
// can delete a checkout, and an unchecked parent directory can walk the write out of the tree entirely.
//
// Three ideas carry the safety:
//   a path in the allowlist   is canonical relative POSIX: no backslash, no drive letter, no leading slash, no "." or
//                            ".." segment, no empty segment, no trailing slash, no control character, already NFC, and no
//                            name Windows would resolve to something else
//   the build directory      is the one directory this tool owns. The output and the manifest must both sit directly in
//                            it, it must be inside the source root but not the root itself, it may not contain a staged
//                            source file, and it carries a .stage-owner file naming the output and the manifest it made.
//                            That file is written before anything is copied and is what allows a later run to empty the
//                            directory. Nothing else is ever removed, and the marker never sits inside the packaged tree
//   every existing component  of the build directory, the output and the manifest is checked, from the source root down:
//                            a symlink anywhere on that chain, or a file where a directory has to be, stops the run
import fs from 'node:fs';
import path from 'node:path';

export const OWNER = '.stage-owner'; // in the build directory, never inside the packaged tree
const TOOL_ID = 'tools/mobile/stage.mjs'; // what a marker has to say it was written by
export const SEGMENT = /^[A-Za-z0-9._@+-]+$/;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;

/* `owner-accepted` (2026-12-10): the terms are still unresolved with the rights holder, the owner was told so and read
   the distribution risk, and he decided the bundled hadith and adhkar ship anyway. His words: «مش هنستناه يرد رجعهم
   تاني» (don't wait for a reply, put them back). It is not `documented` (nothing is documented) and not `undocumented`
   (that one is refused everywhere, which would be the same silent removal he overruled). Every profile may carry it
   because his decision was about the package he runs and the one he publishes; the notice it points at carries his
   words and the date, so the decision travels with the file instead of living in this comment. */
export const LICENCES = ['project', 'documented', 'conditional', 'undocumented', 'owner-accepted'];
export const PROFILES = {
  // internal: a build for the owner's own device, stamped incomplete in its manifest. It may carry a conditional
  // asset, and a conditional asset is never allowed into upload or release, because those are distribution
  // (owner's ruling, 2026-12-09).
  internal: ['project', 'documented', 'conditional', 'owner-accepted'],
  local: ['project', 'documented', 'conditional', 'owner-accepted'],
  // engineering: the same package as internal, kept as its own name because personal and public builds are two
  // different things. It is what a CI job builds to prove the conditional-asset path still compiles, it is stamped
  // incomplete, and nothing it produces may be published: no artifact upload, no release.
  engineering: ['project', 'documented', 'conditional', 'owner-accepted'],
  upload: ['project', 'documented', 'owner-accepted'],
  release: ['project', 'documented', 'owner-accepted'],
};
/* The profiles whose output is an incomplete test build. The manifest says so in the file the app reads, and nothing
   carrying that stamp may be published. */
export const INCOMPLETE_PROFILES = ['internal', 'engineering'];

/* A licence class can be tied to the profiles that may carry it. A public build then leaves those entries out instead
   of refusing the whole run: the 604 conditional mushaf pages are a build for the owner's own device and never a public
   package, and a public build that cannot carry them still has to exist. An entry may name its own `profiles`, which is
   how one asset says the same thing without a new licence class; with neither, the entry is carried everywhere its
   licence is allowed. The refusal itself is unchanged: a conditional entry asked for by a profile that may not carry it
   is still an error, and an undocumented entry is still refused everywhere. */
export const CARRIED_ONLY_BY = { conditional: ['internal', 'local', 'engineering'] };
export function carriedBy(profile, entry) {
  const only = Array.isArray(entry.profiles) && entry.profiles.length ? entry.profiles : CARRIED_ONLY_BY[entry.licence];
  return !only || only.includes(profile);
}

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
  for (const s of p.split('/')) {
    if (s === '.' || s === '..') return 'has a "." or ".." segment';
    if (!SEGMENT.test(s)) return `has a segment "${s}" with characters outside [A-Za-z0-9._@+-]`;
  }
  return null;
}

/* A directory or file name this tool is willing to create or write through. Refuses names Windows resolves differently
   from POSIX (the reviewer's point about case aliases), and the .git directory in any casing. */
export function checkComponent(name) {
  if (!name) return 'is empty';
  if (/[<>:"|?*]/.test(name)) return 'has a character Windows does not allow';
  if (/[. ]$/.test(name)) return 'ends with a dot or a space';
  if (RESERVED.test(name)) return 'is a reserved device name on Windows';
  if (name.toLowerCase() === '.git') return 'is a .git directory, in any casing';
  if (name.toLowerCase() === OWNER) return `is the ${OWNER} name, which only this tool writes`;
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

/* Every existing component of abs, from root down: a symlink or a file where a directory has to be stops the walk.
   Stops silently at the first component that does not exist yet, because that is where the tool would create it. */
function walkComponents(root, abs) {
  const rel = path.relative(root, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`${abs} is not inside ${root}`);
  let cur = root;
  for (const part of rel ? rel.split(path.sep) : []) {
    const bad = checkComponent(part);
    if (bad) throw new Error(`refusing ${abs}: the name "${part}" ${bad}`);
    cur = path.join(cur, part);
    let st;
    try { st = fs.lstatSync(cur); } catch (e) { if (e.code === 'ENOENT') return cur; throw e; }
    if (st.isSymbolicLink()) throw new Error(`refusing ${abs}: ${path.relative(root, cur)} is a symlink, and a write through it would land outside the tree`);
    if (cur !== abs && !st.isDirectory()) throw new Error(`refusing ${abs}: ${path.relative(root, cur)} is not a directory`);
    if (cur === abs && !st.isDirectory() && !st.isFile()) throw new Error(`refusing ${abs}: it is neither a regular file nor a directory`);
  }
  return cur;
}

/* A file inside root, with every path component checked and no symlink anywhere. Throws with the reason. */
export function sourceFile(root, rel) {
  const bad = checkRel(rel);
  if (bad) throw new Error(`refusing ${JSON.stringify(rel)}: ${bad}`);
  const abs = path.join(root, ...rel.split('/'));
  walkComponents(root, path.dirname(abs));
  const st = fs.lstatSync(abs);
  if (st.isSymbolicLink()) throw new Error(`${rel} is a symlink`);
  if (!st.isFile()) throw new Error(`${rel} is not a regular file`);
  return abs;
}

/* Everything present under dir, relative and POSIX, refusing symlinks and non-regular files. */
export function walkFiles(dir) {
  const out = [];
  const walk = (abs, rel) => {
    for (const name of fs.readdirSync(abs).sort()) {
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

/* The marker itself: a regular file this tool wrote, never a symlink. lstat is what makes that check real, because
   existsSync follows a dangling symlink to "nothing" and readFileSync would follow a live one out of the tree. */
function readOwner(build) {
  const p = path.join(build, OWNER);
  let st;
  try { st = fs.lstatSync(p); } catch (e) { if (e.code === 'ENOENT') return null; throw new Error(`refusing ${build}: cannot read ${OWNER}: ${e.message}`); }
  if (st.isSymbolicLink()) throw new Error(`refusing ${build}: ${OWNER} is a symlink, and the marker is a file this tool writes itself`);
  if (!st.isFile()) throw new Error(`refusing ${build}: ${OWNER} is not a regular file`);
  let owner;
  try { owner = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { throw new Error(`refusing ${build}: ${OWNER} is not readable JSON`); }
  if (!owner || owner.tool !== TOOL_ID) throw new Error(`refusing ${build}: ${OWNER} was not written by ${TOOL_ID}`);
  return owner;
}

/* The build directory this tool owns: the one that holds the output and the manifest, marked by .stage-owner. */
export function guardTargets({ root, outDir, manifestPath }) {
  let R;
  try { R = fs.realpathSync(root); } catch (e) { throw new Error(`source root ${root}: ${e.message}`); }
  if (!fs.statSync(R).isDirectory()) throw new Error(`source root ${R} is not a directory`);
  const O = path.resolve(outDir), M = path.resolve(manifestPath);
  const inside = (child, parent) => child === parent || child.startsWith(parent + path.sep);
  const build = path.dirname(O);

  if (inside(M, O)) throw new Error(`refusing --manifest ${M}: it is inside the staged tree`);
  if (path.dirname(M) !== build) throw new Error(`refusing --manifest ${M}: it is not in the same directory as --out, so the two would not be owned together`);
  if (O === build) throw new Error('refusing --out: it is the build directory itself');
  if (build === R) throw new Error('refusing --out: its directory is the source root, so the tool would write next to the sources');
  if (!inside(build, R)) throw new Error(`refusing --out ${O}: ${build} is outside the source root`);
  if (O === M) throw new Error('refusing --manifest: it is the output directory');
  if (inside(M, O)) throw new Error(`refusing --manifest ${M}: it is inside the staged tree`);

  // every existing component of the build directory, the output and the manifest
  walkComponents(R, build);
  walkComponents(R, O);
  walkComponents(R, M);

  for (const [what, p] of [['--out', O], ['--manifest', M]]) {
    if (path.basename(p).toLowerCase() === OWNER) throw new Error(`refusing ${what} ${p}: ${OWNER} is a reserved name, and the marker may not be the output or the manifest`);
  }
  let buildStat = null;
  try { buildStat = fs.lstatSync(build); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (buildStat) {
    const owner = readOwner(build);
    if (!owner) throw new Error(`refusing ${build}: it exists and was not created by this tool (no ${OWNER}); delete it yourself if it is disposable`);
    if (owner.out !== path.basename(O) || owner.manifest !== path.basename(M)) throw new Error(`refusing ${build}: it is marked as holding ${JSON.stringify(owner.out)} and ${JSON.stringify(owner.manifest)}, not ${path.basename(O)} and ${path.basename(M)}`);
    if (fs.existsSync(O)) {
      const st = fs.lstatSync(O);
      if (st.isSymbolicLink() || !st.isDirectory()) throw new Error(`refusing --out ${O}: it is not a directory`);
    }
    if (fs.existsSync(M) && !fs.lstatSync(M).isFile()) throw new Error(`refusing --manifest ${M}: it is not a regular file`);
  }
  return { root: R, build, outDir: O, manifestPath: M, relBuild: path.relative(R, build) || '.', relOut: path.relative(R, O), relManifest: path.relative(R, M) };
}

/* Create the build directory and its marker, then the output directory. Only a directory this file names is emptied. */
export function prepareOut({ build, outDir, manifestPath }) {
  if (!fs.existsSync(build)) fs.mkdirSync(build, { recursive: true });
  const ownerPath = path.join(build, OWNER);
  // guardTargets has already looked at the marker; this is the second look, so a symlink cannot be written through even
  // if something changed between the two calls
  let st = null;
  try { st = fs.lstatSync(ownerPath); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (st) {
    if (st.isSymbolicLink() || !st.isFile()) throw new Error(`refusing ${build}: ${OWNER} is not a regular file this tool wrote`);
    fs.rmSync(ownerPath);
  }
  if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
  if (fs.existsSync(manifestPath)) fs.rmSync(manifestPath, { force: true });
  fs.writeFileSync(ownerPath, JSON.stringify({ tool: TOOL_ID, out: path.basename(outDir), manifest: path.basename(manifestPath) }, null, 2) + '\n', { flag: 'wx' });
  fs.mkdirSync(outDir, { recursive: true });
}

/* A directory the validator is willing to read: ours, in a build directory this tool marked, inside the source root. */
export function guardStaged({ root, dir, manifestPath }) {
  const R = fs.realpathSync(root), D = path.resolve(dir);
  const inside = (child, parent) => child === parent || child.startsWith(parent + path.sep);
  if (!fs.existsSync(D)) throw new Error(`no staged tree at ${D}`);
  if (inside(R, D) || D === R) throw new Error(`refusing to read ${D}: it is the source root or contains it`);
  if (!inside(D, R)) throw new Error(`refusing to read ${D}: it is outside the source root`);
  walkComponents(R, path.dirname(D));
  const st = fs.lstatSync(D);
  if (st.isSymbolicLink() || !st.isDirectory()) throw new Error(`${D} is not a directory`);
  const build = path.dirname(D);
  const owner = readOwner(build);
  if (!owner) throw new Error(`${D} has no ${OWNER} in its directory: it is not a staging directory this tool made`);
  if (owner.out !== path.basename(D)) throw new Error(`${OWNER} names ${JSON.stringify(owner.out)}, not ${path.basename(D)}`);
  // the manifest is the other file this tool reads out of the build directory: same rule, so a symlinked manifest cannot
  // point the check at a file somewhere else
  if (manifestPath) {
    const M = path.resolve(manifestPath);
    if (path.dirname(M) !== build) throw new Error(`refusing --manifest ${M}: it is not in the build directory ${build}`);
    if (path.basename(M).toLowerCase() === OWNER) throw new Error(`refusing --manifest ${M}: ${OWNER} is a reserved name`);
    let st = null;
    try { st = fs.lstatSync(M); } catch (e) { throw new Error(`refusing --manifest ${M}: ${e.code === 'ENOENT' ? 'it does not exist' : e.message}`); }
    if (st.isSymbolicLink()) throw new Error(`refusing --manifest ${M}: it is a symlink`);
    if (!st.isFile()) throw new Error(`refusing --manifest ${M}: it is not a regular file`);
    if (owner.manifest !== path.basename(M)) throw new Error(`${OWNER} names ${JSON.stringify(owner.manifest)} as the manifest, not ${path.basename(M)}`);
  }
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
  if (['documented', 'conditional', 'owner-accepted'].includes(entry.licence) && !/^NOTICE\.md §\S+/.test(ref)) return `a ${entry.licence} entry must point at "NOTICE.md §…", not ${JSON.stringify(ref)}`;
  if (entry.licence === 'undocumented' && ref !== 'none') return 'an undocumented entry must say noticeRef "none"';
  if (entry.profiles !== undefined) {
    if (!Array.isArray(entry.profiles) || !entry.profiles.length) return 'profiles must be a non-empty array when it is present';
    const unknown = entry.profiles.filter(p => !PROFILES[p]);
    if (unknown.length) return `profiles names something that is not a profile: ${unknown.join(', ')}`;
  }
  return null;
}
