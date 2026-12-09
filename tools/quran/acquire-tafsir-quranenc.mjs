#!/usr/bin/env node
// Fetches Tafsir al-Muyassar (QuranEnc dataset `arabic_moyassar`) and writes tafsir.json from it.
//
//   node tools/quran/acquire-tafsir-quranenc.mjs
//       Fetch all 114 suras and write tafsir.json, but only if every response still hashes to the SHA-256 pinned in
//       quran/tafsir-muyassar-quranenc.source.json. A mismatch stops the run before anything is written, so an upstream
//       edit cannot arrive here unnoticed.
//
//   node tools/quran/acquire-tafsir-quranenc.mjs --record --version 1.0.2 --version-date 09/11/2026
//       A deliberate update. Re-pins the hashes and the version, and reports which suras changed and how many ayat
//       changed their text against the tafsir.json already on disk, so the change is reviewed rather than absorbed.
//
// The text is written exactly as QuranEnc returns it: nothing is trimmed, re-vocalised, joined or split, because their
// conditions (quoted in NOTICE.md §4) forbid adding to, deleting from or modifying the content. The file keeps the
// dataset's version inside it, which is condition 4 of the same list.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SOURCE = path.join(ROOT, "quran/tafsir-muyassar-quranenc.source.json");
const TARGET = path.join(ROOT, "tafsir.json");
const API = "https://quranenc.com/api/v1/translation/sura/arabic_moyassar/";
/* --api-base points the fetch at another host, so a test can answer with a response that must stop the run */
const SURAS = 114, AYAT = 6236;
/* the fields this dataset returns. translation is what ships; arabic_text is the aya the app takes from Tanzil;
   footnotes is empty on all 6,236 ayat as of 1.0.1 and anything in it stops the run. */
const SHIPPED_FIELDS = ["id", "sura", "aya", "arabic_text", "translation", "footnotes"];
const canon = sura => crypto.createHash("sha256").update(JSON.stringify(sura)).digest("hex");

const args = process.argv.slice(2);
const flag = f => args.includes(f);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const record = flag("--record");
const apiBase = opt("--api-base", API);
const version = opt("--version", "");
const versionDate = opt("--version-date", "");
if (record && (!version || !versionDate)) {
  console.error("--record needs --version and --version-date, so the new file says which release it holds");
  process.exit(2);
}

const sha = b => crypto.createHash("sha256").update(b).digest("hex");
const source = JSON.parse(fs.readFileSync(SOURCE, "utf8"));
const before = fs.existsSync(TARGET) ? JSON.parse(fs.readFileSync(TARGET, "utf8")) : null;

async function sura(n){
  for (let attempt = 1; attempt <= 4; attempt++){
    try {
      const res = await fetch(apiBase + n, {headers: {"user-agent": "hayati-app-tafsir-acquire/1"}});
      if (!res.ok) throw new Error("HTTP " + res.status);
      const bytes = Buffer.from(await res.arrayBuffer());
      const json = JSON.parse(bytes.toString("utf8"));
      const list = json && json.result;
      if (!Array.isArray(list) || !list.length) throw new Error("no result array");
      list.forEach((v, i) => {
        if (String(v.sura) !== String(n) || Number(v.aya) !== i + 1 || typeof v.translation !== "string" || !v.translation.length)
          throw new Error("sura " + n + " item " + (i + 1) + " is not the aya it should be");
        /* Fail closed on content this file does not ship. tafsir.json carries the commentary only, so a field we do not
           write that suddenly has text in it is text we would silently lose. Same for a field we have never seen. */
        for (const [k, val] of Object.entries(v)){
          const text = val === null || val === undefined ? "" : String(val).trim();
          if (k === "footnotes" && text.length)
            throw new Error("sura " + n + " aya " + (i + 1) + " now carries footnotes (" + text.length + " chars); tafsir.json does not ship them, so nothing is written. Extend the file format and NOTICE.md first.");
          if (!SHIPPED_FIELDS.includes(k) && text.length)
            throw new Error("sura " + n + " aya " + (i + 1) + " carries an unknown field " + k + " with text (" + text.length + " chars); tafsir.json does not ship it, so nothing is written.");
        }
      });
      return {bytes, list};
    } catch (e){
      if (attempt === 4) throw new Error("sura " + n + ": " + e.message);
      await new Promise(r => setTimeout(r, 1500 * attempt));
    }
  }
}

const got = [], hashes = {};
let total = 0, bytesTotal = 0;
for (let n = 1; n <= SURAS; n++){
  const {bytes, list} = await sura(n);
  hashes[String(n).padStart(3, "0")] = sha(bytes);
  got.push(list.map(v => v.translation));
  total += list.length;
  bytesTotal += bytes.length;
  await new Promise(r => setTimeout(r, 250));   // a steady, polite rate against a free public API
  if (n % 20 === 0) console.log("fetched", n, "suras,", total, "ayat");
}

if (total !== AYAT) { console.error("coverage: got " + total + " ayat, the Quran has " + AYAT + "; nothing written"); process.exit(1); }

if (!record){
  /* the canonical per-sura hashes are what tools/quran/tafsir.test.mjs checks the shipped file against, so the acquisition
     has to agree with them or the test would be pinning something the tool no longer produces */
  const canonChanged = got.map((sura, i) => ({ sura: i + 1, pinned: (source.text_sha256 || {})[String(i + 1)], got: canon(sura) }))
    .filter(x => x.pinned && x.pinned !== x.got);
  if (canonChanged.length){
    console.error("the canonical text hash changed for " + canonChanged.length + " suras: " + canonChanged.slice(0, 10).map(x => x.sura).join(", "));
    console.error("nothing written. If this is a real new release, run with --record --version <v> --version-date <d>.");
    process.exit(1);
  }
  const changed = Object.keys(hashes).filter(k => source.response_sha256[k] !== hashes[k]);
  if (changed.length){
    console.error("the source changed under the pinned hashes for " + changed.length + " suras: " + changed.join(", "));
    console.error("nothing written. If this is a real new release, run with --record --version <v> --version-date <d>.");
    process.exit(1);
  }
  console.log("all 114 responses match the pinned SHA-256");
} else {
  const changedSuras = Object.keys(hashes).filter(k => source.response_sha256[k] !== hashes[k]);
  let changedAyat = 0;
  if (before && Array.isArray(before.t))
    got.forEach((sura, i) => sura.forEach((v, j) => { if (!before.t[i] || before.t[i][j] !== v) changedAyat++; }));
  console.log("re-pinning: " + changedSuras.length + " suras changed upstream (" + changedSuras.join(", ") + ")");
  console.log("ayat whose text differs from the tafsir.json on disk: " + changedAyat);
  source.version = version;
  source.version_date_as_published = versionDate;
  source.obtained = new Date().toISOString().slice(0, 10);
  source.response_sha256 = hashes;
  source.text_sha256 = Object.fromEntries(got.map((sura, i) => [String(i + 1), canon(sura)]));
  source.text_hash_totals = Object.assign({}, source.text_hash_totals, { suras: SURAS, ayat: total, verified_against_source_on: source.obtained });
  source.response_bytes_total = bytesTotal;
  /* the twelve verse-level spot checks pin the same ayat against the same hash the shipped file is tested with, so a
     refresh has to move them with the text or the shipped file would fail its own test after a legitimate update */
  const spotMoved = [];
  source.spot_checks = (source.spot_checks || []).map(c => {
    const v = (got[c.sura - 1] || [])[c.aya - 1] || "";
    const h = sha(v);
    if (h !== c.sha256 || v.length !== c.chars) spotMoved.push(c.sura + ":" + c.aya);
    return Object.assign({}, c, { sha256: h, chars: v.length });
  });
  console.log("spot checks re-pinned: " + source.spot_checks.length + (spotMoved.length ? ", changed: " + spotMoved.join(", ") : ", none changed"));
  source.api_fields = Object.assign({}, source.api_fields, {
    checked_on: source.obtained,
    footnotes_present_but_empty: Object.assign({}, source.api_fields.footnotes_present_but_empty, { ayat_checked: total, ayat_with_text: 0 })
  });
  if (!source.attribution_ar.includes(version) || !source.attribution_en.includes(version)){
    console.error("attribution_ar and attribution_en must name the new version too: update both strings in the source file first");
    process.exit(1);
  }
}

const out = {
  src: `التفسير الميسر، ${source.publisher_ar}، عن QuranEnc.com (${source.dataset_key} v${source.version})`,
  publisher: source.publisher_ar,
  source: source.source_url,
  dataset_key: source.dataset_key,
  version: source.version,
  obtained: source.obtained,
  attribution_ar: source.attribution_ar,
  attribution_en: source.attribution_en,
  notice: "NOTICE.md §4",
  t: got
};
/* Both files are written to a .staged sibling, read back and checked, and only then renamed into place. A refresh that
   fails a check leaves the files that were already there untouched, so a half-written or inconsistent pair never ships. */
const staged = [];
const stage = (file, obj, indent) => {
  const tmp = file + ".staged";
  fs.writeFileSync(tmp, JSON.stringify(obj, null, indent) + (indent ? "\n" : ""), "utf8");
  staged.push(tmp);
  return tmp;
};
const drop = msg => {
  staged.forEach(f => { try { fs.unlinkSync(f); } catch (e) { /* nothing to clean up */ } });
  console.error(msg);
  process.exit(1);
};

const tafsirTmp = stage(TARGET, out, 0);
const check = JSON.parse(fs.readFileSync(tafsirTmp, "utf8"));
if (!Array.isArray(check.t) || check.t.length !== SURAS) drop("staged tafsir.json does not hold " + SURAS + " suras; nothing replaced");
if (check.t.reduce((n, s2) => n + s2.length, 0) !== AYAT) drop("staged tafsir.json does not hold " + AYAT + " ayat; nothing replaced");
check.t.forEach((s2, i) => {
  if (!Array.isArray(s2) || !s2.length) drop("staged tafsir.json sura " + (i + 1) + " is empty; nothing replaced");
  s2.forEach((v, j) => { if (typeof v !== "string" || !v.length) drop("staged tafsir.json sura " + (i + 1) + " aya " + (j + 1) + " is empty; nothing replaced"); });
  if (before && Array.isArray(before.t) && before.t[i] && before.t[i].length !== s2.length)
    drop("staged tafsir.json sura " + (i + 1) + " holds " + s2.length + " ayat where the file on disk holds " + before.t[i].length + "; nothing replaced");
});
source.spot_checks.forEach(c => {
  const v = (check.t[c.sura - 1] || [])[c.aya - 1] || "";
  if (sha(v) !== c.sha256 || v.length !== c.chars) drop("staged tafsir.json does not match its own spot check " + c.sura + ":" + c.aya + "; nothing replaced");
});
if (check.version !== source.version) drop("staged tafsir.json names version " + check.version + " but the source record says " + source.version + "; nothing replaced");
[check.attribution_ar, check.attribution_en].forEach(a => {
  if (!a.includes(source.version)) drop("staged tafsir.json attribution does not name version " + source.version + "; nothing replaced");
});
Object.keys(hashes).forEach(k => { if (source.response_sha256[k] !== hashes[k]) drop("response_sha256 for sura " + k + " is not the hash just fetched; nothing replaced"); });

if (record){
  const sourceTmp = stage(SOURCE, source, 2);
  const back = JSON.parse(fs.readFileSync(sourceTmp, "utf8"));
  if (back.version !== version) drop("staged source record does not carry the new version; nothing replaced");
  if (Object.keys(back.response_sha256 || {}).length !== SURAS) drop("staged source record does not pin " + SURAS + " responses; nothing replaced");
  if (Object.keys(back.text_sha256 || {}).length !== SURAS) drop("staged source record does not pin " + SURAS + " canonical hashes; nothing replaced");
  if (!Array.isArray(back.spot_checks) || !back.spot_checks.length) drop("staged source record lost its spot checks; nothing replaced");
  fs.renameSync(sourceTmp, SOURCE);
}
fs.renameSync(tafsirTmp, TARGET);
console.log("wrote tafsir.json:", fs.statSync(TARGET).size, "bytes, sha256", sha(fs.readFileSync(TARGET)));
