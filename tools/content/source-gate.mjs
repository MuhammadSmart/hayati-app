#!/usr/bin/env node
/* The source gate. A quick fact ships only when its source names a publisher in content/source-class.json.
   Wikipedia in any language is never a source, and neither is anything outside the trusted class: such a fact
   waits in content/review for a better source instead of waiting for a human reader.

   node tools/content/source-gate.mjs            every package and every review file; exit 1 if a SHIPPED item fails
   node tools/content/source-gate.mjs --json     the same verdicts as JSON

   A rejection on a review item is not an error: the item is held back, which is the point. A rejection on an item
   that is published (in a package, or publicationStatus "published"/"approved") is an error, and content:validate
   fails on it. Every rejection is printed with the item id and the source string, never only counted. */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CLASS = JSON.parse(readFileSync(join(ROOT, "content", "source-class.json"), "utf8"));

const URL_RE = /https?:\/\/[^\s)»"'·،]+/g;
const hostOf = u => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch (e) { return ""; } };
const urlsIn = s => String(s || "").match(URL_RE) || [];
const covers = (host, domain) => host === domain || host.endsWith("." + domain);
const isQuickFact = it => (it.tags || []).includes("quick-fact");

/* One source string -> one verdict. The publisher is the first URL's host that is classified; a rejected host
   anywhere in the string wins, so a Wikipedia link cannot ride along beside a trusted one. */
export function classifySource(source){
  const urls = urlsIn(source);
  if (!urls.length) return { ok: false, why: "no source link", host: "", urls };
  const hosts = urls.map(hostOf).filter(Boolean);
  const rej = CLASS.rejected.find(r => hosts.some(h => covers(h, r.domain)));
  if (rej) return { ok: false, why: rej.why, host: hosts.find(h => covers(h, rej.domain)), urls };
  const ok = CLASS.trusted.find(t => hosts.some(h => covers(h, t.domain)));
  if (!ok) return { ok: false, why: "publisher is not in the trusted class (content/source-class.json)", host: hosts[0], urls };
  return { ok: true, why: ok.class + ": " + ok.publisher, host: hosts.find(h => covers(h, ok.domain)), publisher: ok.publisher, urls };
}

/* Every item in the tree, with the file it came from and whether it is shipped. */
export function readTree(root = ROOT){
  const out = [];
  const walk = (dir, shipped) => {
    if (!existsSync(dir)) return;
    for (const f of readdirSync(dir).filter(x => x.endsWith(".json"))){
      let d; try { d = JSON.parse(readFileSync(join(dir, f), "utf8")); } catch (e) { continue; }
      const items = Array.isArray(d) ? d : (d.items || []);
      for (const it of items) if (it && it.id) out.push({ item: it, file: join(dir, f).slice(root.length + 1), shipped });
    }
  };
  walk(join(root, "content", "packages"), true);
  walk(join(root, "content", "review"), false);
  return out;
}

export function gateTree(root = ROOT){
  const rows = [];
  for (const { item, file, shipped } of readTree(root)){
    const source = item.source || (item.video && item.video.source) || "";
    const hasUrl = urlsIn(source).length > 0;
    /* a quick fact must carry a link and pass; anything else is classified only when it carries one */
    if (!hasUrl && !isQuickFact(item)) continue;
    const v = classifySource(source);
    rows.push({ id: item.id, file, shipped: shipped || ["published", "approved"].includes(item.publicationStatus), quick: isQuickFact(item), source, verdict: v });
  }
  return rows;
}

export function gateErrors(rows){
  return rows.filter(r => !r.verdict.ok && r.shipped)
    .map(r => `${r.id} (${r.file}): source rejected: ${r.verdict.why}: ${r.source}`);
}

function main(){
  const rows = gateTree(), bad = rows.filter(r => !r.verdict.ok);
  if (process.argv.includes("--json")){ console.log(JSON.stringify(rows, null, 2)); process.exit(gateErrors(rows).length ? 1 : 0); }
  for (const r of bad) console.log(`${r.shipped ? "REJECT" : "HELD  "} ${r.id} (${r.file}): ${r.verdict.why}\n        source: ${r.source}`);
  const okN = rows.length - bad.length;
  console.log(`source gate: ${okN} accepted, ${bad.length} rejected (${bad.filter(r => r.shipped).length} of them shipped, which is an error), ${rows.filter(r => !r.verdict.ok && !r.shipped).length} held back in review`);
  const errs = gateErrors(rows);
  if (errs.length){ console.log("FAILED: a shipped item's source is outside the trusted class"); process.exit(1); }
  console.log("source gate OK");
}

if (process.argv[1] && process.argv[1].endsWith("source-gate.mjs")) main();
