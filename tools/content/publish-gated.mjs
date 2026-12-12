#!/usr/bin/env node
/* Publish a review file's quick facts that pass the source gate, and only those.
   node tools/content/publish-gated.mjs content/review/quick-facts-arabic.json arabic

   A fact whose source is Wikipedia or outside content/source-class.json stays where it is: it waits for a better
   source, not for a reader. A fact already shipped in the target package is skipped, so the command can be run
   again the moment a held fact gets a better source: a second run publishes nothing and says so, exit 0.
   publish.mjs's own output is printed, never swallowed. Then run build.mjs and validate.mjs (as publish.mjs does). */
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { classifySource } from "./source-gate.mjs";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/* What a run would do, given the review list and the ids the package already carries. Pure, so it can be tested. */
export function planGated(list, shippedIds){
  const shipped = new Set(shippedIds), ok = [], held = [], already = [];
  for (const it of list){
    const v = classifySource(it.source || "");
    if (!v.ok){ held.push({ id: it.id, why: v.why }); continue; }
    if (shipped.has(it.id)){ already.push(it.id); continue; }
    ok.push(Object.assign({}, it, { publicationStatus: "approved" }));
  }
  return { ok, held, already };
}

function main(){
  const [src, pkg] = process.argv.slice(2);
  if (!src || !pkg){ console.log("usage: node tools/content/publish-gated.mjs content/review/<file>.json <package-id>"); process.exit(2); }
  const srcPath = join(ROOT, src), pkgPath = join(ROOT, "content", "packages", pkg + ".json");
  for (const [p, what] of [[srcPath, src], [pkgPath, "content/packages/" + pkg + ".json"]])
    if (!existsSync(p)){ console.log("missing file: " + what); process.exit(2); }
  const list = JSON.parse(readFileSync(srcPath, "utf8"));
  const pack = JSON.parse(readFileSync(pkgPath, "utf8"));
  const { ok, held, already } = planGated(list, (pack.items || []).map(it => it.id));

  if (!ok.length){
    console.log(`nothing to publish into ${pkg}: ${already.length} already shipped, ${held.length} held back for a better source`);
    held.forEach(h => console.log("HELD " + h.id + ": " + h.why));
    process.exit(0);            /* a second run is not a failure: it is the queue working */
  }

  const tmpRel = join("content", "review", ".gated-" + pkg + ".json");
  writeFileSync(join(ROOT, tmpRel), JSON.stringify(ok, null, 2) + "\n");
  let out = "";
  try {
    out = execFileSync(process.execPath, [join(ROOT, "tools/content/publish.mjs"), tmpRel, pkg], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (e){
    /* publish.mjs prints its refusals; they must reach the person running this, not die inside the error object */
    if (e.stdout) out += String(e.stdout);
    if (e.stderr) out += String(e.stderr);
    process.stdout.write(out);
    console.log("publish-gated FAILED: publish.mjs refused the run (see the lines above)");
    try { unlinkSync(join(ROOT, tmpRel)); } catch (x) {}
    process.exit(1);
  } finally { try { unlinkSync(join(ROOT, tmpRel)); } catch (x) {} }
  process.stdout.write(out);
  console.log(`gated: ${ok.length} published into ${pkg}; ${already.length} already shipped and skipped; ${held.length} held back for a better source`);
  held.forEach(h => console.log("HELD " + h.id + ": " + h.why));
}

if (process.argv[1] && process.argv[1].endsWith("publish-gated.mjs")) main();
