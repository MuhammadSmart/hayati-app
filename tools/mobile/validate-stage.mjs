#!/usr/bin/env node
// Checks a staged tree before it is packaged or uploaded, from the source tree rather than from the staging script's word.
//
//   node tools/mobile/validate-stage.mjs --profile local
//   node tools/mobile/validate-stage.mjs --profile upload --dir dist/mobile/www --manifest dist/mobile/manifest.json
//
// The profile is supplied here, never read from the manifest: the validator decides what a profile may contain and then
// checks the tree against it, so a manifest that claims "local" cannot smuggle a conditional asset into an upload.
//
// What it proves, and why each one is a check rather than a comment:
//   the set of files       equals what the allowlist allows for this profile, no more and no less
//   every file's bytes     are the canonical bytes in the source tree (SHA-256 compared against the checkout)
//   the manifest           has no duplicate, malformed or contradictory entries and its totals are the real totals
//   excluded paths         are absent, even if some list entry names them (the denylist wins)
//   licences and notices   use known values and point at a checkable NOTICE.md section
//   content/manifest.json  references files that are staged and whose recorded digest matches those bytes
//   runtime references     every asset path the shipped code asks for is either staged or deliberately excluded
//   the tree               contains nothing but regular files: no symlinks, no extras
//
// Exit code 0 means the tree may be packaged. Anything else prints every problem found, not just the first.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { MARKER, PROFILES, LICENCES, checkRel, checkEntries, checkLicence, sourceFile, walkFiles, guardStaged, sourceVersions } from './paths.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const problems = [];
const bad = msg => problems.push(msg);
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const short = buf => sha256(buf).slice(0, 16); // the content manifest records the first 16 hex digits
const byPath = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const root = path.resolve(ROOT, opt('--root', '.'));
const dir = path.resolve(root, opt('--dir', 'dist/mobile/www'));
const manifestPath = path.resolve(root, opt('--manifest', 'dist/mobile/manifest.json'));
const allowlistPath = path.resolve(ROOT, opt('--allowlist', 'tools/mobile/allowlist.json'));
const profile = opt('--profile', null);
const largest = Number(opt('--largest', 10));

if (!profile) { console.error('validate-stage: --profile is required (local, upload or release); the validator does not take the profile from the manifest'); process.exit(2); }
if (!PROFILES[profile]) { console.error(`validate-stage: unknown profile "${profile}"; the profiles are ${Object.keys(PROFILES).join(', ')}`); process.exit(2); }

/* ---------- the allowlist, read independently of what was staged ---------- */
let list;
try { list = JSON.parse(fs.readFileSync(allowlistPath, 'utf8')); } catch (e) { console.error(`validate-stage: cannot read ${allowlistPath}: ${e.message}`); process.exit(2); }
for (const p of checkEntries(list.entries || [], 'entry')) bad(`allowlist: ${p}`);
for (const e of list.entries || []) { const p = checkLicence(e); if (p) bad(`allowlist: ${e.path}: ${p}`); }
const isExcluded = p => (list.excluded || []).some(x => (x.path.endsWith('/') ? p.startsWith(x.path) : p === x.path));
const allowed = PROFILES[profile];
const expected = new Map(); // path -> allowlist entry
for (const e of list.entries || []) {
  if (!allowed.includes(e.licence)) { bad(`allowlist: ${e.path} is ${e.licence}, which profile "${profile}" may not ship`); continue; }
  if (isExcluded(e.path)) { bad(`allowlist: ${e.path} is both an entry and excluded; an excluded path may never ship`); continue; }
  expected.set(e.path, e);
}

/* ---------- the staged tree ---------- */
let staged;
try { guardStaged({ root, dir }); } catch (e) { console.error(`validate-stage: ${e.message}`); process.exit(1); }
try { staged = walkFiles(dir, { skip: new Set([MARKER]) }); } catch (e) { bad(e.message); staged = []; }
const stagedSet = new Set(staged);

for (const p of staged) if (isExcluded(p)) bad(`${p} is staged but the allowlist excludes it`);
for (const p of expected.keys()) if (!stagedSet.has(p)) bad(`${p} is allowed for ${profile} but missing from the staged tree`);
for (const p of staged) if (!expected.has(p)) bad(`${p} is staged but not allowed for profile ${profile}`);

/* ---------- the manifest ---------- */
let man;
try { man = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch (e) { bad(`manifest ${manifestPath}: ${e.message}`); man = null; }
const manifestByPath = new Map();
if (man) {
  for (const key of ['profile', 'appVersion', 'shellCache', 'contentVersion', 'allowlistVersion', 'totals', 'files']) {
    if (!(key in man)) bad(`manifest: missing "${key}"`);
  }
  if (man.profile !== profile) bad(`manifest says profile ${JSON.stringify(man.profile)} but the tree is being validated as ${profile}`);
  const versions = sourceVersions(root);
  for (const [k, v] of [['appVersion', versions.appVersion], ['shellCache', versions.shellCache], ['contentVersion', versions.contentVersion]]) {
    if (v && man[k] !== v) bad(`manifest ${k} is ${JSON.stringify(man[k])} but the source tree says ${JSON.stringify(v)}`);
  }
  if (list.version && man.allowlistVersion !== list.version) bad(`manifest allowlistVersion is ${JSON.stringify(man.allowlistVersion)} but the allowlist is ${JSON.stringify(list.version)}`);
  if (!Array.isArray(man.files)) bad('manifest: "files" is not an array');
  else {
    for (const p of checkEntries(man.files, 'manifest entry')) bad(`manifest: ${p}`);
    let bytes = 0;
    for (const f of man.files) {
      if (!f || typeof f !== 'object') { bad('manifest: a file entry is not an object'); continue; }
      if (!/^[0-9a-f]{64}$/.test(String(f.sha256))) bad(`manifest: ${JSON.stringify(f.path)} has a malformed sha256`);
      if (!Number.isInteger(f.bytes) || f.bytes < 0) bad(`manifest: ${JSON.stringify(f.path)} has a malformed byte count`);
      else bytes += f.bytes;
      if (!LICENCES.includes(f.licence)) bad(`manifest: ${JSON.stringify(f.path)} has licence ${JSON.stringify(f.licence)}`);
      if (typeof f.class !== 'string' || !f.class) bad(`manifest: ${JSON.stringify(f.path)} has no class`);
      if (f.path && manifestByPath.has(f.path)) bad(`manifest: ${f.path} appears twice`);
      if (f.path) manifestByPath.set(f.path, f);
    }
    if (!man.totals || man.totals.files !== man.files.length) bad(`manifest totals.files is ${JSON.stringify(man.totals && man.totals.files)} but there are ${man.files.length} entries`);
    if (!man.totals || man.totals.bytes !== bytes) bad(`manifest totals.bytes is ${JSON.stringify(man.totals && man.totals.bytes)} but the entries add up to ${bytes}`);
  }
  for (const p of manifestByPath.keys()) if (!stagedSet.has(p)) bad(`manifest lists ${p}, which is not staged`);
  for (const p of staged) if (!manifestByPath.has(p)) bad(`${p} is staged but not in the manifest`);
}

/* ---------- every staged file: canonical source bytes, recorded digest, licence agreement ---------- */
const sizes = [];
for (const p of staged) {
  let abs;
  try { abs = sourceFile(root, p); } catch (e) { bad(`staged file has no canonical source: ${e.message}`); continue; }
  const buf = fs.readFileSync(abs), onDisk = fs.readFileSync(path.join(dir, p));
  if (buf.length !== onDisk.length) bad(`${p}: staged ${onDisk.length} bytes, source is ${buf.length}`);
  if (sha256(buf) !== sha256(onDisk)) bad(`${p}: staged bytes differ from the source tree`);
  const f = manifestByPath.get(p);
  if (f) {
    if (f.sha256 !== sha256(onDisk)) bad(`${p}: manifest digest does not match the staged bytes`);
    if (f.bytes !== onDisk.length) bad(`${p}: manifest says ${f.bytes} bytes, the file is ${onDisk.length}`);
    const e = expected.get(p);
    if (e && f.licence !== e.licence) bad(`${p}: manifest licence ${f.licence} disagrees with the allowlist (${e.licence})`);
    if (e && f.class !== e.class) bad(`${p}: manifest class ${f.class} disagrees with the allowlist (${e.class})`);
  }
  sizes.push({ path: p, bytes: onDisk.length });
}

/* ---------- content/manifest.json: the files the app loads at runtime, and the digests it checks them against ---------- */
const contentManifestPath = 'content/manifest.json';
if (stagedSet.has(contentManifestPath)) {
  let cm;
  try { cm = JSON.parse(fs.readFileSync(path.join(dir, contentManifestPath), 'utf8')); } catch (e) { bad(`${contentManifestPath}: ${e.message}`); cm = null; }
  if (cm) {
    const refs = [];
    const push = (where, o) => { if (!o || typeof o !== 'object' || typeof o.file !== 'string') bad(`${contentManifestPath}: ${where} has no file`); else refs.push({ where, ...o }); };
    push('featured', cm.featured);
    for (const [i, p] of (Array.isArray(cm.paths) ? cm.paths : []).entries()) push(`paths[${i}]`, p);
    for (const p of (Array.isArray(cm.packages) ? cm.packages : [])) push(`package ${p && p.id}`, p);
    let allPackagesStaged = true;
    for (const r of refs) {
      const bad2 = checkRel(r.file);
      if (bad2) { bad(`${contentManifestPath}: ${r.where} file ${JSON.stringify(r.file)} ${bad2}`); continue; }
      if (!stagedSet.has(r.file)) {
        if (r.where.startsWith('package')) allPackagesStaged = false;
        if (!isExcluded(r.file)) bad(`${contentManifestPath}: ${r.where} needs ${r.file}, which is neither staged nor excluded`);
        continue;
      }
      if (typeof r.sha256 === 'string') {
        const got = short(fs.readFileSync(path.join(dir, r.file)));
        if (got !== r.sha256) bad(`${contentManifestPath}: ${r.where} records ${r.sha256} for ${r.file}, the bytes hash to ${got}`);
      }
    }
    if (allPackagesStaged && Array.isArray(cm.packages)) {
      const counts = cm.packages.reduce((n, p) => n + (p.count || 0), 0);
      const published = cm.packages.reduce((n, p) => n + (p.published || 0), 0);
      if (cm.items !== counts) bad(`${contentManifestPath}: items is ${cm.items}, the packages add up to ${counts}`);
      if (cm.published !== published) bad(`${contentManifestPath}: published is ${cm.published}, the packages add up to ${published}`);
    }
  }
} else bad(`${contentManifestPath} is not staged, so the app has no content index`);

/* ---------- runtime asset references: nothing the shipped code asks for may be unclassified ---------- */
const ASSET = /["'`]([A-Za-z0-9_@+.-]+(?:\/[A-Za-z0-9_@+.-]+)+\.(?:json|woff2?|ttf|otf|png|svg|webp|jpg|jpeg|gif|mp3|m4a|webm|css|js))["'`]/g;
const unclassified = new Map();
for (const p of staged) {
  if (!/\.(js|html|css|json)$/.test(p)) continue;
  const text = fs.readFileSync(path.join(dir, p), 'utf8');
  for (const m of text.matchAll(ASSET)) {
    if (m[1].startsWith('http') || m[1].includes('..')) continue;
    // a reference without a directory is a sibling of the file that asks for it (./projections.js from js/insights-engine.js)
    const rel = m[1].replace(/^\.\//, '');
    const ref = rel.includes('/') ? rel : path.posix.join(path.posix.dirname(p), rel);
    if (stagedSet.has(ref) || isExcluded(ref) || isExcluded(rel)) continue;
    if (!unclassified.has(ref)) unclassified.set(ref, new Set());
    unclassified.get(ref).add(p);
  }
}
for (const [ref, from] of [...unclassified].sort(byPath)) {
  bad(`${ref} is referenced by ${[...from].sort(byPath).join(', ')} but is neither staged nor excluded; classify it in the allowlist`);
}

/* ---------- report ---------- */
const total = sizes.reduce((n, f) => n + f.bytes, 0);
if (problems.length) {
  console.error(`validate-stage: ${problems.length} problem(s) for profile ${profile} in ${path.relative(root, dir)}\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`validate-stage OK: ${sizes.length} files, ${(total / 1048576).toFixed(2)} MB, profile ${profile}`);
console.log(`  app ${man.appVersion}; shell ${man.shellCache}; content ${man.contentVersion}; allowlist v${man.allowlistVersion}`);
console.log(`  staged bytes match the source tree, the manifest, and content/manifest.json digests`);
const top = [...sizes].sort((a, b) => b.bytes - a.bytes || byPath(a.path, b.path)).slice(0, largest);
if (top.length) {
  console.log(`  largest ${top.length} contributors:`);
  for (const t of top) console.log(`    ${(t.bytes / 1024).toFixed(0).padStart(6)} KB  ${((t.bytes / total) * 100).toFixed(1).padStart(5)}%  ${t.path}`);
}
const excludedBytes = (list.excluded || []).filter(x => x.bytes).reduce((n, x) => n + x.bytes, 0);
if (excludedBytes) console.log(`  not shipped (recorded sizes): ${(excludedBytes / 1048576).toFixed(2)} MB`);
