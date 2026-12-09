#!/usr/bin/env node
// Checks a staged tree before anything packages it.
//
//   node tools/mobile/validate-stage.mjs                    dist/mobile/www against dist/mobile/manifest.json
//   node tools/mobile/validate-stage.mjs --dir X --manifest Y
//
// What it refuses, in the order it checks:
//   1. a file the app loads is missing (every <script src>/<link href> in index.html, every sw.js CRITICAL entry);
//   2. a file in the output that the allowlist does not name, including anything under an excluded path;
//   3. a restricted file (the Quran geometry and its fixture) anywhere in the output;
//   4. the staged index.html differing from the repository's;
//   5. the manifest not matching the bytes on disk (a file edited after staging);
//   6. a licence status the profile does not allow, re-checked against the allowlist rather than trusted from the manifest.
//
// Exit code 0 means the tree is what the allowlist says it is. Nothing here writes outside stdout.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const dir = path.resolve(ROOT, opt('--dir', 'dist/mobile/www'));
const manifestPath = path.resolve(ROOT, opt('--manifest', 'dist/mobile/manifest.json'));

const problems = [];
const note = (kind, msg) => problems.push(`${kind}: ${msg}`);
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

if (!fs.existsSync(manifestPath)) { console.error(`validate-stage: no manifest at ${path.relative(ROOT, manifestPath)}. Run "npm run mobile:stage" first.`); process.exit(1); }
if (!fs.existsSync(dir)) { console.error(`validate-stage: no staged tree at ${path.relative(ROOT, dir)}.`); process.exit(1); }

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const allowlist = JSON.parse(fs.readFileSync(path.resolve(ROOT, opt('--allowlist', 'tools/mobile/allowlist.json')), 'utf8'));
const listed = new Map(allowlist.entries.map(e => [e.path, e]));
const excludedPrefixes = allowlist.excluded.map(x => x.path);

// every file actually present, relative and with forward slashes
const walk = (abs, rel = '') => {
  const out = [];
  for (const name of fs.readdirSync(abs).sort()) {
    const a = path.join(abs, name), r = rel ? `${rel}/${name}` : name;
    const st = fs.statSync(a);
    if (st.isDirectory()) out.push(...walk(a, r)); else out.push(r);
  }
  return out;
};
const present = walk(dir);
const presentSet = new Set(present);
const isExcluded = p => excludedPrefixes.some(x => (x.endsWith('/') ? p.startsWith(x) : p === x));

// 1. what the app loads must be there
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const loaded = new Set();
for (const m of indexHtml.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]+)"/g)) {
  const ref = m[1];
  if (/^(https?:)?\/\//.test(ref) || ref.startsWith('data:') || ref.startsWith('#')) continue;
  loaded.add(ref.replace(/^\.\//, ''));
}
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const criticalMatch = sw.match(/const CRITICAL = \[([\s\S]*?)\];/);
if (!criticalMatch) note('sw.js', 'CRITICAL array not found; the offline shell contract cannot be checked');
else for (const m of criticalMatch[1].matchAll(/"([^"]+)"/g)) {
  const ref = m[1].replace(/^\.\//, '');
  if (ref && ref !== '') loaded.add(ref);
}
for (const ref of [...loaded].sort()) {
  if (!presentSet.has(ref)) note('missing', `${ref} is loaded by index.html or sw.js CRITICAL but is not in the staged tree`);
}

// 2. nothing that is not in the allowlist
for (const p of present) {
  if (!listed.has(p)) note('not-allowed', `${p} is in the staged tree but not in the allowlist`);
  if (isExcluded(p)) note('excluded', `${p} is in the staged tree and the allowlist excludes that path`);
}

// 3. the restricted geometry, named explicitly so the failure says what it is
for (const bad of ['quran/ayah-boxes.json', 'tests/fixtures/ayah-rects.json']) {
  if (presentSet.has(bad)) note('restricted', `${bad} is in the staged tree. It is the Quran Foundation geometry; it must never be packaged.`);
}
for (const p of present) {
  if (/(^|\/)ayah-rects(-[^/]*)?\.json$/.test(p) && p !== 'tests/fixtures/ayah-rects-synthetic.json') {
    note('restricted', `${p} looks like derived ayah geometry and must not be packaged`);
  }
}

// 4. the staged page is the repository's page
if (presentSet.has('index.html')) {
  const a = fs.readFileSync(path.join(ROOT, 'index.html')), b = fs.readFileSync(path.join(dir, 'index.html'));
  if (!a.equals(b)) note('changed', 'staged index.html differs from the repository index.html');
}

// 5. the manifest describes the bytes that are there
const declared = new Map((manifest.files || []).map(f => [f.path, f]));
for (const [p, f] of declared) {
  if (!presentSet.has(p)) { note('manifest', `${p} is in the manifest but not in the tree`); continue; }
  const buf = fs.readFileSync(path.join(dir, p));
  if (buf.length !== f.bytes) note('manifest', `${p} is ${buf.length} bytes, the manifest says ${f.bytes}`);
  else if (sha256(buf) !== f.sha256) note('manifest', `${p} has a different SHA-256 than the manifest records`);
}
for (const p of present) if (!declared.has(p)) note('manifest', `${p} is in the tree but not in the manifest`);

// 6. the licence gate, re-checked from the allowlist, not from the manifest
const allowedLicences = allowlist.profiles[manifest.profile];
if (!allowedLicences) note('profile', `the manifest names profile "${manifest.profile}", which the allowlist does not define`);
else for (const p of present) {
  const entry = listed.get(p);
  if (entry && !allowedLicences.includes(entry.licence)) {
    note('licence', `${p} is ${entry.licence} and profile "${manifest.profile}" allows only ${allowedLicences.join(', ')}`);
  }
}

if (problems.length) {
  console.error(`validate-stage: ${problems.length} problem${problems.length === 1 ? '' : 's'} in ${path.relative(ROOT, dir)}\n  ` + problems.join('\n  '));
  process.exit(1);
}
console.log(`validate-stage: ${present.length} files, ${(manifest.totals ? manifest.totals.bytes : 0)} bytes, profile ${manifest.profile}; ` +
  `${loaded.size} loaded paths present; nothing outside the allowlist; no restricted file.`);
