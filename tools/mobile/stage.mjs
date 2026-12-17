#!/usr/bin/env node
// Copies the shipped web files into a directory the packaged app can load, from an explicit allowlist.
//
//   node tools/mobile/stage.mjs                        the `local` profile, into dist/mobile/www
//   node tools/mobile/stage.mjs --profile upload        what may go into a public Actions artifact
//   node tools/mobile/stage.mjs --profile release       what may go into a release build
//   node tools/mobile/stage.mjs --root DIR --out DIR/dist/mobile/www --manifest DIR/dist/mobile/manifest.json
//   node tools/mobile/stage.mjs --allowlist PATH        another list, for tests in a fixture tree
//
// Why a list and not a glob: a js/*.js glob would ship js/learn-visuals.js, which only prototype/index.html uses
// (OFFLINE_CONTENT §3). Every file is named in tools/mobile/allowlist.json, with its licence status.
//
// The licence gate is here, not in a document. An entry whose licence the profile does not allow stops the run before
// anything is written: `local` allows conditional assets, `upload` and `release` do not, because a public artifact is
// distribution (the owner's decision of 2026-12-09, MOBILE_1_PLAN §1.4).
//
// Every path rule lives in tools/mobile/paths.mjs, shared with the validator. The output and the manifest must both sit
// in one build directory that this tool owns and marks, inside the source root, with no symlink on the way; nothing
// outside that directory is ever removed. A file whose bytes are on the restricted list is refused before it is copied.
//
// One file is not copied as it is: index.html gains the packaged app's Content-Security-Policy (tools/mobile/csp.mjs),
// computed from the source on every run. The web page itself carries none.
//
// Deterministic: the output directory is emptied, files are written in sorted order, and the manifest carries no
// timestamp, so two runs produce identical bytes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PROFILES, LICENCES, INCOMPLETE_PROFILES, checkRel, checkEntries, checkLicence, carriedBy, sourceFile, guardTargets, prepareOut, sourceVersions } from './paths.mjs';
import { loadRestricted, restrictedProblem } from './restricted.mjs';
import { stagedBytes, buildPolicy } from './csp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const quiet = args.includes('--quiet');
const fail = msg => { console.error('stage: ' + msg); process.exit(1); };
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0); // byte order, not locale order

const root = path.resolve(ROOT, opt('--root', '.'));
const allowlistPath = path.resolve(ROOT, opt('--allowlist', 'tools/mobile/allowlist.json'));
const PRODUCTION_RESTRICTED = path.resolve(ROOT, 'tools/mobile/restricted.json');
const restrictedPath = path.resolve(ROOT, opt('--restricted', 'tools/mobile/restricted.json'));
const profile = opt('--profile', 'local');
const outDir = path.resolve(root, opt('--out', 'dist/mobile/www'));
const manifestPath = path.resolve(root, opt('--manifest', 'dist/mobile/manifest.json'));

if (!fs.existsSync(allowlistPath)) fail(`no allowlist at ${allowlistPath}`);
let list, restricted;
try { list = JSON.parse(fs.readFileSync(allowlistPath, 'utf8')); } catch (e) { fail(`the allowlist is not valid JSON: ${e.message}`); }
try { const prod = loadRestricted(PRODUCTION_RESTRICTED); restricted = restrictedPath === PRODUCTION_RESTRICTED ? prod : loadRestricted(restrictedPath, prod); } catch (e) { fail(`the restricted list ${restrictedPath}: ${e.message}`); }

// 1. the list itself: shape, paths, licences
const allowed = PROFILES[profile];
if (!allowed) fail(`unknown profile "${profile}"; the profiles are ${Object.keys(PROFILES).join(', ')}`);
if (!Array.isArray(list.entries) || !Array.isArray(list.excluded)) fail('the allowlist needs an "entries" array and an "excluded" array');
const shape = [...checkEntries(list.entries, 'entry'), ...checkEntries(list.excluded.filter(x => !x.path.endsWith('/')), 'excluded path')];
for (const e of list.entries) { const bad = checkLicence(e); if (bad) shape.push(`${e.path}: ${bad}`); }
for (const x of list.excluded) if (x.path.endsWith('/') ? checkRel(x.path.slice(0, -1)) : null) shape.push(`excluded path ${x.path}: not a canonical prefix`);
if (shape.length) fail(`the allowlist has ${shape.length} problem(s):\n  ${shape.join('\n  ')}`);

// 2. the licence gate, before anything is written. An entry this profile may not carry at all is left out rather than
// treated as a licence refusal; an entry it may carry whose licence the profile does not allow is still refused.
const carried = list.entries.filter(e => carriedBy(profile, e));
const skipped = list.entries.filter(e => !carriedBy(profile, e));
const refused = carried.filter(e => !allowed.includes(e.licence));
if (refused.length) {
  const byLicence = {};
  for (const e of refused) (byLicence[e.licence] ||= []).push(e.path);
  fail(`profile "${profile}" refuses ${refused.length} entr${refused.length === 1 ? 'y' : 'ies'} whose licence is not allowed ` +
    `(allowed: ${allowed.join(', ')}):\n` +
    Object.entries(byLicence).map(([lic, paths]) => `  ${lic} (${paths.length}): ${paths.slice(0, 6).join(', ')}${paths.length > 6 ? ', …' : ''}`).join('\n') +
    '\nRecord the terms in NOTICE.md, change the status in tools/mobile/allowlist.json, or stage a profile that allows it.');
}

// 3. an excluded path may never also be an entry: the denylist wins, so this is a list error, not a runtime surprise
const isExcluded = p => list.excluded.some(x => (x.path.endsWith('/') ? p.startsWith(x.path) : p === x.path));
const contradictory = list.entries.filter(e => isExcluded(e.path)).map(e => e.path);
if (contradictory.length) fail(`these entries are also excluded, and an excluded path may never ship:\n  ${contradictory.join('\n  ')}`);

// 4. targets: one build directory this tool owns, inside the source root, with no symlink on the way
let target;
try { target = guardTargets({ root, outDir, manifestPath }); } catch (e) { fail(e.message); }
const insideBuild = p => p === target.relOut || p.startsWith(target.relBuild + '/');
const inBuild = list.entries.filter(e => insideBuild(e.path)).map(e => e.path);
if (inBuild.length) fail(`these entries live inside the build directory, which is output and never a source:\n  ${inBuild.join('\n  ')}`);

// 5. every listed file: canonical, no symlink, regular, readable, and not on the restricted list
const sources = [];
for (const entry of [...carried].sort(byPath)) {
  let abs, buf;
  try { abs = sourceFile(root, entry.path); buf = fs.readFileSync(abs); } catch (e) { fail(`listed but unusable: ${e.message}`); }
  const bad = restrictedProblem(entry.path, buf, restricted);
  if (bad) fail(`refusing to stage ${entry.path}: ${bad}`);
  // index.html gains the Content-Security-Policy here (tools/mobile/csp.mjs); every other file is copied byte for byte
  let out;
  try { out = stagedBytes(entry.path, buf); } catch (e) { fail(`cannot add the Content-Security-Policy to ${entry.path}: ${e.message}`); }
  sources.push({ entry, abs, buf: out, source: buf });
}

// 6. a file under js/ or css/ that is neither listed nor excluded is a stale allowlist: fail closed, do not warn and ship
const unlisted = [];
for (const dir of ['js', 'css']) {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) continue;
  for (const f of fs.readdirSync(abs).sort()) {
    const p = `${dir}/${f}`;
    if (!list.entries.some(e => e.path === p) && !isExcluded(p) && !f.startsWith('.')) unlisted.push(p);
  }
}
if (unlisted.length) fail(`${unlisted.length} file(s) under js/ or css/ are neither in the allowlist nor excluded, so they would be left out of the package:\n  ` +
  `${unlisted.join('\n  ')}\nAdd each one to tools/mobile/allowlist.json, or to its excluded list with a reason.`);

// 7. write
try { prepareOut(target); } catch (e) { fail(e.message); }
const files = [];
for (const { entry, buf } of sources) {
  const dst = path.join(target.outDir, entry.path);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, buf);
  files.push({ path: entry.path, bytes: buf.length, sha256: sha256(buf), class: entry.class, licence: entry.licence });
}

// 8. the manifest: what was staged, with the version pair it was staged from
const versions = sourceVersions(root);
if (!versions.appVersion || !versions.shellCache) fail('cannot read APP_VERSION from js/app.js or SHELL_CACHE from sw.js');
const manifest = {
  profile,
  // A build that carries a conditional asset is an incomplete test build, and says so in the file the app reads.
  // Nothing with this stamp may be published: upload and release refuse every conditional entry outright.
  incomplete: INCOMPLETE_PROFILES.includes(profile),
  appVersion: versions.appVersion,
  shellCache: versions.shellCache,
  contentVersion: versions.contentVersion || 'unknown',
  allowlistVersion: list.version,
  totals: { files: files.length, bytes: files.reduce((n, f) => n + f.bytes, 0) },
  // the policy the staged index.html carries, so a reviewer can read it without unpacking the APK
  csp: (() => { const s = sources.find(x => x.entry.path === 'index.html'); return s ? buildPolicy(s.source.toString('utf8')) : null; })(),
  files
};
fs.writeFileSync(target.manifestPath, JSON.stringify(manifest, null, 2) + '\n');

if (!quiet) {
  console.log(`staged ${manifest.totals.files} files (${(manifest.totals.bytes / 1048576).toFixed(2)} MB) into ${target.relOut}`);
  console.log(`profile ${profile}; app ${manifest.appVersion}; shell ${manifest.shellCache}; content ${manifest.contentVersion}`);
  if (manifest.incomplete) console.log("INCOMPLETE TEST BUILD: carries conditional assets, for the owner's own device only, never to be published");
  console.log(`build directory ${target.relBuild}, marked by .stage-owner: only a directory it names is ever rewritten`);
  if (skipped.length) console.log(`left out ${skipped.length} entr${skipped.length === 1 ? 'y' : 'ies'} profile "${profile}" may not carry (${[...new Set(skipped.map(e => e.licence))].join(', ')}); a public package is the app without them`);
  for (const e of list.excluded) if (e.status !== 'not-shipped' && e.status !== 'authoring') console.log(`  not staged: ${e.path} (${e.status})`);
}
