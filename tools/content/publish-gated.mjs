#!/usr/bin/env node
/* Publish a review file's quick facts that pass the source gate, and only those.
   node tools/content/publish-gated.mjs content/review/quick-facts-arabic.json arabic
   A fact whose source is Wikipedia or outside content/source-class.json stays where it is: it waits for a better
   source, not for a reader. Then run build.mjs and validate.mjs (as publish.mjs does). */
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { classifySource } from "./source-gate.mjs";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const [src, pkg] = process.argv.slice(2);
if (!src || !pkg){ console.log("usage: node tools/content/publish-gated.mjs content/review/<file>.json <package-id>"); process.exit(2); }
const list = JSON.parse(readFileSync(join(ROOT, src), "utf8")), ok = [], held = [];
for (const it of list){
  const v = classifySource(it.source || "");
  if (v.ok) ok.push(Object.assign({}, it, { publicationStatus: "approved" }));
  else held.push(`${it.id}: ${v.why}`);
}
if (!ok.length){ console.log("nothing to publish: every item in " + src + " fails the source gate"); process.exit(1); }
const tmpRel = join("content", "review", ".gated-" + pkg + ".json");
writeFileSync(join(ROOT, tmpRel), JSON.stringify(ok, null, 2) + "\n");
try { process.stdout.write(execFileSync(process.execPath, [join(ROOT, "tools/content/publish.mjs"), tmpRel, pkg], { cwd: ROOT, encoding: "utf8" })); }
finally { try { unlinkSync(join(ROOT, tmpRel)); } catch (e) {} }
console.log(`gated: ${ok.length} published into ${pkg}; ${held.length} held back for a better source`);
held.forEach(h => console.log("HELD " + h));
