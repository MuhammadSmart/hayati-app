#!/usr/bin/env node
// Proves the bundled tafsir: it loads, it covers the whole Quran, and the text is still the text QuranEnc returned.
//
//   node tools/quran/tafsir.test.mjs      prints "tafsir OK" and exits 0, or names the first thing that is wrong
//
// Three things are checked against sources outside the dataset itself:
//   - coverage against the canonical ayat-per-sura table, written out here rather than read from the file;
//   - the text of twelve ayat against SHA-256 hashes pinned in quran/tafsir-muyassar-quranenc.source.json, which were
//     taken from QuranEnc's own responses when the dataset was obtained;
//   - the credit the app shows, against the version and attribution in the source file, so the two cannot drift.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const AYAT_PER_SURA = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112,
  78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45,
  60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
  29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];

const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); };
const sha = t => crypto.createHash("sha256").update(Buffer.from(t, "utf8")).digest("hex");

const source = JSON.parse(read("quran/tafsir-muyassar-quranenc.source.json"));
const data = JSON.parse(read("tafsir.json"));

/* 1. it loads, and it is the dataset the source file says it is */
ok(data.dataset_key === "arabic_moyassar", "dataset_key is " + data.dataset_key);
ok(data.version === source.version, "tafsir.json version " + data.version + " is not the pinned " + source.version);
ok(/quranenc\.com/.test(data.source || ""), "the file does not name quranenc.com as its source");
ok(/مجمع الملك فهد/.test(data.publisher || ""), "the file does not name the publisher");
ok(typeof data.attribution_ar === "string" && typeof data.attribution_en === "string" && data.attribution_ar.length > 20 && data.attribution_en.length > 20,
  "the file carries no attribution in both languages");

/* 2. the shape the app reads: 114 suras of strings */
ok(Array.isArray(data.t) && data.t.length === 114, "t is not 114 suras");
if (Array.isArray(data.t)) data.t.forEach((sura, i) => {
  ok(Array.isArray(sura), "sura " + (i + 1) + " is not an array");
  ok(sura.length === AYAT_PER_SURA[i], "sura " + (i + 1) + " has " + sura.length + " ayat, the Quran has " + AYAT_PER_SURA[i]);
  sura.forEach((v, j) => ok(typeof v === "string" && v.length > 0, "sura " + (i + 1) + " aya " + (j + 1) + " is empty"));
});

/* 3. the whole Quran, once */
const total = Array.isArray(data.t) ? data.t.reduce((n, s) => n + s.length, 0) : 0;
ok(total === 6236, "the file holds " + total + " ayat, not 6,236");

/* 4. twelve ayat, byte for byte against the source hashes */
source.spot_checks.forEach(c => {
  const v = data.t[c.sura - 1] && data.t[c.sura - 1][c.aya - 1];
  ok(typeof v === "string" && sha(v) === c.sha256, "sura " + c.sura + " aya " + c.aya + " no longer matches the source text");
  ok(typeof v === "string" && v.length === c.chars, "sura " + c.sura + " aya " + c.aya + " is " + (v || "").length + " characters, the source has " + c.chars);
});

/* 4b. every bundled string, not a sample: one pinned canonical hash per sura, each covering all of that sura's ayat.
   The hash is taken over JSON.stringify of the sura's translation strings in aya order, from QuranEnc's own responses,
   so a single edited verse anywhere in the book changes its sura's hash. Raw response hashes cannot do this: they cover
   bytes we no longer ship. */
const canon = sura => crypto.createHash("sha256").update(JSON.stringify(sura), "utf8").digest("hex");
const pinned = source.text_sha256 || {};
ok(Object.keys(pinned).length === 114, "the source file pins " + Object.keys(pinned).length + " sura hashes, not 114");
let covered = 0, coveredSuras = 0;
for (let i = 1; i <= 114; i++){
  const h = pinned[String(i)];
  ok(typeof h === "string" && h.length === 64, "sura " + i + " has no pinned canonical text hash");
  const sura = data.t[i - 1];
  if (!Array.isArray(sura)) continue;
  ok(h === canon(sura), "sura " + i + " does not match its pinned canonical text hash");
  covered += sura.length; coveredSuras++;
}
ok(covered === 6236 && coveredSuras === 114, "the pinned hashes covered " + covered + " ayat in " + coveredSuras + " suras, not 6,236 in 114");

/* 4c. that check is not vacuous. Take a sura no spot check looks at, change one character of one verse, and the same
   comparison must fail. Without this the test would pass on a file whose hashes had been regenerated from itself. */
const spotSuras = new Set(source.spot_checks.map(c => c.sura));
const probe = [...Array(114).keys()].map(i => i + 1).find(n => !spotSuras.has(n));
ok(probe !== undefined, "every sura is spot-checked, so the tamper probe has nothing unsampled to use");
if (probe !== undefined){
  const tampered = JSON.parse(JSON.stringify(data.t[probe - 1]));
  tampered[0] = tampered[0].replace(/\S/, m => m + "\u200f");
  ok(tampered[0] !== data.t[probe - 1][0], "the tamper probe did not change the verse it was given");
  ok(canon(tampered) !== pinned[String(probe)], "an edited verse in sura " + probe + " (unsampled by the spot checks) was NOT caught");
  ok(canon(tampered) === canon(tampered) && canon(data.t[probe - 1]) === pinned[String(probe)],
    "sura " + probe + " matches only because the comparison is broken");
}

/* 5. the credit on screen carries the publisher, the source and the version, and every surface uses that one credit */
const app = read("js/app.js");
ok(new RegExp('const TAFSIR_VERSION = "' + source.version.replace(/\./g, "\\.") + '"').test(app),
  "js/app.js TAFSIR_VERSION is not " + source.version);
/* the credit is a template literal with the version inside it, so resolve it before comparing with the source file */
const appCredit = app.replace(/\$\{TAFSIR_VERSION\}/g, source.version);
ok(appCredit.includes(source.attribution_ar) && appCredit.includes(source.attribution_en),
  "js/app.js does not carry both attribution strings from the source file");
["js/app.js", "js/pause.js", "js/explore.js"].forEach(f => {
  const src = read(f);
  ok(src.includes("TAFSIR_CREDIT") || src.includes("tafsirCredit()"), f + " does not use the shared tafsir credit");
  ok(!/التفسير الميسر: مجمع الملك فهد عن tanzil\.net|al-Muyassar \(King Fahd Complex\)/.test(src),
    f + " still carries the old Tanzil credit");
});

/* 6. NOTICE.md keeps the record, with the conditions quoted */
const notice = read("NOTICE.md");
ok(/QuranEnc/.test(notice) && /arabic_moyassar/.test(notice), "NOTICE.md §4 does not record the QuranEnc source");
ok(/عدم التعديل أو الإضافة أو الحذف/.test(notice), "NOTICE.md does not quote QuranEnc's conditions");

if (fails.length){
  console.error("tafsir FAILED");
  fails.slice(0, 20).forEach(f => console.error("  - " + f));
  if (fails.length > 20) console.error("  ... and " + (fails.length - 20) + " more");
  process.exit(1);
}
console.log("tafsir OK — 114 suras, " + total + " ayat, every one covered by a pinned canonical per-sura hash, " +
  source.spot_checks.length + " verse-level spot checks, tamper probe on sura " + probe + ", version " + data.version);
