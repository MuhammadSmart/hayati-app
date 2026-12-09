#!/usr/bin/env node
// Tests for tools/mobile/stage.mjs, validate-stage.mjs and their shared rules in paths.mjs. Pure Node, no browser, no network.
//
//   node tools/mobile/stage.test.mjs
//
// Every case builds its own fixture tree in a temporary directory. The repository is never written to: no test reads or
// deletes dist/, and none of them stages the real app. Each case states the thing it is proving, so a failure reads as a
// sentence. The adversarial cases are the ones the reviewer of #67 asked for: a hostile or mistaken allowlist must stop
// the run before anything is written, and the validator must catch a tree that lies about itself.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkRel, checkEntries, checkLicence, PROFILES } from './paths.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const STAGE = path.join(ROOT, 'tools/mobile/stage.mjs');
const VALIDATE = path.join(ROOT, 'tools/mobile/validate-stage.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hayati-stage-test-'));
process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} });

let passed = 0, failed = 0;
const ok = (name, cond, detail) => { if (cond) { passed++; console.log(`  ok   ${name}`); } else { failed++; console.log(`  FAIL ${name}${detail ? ': ' + detail : ''}`); } };
const run = (script, args) => spawnSync(process.execPath, [script, ...args], { cwd: ROOT, encoding: 'utf8' });
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const short = buf => sha(buf).slice(0, 16);
const read = p => fs.readFileSync(p, 'utf8');
const write = (p, body) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); };

/* ---------- a fixture tree that looks enough like the app for the scripts to run on it ---------- */
function fixture(name, mutate) {
  const d = path.join(tmp, name);
  const pkg = JSON.stringify({ id: 'a', file: 'content/packages/a.json', sha256: short('{"items":[]}'), count: 1, published: 1 });
  write(path.join(d, 'index.html'), '<!doctype html><html><body><div id="main"></div></body></html>');
  write(path.join(d, 'js/app.js'), 'const APP_VERSION = "test.1";\n');
  write(path.join(d, 'js/boot.js'), 'export const boot = 1;\n');
  write(path.join(d, 'sw.js'), 'const SHELL_CACHE = "hayati-shell-test";\n');
  write(path.join(d, 'css/app.css'), 'body{color:#000}\n');
  write(path.join(d, 'content/featured.json'), '{"items":[]}');
  write(path.join(d, 'content/packages/a.json'), '{"items":[]}');
  write(path.join(d, 'content/manifest.json'), JSON.stringify({ contentVersion: 'c1', items: 1, published: 1, featured: { file: 'content/featured.json', sha256: short('{"items":[]}'), count: 0 }, paths: [], packages: [JSON.parse(pkg)] }));
  const list = {
    version: 1,
    entries: [
      { path: 'index.html', class: 'A', licence: 'project', noticeRef: 'project: fixture' },
      { path: 'js/app.js', class: 'A', licence: 'project', noticeRef: 'project: fixture' },
      { path: 'js/boot.js', class: 'A', licence: 'project', noticeRef: 'project: fixture' },
      { path: 'sw.js', class: 'A', licence: 'project', noticeRef: 'project: fixture' },
      { path: 'css/app.css', class: 'A', licence: 'project', noticeRef: 'project: fixture' },
      { path: 'content/manifest.json', class: 'A', licence: 'project', noticeRef: 'project: fixture' },
      { path: 'content/featured.json', class: 'A', licence: 'project', noticeRef: 'project: fixture' },
      { path: 'content/packages/a.json', class: 'A', licence: 'project', noticeRef: 'project: fixture' }
    ],
    excluded: [{ path: 'fonts/', status: 'undocumented', reason: 'no licence record' }]
  };
  if (mutate) mutate({ dir: d, list, write: (rel, body) => write(path.join(d, rel), body) });
  write(path.join(d, 'allowlist.json'), JSON.stringify(list, null, 2));
  return d;
}
const stage = (d, extra = []) => run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', path.join(d, 'dist/www'), '--manifest', path.join(d, 'dist/manifest.json'), ...extra]);
const validate = (d, extra = ['--profile', 'local']) => run(VALIDATE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--dir', path.join(d, 'dist/www'), '--manifest', path.join(d, 'dist/manifest.json'), ...extra]);
const treeHash = dir => {
  const walk = (abs, rel = '') => fs.readdirSync(abs).sort().flatMap(n => {
    const a = path.join(abs, n), r = rel ? rel + '/' + n : n;
    return fs.lstatSync(a).isDirectory() ? walk(a, r) : [r + ':' + sha(fs.readFileSync(a))];
  });
  return walk(dir).join('\n');
};
const says = (res, needle) => (res.stdout + res.stderr).includes(needle);
const failWith = (name, res, needle) => ok(name, res.status !== 0 && says(res, needle), `exit ${res.status}: ${(res.stderr || res.stdout).trim().split('\n')[0]}`);

/* ---------- the shared path rules ---------- */
console.log('\npaths.mjs');
ok('a plain relative path is accepted', checkRel('js/app.js') === null);
for (const [p, why] of [['../x.js', '".."'], ['/etc/passwd', 'absolute'], ['js/../../x', '".."'], ['js\\app.js', 'backslash'], ['js//a.js', 'empty segment'], ['js/', 'ends with a slash'], ['js/a b.js', 'characters outside'], ['', 'non-empty'], ['C:/x.js', 'absolute'], ['js/a\u0000.js', 'control']]) {
  ok(`refuses ${JSON.stringify(p)} (${why})`, checkRel(p) !== null, String(checkRel(p)));
}
ok('refuses a name that is not Unicode NFC', checkRel('js/cafe\u0301.js') !== null);
ok('refuses duplicate entries', checkEntries([{ path: 'a.js' }, { path: 'a.js' }]).some(x => /appears twice/.test(x)));
ok('refuses entries that differ only by case', checkEntries([{ path: 'js/A.js' }, { path: 'js/a.js' }]).some(x => /differ only by case/.test(x)));
ok('accepts a clean list', checkEntries([{ path: 'a.js' }, { path: 'b/c.js' }]).length === 0);
ok('a project entry needs a project reference', checkLicence({ licence: 'project', noticeRef: 'project: mine' }) === null);
ok('a project entry pointing at NOTICE.md is refused', checkLicence({ licence: 'project', noticeRef: 'NOTICE.md §1' }) !== null);
ok('a documented entry needs a NOTICE.md section', checkLicence({ licence: 'documented', noticeRef: 'NOTICE.md §2.1' }) === null);
ok('a documented entry with no section is refused', checkLicence({ licence: 'documented', noticeRef: 'see website' }) !== null);
ok('an undocumented entry must say none', checkLicence({ licence: 'undocumented', noticeRef: 'none' }) === null && checkLicence({ licence: 'undocumented', noticeRef: 'x' }) !== null);
ok('an unknown licence is refused', checkLicence({ licence: 'whatever', noticeRef: 'project: x' }) !== null);
ok('upload and release never allow conditional assets', !PROFILES.upload.includes('conditional') && !PROFILES.release.includes('conditional'));
ok('local allows conditional assets', PROFILES.local.includes('conditional'));

/* ---------- stage.mjs ---------- */
console.log('\nstage.mjs');
{
  const d = fixture('happy');
  const res = stage(d);
  ok('stages a clean fixture', res.status === 0, res.stderr.trim());
  ok('writes the manifest outside the staged tree', fs.existsSync(path.join(d, 'dist/manifest.json')) && !fs.existsSync(path.join(d, 'dist/www/manifest.json')));
  ok('marks the output directory as its own', fs.existsSync(path.join(d, 'dist/www/.stage-owner')));
  const man = JSON.parse(read(path.join(d, 'dist/manifest.json')));
  ok('the manifest records the profile and the version pair', man.profile === 'local' && man.appVersion === 'test.1' && man.shellCache === 'hayati-shell-test' && man.contentVersion === 'c1');
  ok('the manifest totals are the real totals', man.totals.files === man.files.length && man.totals.bytes === man.files.reduce((n, f) => n + f.bytes, 0));
  const manifestBytes = fs.readFileSync(path.join(d, 'dist/manifest.json')), treeBytes = treeHash(path.join(d, 'dist/www'));
  const again = stage(d);
  ok('a second run writes the same manifest bytes', again.status === 0 && fs.readFileSync(path.join(d, 'dist/manifest.json')).equals(manifestBytes));
  ok('and the same tree bytes', again.status === 0 && treeHash(path.join(d, 'dist/www')) === treeBytes);
  const v = validate(d);
  ok('the validator accepts what stage wrote', v.status === 0, (v.stderr || '').trim());
  failWith('the validator refuses a profile the manifest does not claim', validate(d, ['--profile', 'upload']), 'manifest says profile');
  failWith('the validator refuses to guess a profile', run(VALIDATE, ['--root', d, '--dir', path.join(d, 'dist/www'), '--manifest', path.join(d, 'dist/manifest.json')]), '--profile is required');
}
{
  const d = fixture('traversal', ({ list }) => list.entries.push({ path: '../evil.js', class: 'A', licence: 'project', noticeRef: 'project: x' }));
  failWith('refuses an entry that climbs out of the tree', stage(d), '".."');
  ok('and writes nothing', !fs.existsSync(path.join(d, 'dist')));
}
{
  const d = fixture('absolute', ({ list }) => list.entries.push({ path: '/etc/passwd', class: 'A', licence: 'project', noticeRef: 'project: x' }));
  failWith('refuses an absolute entry', stage(d), 'absolute');
}
{
  const d = fixture('symlink', ({ list, dir }) => { fs.symlinkSync('/etc/hostname', path.join(dir, 'js/link.js')); list.entries.push({ path: 'js/link.js', class: 'A', licence: 'project', noticeRef: 'project: x' }); });
  failWith('refuses a symlinked file', stage(d), 'symlink');
  ok('and writes nothing', !fs.existsSync(path.join(d, 'dist')));
}
{
  const d = fixture('dup', ({ list }) => list.entries.push({ path: 'js/app.js', class: 'A', licence: 'project', noticeRef: 'project: x' }));
  failWith('refuses a duplicated entry', stage(d), 'appears twice');
}
{
  const d = fixture('case', ({ list, write }) => { write('js/App.js', 'x'); list.entries.push({ path: 'js/App.js', class: 'A', licence: 'project', noticeRef: 'project: x' }); });
  failWith('refuses entries that differ only by case', stage(d), 'differ only by case');
}
{
  const d = fixture('conditional', ({ list, write }) => { write('mushaf/1.json', '{}'); list.entries.push({ path: 'mushaf/1.json', class: 'B', licence: 'conditional', noticeRef: 'NOTICE.md §9' }); });
  failWith('refuses a conditional asset in the upload profile', stage(d, ['--profile', 'upload']), 'refuses 1 entry');
  ok('and stages it for local, which allows conditional assets', stage(d, ['--profile', 'local']).status === 0);
}
{
  const d = fixture('both', ({ list, write }) => { write('fonts/a.woff2', 'x'); list.entries.push({ path: 'fonts/a.woff2', class: 'B', licence: 'project', noticeRef: 'project: x' }); });
  failWith('refuses an entry that is also excluded', stage(d), 'an excluded path may never ship');
}
{
  /* the manifest order is byte order, not the machine's collation: a Turkish or German locale must not reorder it */
  const d = fixture('order', ({ list, write }) => {
    for (const n of ['B.js', 'Z.js', 'a.js']) { write('js/' + n, 'x'); list.entries.push({ path: 'js/' + n, class: 'A', licence: 'project', noticeRef: 'project: x' }); }
  });
  stage(d);
  const paths = JSON.parse(read(path.join(d, 'dist/manifest.json'))).files.map(f => f.path);
  const sorted = [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  ok('the manifest is in byte order, whatever the locale', JSON.stringify(paths) === JSON.stringify(sorted) && paths.indexOf('js/B.js') < paths.indexOf('js/Z.js') && paths.indexOf('js/Z.js') < paths.indexOf('js/a.js'), paths.join(','));
}
{
  const d = fixture('unlisted', ({ write }) => write('js/extra.js', 'x'));
  failWith('refuses a js file that is neither listed nor excluded', stage(d), 'neither in the allowlist nor excluded');
}
{
  const d = fixture('badlicence', ({ list }) => { list.entries[0].licence = 'maybe'; });
  failWith('refuses an unknown licence in the list', stage(d), 'is not one of');
}
{
  const d = fixture('outroot');
  failWith('refuses --out at the source root', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', d, '--manifest', path.join(d, 'dist/manifest.json')]), 'source root');
  failWith('refuses --out above the source root', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', tmp, '--manifest', path.join(d, 'dist/manifest.json')]), 'contains the source root');
  failWith('refuses --out outside the source root', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', path.join(os.tmpdir(), 'elsewhere'), '--manifest', path.join(d, 'dist/manifest.json')]), 'outside the source root');
  failWith('refuses --manifest inside the staged tree', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', path.join(d, 'dist/www'), '--manifest', path.join(d, 'dist/www/manifest.json')]), 'inside the staged tree');
}
{
  const d = fixture('foreign');
  write(path.join(d, 'dist/www/keep.txt'), 'not ours');
  failWith('refuses to empty a directory it did not create', stage(d), 'was not created by this tool');
  ok('and leaves that directory alone', read(path.join(d, 'dist/www/keep.txt')) === 'not ours');
}
{
  const d = fixture('checkout');
  stage(d);
  write(path.join(d, 'dist/www/.git/config'), '[core]');
  failWith('refuses an output directory that looks like a checkout', stage(d), 'git checkout');
}

/* ---------- validate-stage.mjs ---------- */
console.log('\nvalidate-stage.mjs');
const tamper = (name, mutate) => {
  const d = fixture(name);
  const res = stage(d);
  if (res.status !== 0) throw new Error(`${name}: fixture did not stage: ${res.stderr}`);
  const man = JSON.parse(read(path.join(d, 'dist/manifest.json')));
  mutate({ dir: d, man, www: path.join(d, 'dist/www'), writeManifest: m => fs.writeFileSync(path.join(d, 'dist/manifest.json'), JSON.stringify(m, null, 2) + '\n') });
  return validate(d);
};
failWith('catches a staged file whose bytes were changed', tamper('t1', ({ www }) => fs.appendFileSync(path.join(www, 'js/app.js'), '//\n')), 'staged bytes differ');
failWith('catches a staged file that is not in the allowlist', tamper('t2', ({ www }) => write(path.join(www, 'js/extra.js'), 'x')), 'not allowed for profile');
failWith('catches a missing file', tamper('t3', ({ www }) => fs.rmSync(path.join(www, 'js/boot.js'))), 'missing from the staged tree');
failWith('catches an excluded path that was staged anyway', tamper('t4', ({ www, man, writeManifest }) => {
  write(path.join(www, 'fonts/a.woff2'), 'x');
  man.files.push({ path: 'fonts/a.woff2', bytes: 1, sha256: sha('x'), class: 'B', licence: 'project' });
  man.totals.files = man.files.length; man.totals.bytes = man.files.reduce((n, f) => n + f.bytes, 0); writeManifest(man);
}), 'the allowlist excludes it');
failWith('catches a duplicate manifest entry', tamper('t5', ({ man, writeManifest }) => { man.files.push({ ...man.files[0] }); man.totals.files = man.files.length; man.totals.bytes = man.files.reduce((n, f) => n + f.bytes, 0); writeManifest(man); }), 'appears twice');
failWith('catches a malformed digest', tamper('t6', ({ man, writeManifest }) => { man.files[0].sha256 = 'nope'; writeManifest(man); }), 'malformed sha256');
failWith('catches totals that do not add up', tamper('t7', ({ man, writeManifest }) => { man.totals.bytes += 1; writeManifest(man); }), 'add up to');
failWith('catches a licence that disagrees with the allowlist', tamper('t8', ({ man, writeManifest }) => { man.files.find(f => f.path === 'js/app.js').licence = 'documented'; writeManifest(man); }), 'disagrees with the allowlist');
failWith('catches a version the source tree does not have', tamper('t9', ({ man, writeManifest }) => { man.appVersion = 'other'; writeManifest(man); }), 'the source tree says');
failWith('catches a content digest that does not match the bytes', tamper('t10', ({ www }) => {
  const p = path.join(www, 'content/manifest.json'), cm = JSON.parse(read(p));
  cm.packages[0].sha256 = 'deadbeefdeadbeef';
  fs.writeFileSync(p, JSON.stringify(cm));
}), 'records deadbeefdeadbeef');
failWith('catches a content count that does not add up', tamper('t11', ({ www }) => {
  const p = path.join(www, 'content/manifest.json'), cm = JSON.parse(read(p));
  cm.published = 99;
  fs.writeFileSync(p, JSON.stringify(cm));
}), 'published is 99');
failWith('catches an unclassified runtime asset', tamper('t12', ({ www }) => fs.appendFileSync(path.join(www, 'js/app.js'), 'const x = "content/missing.json";\n')), 'neither staged nor excluded');
failWith('catches a directory the validator did not make', (() => {
  const d = fixture('t13');
  stage(d);
  fs.rmSync(path.join(d, 'dist/www/.stage-owner'));
  return validate(d);
})(), 'is not a staging directory this tool made');

/* ---------- the summary test-all prints ---------- */
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
