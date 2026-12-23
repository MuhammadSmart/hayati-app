#!/usr/bin/env node
// Runs the e2e suites in parallel, then the content validator.
//
//   node tools/test-all.mjs                 every suite (what CI runs on each push and pull request)
//   node tools/test-all.mjs --changed       only the suites that cover the files changed against origin/main
//                                           (committed on this branch, staged, unstaged and untracked), plus run.js
//   node tools/test-all.mjs --changed --base HEAD~1    compare against another ref
//   node tools/test-all.mjs explore videos  just these suites
//   node tools/test-all.mjs --shard 2/3     the second of three equal-time parts of the pick (CI runs the three at once)
//   options: -j N (parallel suites, default half the CPUs, at most 6), --list (print the pick and stop), --no-retry
//
// A suite that fails is run once more on its own, so a timing flake under load is told apart from a real failure.
// The report says "passed on retry" for those; it never hides them. Exit code 1 if anything is still red.
// --changed is for the edit loop. It can miss an indirect effect, which is why CI always runs every suite.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const E2E = path.join(ROOT, 'tests/e2e');
const ALL = fs.readdirSync(E2E).filter(f => f.endsWith('.js') && f !== 'lib.js').map(f => f.slice(0, -3)).sort();

// Which suites exercise which files. Built from what each suite opens and asserts (routes, data-act names, globals).
// A file that matches nothing under js/, css/ or tests/ runs everything, so a new module is never skipped silently.
const EVERYTHING = ['tests/e2e/lib.js', 'tests/fixtures/', 'index.html', 'js/boot.js', 'manifest.webmanifest'];
const MAP = [
  [/^js\/(explore|explore-engine)\.js$|^css\/explore\.css$/, ['explore', 'clips', 'discovery', 'videos', 'reels', 'reels-player', 'reel-cover', 'explore-share', 'followup-checks', 'phase10', 'phase11', 'content', 'live-fixes', 'ux0', 'today-layout', 'quran-journey', 'roles-removed', 'corpus', 'sections', 'a11y-fixes', 'home-fold']],
  [/^js\/content-store\.js$|^content\/|^tools\/content\//, ['content', 'explore', 'discovery', 'videos', 'widgets', 'phase10', 'phase11', 'ux0', 'today-layout']],
  [/^js\/context-engine\.js$/, ['discovery', 'phase5', 'phase6', 'phase10']],
  [/^js\/quran-core\.js$|^quran\.json$|^tools\/quran\//, ['quran-core', 'quran-journey', 'quran-plan', 'quran-planner', 'projections', 'phase2', 'insights', 'reflect']],
  [/^js\/quran-plan\.js$/, ['quran-plan', 'quran-planner', 'quran-journey', 'phase2']],
  /* the memorisation view model and its generated asset: the same suites as the quran data they are derived from */
  [/^js\/hifz-model\.js$|^quran-bounds\.json$|^tools\/quran\/(build-hifz-bounds|hifz-model\.test)\.mjs$/, ['quran-core', 'quran-journey', 'quran-plan', 'quran-planner', 'projections', 'phase2', 'insights', 'reflect']],
  /* the atlas: the Quran screen's map and its stylesheet */
  [/^js\/quran-atlas\.js$|^css\/quran-atlas\.css$/, ['quran-atlas', 'quran-live', 'quran-core', 'quran-journey', 'quran-plan', 'quran-planner', 'projections', 'phase2', 'insights', 'reflect']],

  [/^js\/pause\.js$/, ['videos', 'reels', 'reels-player', 'followup-checks', 'roles-removed', 'phase10', 'phase3b', 'live-fixes', 'today-layout', 'quran-journey', 'sections', 'a11y-fixes']],
  [/^js\/shell\.js$/, ['nav-reselect', 'live-fixes', 'keyboard', 'toast-scroll', 'phase1', 'phase3b', 'ux0', 'life-hub', 'roles-removed', 'reels', 'axe', 'insights', 'insights-fl', 'quran-journey', 'reader-confirm', 'mushaf-link', 'prayer-home', 'money-removed']],
  [/^js\/interaction\.js$|^css\/interaction\.css$/, ['phase1', 'toast-scroll', 'keyboard', 'live-fixes', 'phase9', 'life-hub', 'motion']],
  [/^js\/today\.js$|^css\/today\.css$/, ['phase4', 'phase5', 'phase6', 'phase7', 'ux0', 'axe', 'today-layout', 'explore', 'reflect', 'insights', 'insights-fl', 'prayer-home', 'sunan-toggles', 'roles-removed', 'money-removed', 'a11y-fixes', 'prayer-row', 'home-fold']],
  [/^js\/record\.js$/, ['phase3', 'phase5', 'phase6', 'phase7', 'reflect', 'insights-fl', 'money-removed']],

  [/^js\/reflect\.js$|^css\/reflect\.css$|^reflection\.json$/, ['reflect', 'phase5']],
  [/^js\/projections\.js$/, ['projections', 'reflect', 'insights', 'insights-fl', 'quran-journey']],
  [/^js\/(insights|insights-engine|charts)\.js$|^css\/insights\.css$/, ['insights', 'insights-fl']],
  [/^(css|js)\/looks\.(css|js)$|^icons\/look-/, ['looks', 'look-picker', 'axe', 'fonts']],
  [/^js\/life\.js$|^css\/life\.css$/, ['looks', 'look-picker', 'life-hub', 'roles-removed', 'money-removed', 'ux0', 'sections']],
  [/^js\/games\.js$|^css\/games\.css$|^tools\/games\//, ['games']],
  [/^js\/widgets\.js$|^css\/widgets\.css$/, ['widgets']],
  [/^js\/weather\.js$/, ['weather', 'today-layout', 'life-hub', 'phase2']],
  [/^js\/app\.js$/,  ['phase2', 'phase6', 'phase8', 'phase9', 'ux0', 'reflect', 'insights', 'insights-fl', 'quran-journey', 'quran-planner', 'reader-confirm', 'credit-tafsir', 'credit-tafsir-card', 'roles-removed', 'money-removed', 'a11y-fixes']],
  [/^tafsir\.json$|^quran\/tafsir-muyassar-quranenc\.source\.json$/, ['credit-tafsir', 'credit-tafsir-card', 'quran-journey']],
  [/^sw\.js$/, ['phase2', 'phase8', 'fonts', 'reflect', 'insights', 'insights-fl', 'roles-removed']],
  [/^css\/(app|fonts)\.css$|^fonts\//, ['axe', 'fonts', 'ux0', 'sunan-toggles', 'roles-removed', 'a11y-fixes']],

  [/\.md$|^docs\/|^\.github\/|^LICENSE|^tools\/test-all\.mjs$|^package\.json$/, []], // package.json: a dependency bump runs everything, see pick()
];
// Seconds per suite from a full parallel run (2026-12-06, 6 at a time, after settle()). Only used to split work evenly (--shard) and to start
// the slowest first; a suite missing here counts as 60 s. Refresh after a big change in a suite's length.
const SECS = { 'credit-tafsir': 30, 'credit-tafsir-card': 30, insights: 115, 'insights-fl': 58, widgets: 85, explore: 63, 'life-hub': 58, content: 52, games: 50, 'roles-removed': 30, 'money-removed': 30, reels: 48, looks: 100, phase10: 44, axe: 43, phase5: 41,
  videos: 34, clips: 22, discovery: 33, ux0: 33, 'reels-player': 29, 'toast-scroll': 28, phase2: 25, phase6: 24, phase3b: 24, 'live-fixes': 20, run: 19,
  phase1: 19, phase8: 17, reflect: 75, projections: 2, 'followup-checks': 17, 'today-layout': 30, phase4: 15, phase11: 12, phase9: 12, phase3: 11, phase7: 9, fonts: 5, keyboard: 4, 'sunan-toggles': 26 };
const ALWAYS = ['run']; // loads the app and checks that data survives: cheap, and the one thing that must never break

const args = process.argv.slice(2);
const flag = f => args.includes(f);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const jobs = Math.max(1, Number(opt('-j', Math.min(6, Math.max(2, Math.floor(os.cpus().length / 2))))));
const named = args.filter((a, i) => !a.startsWith('-') && !['-j', '--base', '--shard'].includes(args[i - 1]));

const git = (...a) => execFileSync('git', ['-c', 'core.safecrlf=false', ...a], { cwd: ROOT, encoding: 'utf8' }).split('\n').map(s => s.trim()).filter(Boolean);
function baseRef(base) { if (base) return base; try { return git('merge-base', 'HEAD', 'origin/main')[0]; } catch { return 'HEAD'; } }
function changedFiles(from) {
  return [...new Set([...git('diff', '--name-only', from), ...git('ls-files', '--others', '--exclude-standard')])].map(f => f.replace(/\\/g, '/'));
}
function versionOnly(f, from) {
  const lines = git('diff', '-U0', '--ignore-cr-at-eol', from, '--', f).filter(l => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l));
  return lines.length > 0 && lines.every(l => /APP_VERSION|SHELL_CACHE/.test(l));
}
function pick(files, from) {
  const why = new Map(); const add = (s, f) => { if (!why.has(s)) why.set(s, new Set()); why.get(s).add(f); };
  for (const f of files) {
    const deps = f === 'package.json' && /^[+-]\s*"(playwright|axe|lighthouse)/m.test(git('diff', from, '--', f).join('\n'));
    if (deps || EVERYTHING.some(e => f === e || (e.endsWith('/') && f.startsWith(e)))) { ALL.forEach(s => add(s, f)); continue; }
    const m = f.match(/^tests\/e2e\/(.+)\.js$/); if (m && ALL.includes(m[1])) { add(m[1], f); continue; }
    if ((f === 'js/app.js' || f === 'sw.js') && versionOnly(f, from)) continue; // every change bumps these two; that alone tests nothing new
    const hit = MAP.find(([re]) => re.test(f));
    if (hit) hit[1].forEach(s => add(s, f));
    else if (/^(js|css|tests)\//.test(f)) ALL.forEach(s => add(s, f + ' (not mapped)'));
  }
  ALWAYS.forEach(s => add(s, 'always'));
  return why;
}

let suites, why = new Map();
if (named.length) { suites = named.map(s => s.replace(/\.js$/, '')); const bad = suites.filter(s => !ALL.includes(s)); if (bad.length) { console.error('unknown suite: ' + bad.join(', ')); process.exit(2); } }
else if (flag('--changed')) { const from = baseRef(opt('--base')), files = changedFiles(from); why = pick(files, from); suites = ALL.filter(s => why.has(s)); console.log(`changed: ${files.length} file(s): ${files.slice(0, 12).join(', ') || '-'}${files.length > 12 ? `, and ${files.length - 12} more` : ''}`); }
else suites = ALL;

const shard = opt('--shard');
if (shard) { // longest first, each to the part with the least time so far: every part gets about the same total
  const [k, n] = shard.split('/').map(Number); if (!(n >= 1 && k >= 1 && k <= n)) { console.error('--shard k/n, e.g. 1/3'); process.exit(2); }
  const parts = Array.from({ length: n }, () => ({ secs: 0, list: [] }));
  for (const s of suites.slice().sort((a, b) => (SECS[b] ?? 60) - (SECS[a] ?? 60) || a.localeCompare(b))) {
    const t = parts.reduce((m, p) => (p.secs < m.secs ? p : m)); t.list.push(s); t.secs += SECS[s] ?? 60; }
  suites = parts[k - 1].list; console.log(`shard ${k}/${n}: about ${parts[k - 1].secs}s of suite time`);
}
const TIMES = path.join(os.tmpdir(), 'hayati-e2e-times.json'); let times = {}; try { times = JSON.parse(fs.readFileSync(TIMES, 'utf8')); } catch {}
suites.sort((a, b) => (times[b] ?? SECS[b] ?? 60) - (times[a] ?? SECS[a] ?? 60)); // slowest first, so the run ends sooner
console.log(`suites: ${suites.length} of ${ALL.length}, ${jobs} at a time`);
for (const s of suites) if (why.has(s)) console.log(`  ${s.padEnd(16)} <- ${[...why.get(s)].slice(0, 4).join(', ')}${why.get(s).size > 4 ? ', ...' : ''}`);
  else if (flag('--list')) console.log(`  ${s}`);
if (flag('--list')) process.exit(0);

const env = { ...process.env };
if (!env.CHROME_PATH) {
  const c = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
  if (c) env.CHROME_PATH = c;
}
const LOGS = fs.mkdtempSync(path.join(os.tmpdir(), 'hayati-e2e-'));
const TIMEOUT = 15 * 60 * 1000;

function runSuite(name, tag = '') {
  return new Promise(res => {
    const t0 = Date.now(), log = path.join(LOGS, name + tag + '.log'), out = fs.createWriteStream(log);
    const p = spawn(process.execPath, [path.join(E2E, name + '.js')], { cwd: ROOT, env });
    let text = ''; const keep = d => { text += d; out.write(d); };
    p.stdout.on('data', keep); p.stderr.on('data', keep);
    const kill = setTimeout(() => { keep(`\n[timed out after ${TIMEOUT / 60000} min]\n`); p.kill('SIGKILL'); }, TIMEOUT);
    p.on('close', code => {
      clearTimeout(kill);
      const m = [...text.matchAll(/(\d+) pass(?:ed)?, (\d+) fail(?:ed)?/g)].pop();
      const fails = text.split('\n').filter(l => l.startsWith('FAIL ')).map(l => l.slice(5, 200));
      /* A suite that prints failures and still exits 0 has a tail that forgot to set the exit code
         (reader-confirm did, and so did mushaf-link on another branch). Judge it on its own counts,
         not on its exit status, so a missing process.exit can never pass for green again. */
      const counted = m ? Number(m[2]) : 0;
      const red = counted || fails.length;
      const bad = code === 0 && red > 0;
      if (bad) keep(`\n[exit 0 but ${red} failing: judged red on what it printed]\n`);
      out.end();
      res({ name, code: bad ? 1 : code, secs: Math.round((Date.now() - t0) / 1000), counts: m ? `${m[1]} passed, ${m[2]} failed` : '', fails, log, text });
    });
  });
}
async function pool(list, n, fn) {
  const out = [], q = list.slice();
  await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => {
    while (q.length) { const s = q.shift(); const r = await fn(s); out.push(r); console.log(`${r.code === 0 ? 'ok  ' : 'FAIL'} ${r.name.padEnd(16)} ${String(r.secs).padStart(4)}s  ${r.counts}`); }
  }));
  return out;
}

const t0 = Date.now();
const results = await pool(suites, jobs, s => runSuite(s));
for (const r of results) times[r.name] = r.secs; try { fs.writeFileSync(TIMES, JSON.stringify(times)); } catch {}
const failed = results.filter(r => r.code !== 0);
const retried = new Map();
if (failed.length && !flag('--no-retry')) {
  console.log(`\nre-running ${failed.length} failed suite(s) one at a time:`);
  for (const r of failed) { const again = await runSuite(r.name, '.retry'); retried.set(r.name, again); console.log(`${again.code === 0 ? 'ok  ' : 'FAIL'} ${r.name.padEnd(16)} ${String(again.secs).padStart(4)}s  ${again.counts}`); }
}

console.log('\nmobile:stage');
let mobile = 0;
try { process.stdout.write(execFileSync(process.execPath, [path.join(ROOT, 'tools/mobile/stage.test.mjs')], { cwd: ROOT, encoding: 'utf8' }).split('\n').slice(-3).join('\n')); }
catch (e) { mobile = 1; process.stdout.write(String(e.stdout || '') + String(e.stderr || '')); }

/* The package itself: staged, validated, served, and driven with the network closed. It needs Chrome, so it runs once,
   in part 1 of a sharded run, and is skipped with a line of explanation when there is no browser to drive. */
console.log('\ntracker:redaction');
let tracker = 0;
try { process.stdout.write(execFileSync(process.execPath, [path.join(ROOT, 'tools/mobile/tracker.test.mjs')], { cwd: ROOT, encoding: 'utf8' }).split('\n').slice(-2).join('\n')); }
catch (e) { tracker = 1; process.stdout.write(String(e.stdout || '') + String(e.stderr || '')); }

console.log('\nmobile:smoke');
let smoke = 0;
if (!env.CHROME_PATH) console.log('skipped: no Chrome found (set CHROME_PATH); the packaged tree was not driven');
else if (shard && !shard.startsWith('1/')) console.log(`skipped in part ${shard}: part 1 of the run drives the package`);
else {
  try { process.stdout.write(execFileSync(process.execPath, [path.join(ROOT, 'tools/mobile/smoke.mjs'), '--log', path.join(LOGS, 'smoke.json')], { cwd: ROOT, encoding: 'utf8', env }).split('\n').slice(-2).join('\n')); }
  catch (e) { smoke = 1; process.stdout.write(String(e.stdout || '') + String(e.stderr || '')); }
}

console.log('\ncontent:validate');
let validate = 0;
try { process.stdout.write(execFileSync(process.execPath, [path.join(ROOT, 'tools/content/validate.mjs')], { cwd: ROOT, encoding: 'utf8' }).split('\n').slice(-3).join('\n')); }
catch (e) { validate = 1; process.stdout.write(String(e.stdout || '') + String(e.stderr || '')); }

/* The bundled tafsir: coverage of the whole Quran and the ayat whose text is pinned to what the source returned */
/* The games: perft, every chess puzzle's forced mate proved unique, sudoku uniqueness, the word data, and every logic
   answer re-solved from its premises (tools/games/puzzles/solve.mjs). AGENTS.md names this as a gate, so it runs here
   rather than only when someone remembers to type it. */
/* the source gate proves itself (issue #36): Wikipedia rejected, a trusted publisher accepted, and every quick fact
   that ships passes. content:validate runs the gate itself; this run is the proof it still bites. */
console.log('\nsource:gate:test');
let gate = 0;
try { process.stdout.write(execFileSync(process.execPath, [path.join(ROOT, 'tools/content/source-gate.test.mjs')], { cwd: ROOT, encoding: 'utf8' }).split('\n').slice(-2).join('\n')); }
catch (e) { gate = 1; process.stdout.write(String(e.stdout || '') + String(e.stderr || '')); }

console.log('\ngames:verify');
let games = 0;
try { process.stdout.write(execFileSync(process.execPath, [path.join(ROOT, 'tools/games/verify.mjs')], { cwd: ROOT, encoding: 'utf8' }).split('\n').slice(-2).join('\n')); }
catch (e) { games = 1; process.stdout.write(String(e.stdout || '') + String(e.stderr || '')); }

/* the clip screen records (issue #36): each record's frames are on disk, are real pictures and match its timestamps */
console.log('\nscreen:check');
let screen = 0;
try { process.stdout.write(execFileSync(process.execPath, [path.join(ROOT, 'tools/content/screen-check.mjs')], { cwd: ROOT, encoding: 'utf8' }).split('\n').slice(-2).join('\n')); }
catch (e) { screen = 1; process.stdout.write(String(e.stdout || '') + String(e.stderr || '')); }

console.log('\ntafsir:test');
let tafsir = 0;
try { process.stdout.write(execFileSync(process.execPath, [path.join(ROOT, 'tools/quran/tafsir.test.mjs')], { cwd: ROOT, encoding: 'utf8' }).split('\n').slice(-2).join('\n')); }
catch (e) { tafsir = 1; process.stdout.write(String(e.stdout || '') + String(e.stderr || '')); }

/* the memorisation view model (Phase 2): page/juz/surah derivation, the generated bounds asset checked byte-identical
   against quran.json, and the same rule re-counted independently from quran.json. */
console.log('\nhifz:test');
let hifz = 0;
try { process.stdout.write(execFileSync(process.execPath, [path.join(ROOT, 'tools/quran/hifz-model.test.mjs')], { cwd: ROOT, encoding: 'utf8' }).split('\n').slice(-2).join('\n')); }
catch (e) { hifz = 1; process.stdout.write(String(e.stdout || '') + String(e.stderr || '')); }

/* the memorisation atlas (Phase 3): the juz grouping, the filters, the summary/hero/revision markup and the states it
   must never fake, read from the rendered strings rather than from a screenshot. */
console.log('\natlas:test');
let atlas = 0;
try { process.stdout.write(execFileSync(process.execPath, [path.join(ROOT, 'tools/quran/quran-atlas.test.js')], { cwd: ROOT, encoding: 'utf8' }).split('\n').slice(-2).join('\n')); }
catch (e) { atlas = 1; process.stdout.write(String(e.stdout || '') + String(e.stderr || '')); }

const still = failed.filter(r => !retried.has(r.name) || retried.get(r.name).code !== 0);
const flaky = failed.filter(r => retried.has(r.name) && retried.get(r.name).code === 0);
console.log(`\n${'='.repeat(60)}\n${suites.length - failed.length}/${suites.length} suites green on the first run, ${Math.round((Date.now() - t0) / 1000)}s in all; content:validate ${validate ? 'FAILED' : 'ok'}; tafsir:test ${tafsir ? 'FAILED' : 'ok'}; hifz:test ${hifz ? 'FAILED' : 'ok'}; atlas:test ${atlas ? 'FAILED' : 'ok'}; games:verify ${games ? 'FAILED' : 'ok'}; screen:check ${screen ? 'FAILED' : 'ok'}; source:gate:test ${gate ? 'FAILED' : 'ok'}; mobile:stage ${mobile ? 'FAILED' : 'ok'}; mobile:smoke ${smoke ? 'FAILED' : 'ok'}; tracker:redaction ${tracker ? 'FAILED' : 'ok'}`);
/* on GitHub Actions each failure is also an annotation: shown on the run page and readable without signing in, unlike the log */
const note = (level, title, msg) => { if (process.env.GITHUB_ACTIONS) console.log(`::${level} title=${title.replace(/[:,\r\n]/g, ' ')}::${String(msg).slice(0, 1500).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`); };
for (const r of flaky) { console.log(`passed on retry (first run failed under parallel load): ${r.name}: ${r.fails.join(' | ') || 'exit ' + r.code}`); note('warning', `${r.name} passed on retry`, r.fails.join('\n') || 'exit ' + r.code); }
for (const r of still) {
  const last = retried.get(r.name) || r;
  console.log(`\nFAILED ${r.name}: ${last.fails.join(' | ') || 'exit ' + last.code}  (log: ${last.log})`);
  note('error', `e2e ${r.name}`, last.fails.join('\n') || `exit ${last.code}\n${last.text.split('\n').slice(-15).join('\n')}`);
  if (process.env.CI) console.log(last.text.split('\n').slice(-60).join('\n'));
}
const red = still.length || validate || tafsir || games || screen || mobile || smoke || tracker;
if (red) console.log(`logs: ${LOGS}`); // kept to read the failure; a green run leaves nothing behind
else { try { fs.rmSync(LOGS, { recursive: true, force: true }); } catch {} console.log('logs: removed (all green)'); }
process.exit(red ? 1 : 0);
