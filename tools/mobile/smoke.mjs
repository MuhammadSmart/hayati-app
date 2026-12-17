#!/usr/bin/env node
// Runs the app out of a staged tree, in both profiles, with the network closed: the package is what a user would get.
//
//   node tools/mobile/smoke.mjs                       both profiles (local, then upload)
//   node tools/mobile/smoke.mjs --profile upload      one profile
//   node tools/mobile/smoke.mjs --keep --log out.json  keep the staged tree, write the log here
//
// What it proves, in order, and why each part is separate:
//   1. startup from a clean package   the service worker installs, the shell cache ends up complete, the first screen
//                                     renders, the fonts stylesheet has settled, and the version shown is the manifest's
//   2. every page                     Today, Prayers, Quran, Mushaf, Adhkar, Explore, Games, Life, Reflect each render
//                                     with no page error and no request outside the package
//   3. the network is closed          an external request is aborted and nothing in the app needs it
//   4. a warm offline reload          a page served from the cache after a reload with the network down, data intact
//   CSP                              the staged page carries the Content-Security-Policy, no page raises a violation,
//                                    and window.claude (the web-only host bridge, ADR 0012) is undefined in the package
//   5. graceful degradation           the only files missing from the package are the ones the allowlist excludes, and
//                                     the pages that use them still render a usable screen instead of a blank one
//
// It runs against the package, not the repository: the e2e suites in tests/e2e cover the repository.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { carriedBy } from './paths.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { serve, launch, settle } = require('../../tests/e2e/lib.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const keep = args.includes('--keep');
const profiles = opt('--profile', 'internal,upload').split(',').map(s => s.trim()).filter(Boolean);
const logOpt = opt('--log', '');
const logPath = logOpt ? path.resolve(ROOT, logOpt) : null;

const allowlist = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/mobile/allowlist.json'), 'utf8'));
const isExcluded = p => allowlist.excluded.some(x => (x.path.endsWith('/') ? p.replace(/^\//, '').startsWith(x.path) : p.replace(/^\//, '') === x.path));

/* Every page the app has, by hash: the view the shell must end up in, and a control that only that view renders. A hash
   the app does not know falls back to Today, so "the page has text" proves nothing; the view name and the control do. */
const PAGES = [
  ['today', 'Today', 'today', '[data-act="prayers-toggle"], [data-act="prayer-open"]', 1],
  ['prayers', 'Prayers', 'prayers', '[data-act="qada"]', 1],
  ['quran', 'Quran', 'quran', '[data-act="surah-open"], #qsetup-title', 1],
  ['mushaf', 'Mushaf', 'mushaf', '[data-act="m-read"]', 1],
  ['adhkar', 'Adhkar', 'adhkar', '[data-act="dua-open"]', 1],
  ['explore', 'Explore', 'explore', '[data-act="ex-pick"]', 1],
  ['learn', 'Learn', 'learn', '[data-act="ex-path"]', 1],
  ['games', 'Games', 'games', '[data-act="g-open"]', 2],
  /* #22: the backup rows moved to Settings, so the marker for Life is its own App group's Settings door */
  ['life', 'Life', 'life', '#life-app a[href="#settings"]', 1],
  ['reflect', 'Reflect', 'reflect', '[data-act="rv-week"]', 1],
  ['gym', 'Gym', 'gym', '[data-act="wk-start"]', 1]
];

/* What this run cannot prove, printed with the result so no one reads the log as full parity. The package carries the
   licence-cleared files only, so a flow whose data is excluded was exercised in its unavailable state, not its content. */
const UNVERIFIED = [
  'The upload profile leaves out the 604 conditional mushaf pages, so the mushaf screen was exercised in its unavailable state, not with its pages',
  'Adhkar and hadith text now ship under the owner-accepted class, so the Adhkar page is asserted on its chapter list; the hadith are reached through Explore, which this run opens at its front page only',
  'This is the web package in Chrome, not an Android build; nothing here speaks to an APK'
];

const log = { startedAt: new Date().toISOString(), profiles: [], ok: null };
const failures = [];
const record = (profile, name, ok, detail) => {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : ': ' + detail}`);
  log.profiles[log.profiles.length - 1].checks.push({ name, ok, detail: ok ? undefined : detail });
  if (!ok) failures.push(`${profile}: ${name}${detail ? ' (' + detail + ')' : ''}`);
};

/* The staged trees live under dist/, which git ignores: stage.mjs only writes inside the source root, on purpose, so a
   wrong --out cannot touch another tree. */
const tmp = path.join(ROOT, 'dist', 'mobile-smoke');

for (const profile of profiles) {
  const entry = { profile, checks: [] };
  log.profiles.push(entry);
  console.log(`\n${profile}`);
  const out = path.join(tmp, profile, 'www'), manifest = path.join(tmp, profile, 'manifest.json');
  const run = (script, extra) => execFileSync(process.execPath, [path.join(ROOT, 'tools/mobile', script), '--profile', profile, ...extra], { cwd: ROOT, encoding: 'utf8' });
  try {
    run('stage.mjs', ['--out', out, '--manifest', manifest, '--quiet']);
    const v = run('validate-stage.mjs', ['--dir', out, '--manifest', manifest, '--largest', '3']);
    entry.manifest = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    entry.validate = v.split('\n')[0];
    record(profile, 'stage + validate the tree', true);
  } catch (e) {
    const why = String(e.stderr || e.message);
    record(profile, 'stage + validate the tree', false, why.split('\n').slice(0, 4).join(' | '));
    continue;
  }

  const { server, url } = await serve(0, out);
  const browser = await launch();
  try {
    const ctx = await browser.newContext();
    // the network is closed: only the package's own origin answers
    const blocked = [];
    await ctx.route('**', route => {
      const u = new URL(route.request().url());
      if (u.hostname === '127.0.0.1' || u.hostname === 'localhost') return route.continue();
      blocked.push(u.href);
      return route.abort();
    });
    // the service worker reports which optional files it could not cache; the page receives that message
    await ctx.addInitScript(() => {
      window.__warmReport = null;
      // every Content-Security-Policy violation the page raises, from the first script on
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.effectiveDirective} ${e.blockedURI || '(inline)'} ${e.sourceFile || ''}:${e.lineNumber || ''}`.trim()));
      const listen = () => navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', e => {
        if (e.data && e.data.type === 'hayati-data-cache') window.__warmReport = e.data.failed;
      });
      if (document.readyState !== 'loading') listen(); else addEventListener('DOMContentLoaded', listen);
    });
    const page = await ctx.newPage();
    /* Three kinds of noise, kept apart. A page error is a broken page and always fails. A console error is a failure
       unless the browser itself is reporting a missing file: those are the excluded assets, and the 404 list below is
       where they are judged, against the allowlist. A request that leaves the package is a failure of its own. */
    const pageErrors = [], consoleErrors = [], notFound = [], external = [];
    page.on('pageerror', e => pageErrors.push(String(e.message).split('\n')[0]));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/i.test(m.text())) consoleErrors.push(m.text().slice(0, 200)); });
    page.on('response', r => { if (r.status() === 404) notFound.push(new URL(r.url()).pathname); });
    page.on('requestfailed', r => { const u = r.url(); if (!u.startsWith(url)) external.push(u + ' ' + ((r.failure() || {}).errorText || '')); });
    const cspNow = () => page.evaluate(() => (window.__csp || []).slice());
    const errorsNow = () => pageErrors.length + consoleErrors.length;
    const errorsList = () => [...pageErrors, ...consoleErrors];

    /* 1. startup from a clean package */
    await page.goto(url + '#today');
    await settle(page, 3000);
    await page.waitForTimeout(1700); // boot.js adds the font stylesheet 1500 ms after load; let it arrive and fail or load
    await page.evaluate(() => (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()));
    await settle(page, 3000);
    const boot = await page.evaluate(async () => {
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
      const shell = (await caches.keys()).filter(k => k.startsWith('hayati-shell-'));
      const c = shell.length ? await caches.open(shell[0]) : null;
      return {
        controlled: !!(reg && reg.active),
        shellKeys: shell,
        shellCount: c ? (await c.keys()).length : 0,
        fonts: document.fonts ? { status: document.fonts.status, faces: document.fonts.size } : null,
        version: typeof APP_VERSION !== 'undefined' ? APP_VERSION : null,
        csp: (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || null,
        claude: typeof window.claude,
        text: (document.querySelector('#main') || document.body).innerText.trim().length,
        today: !!document.querySelector('[data-act="prayers-toggle"], [data-act="prayer-open"]')
      };
    });
    record(profile, 'the service worker installed', boot.controlled);
    record(profile, 'the shell cache holds the whole app shell', boot.shellCount >= 40, `${boot.shellCount} entries`);
    record(profile, 'the font files loaded from the package, not the system fallback', boot.fonts && boot.fonts.status === 'loaded', JSON.stringify(boot.fonts));
    record(profile, 'the version shown is the manifest version', boot.version === entry.manifest.appVersion, `${boot.version} vs ${entry.manifest.appVersion}`);
    record(profile, 'the first screen rendered', boot.today && boot.text > 20, `${boot.text} characters`);
    record(profile, 'the page carries the manifest\'s Content-Security-Policy', !!boot.csp && boot.csp === entry.manifest.csp, boot.csp ? 'differs from the manifest' : 'no policy on the page');
    record(profile, 'window.claude is undefined in the package (ADR 0012)', boot.claude === 'undefined', `typeof window.claude is ${boot.claude}`);
    const cspBoot = await cspNow();
    record(profile, 'startup raises no Content-Security-Policy violation', cspBoot.length === 0, cspBoot.slice(0, 4).join(' | '));
    const warm = await page.evaluate(() => window.__warmReport);
    const unexpected = (warm || []).filter(p => !isExcluded(p));
    record(profile, 'the only files missing from the cache are the ones the allowlist excludes', Array.isArray(warm) && unexpected.length === 0,
      unexpected.length ? unexpected.slice(0, 6).join(', ') : (warm ? '' : 'no cache report arrived'));

    /* 2. every page */
    for (const [hash, label, view, probe, least] of PAGES) {
      const before = errorsNow(), cspBefore = (await cspNow()).length;
      await page.evaluate(h => { location.hash = h; }, hash);
      await settle(page, 2500);
      const shown = await page.evaluate(sel => {
        const main = document.querySelector('#main');
        return {
          view: state.view,
          text: main ? main.innerText.trim().length : 0,
          hits: main ? main.querySelectorAll(sel).length : 0,
          sample: main ? main.innerText.trim().slice(0, 70).replace(/\s+/g, ' ') : ''
        };
      }, probe);
      record(profile, `${label} lands on the ${view} view, not the Today fallback`, shown.view === view, `state.view is ${JSON.stringify(shown.view)}`);
      record(profile, `${label} renders its own screen (${probe})`, shown.hits >= least && shown.text > 20, `${shown.hits} match, ${shown.text} characters: ${shown.sample}`);
      if (hash === 'mushaf' || hash === 'adhkar') {
        /* Whether the package carries the pages decides which behaviour is correct: with the pages it must show a
           page, without them it must say the data is unavailable rather than go blank. */
        const carriesPath = hash === 'adhkar' ? 'adhkar.json' : 'mushaf/';
        const carries = entry.manifest && Array.isArray(entry.manifest.files)
          ? entry.manifest.files.some(f => String(f.path).startsWith(carriesPath))
          : Boolean(entry.refusedConditional);
        const shown2 = await page.evaluate(sel => {
          const main = document.querySelector('#main') || document.body;
          return { says: /تعذّر/.test(main.innerText), hits: main.querySelectorAll(sel).length,
            imgs: [...main.querySelectorAll('img')].filter(i => (i.currentSrc || i.src) && i.complete && i.naturalWidth > 0).length };
        }, probe);
        if (carries)
          record(profile, `${label} shows its data, not the unavailable state`, !shown2.says && (hash === 'mushaf' ? shown2.imgs > 0 : shown2.hits >= least), `${shown2.hits} match, ${shown2.imgs} image(s), says-unavailable ${shown2.says}`);
        else
          record(profile, `${label} says its data is unavailable instead of going blank`, shown2.says);
      }
      record(profile, `${label} raises no page error`, errorsNow() === before, errorsList().slice(before).join(' | '));
      const cspAfter = await cspNow();
      record(profile, `${label} raises no Content-Security-Policy violation`, cspAfter.length === cspBefore, cspAfter.slice(cspBefore, cspBefore + 4).join(' | '));
    }

    /* 3. the network stayed closed */
    record(profile, 'nothing the app needs comes from outside the package', blocked.length === 0 && external.length === 0,
      [blocked.length ? blocked.length + ' external request(s): ' + blocked.slice(0, 3).join(', ') : '', external.join(', ')].filter(Boolean).join('; '));
    /* A public profile leaves the conditional pages out on purpose, so a request for one is expected here. What is not
       expected is a 404 for anything else: that would be a file the app needs and the package does not have. */
    const notExpected = p => { const rel = p.replace(/^\//, ''); return isExcluded(p) || allowlist.entries.some(e => e.path === rel && !carriedBy(profile, e)); };
    const outside = notFound.filter(p => !notExpected(p));
    record(profile, 'no 404 outside the excluded set and what this profile leaves out', outside.length === 0, outside.slice(0, 6).join(', '));

    /* 4. a warm offline reload */
    const before = await page.evaluate(() => { const d = state.days[state.day] || {}; return JSON.stringify(d.prayers || {}); });
    await page.evaluate(() => { location.hash = 'today'; });
    await settle(page, 2000);
    /* the prayer card on Today shows the next prayer only until it is opened */
    if (await page.locator('#hero.folded').count()) { await page.click('#hero [data-act="prayers-toggle"]'); await settle(page, 400); }
    await page.locator('[data-act="prayer-open"]').first().click();
    await settle(page, 1500);
    await page.locator('[data-act="prayer-set"][data-s]:not([data-s=""])').first().click();
    await settle(page, 2000);
    const set = await page.evaluate(() => { const d = state.days[state.day] || {}; return JSON.stringify(d.prayers || {}); });
    record(profile, 'setting a prayer status through the UI changes the state', set !== before, `${before} -> ${set}`);
    const beforeReload = errorsNow();
    await ctx.setOffline(true);
    await page.reload();
    await settle(page, 4000);
    await page.waitForTimeout(1000);
    const offline = await page.evaluate(() => {
      const d = state.days[state.day] || {};
      return { prayers: JSON.stringify(d.prayers || {}), text: (document.querySelector('#main') || document.body).innerText.trim().length, today: !!document.querySelector('[data-act="prayers-toggle"], [data-act="prayer-open"]') };
    });
    record(profile, 'the app boots from the cache with the network down', offline.today && offline.text > 20, `${offline.text} characters`);
    record(profile, 'the saved data survives the offline reload', offline.prayers === set, `${set} -> ${offline.prayers}`);
    record(profile, 'the offline reload raises no page error', errorsNow() === beforeReload, errorsList().slice(beforeReload).join(' | '));
    const cspOffline = await cspNow();
    record(profile, 'the offline reload raises no Content-Security-Policy violation', cspOffline.length === 0, cspOffline.slice(0, 4).join(' | '));
    await ctx.setOffline(false);

    entry.blocked = blocked.length;
    entry.notFound = notFound.length;
    entry.errors = errorsList().slice(0, 10);
    entry.notFoundExcluded = notFound.filter(p => isExcluded(p));
    entry.manifestTotals = entry.manifest.totals;
    await ctx.close();
  } finally {
    await browser.close();
    server.close();
  }
}

if (!keep) fs.rmSync(tmp, { recursive: true, force: true }); else console.log(`\nkept: ${path.relative(ROOT, tmp)}`);

log.ok = failures.length === 0;
log.failures = failures;
log.finishedAt = new Date().toISOString();
if (logPath) { fs.mkdirSync(path.dirname(logPath), { recursive: true }); fs.writeFileSync(logPath, JSON.stringify(log, null, 2) + '\n'); console.log(`log: ${path.relative(ROOT, logPath)}`); }

const checks = log.profiles.reduce((n, p) => n + p.checks.length, 0);
log.unverified = UNVERIFIED;
console.log('\nnot verified by this run:');
for (const u of UNVERIFIED) console.log('  - ' + u);
console.log(failures.length ? `\nsmoke: ${failures.length} of ${checks} checks failed\n  ${failures.join('\n  ')}` : `\nsmoke: ${checks} checks passed in ${log.profiles.length} profile(s); the staged tree runs offline`);
process.exit(failures.length ? 1 : 0);
