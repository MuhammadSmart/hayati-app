#!/usr/bin/env node
// Tests for tools/mobile/stage.mjs and validate-stage.mjs. Pure Node, no browser, no network.
//
//   node tools/mobile/stage.test.mjs
//
// Everything runs in a temporary directory: the repository is never written to, and dist/ is not touched.
// Each case says what it is proving, so a failure reads as a sentence rather than a stack trace.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const STAGE = path.join(ROOT, 'tools/mobile/stage.mjs');
const VALIDATE = path.join(ROOT, 'tools/mobile/validate-stage.mjs');
const ALLOWLIST = path.join(ROOT, 'tools/mobile/allowlist.json');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hayati-stage-test-'));

let passed = 0, failed = 0;
const ok = (name, cond, detail) => { if (cond) { passed++; console.log(`  ok   ${name}`); } else { failed++; console.log(`  FAIL ${name}${detail ? ': ' + detail : ''}`); } };
const run = (script, args) => spawnSync(process.execPath, [script, ...args], { cwd: ROOT, encoding: 'utf8' });

const allowlist = JSON.parse(fs.readFileSync(ALLOWLIST, 'utf8'));
const writeAllowlist = (name, mutate) => {
  const copy = JSON.parse(JSON.stringify(allowlist));
  mutate(copy);
  const p = path.join(tmp, name);
  fs.writeFileSync(p, JSON.stringify(copy, null, 2));
  return p;
};
const treeHash = dir => {
  const walk = (abs, rel = '') => fs.readdirSync(abs).sort().flatMap(n => {
    const a = path.join(abs, n), r = rel ? rel + '/' + n : n;
    return fs.statSync(a).isDirectory() ? walk(a, r) : [r + ':' + crypto.createHash('sha256').update(fs.readFileSync(a)).digest('hex')];
  });
  return walk(dir).join('\n');
};

try {
  console.log('stage: determinism');
  const a = path.join(tmp, 'a'), b = path.join(tmp, 'b');
  const mA = path.join(tmp, 'a.manifest.json'), mB = path.join(tmp, 'b.manifest.json');
  const r1 = run(STAGE, ['--out', a, '--manifest', mA, '--quiet']);
  const r2 = run(STAGE, ['--out', b, '--manifest', mB, '--quiet']);
  ok('two runs succeed', r1.status === 0 && r2.status === 0, (r1.stderr || '') + (r2.stderr || ''));
  ok('two runs produce identical bytes', r1.status === 0 && r2.status === 0 && treeHash(a) === treeHash(b));
  const manifestA = JSON.parse(fs.readFileSync(mA, 'utf8'));
  ok('the manifest names the profile, the version pair and the content version',
    manifestA.profile === 'local' && /^\d{4}-\d{2}-\d{2}\.\d+$/.test(manifestA.appVersion) && /^hayati-shell-v\d+$/.test(manifestA.shellCache) && manifestA.contentVersion !== 'unknown',
    JSON.stringify({ profile: manifestA.profile, appVersion: manifestA.appVersion, shellCache: manifestA.shellCache, contentVersion: manifestA.contentVersion }));
  ok('the manifest lists every staged file with a sha256',
    manifestA.files.length > 0 && manifestA.files.every(f => /^[0-9a-f]{64}$/.test(f.sha256)));

  console.log('validate: a clean tree passes');
  const v1 = run(VALIDATE, ['--dir', a, '--manifest', mA]);
  ok('validate accepts the staged tree', v1.status === 0, v1.stderr);

  console.log('validate: what the app loads must be present');
  fs.rmSync(path.join(a, 'js/app.js'));
  const v2 = run(VALIDATE, ['--dir', a, '--manifest', mA]);
  ok('a missing js/app.js is refused', v2.status !== 0 && /js\/app\.js/.test(v2.stderr), v2.stderr);

  console.log('validate: nothing outside the allowlist');
  const c = path.join(tmp, 'c'), mc = path.join(tmp, 'c.manifest.json');
  run(STAGE, ['--out', c, '--manifest', mc, '--quiet']);
  fs.mkdirSync(path.join(c, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(c, 'docs', 'x.md'), 'x');
  const v3 = run(VALIDATE, ['--dir', c, '--manifest', mc]);
  ok('an extra docs/ file is refused', v3.status !== 0 && /docs\/x\.md/.test(v3.stderr), v3.stderr);

  console.log('validate: the restricted geometry');
  const d = path.join(tmp, 'd'), md = path.join(tmp, 'd.manifest.json');
  run(STAGE, ['--out', d, '--manifest', md, '--quiet']);
  fs.mkdirSync(path.join(d, 'quran'), { recursive: true });
  fs.writeFileSync(path.join(d, 'quran/ayah-boxes.json'), '{}');
  const v4 = run(VALIDATE, ['--dir', d, '--manifest', md]);
  ok('ayah-boxes.json is refused by name', v4.status !== 0 && /restricted/.test(v4.stderr) && /ayah-boxes/.test(v4.stderr), v4.stderr);

  console.log('validate: the manifest must match the bytes');
  const e = path.join(tmp, 'e'), me = path.join(tmp, 'e.manifest.json');
  run(STAGE, ['--out', e, '--manifest', me, '--quiet']);
  fs.appendFileSync(path.join(e, 'js/today.js'), '\n');
  const v5 = run(VALIDATE, ['--dir', e, '--manifest', me]);
  ok('a file edited after staging is refused', v5.status !== 0 && /today\.js/.test(v5.stderr), v5.stderr);

  console.log('stage: the licence gate');
  const withUndocumented = writeAllowlist('undocumented.json', l => {
    l.entries.push({ path: 'hadith.json', class: 'B', licence: 'undocumented', noticeRef: 'none' });
  });
  const f = path.join(tmp, 'f');
  const rUp = run(STAGE, ['--profile', 'upload', '--allowlist', withUndocumented, '--out', f, '--quiet']);
  ok('an undocumented entry stops the upload profile', rUp.status !== 0 && /hadith\.json/.test(rUp.stderr), rUp.stderr);
  const f2 = path.join(tmp, 'f2');
  const rLocal = run(STAGE, ['--profile', 'local', '--allowlist', withUndocumented, '--out', f2, '--quiet']);
  ok('the same entry is refused by the local profile too (undocumented is never allowed)', rLocal.status !== 0 && /hadith\.json/.test(rLocal.stderr), rLocal.stderr);
  const withConditional = writeAllowlist('conditional.json', l => {
    l.entries.push({ path: 'fonts/Amiri-400-arabic.woff2', class: 'B', licence: 'conditional', noticeRef: 'NOTICE.md §2' });
  });
  const g = path.join(tmp, 'g');
  const rCond = run(STAGE, ['--profile', 'local', '--allowlist', withConditional, '--out', g, '--quiet']);
  ok('a conditional entry is allowed locally', rCond.status === 0, rCond.stderr);
  const g2 = path.join(tmp, 'g2');
  const rCondUp = run(STAGE, ['--profile', 'upload', '--allowlist', withConditional, '--out', g2, '--quiet']);
  ok('the same conditional entry is refused for upload', rCondUp.status !== 0 && /Amiri-400-arabic/.test(rCondUp.stderr), rCondUp.stderr);

  console.log('stage: a stale allowlist is refused, not silently shipped');
  const withMissing = writeAllowlist('missing.json', l => {
    l.entries.push({ path: 'js/does-not-exist.js', class: 'A', licence: 'project', noticeRef: 'project' });
  });
  const h = path.join(tmp, 'h');
  const rMissing = run(STAGE, ['--allowlist', withMissing, '--out', h, '--quiet']);
  ok('a listed file that is missing stops the run', rMissing.status !== 0 && /does-not-exist/.test(rMissing.stderr), rMissing.stderr);

  console.log('stage: an unlisted js/ file is reported');
  const stray = path.join(ROOT, 'js/zz-stage-test-stray.js');
  fs.writeFileSync(stray, '// temporary\n');
  try {
    const i = path.join(tmp, 'i');
    const rStray = run(STAGE, ['--out', i]);
    ok('an unlisted js/ file produces a warning naming it', /zz-stage-test-stray\.js/.test(rStray.stdout + rStray.stderr), rStray.stdout);
    ok('and does not stop the run', rStray.status === 0, rStray.stderr);
  } finally { fs.rmSync(stray, { force: true }); }

  console.log('the staged page is the repository page');
  const j = path.join(tmp, 'j');
  run(STAGE, ['--out', j, '--manifest', path.join(tmp, 'j.manifest.json'), '--quiet']);
  ok('staged index.html equals index.html',
    fs.readFileSync(path.join(j, 'index.html')).equals(fs.readFileSync(path.join(ROOT, 'index.html'))));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(path.join(ROOT, 'dist'), { recursive: true, force: true });
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
