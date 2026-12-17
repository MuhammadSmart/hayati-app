#!/usr/bin/env node
// Tests for tools/mobile/stage.mjs, validate-stage.mjs and their shared rules in paths.mjs and restricted.mjs.
// Pure Node, no browser, no network.
//
//   node tools/mobile/stage.test.mjs
//
// Every case builds its own fixture tree in a temporary directory. The repository is never written to: no test reads,
// writes or deletes dist/ in this checkout, and none of them stages the real app. Each case states the thing it is
// proving, so a failure reads as a sentence. The adversarial cases are the ones the reviewer of #67 asked for: a
// hostile or mistaken argument must stop the run before anything is written, the sentinel bytes around it must not
// move, and the validator must catch a tree that lies about itself.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkRel, checkEntries, checkLicence, checkComponent, PROFILES } from './paths.mjs';
import { loadRestricted } from './restricted.mjs';
import { applyCsp, buildPolicy, cspProblems, hashOf } from './csp.mjs';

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
const says = (res, needle) => (res.stdout + res.stderr).includes(needle);
const failWith = (name, res, needle) => ok(name, res.status !== 0 && says(res, needle), `exit ${res.status}: ${(res.stderr || res.stdout).trim().split('\n')[0]}`);

/* ---------- a fixture tree that looks enough like the app for the scripts to run on it ---------- */
function fixture(name, mutate) {
  const d = path.join(tmp, name);
  const item = '{"items":[]}';
  write(path.join(d, 'index.html'), '<!doctype html><html><head><link rel="stylesheet" href="css/app.css"><link rel="icon" href="icon.png"></head><body><div id="main"></div><script src="js/app.js"></script></body></html>');
  write(path.join(d, 'js/app.js'), 'const APP_VERSION = "test.1";\n');
  write(path.join(d, 'js/boot.js'), 'export const boot = 1;\n');
  write(path.join(d, 'sw.js'), 'const SHELL_CACHE = "hayati-shell-test";\nconst CRITICAL = ["./", "index.html", "manifest.webmanifest", "css/app.css", "js/app.js"];\n');
  write(path.join(d, 'manifest.webmanifest'), '{"name":"test"}');
  write(path.join(d, 'css/app.css'), 'body{color:#000}\n');
  write(path.join(d, 'icon.png'), 'png');
  write(path.join(d, 'content/featured.json'), item);
  write(path.join(d, 'content/packages/a.json'), item);
  write(path.join(d, 'content/manifest.json'), JSON.stringify({ contentVersion: 'c1', items: 1, published: 1, featured: { file: 'content/featured.json', sha256: short(item), count: 0 }, paths: [], packages: [{ id: 'a', file: 'content/packages/a.json', sha256: short(item), count: 1, published: 1 }] }));
  const entries = ['index.html', 'icon.png', 'js/app.js', 'js/boot.js', 'sw.js', 'manifest.webmanifest', 'css/app.css', 'content/manifest.json', 'content/featured.json', 'content/packages/a.json'];
  const list = {
    version: 1,
    entries: entries.map(p => ({ path: p, class: 'A', licence: 'project', noticeRef: 'project: fixture' })),
    excluded: [{ path: 'fonts/', status: 'undocumented', reason: 'no licence record' }]
  };
  if (mutate) mutate({ dir: d, list, write: (rel, body) => write(path.join(d, rel), body), item });
  write(path.join(d, 'allowlist.json'), JSON.stringify(list, null, 2));
  return d;
}
const OUT = d => path.join(d, 'dist/mobile/www');
const MAN = d => path.join(d, 'dist/mobile/manifest.json');
const stage = (d, extra = []) => run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', OUT(d), '--manifest', MAN(d), ...extra]);
const validate = (d, extra = ['--profile', 'local']) => run(VALIDATE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--dir', OUT(d), '--manifest', MAN(d), ...extra]);
const treeHash = dir => {
  const walk = (abs, rel = '') => fs.readdirSync(abs).sort().flatMap(n => {
    const a = path.join(abs, n), r = rel ? rel + '/' + n : n;
    return fs.lstatSync(a).isDirectory() ? walk(a, r) : [r + ':' + sha(fs.readFileSync(a))];
  });
  return walk(dir).join('\n');
};
const SENTINEL = 'this file must not move\n';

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
for (const [n, why] of [['.git', '.git'], ['.GIT', '.git'], ['.Git', '.git'], ['con', 'reserved'], ['LPT1.txt', 'reserved'], ['a:b', 'Windows'], ['name.', 'dot'], ['name ', 'space']]) {
  ok(`refuses the component ${JSON.stringify(n)} (${why})`, checkComponent(n) !== null, String(checkComponent(n)));
}
ok('accepts ordinary component names', ['dist', 'mobile', 'www', 'manifest.json', 'js'].every(n => checkComponent(n) === null));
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
  ok('writes the manifest in the same build directory, not in the packaged tree', fs.existsSync(MAN(d)) && !fs.existsSync(path.join(OUT(d), 'manifest.json')));
  ok('marks the build directory, never the packaged tree', fs.existsSync(path.join(d, 'dist/mobile/.stage-owner')) && !fs.existsSync(path.join(OUT(d), '.stage-owner')));
  const man = JSON.parse(read(MAN(d)));
  ok('the manifest records the profile and the version pair', man.profile === 'local' && man.appVersion === 'test.1' && man.shellCache === 'hayati-shell-test' && man.contentVersion === 'c1');
  ok('the manifest totals are the real totals', man.totals.files === man.files.length && man.totals.bytes === man.files.reduce((n, f) => n + f.bytes, 0));
  const manifestBytes = fs.readFileSync(MAN(d)), treeBytes = treeHash(OUT(d));
  const again = stage(d);
  ok('a second run writes the same manifest bytes', again.status === 0 && fs.readFileSync(MAN(d)).equals(manifestBytes));
  ok('and the same tree bytes', again.status === 0 && treeHash(OUT(d)) === treeBytes);
  const v = validate(d);
  ok('the validator accepts what stage wrote', v.status === 0, (v.stderr || '').trim());
  failWith('the validator refuses a profile the manifest does not claim', validate(d, ['--profile', 'upload']), 'manifest says profile');
  failWith('the validator refuses to guess a profile', run(VALIDATE, ['--root', d, '--dir', OUT(d), '--manifest', MAN(d)]), '--profile is required');
}
{
  /* the reviewer's case: --manifest pointing at a file that is already in the tree */
  const d = fixture('overwrite', ({ dir }) => write(path.join(dir, 'package.json'), SENTINEL));
  failWith('refuses a manifest outside the build directory', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', OUT(d), '--manifest', path.join(d, 'package.json')]), 'not in the same directory');
  ok('and leaves that source file untouched', read(path.join(d, 'package.json')) === SENTINEL);
  failWith('refuses a manifest in .git', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', OUT(d), '--manifest', path.join(d, '.git/config')]), 'not in the same directory');
}
{
  const d = fixture('gitdir');
  failWith('refuses a build directory called .git', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', path.join(d, '.git/www'), '--manifest', path.join(d, '.git/m.json')]), '.git directory');
  failWith('refuses .GIT as well, because Windows would treat it as the same directory', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', path.join(d, '.GIT/www'), '--manifest', path.join(d, '.GIT/m.json')]), '.git directory');
}
{
  /* a symlinked parent: the write would land outside the source root entirely */
  const d = fixture('symlink-parent');
  const outside = path.join(tmp, 'outside-target');
  write(path.join(outside, 'sentinel.txt'), SENTINEL);
  fs.symlinkSync(outside, path.join(d, 'link'));
  failWith('refuses an output under a symlinked parent', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', path.join(d, 'link/www'), '--manifest', path.join(d, 'link/m.json')]), 'symlink');
  failWith('refuses a manifest under a symlinked parent', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', OUT(d), '--manifest', path.join(d, 'link/m.json')]), 'symlink');
  ok('and nothing was created on the other side', fs.readdirSync(outside).join() === 'sentinel.txt' && read(path.join(outside, 'sentinel.txt')) === SENTINEL);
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
  const d = fixture('symlink-file', ({ list, dir }) => { fs.symlinkSync('/etc/hostname', path.join(dir, 'js/link.js')); list.entries.push({ path: 'js/link.js', class: 'A', licence: 'project', noticeRef: 'project: x' }); });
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
  /* A conditional asset may sit in a build for the owner's own device and never in a public one. A public profile
     leaves it out instead of refusing the whole run, and says so in its output; local and internal still carry it. */
  const d = fixture('conditional', ({ list, write }) => { write('mushaf/1.json', '{}'); list.entries.push({ path: 'mushaf/1.json', class: 'B', licence: 'conditional', noticeRef: 'NOTICE.md §9' }); });
  const up = stage(d, ['--profile', 'upload']);
  ok('the upload profile stages without a conditional asset instead of refusing the run', up.status === 0, String(up.stderr || ''));
  ok('and says how many entries it left out', /left out 1 entry/.test(up.stdout), up.stdout.split('\n').slice(0, 4).join(' | '));
  ok('and the asset is not in the package', !fs.existsSync(path.join(d, 'dist/mobile/www/mushaf/1.json')));
  ok('and stages it for local, which allows conditional assets', stage(d, ['--profile', 'local']).status === 0 && fs.existsSync(path.join(d, 'dist/mobile/www/mushaf/1.json')));
  ok('and internal still carries it, stamped incomplete', stage(d, ['--profile', 'internal']).status === 0 && JSON.parse(fs.readFileSync(path.join(d, 'dist/mobile/manifest.json'), 'utf8')).incomplete === true);
  ok('and engineering carries it too, stamped incomplete', stage(d, ['--profile', 'engineering']).status === 0 && JSON.parse(fs.readFileSync(path.join(d, 'dist/mobile/manifest.json'), 'utf8')).incomplete === true);
  ok('and engineering is not the same name as internal, so a personal build and a CI build can be told apart', PROFILES.engineering.includes('conditional') && PROFILES.upload.includes('conditional') === false);
}
{
  /* The refusal itself is unchanged: an entry the profile may carry whose licence it does not allow is still an error,
     and an undocumented entry is refused by every profile. */
  const d = fixture('undocumented', ({ list, write }) => { write('data/x.json', '{}'); list.entries.push({ path: 'data/x.json', class: 'B', licence: 'undocumented', noticeRef: 'none' }); });
  failWith('refuses an undocumented asset in the upload profile', stage(d, ['--profile', 'upload']), 'refuses 1 entry');
  failWith('and refuses it for internal too', stage(d, ['--profile', 'internal']), 'refuses 1 entry');
}
{
  const d = fixture('per-entry-profile', ({ list, write }) => { write('data/y.json', '{}'); list.entries.push({ path: 'data/y.json', class: 'B', licence: 'documented', noticeRef: 'NOTICE.md §9', profiles: ['internal'] }); });
  const up = stage(d, ['--profile', 'upload']);
  ok('an entry that names its own profiles is left out of the profile it does not name', up.status === 0 && !fs.existsSync(path.join(d, 'dist/mobile/www/data/y.json')), String(up.stderr || ''));
  ok('and is staged by the profile it names', stage(d, ['--profile', 'internal']).status === 0 && fs.existsSync(path.join(d, 'dist/mobile/www/data/y.json')));
}
{
  const d = fixture('both', ({ list, write }) => { write('fonts/a.woff2', 'x'); list.entries.push({ path: 'fonts/a.woff2', class: 'B', licence: 'project', noticeRef: 'project: x' }); });
  failWith('refuses an entry that is also excluded', stage(d), 'an excluded path may never ship');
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
  /* the restricted policy is enforced by the packager, not only by the e2e guard: a synthetic fingerprint is enough */
  const d = fixture('restricted-stage', ({ list, dir }) => {
    write(path.join(dir, 'assets/notes.json'), '{"pages":[{"p":1,"ayat":[[1,1,[[0,0,1,1]]]]}]}');
    list.entries.push({ path: 'assets/notes.json', class: 'B', licence: 'project', noticeRef: 'project: x' });
    write(path.join(dir, 'restricted.json'), JSON.stringify({ paths: [], digests: { [sha(read(path.join(dir, 'assets/notes.json')))]: 'a synthetic stand-in for the map' }, tokens: [], shape: { pages: 50, rects: 500 } }));
  });
  failWith('refuses to stage bytes on the restricted list', stage(d, ['--restricted', path.join(d, 'restricted.json')]), 'may not be redistributed');
  ok('and writes nothing', !fs.existsSync(path.join(d, 'dist')));
}
{
  const d = fixture('outroot');
  failWith('refuses a build directory that is the source root', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', path.join(d, 'www'), '--manifest', path.join(d, 'm.json')]), 'source root');
  failWith('refuses a build directory above the source root', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', path.join(tmp, 'www'), '--manifest', path.join(tmp, 'm.json')]), 'outside the source root');
  failWith('refuses --manifest inside the staged tree', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', path.join(d, 'dist/m/www'), '--manifest', path.join(d, 'dist/m/www/manifest.json')]), 'inside the staged tree');
}
{
  const d = fixture('foreign');
  write(path.join(d, 'dist/mobile/keep.txt'), SENTINEL);
  failWith('refuses to empty a build directory it did not create', stage(d), 'was not created by this tool');
  ok('and leaves that directory alone', read(path.join(d, 'dist/mobile/keep.txt')) === SENTINEL);
}
{
  /* a nested marker must not buy anything: it is a staged file the allowlist does not name */
  const d = fixture('nested-marker');
  stage(d);
  write(path.join(OUT(d), 'deep/.stage-owner'), 'x');
  failWith('refuses a marker nested inside the package', validate(d), 'not allowed for profile');
}

{
  /* the reviewer's case: a marker that is a symlink to an outside file carrying valid ownership JSON */
  const d = fixture('marker-symlink');
  const outside = path.join(tmp, 'outside-owner.json');
  write(outside, JSON.stringify({ tool: 'tools/mobile/stage.mjs', out: 'www', manifest: 'manifest.json' }, null, 2));
  fs.mkdirSync(path.join(d, 'dist/mobile/www'), { recursive: true });
  fs.symlinkSync(outside, path.join(d, 'dist/mobile/.stage-owner'));
  failWith('refuses a marker that is a symlink, even when the file it points at reads like a valid one', stage(d), 'is a symlink');
  ok('and does not rewrite the file it pointed at', JSON.parse(read(outside)).tool === 'tools/mobile/stage.mjs' && fs.lstatSync(outside).isFile());
  failWith('and the validator refuses that build directory too', validate(d), 'is a symlink');
}
{
  const d = fixture('marker-dangling');
  fs.mkdirSync(path.join(d, 'dist/mobile'), { recursive: true });
  fs.symlinkSync(path.join(tmp, 'nowhere.json'), path.join(d, 'dist/mobile/.stage-owner'));
  failWith('refuses a dangling marker symlink, which existsSync would call absent', stage(d), 'is a symlink');
}
{
  const d = fixture('marker-foreign');
  fs.mkdirSync(path.join(d, 'dist/mobile'), { recursive: true });
  write(path.join(d, 'dist/mobile/.stage-owner'), JSON.stringify({ tool: 'something-else', out: 'www', manifest: 'manifest.json' }));
  failWith('refuses a marker another tool wrote', stage(d), 'was not written by');
}
{
  const d = fixture('marker-reserved');
  failWith('refuses the marker name as the manifest', run(STAGE, ['--root', d, '--allowlist', path.join(d, 'allowlist.json'), '--out', OUT(d), '--manifest', path.join(d, 'dist/mobile/.stage-owner')]), 'reserved name');
}
{
  const d = fixture('manifest-symlink');
  stage(d);
  const outside = path.join(tmp, 'outside-manifest.json');
  fs.renameSync(MAN(d), outside);
  fs.symlinkSync(outside, MAN(d));
  failWith('refuses a manifest that is a symlink', validate(d), 'is a symlink');
}
{
  /* an override may add restrictions; it may never remove a production one */
  const prod = loadRestricted(path.join(ROOT, 'tools/mobile/restricted.json'));
  const d = fixture('override-empty', ({ dir }) => write(path.join(dir, 'empty.json'), JSON.stringify({ paths: [], digests: {}, tokens: [], shape: { pages: 999, rects: 999 } })));
  const merged = loadRestricted(path.join(d, 'empty.json'), prod);
  ok('an empty override leaves every production path in place', prod.paths.every(p => merged.paths.includes(p)));
  ok('an empty override leaves every production digest in place', Object.keys(prod.digests).every(k => merged.digests[k]));
  ok('an empty override leaves the tokens in place', prod.sources.every(t => merged.sources.includes(t)));
  ok('and a looser shape threshold is ignored', merged.shape.pages === prod.shape.pages && merged.shape.rects === prod.shape.rects);
}

/* ---------- validate-stage.mjs ---------- */
console.log('\nvalidate-stage.mjs');
const tamper = (name, mutate, extra) => {
  const d = fixture(name);
  const res = stage(d);
  if (res.status !== 0) throw new Error(`${name}: fixture did not stage: ${res.stderr}`);
  const man = JSON.parse(read(MAN(d)));
  mutate({ dir: d, man, www: OUT(d), writeManifest: m => fs.writeFileSync(MAN(d), JSON.stringify(m, null, 2) + '\n') });
  return validate(d, extra);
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
failWith('catches a content entry with no digest at all', tamper('t11', ({ www }) => {
  const p = path.join(www, 'content/manifest.json'), cm = JSON.parse(read(p));
  delete cm.packages[0].sha256;
  fs.writeFileSync(p, JSON.stringify(cm));
}), 'has no 16-hex digest');
failWith('catches a content count that does not add up', tamper('t12', ({ www }) => {
  const p = path.join(www, 'content/manifest.json'), cm = JSON.parse(read(p));
  cm.published = 99;
  fs.writeFileSync(p, JSON.stringify(cm));
}), 'published is 99');
failWith('catches an unclassified runtime asset', tamper('t13', ({ www }) => fs.appendFileSync(path.join(www, 'js/app.js'), 'const x = "content/missing.json";\n')), 'neither staged nor excluded');
failWith('catches a directory the validator did not make', (() => {
  const d = fixture('t14');
  stage(d);
  fs.rmSync(path.join(d, 'dist/mobile/.stage-owner'));
  return validate(d);
})(), 'is not a staging directory this tool made');
{
  /* the reviewer's case: a required root-level file removed from the allowlist, then a fresh manifest, still fails */
  const d = fixture('required-removed', ({ list }) => { list.entries = list.entries.filter(e => e.path !== 'sw.js'); });
  ok('stages a tree whose allowlist no longer lists sw.js', stage(d).status === 0);
  failWith('refuses a package with no service worker, even though the manifest agrees with the tree', validate(d), 'sw.js is not staged');
}
{
  const d = fixture('required-html-ref', ({ list }) => { list.entries = list.entries.filter(e => e.path !== 'icon.png'); });
  ok('stages a tree whose allowlist no longer lists an icon index.html loads', stage(d).status === 0);
  failWith('refuses a package missing a file index.html references', validate(d), 'index.html loads icon.png');
}
{
  /* a synthetic fingerprint injected through --restricted: the validator does not need the real bytes to enforce this */
  const d = fixture('restricted-validate');
  stage(d);
  write(path.join(d, 'r.json'), JSON.stringify({ paths: [], digests: { [sha(read(path.join(OUT(d), 'js/boot.js')))]: 'a synthetic stand-in for the map' }, tokens: [], shape: { pages: 50, rects: 500 } }));
  failWith('refuses staged bytes on the restricted list, even when the allowlist and manifest both bless them', validate(d, ['--profile', 'local', '--restricted', path.join(d, 'r.json')]), 'may not be redistributed');
}
{
  /* the shape rule, at the packaging boundary */
  const d = fixture('restricted-shape', ({ list, write }) => {
    const map = { v: 1, pages: Array.from({ length: 60 }, (_, i) => ({ p: i + 1, ayat: [[1, 1, [[0, 0, 10, 10]]]] })) };
    write('data/geometry.json', JSON.stringify(map));
    list.entries.push({ path: 'data/geometry.json', class: 'B', licence: 'project', noticeRef: 'project: x' });
  });
  failWith('refuses to stage a map-shaped JSON file whatever it is called', stage(d), 'page and ayah rectangles');
}
{
  /* the manifest order is byte order, not the machine's collation: a Turkish or German locale must not reorder it */
  const d = fixture('order', ({ list, write }) => {
    for (const n of ['B.js', 'Z.js', 'a.js']) { write('js/' + n, 'x'); list.entries.push({ path: 'js/' + n, class: 'A', licence: 'project', noticeRef: 'project: x' }); }
  });
  stage(d);
  const paths = JSON.parse(read(MAN(d))).files.map(f => f.path);
  const sorted = [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  ok('the manifest is in byte order, whatever the locale', JSON.stringify(paths) === JSON.stringify(sorted) && paths.indexOf('js/B.js') < paths.indexOf('js/Z.js') && paths.indexOf('js/Z.js') < paths.indexOf('js/a.js'), paths.join(','));
}

/* ---------- the Content-Security-Policy of the packaged app (Mobile 1C) ---------- */
{
  const src = '<!doctype html><html><head><meta charset="utf-8"><style>a{}</style><script>window.X = 1;</script></head><body><script src="js/app.js"></script><script>\n  go(1 < 2);\n</script></body></html>';
  const out = applyCsp(src), policy = buildPolicy(src);
  const script = policy.split('; ').find(x => x.startsWith('script-src '));
  ok('the policy hashes each inline script and allows no inline or eval script', script.includes(hashOf('window.X = 1;')) && script.includes(hashOf('\n  go(1 < 2);\n')) && !/unsafe/.test(script), script);
  ok('the policy sits right after <meta charset>, before any style or script', out.indexOf('Content-Security-Policy') > out.indexOf('charset') && out.indexOf('Content-Security-Policy') < out.indexOf('<style>'));
  ok('the same source gives the same staged bytes', applyCsp(src) === out);
  ok('editing an inline script changes its hash', buildPolicy(src.replace('window.X = 1;', 'window.X = 2;')) !== policy);
  ok('an inline event handler is refused, because no hash can allow it', cspProblems('<html><head></head><body><button onclick="x()">b</button></body></html>').length === 1);
  ok('a javascript: link is refused', cspProblems('<html><head></head><body><a href="javascript:x()">b</a></body></html>').length === 1);
  ok('a page that already declares a policy is refused', cspProblems('<html><head><meta http-equiv="Content-Security-Policy" content="x"></head></html>').length === 1);
  ok('script text that looks like markup is not read as a handler', cspProblems('<html><head><script>if(a<b && c) d.onload=1;</script></head></html>').length === 0);
  ok('the policy has no wildcard source', !/(^|\s)\*(\s|;|$)/.test(policy) && !/(^|\s)https:(\s|;|$)/.test(policy), policy);
}
{
  const d = fixture('csp-staged');
  const res = stage(d);
  const html = read(path.join(OUT(d), 'index.html')), man = JSON.parse(read(MAN(d)));
  ok('the staged index.html carries the policy and the source does not change', res.status === 0 && html.includes('http-equiv="Content-Security-Policy"') && !read(path.join(d, 'index.html')).includes('Content-Security-Policy'));
  ok('the manifest records the policy the staged page carries', man.csp && html.includes(`content="${man.csp}"`));
  ok('the validator accepts the staged page', validate(d, ['--profile', 'local']).status === 0, validate(d, ['--profile', 'local']).stderr);
  write(path.join(OUT(d), 'index.html'), html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'"));
  failWith('the validator refuses a staged page whose policy was loosened', validate(d, ['--profile', 'local']), 'lets scripts run unchecked');
  write(path.join(OUT(d), 'index.html'), read(path.join(d, 'index.html')));
  failWith('the validator refuses a staged page with no policy', validate(d, ['--profile', 'local']), 'carries no Content-Security-Policy');
}
{
  const d = fixture('csp-handler', ({ write }) => write('index.html', '<!doctype html><html><head><link rel="stylesheet" href="css/app.css"><link rel="icon" href="icon.png"></head><body onload="x()"><div id="main"></div><script src="js/app.js"></script></body></html>'));
  failWith('staging stops on an inline event handler instead of shipping a page the policy would break', stage(d), 'inline event handler');
}

/* ---------- the summary test-all prints ---------- */
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
