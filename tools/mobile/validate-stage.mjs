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
//   the shell is complete    index.html is staged, everything it references is staged, and every file sw.js precaches
//                            is staged. These are checked by name, not by "is it in the allowlist", so removing a
//                            required file from the list and regenerating the manifest does not pass
//   the set of files         equals what the allowlist allows for this profile, no more and no less
//   every file's bytes       are the canonical bytes in the source tree (SHA-256 compared against the checkout); for
//                            index.html, the source plus the Content-Security-Policy that tools/mobile/csp.mjs computes
//   the CSP                  the staged index.html declares it, the manifest records the same policy, and scripts get
//                            neither 'unsafe-inline' nor 'unsafe-eval'
//   nothing restricted       a file whose bytes, shape or name is on tools/mobile/restricted.json is refused, whatever
//                            the allowlist says about it, so a relabelled or renamed asset cannot pass here
//   the manifest             has no duplicate, malformed or contradictory entry and its totals are the real totals
//   excluded paths           are absent, even if some list entry names them (the denylist wins)
//   licences and notices     use known values and point at a checkable NOTICE.md section
//   content/manifest.json    references files that are staged, each with the digest it records, and its counts add up
//   runtime references       every asset path the shipped code asks for is either staged or deliberately excluded
//   the tree                 contains nothing but regular files: no symlinks, no extras, no nested marker
//
// Exit code 0 means the tree may be packaged. Anything else prints every problem found, not just the first.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PROFILES, LICENCES, checkRel, checkEntries, checkLicence, carriedBy, sourceFile, walkFiles, guardStaged, sourceVersions } from './paths.mjs';
import { loadRestricted, restrictedProblem } from './restricted.mjs';
import { stagedBytes as expectedStaged, buildPolicy } from './csp.mjs';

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
const PRODUCTION_RESTRICTED = path.resolve(ROOT, 'tools/mobile/restricted.json');
const restrictedPath = path.resolve(ROOT, opt('--restricted', 'tools/mobile/restricted.json'));
const profile = opt('--profile', null);
const largest = Number(opt('--largest', 10));

if (!profile) { console.error('validate-stage: --profile is required (local, upload or release); the validator does not take the profile from the manifest'); process.exit(2); }
if (!PROFILES[profile]) { console.error(`validate-stage: unknown profile "${profile}"; the profiles are ${Object.keys(PROFILES).join(', ')}`); process.exit(2); }

/* ---------- the allowlist and the restricted list, read independently of what was staged ---------- */
let list, restricted;
try { list = JSON.parse(fs.readFileSync(allowlistPath, 'utf8')); } catch (e) { console.error(`validate-stage: cannot read ${allowlistPath}: ${e.message}`); process.exit(2); }
try { const prod = loadRestricted(PRODUCTION_RESTRICTED); restricted = restrictedPath === PRODUCTION_RESTRICTED ? prod : loadRestricted(restrictedPath, prod); } catch (e) { console.error(`validate-stage: cannot read ${restrictedPath}: ${e.message}`); process.exit(2); }
for (const p of checkEntries(list.entries || [], 'entry')) bad(`allowlist: ${p}`);
for (const e of list.entries || []) { const p = checkLicence(e); if (p) bad(`allowlist: ${e.path}: ${p}`); }
const isExcluded = p => (list.excluded || []).some(x => (x.path.endsWith('/') ? p.startsWith(x.path) : p === x.path));
const allowed = PROFILES[profile];
const expected = new Map(); // path -> allowlist entry
for (const e of list.entries || []) {
  if (!carriedBy(profile, e)) continue; // a public profile leaves it out on purpose; it is not expected in the tree
  if (!allowed.includes(e.licence)) { bad(`allowlist: ${e.path} is ${e.licence}, which profile "${profile}" may not ship`); continue; }
  if (isExcluded(e.path)) { bad(`allowlist: ${e.path} is both an entry and excluded; an excluded path may never ship`); continue; }
  expected.set(e.path, e);
}

/* ---------- the staged tree ---------- */
try { guardStaged({ root, dir, manifestPath }); } catch (e) { console.error(`validate-stage: ${e.message}`); process.exit(1); }
let staged;
try { staged = walkFiles(dir); } catch (e) { bad(e.message); staged = []; }
const stagedSet = new Set(staged);
const stagedBytes = new Map();
for (const p of staged) stagedBytes.set(p, fs.readFileSync(path.join(dir, p)));

for (const p of staged) if (isExcluded(p)) bad(`${p} is staged but the allowlist excludes it`);
for (const p of expected.keys()) if (!stagedSet.has(p)) bad(`${p} is allowed for ${profile} but missing from the staged tree`);
for (const p of staged) if (!expected.has(p)) bad(`${p} is staged but not allowed for profile ${profile}`);

/* ---------- the shell: required by name, so a removed list entry cannot hide a missing file ---------- */
if (!stagedSet.has('index.html')) bad('index.html is not staged, and the app has no entry point without it');
if (!stagedSet.has('sw.js')) bad('sw.js is not staged, so the package has no offline shell');
if (!stagedSet.has('manifest.webmanifest')) bad('manifest.webmanifest is not staged');
const shellRefs = [];
if (stagedSet.has('index.html')) {
  const html = stagedBytes.get('index.html').toString('utf8');
  for (const m of html.matchAll(/(?:src|href)\s*=\s*"([^"]+)"/g)) {
    const u = m[1];
    if (/^(https?:|data:|mailto:|#|\/\/)/.test(u)) continue;
    shellRefs.push(u.replace(/^\.\//, '').split('?')[0]);
  }
  for (const r of shellRefs) if (!stagedSet.has(r)) bad(`index.html loads ${r}, which is not staged`);
}
if (stagedSet.has('sw.js')) {
  const sw = stagedBytes.get('sw.js').toString('utf8');
  const body = (sw.match(/const CRITICAL = \[([\s\S]*?)\];/) || [])[1];
  if (!body) bad('sw.js has no CRITICAL list to check');
  else {
    const critical = [...body.matchAll(/"([^"]+)"/g)].map(m => m[1]).map(u => (u === './' ? 'index.html' : u.replace(/^\.\//, '')));
    for (const c of critical) if (!stagedSet.has(c)) bad(`sw.js precaches ${c}, which is not staged, so install would fail offline`);
  }
}
for (const p of [...shellRefs, 'index.html', 'sw.js', 'manifest.webmanifest']) {
  if (isExcluded(p)) bad(`${p} is part of the app shell and the allowlist excludes it; an essential asset may not be excluded`);
}

/* ---------- the Content-Security-Policy: checked by name, like the shell ---------- */
let stagedPolicy = null;
if (stagedSet.has('index.html')) {
  const html = stagedBytes.get('index.html').toString('utf8');
  const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/);
  if (!m) bad('index.html carries no Content-Security-Policy');
  else {
    stagedPolicy = m[1];
    const first = html.search(/<(script|style|link)\b/i);
    if (first >= 0 && m.index > first) bad('the Content-Security-Policy comes after the first script, style or link, which it would not cover');
    const script = (stagedPolicy.split(';').map(x => x.trim()).find(x => x.startsWith('script-src ')) || '');
    if (!script) bad('the Content-Security-Policy has no script-src');
    if (/'unsafe-inline'|'unsafe-eval'|\*/.test(script)) bad(`the Content-Security-Policy lets scripts run unchecked: ${script}`);
    if (/'unsafe-eval'/.test(stagedPolicy)) bad("the Content-Security-Policy allows 'unsafe-eval'");
  }
}

/* ---------- nothing restricted, whatever the allowlist says ---------- */
for (const p of staged) {
  const why = restrictedProblem(p, stagedBytes.get(p), restricted);
  if (why) bad(`${p} may not be packaged: ${why}`);
}
if (staged.some(p => p.split('/').some(s => s === '.stage-owner'))) bad('the staged tree contains a .stage-owner file; the marker belongs in the build directory, not in the package');

/* ---------- the manifest ---------- */
let man;
try { man = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch (e) { bad(`manifest ${manifestPath}: ${e.message}`); man = null; }
const manifestByPath = new Map();
if (man) {
  for (const key of ['profile', 'appVersion', 'shellCache', 'contentVersion', 'allowlistVersion', 'totals', 'files']) {
    if (!(key in man)) bad(`manifest: missing "${key}"`);
  }
  if (stagedPolicy && man.csp !== stagedPolicy) bad('manifest "csp" does not match the policy the staged index.html carries');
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
  const onDisk = stagedBytes.get(p);
  let buf;
  try { buf = expectedStaged(p, fs.readFileSync(abs)); } catch (e) { bad(`${p}: cannot compute its staged form: ${e.message}`); continue; }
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
  try { cm = JSON.parse(stagedBytes.get(contentManifestPath).toString('utf8')); } catch (e) { bad(`${contentManifestPath}: ${e.message}`); cm = null; }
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
      if (typeof r.sha256 !== 'string' || !/^[0-9a-f]{16}$/.test(r.sha256)) { bad(`${contentManifestPath}: ${r.where} has no 16-hex digest for ${r.file}, so the app cannot verify it`); continue; }
      if (!stagedSet.has(r.file)) {
        if (r.where.startsWith('package')) allPackagesStaged = false;
        if (!isExcluded(r.file)) bad(`${contentManifestPath}: ${r.where} needs ${r.file}, which is neither staged nor excluded`);
        continue;
      }
      const got = short(stagedBytes.get(r.file));
      if (got !== r.sha256) bad(`${contentManifestPath}: ${r.where} records ${r.sha256} for ${r.file}, the bytes hash to ${got}`);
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
const ASSET = /["'`]([A-Za-z0-9_@+.-]+(?:\/[A-Za-z0-9_@+.-]+)*\.(?:json|woff2?|ttf|otf|png|svg|webp|jpg|jpeg|gif|mp3|m4a|webm|css|js))["'`]/g;
const unclassified = new Map();
for (const p of staged) {
  if (!/\.(js|html|css|json)$/.test(p)) continue;
  const text = stagedBytes.get(p).toString('utf8');
  for (const m of text.matchAll(ASSET)) {
    if (m[1].startsWith('http') || m[1].includes('..')) continue;
    // "./projections.js" from js/insights-engine.js is a sibling; "reflection.json" from js/reflect.js is fetched from the
    // document root, which is how the app resolves it
    const sibling = m[1].startsWith('./');
    const rel = m[1].replace(/^\.\//, '');
    const ref = sibling ? path.posix.join(path.posix.dirname(p), rel) : rel;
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
console.log(`  shell complete (index.html, its references, every sw.js CRITICAL entry); no restricted asset; bytes match the source tree, the manifest and the content digests`);
const top = [...sizes].sort((a, b) => b.bytes - a.bytes || byPath(a.path, b.path)).slice(0, largest);
if (top.length) {
  console.log(`  largest ${top.length} contributors:`);
  for (const t of top) console.log(`    ${(t.bytes / 1024).toFixed(0).padStart(6)} KB  ${((t.bytes / total) * 100).toFixed(1).padStart(5)}%  ${t.path}`);
}
