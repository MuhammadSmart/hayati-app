#!/usr/bin/env node
/* Builds quran-bounds.json from quran.json: the ayah-level juz and page spans of every surah, plus the ayah total of
   every juz. The spans sit inside each surah record, and the page spans are called pageSpans, so the file reads as what
   it is: numbers about surahs, with no geometry of any kind. The page spans are called pageSpans for that reason: a
   top-level "pages" array of 50 or more entries is what the packaging guard and the e2e tree scan treat as the removed
   coordinate map (NOTICE.md §1), and this file is not that map, so it should not have to rely on a nesting accident to
   say so. The map needs these to draw a surah that crosses a juz boundary from real boundaries instead of guessing
   from page-level metadata, and it needs them without loading the 1.4 MB text.
   Deterministic: no timestamps, fixed key order, spans in ascending order, so two runs on the same quran.json are
   byte-identical and a test can regenerate and compare.
     node tools/quran/build-hifz-bounds.mjs           writes quran-bounds.json
     node tools/quran/build-hifz-bounds.mjs --check    exits 1 if the file on disk differs from a fresh build
*/
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = path.join(ROOT, "quran-bounds.json");
const SRC = path.join(ROOT, "quran.json");

const spans = (perAyah) => {           // [v, v, v, w, w] -> [[v,1,3],[w,4,5]]
  const out = []; let start = 1;
  for (let i = 1; i <= perAyah.length; i++){
    if (i === perAyah.length || perAyah[i] !== perAyah[start - 1]){ out.push([perAyah[start - 1], start, i]); start = i + 1; }
  }
  return out;
};

export function build(src){
  const q = JSON.parse(src);
  if (!q || !Array.isArray(q.s) || q.s.length !== 114) throw new Error("quran.json: expected 114 surahs");
  const surahs = [], juzAyahs = new Map();
  let total = 0;
  q.s.forEach((s, i) => {
    const n = i + 1;
    if (!Array.isArray(s.a) || !Array.isArray(s.j) || !Array.isArray(s.p)) throw new Error(`surah ${n}: missing a/j/p`);
    if (s.j.length !== s.a.length || s.p.length !== s.a.length) throw new Error(`surah ${n}: j/p length differs from ayah count`);
    total += s.a.length;
    surahs.push({ n, ayahs: s.a.length, juz: spans(s.j), pageSpans: spans(s.p) });
    for (let k = 0; k < s.j.length; k++) juzAyahs.set(s.j[k], (juzAyahs.get(s.j[k]) || 0) + 1);
  });
  const j = [...juzAyahs.keys()].sort((a, b) => a - b).map(k => [k, juzAyahs.get(k)]);
  const body = { v: 1, src: "quran.json", ayahs: total, surahs, juzAyahs: j };
  return JSON.stringify(body, null, 0) + "\n";
}

const src = fs.readFileSync(SRC, "utf8");
const out = build(src);
if (process.argv.includes("--check")){
  const onDisk = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  if (onDisk !== out){ console.error("quran-bounds.json is out of date with quran.json; run node tools/quran/build-hifz-bounds.mjs"); process.exit(1); }
  console.log("quran-bounds.json matches quran.json");
} else {
  fs.writeFileSync(OUT, out);
  console.log(`quran-bounds.json written: ${Buffer.byteLength(out)} bytes`);
}
