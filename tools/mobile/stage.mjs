#!/usr/bin/env node
// Copies the shipped web files into a directory the packaged app can load, from an explicit allowlist.
//
//   node tools/mobile/stage.mjs                      the `local` profile, into dist/mobile/www
//   node tools/mobile/stage.mjs --profile upload      what may go into a public Actions artifact
//   node tools/mobile/stage.mjs --profile release     what may go into a release build
//   node tools/mobile/stage.mjs --out /tmp/x --quiet
//
// Why a list and not a glob: a js/*.js glob would ship js/learn-visuals.js, which only prototype/index.html uses
// (OFFLINE_CONTENT §3). Every file is named in tools/mobile/allowlist.json, with its licence status.
//
// The licence gate is here, not in a document. An entry whose licence is not allowed by the profile stops the run.
// `local` allows conditional assets; `upload` and `release` do not, because a public artifact is distribution
// (the owner's decision of 2026-12-09, MOBILE_1_PLAN §1.4).
//
// Deterministic: the output directory is emptied first, files are written in sorted order, and the manifest carries no
// timestamp, so two runs produce identical bytes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const ALLOWLIST = path.resolve(ROOT, opt('--allowlist', 'tools/mobile/allowlist.json'));
const profile = opt('--profile', 'local');
const outDir = path.resolve(ROOT, opt('--out', 'dist/mobile/www'));
const manifestPath = path.resolve(ROOT, opt('--manifest', 'dist/mobile/manifest.json'));
const quiet = args.includes('--quiet');

const fail = msg => { console.error('stage: ' + msg); process.exit(1); };
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

const list = JSON.parse(fs.readFileSync(ALLOWLIST, 'utf8'));
const allowed = list.profiles[profile];
if (!allowed) fail(`unknown profile "${profile}"; the allowlist defines ${Object.keys(list.profiles).join(', ')}`);

// 1. the licence gate, before anything is written
const refused = list.entries.filter(e => !allowed.includes(e.licence));
if (refused.length) {
  const byLicence = {};
  for (const e of refused) (byLicence[e.licence] ||= []).push(e.path);
  fail(`profile "${profile}" refuses ${refused.length} entr${refused.length === 1 ? 'y' : 'ies'} whose licence is not allowed ` +
    `(allowed: ${allowed.join(', ')}):\n` +
    Object.entries(byLicence).map(([lic, paths]) => `  ${lic} (${paths.length}): ${paths.slice(0, 6).join(', ')}${paths.length > 6 ? ', …' : ''}`).join('\n') +
    '\nRecord the terms in NOTICE.md, change the status in tools/mobile/allowlist.json, or stage a profile that allows it.');
}

// 2. every listed file must exist
const missing = list.entries.filter(e => !fs.existsSync(path.join(ROOT, e.path)));
if (missing.length) fail(`listed but missing from the repository:\n  ${missing.map(e => e.path).join('\n  ')}`);

// 3. a file under js/ or css/ that is neither listed nor explicitly excluded is a stale allowlist, not a silent omission
const excludedPrefixes = list.excluded.map(x => x.path);
const isExcluded = p => excludedPrefixes.some(x => (x.endsWith('/') ? p.startsWith(x) : p === x));
const listed = new Set(list.entries.map(e => e.path));
const unlisted = [];
for (const dir of ['js', 'css']) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) continue;
  for (const f of fs.readdirSync(abs).sort()) {
    const p = `${dir}/${f}`;
    if (!listed.has(p) && !isExcluded(p) && !f.startsWith('.')) unlisted.push(p);
  }
}

// 4. write
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const files = [];
for (const entry of [...list.entries].sort((a, b) => a.path.localeCompare(b.path))) {
  const src = path.join(ROOT, entry.path);
  const dst = path.join(outDir, entry.path);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const buf = fs.readFileSync(src);
  fs.writeFileSync(dst, buf);
  files.push({ path: entry.path, bytes: buf.length, sha256: sha256(buf), class: entry.class, licence: entry.licence });
}

// 5. the manifest: what was staged, with the version pair it was staged from
const appVersion = (fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8').match(/const APP_VERSION = "([^"]+)"/) || [])[1] || 'unknown';
const shellCache = (fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/const SHELL_CACHE = "([^"]+)"/) || [])[1] || 'unknown';
let contentVersion = 'unknown';
try { contentVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/manifest.json'), 'utf8')).contentVersion || 'unknown'; } catch (e) {}
const manifest = {
  profile,
  appVersion,
  shellCache,
  contentVersion,
  allowlistVersion: list.version,
  totals: { files: files.length, bytes: files.reduce((n, f) => n + f.bytes, 0) },
  files
};
fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

if (!quiet) {
  console.log(`staged ${manifest.totals.files} files (${(manifest.totals.bytes / 1048576).toFixed(2)} MB) into ${path.relative(ROOT, outDir)}`);
  console.log(`profile ${profile}; app ${appVersion}; shell ${shellCache}; content ${contentVersion}`);
  for (const e of list.excluded) if (e.status !== 'not-shipped' && e.status !== 'authoring') console.log(`  not staged: ${e.path} (${e.status})`);
  if (unlisted.length) console.log(`\nwarning: ${unlisted.length} file(s) under js/ or css/ are neither in the allowlist nor excluded:\n  ${unlisted.join('\n  ')}\nAdd each one to tools/mobile/allowlist.json, or to its excluded list with a reason.`);
}
