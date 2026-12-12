#!/usr/bin/env node
/* The source gate proves itself here (issue #36 quick facts): a Wikipedia-only fact is rejected, a trusted source
   passes, an off-list publisher is rejected, and every quick fact that ships today passes. Run: node tools/content/source-gate.test.mjs */
import assert from "node:assert/strict";
import { classifySource, gateTree, gateErrors } from "./source-gate.mjs";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); console.log("PASS " + name); pass++; } catch (e){ console.log("FAIL " + name + ": " + e.message); fail++; } };

t("Wikipedia in English is rejected", () => {
  const v = classifySource("Wikipedia: Hal · https://en.wikipedia.org/wiki/Hal_(grammar)");
  assert.equal(v.ok, false, "should be rejected"); assert.match(v.why, /Wikipedia/); });
t("Wikipedia in Arabic is rejected, and so is any other language subdomain", () => {
  assert.equal(classifySource("ويكيبيديا العربية · https://ar.wikipedia.org/wiki/حال_(نحو)").ok, false);
  assert.equal(classifySource("Wikipedia · https://de.wikipedia.org/wiki/Hal").ok, false);
  assert.equal(classifySource("Wikipedia · https://wikipedia.org/wiki/X").ok, false); });
t("a Wikipedia link cannot ride along beside a trusted one", () => {
  const v = classifySource("Merriam-Webster · https://www.merriam-webster.com/words-at-play/x and https://en.wikipedia.org/wiki/Y");
  assert.equal(v.ok, false, "a rejected host anywhere in the string wins"); });
t("a trusted source passes: NCSC", () => {
  const v = classifySource("NCSC (UK): Three random words · https://www.ncsc.gov.uk/collection/top-tips-for-staying-secure-online/three-random-words");
  assert.equal(v.ok, true); assert.match(v.why, /national-agency/); });
t("a trusted source passes: Merriam-Webster, and the www. prefix does not matter", () => {
  assert.equal(classifySource("Merriam-Webster · https://merriam-webster.com/words-at-play/commonly-confused-words-list").ok, true);
  assert.equal(classifySource("Merriam-Webster · https://www.merriam-webster.com/grammar/advise-vs-advice-usage").ok, true); });
t("an off-list publisher is rejected even when the fact is true", () => {
  const v = classifySource("some blog · https://randomblog.example/post/1");
  assert.equal(v.ok, false); assert.match(v.why, /not in the trusted class/); });
t("a quick fact with no source link is rejected", () => {
  const v = classifySource("");
  assert.equal(v.ok, false); assert.match(v.why, /no source link/); });
t("every quick fact that ships today passes the gate", () => {
  const rows = gateTree().filter(r => r.quick && r.shipped);
  const bad = rows.filter(r => !r.verdict.ok);
  assert.deepEqual(bad.map(r => r.id + ": " + r.verdict.why), [], "shipped quick facts outside the class");
  assert.ok(rows.length > 0, "there are shipped quick facts to check"); });
t("nothing shipped fails the gate in this tree", () => { assert.deepEqual(gateErrors(gateTree()), []); });
t("the trusted class lists domains, and Wikipedia is never among them", () => {
  const c = JSON.parse(readFileSync(join(ROOT, "content", "source-class.json"), "utf8"));
  assert.ok(c.trusted.length >= 10); assert.ok(c.rejected.some(r => r.domain === "wikipedia.org"));
  assert.ok(!c.trusted.some(t => /wikipedia/.test(t.domain))); });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
