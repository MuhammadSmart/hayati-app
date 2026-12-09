#!/usr/bin/env node
// Serves the staged tree and runs the app smoke against it, so "the staged output is a working app" is a command,
// not a claim. Needs system Chrome and playwright-core, like the e2e suites.
//
//   node tools/mobile/smoke.mjs            stage the local profile into a temp directory, serve it, run the smoke
//   node tools/mobile/smoke.mjs --keep      leave the temp directory in place and print its path
//
// What it proves: the page loads from the staged tree with no page errors, Today renders, a prayer status set through
// the UI survives a reload, and nothing the page requests is missing from the staged files.
// It does not replace the e2e suites: they run against the repository, this runs against the package.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { serve, launch } = require('../../tests/e2e/lib.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const keep = process.argv.includes('--keep');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hayati-stage-smoke-'));
const manifest = path.join(dir, 'manifest.json');
execFileSync(process.execPath, [path.join(ROOT, 'tools/mobile/stage.mjs'), '--out', path.join(dir, 'www'), '--manifest', manifest, '--quiet'], { cwd: ROOT, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(ROOT, 'tools/mobile/validate-stage.mjs'), '--dir', path.join(dir, 'www'), '--manifest', manifest], { cwd: ROOT, stdio: 'inherit' });

const { server, url } = await serve(0, path.join(dir, 'www'));
const browser = await launch();
const failures = [];
const check = (name, cond, detail) => { console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}${cond || !detail ? '' : ': ' + detail}`); if (!cond) failures.push(name); };

try {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errs = [], missing = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('response', r => { if (r.status() === 404) missing.push(new URL(r.url()).pathname); });
  await page.goto(url + '#today');
  await page.waitForTimeout(900);

  check('no page errors on load', errs.length === 0, errs.join(' | '));
  check('the Today view rendered', await page.evaluate(() => {
    const main = document.querySelector('#main');
    return !!main && main.children.length > 0 && document.body.innerText.trim().length > 20 && !!document.querySelector('[data-act="prayer-open"]');
  }));
  check('no 404 for anything the page asked for', missing.length === 0, missing.slice(0, 6).join(', '));

  const before = await page.evaluate(() => { const d = state.days[state.day] || {}; return JSON.stringify(d.prayers || {}); });
  await page.locator('[data-act="prayer-open"]').first().click();
  await page.waitForTimeout(150);
  const setBtn = page.locator('[data-act="prayer-set"][data-s]:not([data-s=""])').first();
  await setBtn.click();
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => { const d = state.days[state.day] || {}; return JSON.stringify(d.prayers || {}); });
  check('setting a prayer status changes the state', after !== before, `${before} -> ${after}`);

  await page.reload();
  await page.waitForTimeout(900);
  const reloaded = await page.evaluate(() => { const d = state.days[state.day] || {}; return JSON.stringify(d.prayers || {}); });
  check('the status survives a reload', reloaded === after, `${after} -> ${reloaded}`);
  check('the reloaded page has no errors', errs.length === 0, errs.join(' | '));

  const size = fs.readdirSync(path.join(dir, 'www')).length;
  console.log(`  staged tree served: ${size} top-level entries, ${(JSON.parse(fs.readFileSync(manifest, 'utf8')).totals.bytes / 1048576).toFixed(2)} MB`);
  await ctx.close();
} finally {
  await browser.close();
  server.close();
  if (!keep) fs.rmSync(dir, { recursive: true, force: true }); else console.log(`kept: ${dir}`);
}

console.log(failures.length ? `\nsmoke: ${failures.length} failed` : '\nsmoke: the staged tree runs');
process.exit(failures.length ? 1 : 0);
