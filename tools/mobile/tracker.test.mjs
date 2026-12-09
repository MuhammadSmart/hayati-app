#!/usr/bin/env node
// The licensing tracker ships inside the package, so it must not carry anyone's mailbox or the times things were sent.
//
// The record needs who was contacted, the date, the route and the delivery state. It does not need a sender or recipient
// address, a mailbox name, or a time of day, and a public package is no place for them. This test fails the moment one
// comes back, which is the regression that put them there in the first place.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = 'docs/mobile/LICENSING_TRACKER.md';
const text = fs.readFileSync(path.join(ROOT, FILE), 'utf8');
const problems = [];

const email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
for (const m of text.matchAll(email)) problems.push('an email address: ' + m[0]);
if (/mail\.instinct/i.test(text)) problems.push('the assistant mailbox name');
/* a clock time, with or without a zone: "20:24", "06:58 EET", "9:05 UTC" */
for (const m of text.matchAll(/\b\d{1,2}:\d{2}\s*(?:EET|UTC|GMT|Z)?\b/g)) problems.push('a time of day: ' + m[0]);
if (/\|\s*contact address\s*\|/i.test(text)) problems.push('a "contact address" column (it is "contact route" now)');

if (problems.length) {
  console.error('tracker FAILED: ' + FILE + ' carries ' + problems.length + ' identifier(s) that must not ship:');
  problems.slice(0, 10).forEach(p => console.error('  - ' + p));
  process.exit(1);
}
console.log('tracker OK — ' + FILE + ' carries no addresses, mailbox names or times of day');
