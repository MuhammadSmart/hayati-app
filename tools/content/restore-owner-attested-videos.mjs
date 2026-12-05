/* One-off (3.2): the owner re-confirmed the 236 clips that had been moved to the review queue ("أنا شفتهم وموافق عليهم",
   WhatsApp, 2026-12-05 19:15 Cairo). They go back to the package as approved with reviewMethod "owner-attested", the owner's own
   statement recorded as the basis. This is NOT a review-page review: those clips have endedSeen false and no per-clip tick-through.
   Future clips still need the review page (policy v3). Usage: node restore-owner-attested-videos.mjs <old-package.json> */
import { readFileSync, writeFileSync } from "node:fs"; import { join } from "node:path"; import { DIR } from "./lib.mjs";
const old = JSON.parse(readFileSync(process.argv[2], "utf8")).items, byId = new Map(old.map(i => [i.id, i]));
const rf = join(DIR, "review/videos.json"), pf = join(DIR, "packages/videos.json");
const review = JSON.parse(readFileSync(rf, "utf8")), pkg = JSON.parse(readFileSync(pf, "utf8")), keep = [], restored = [];
for (const it of review){
  const o = byId.get(it.id);
  if (!(o && it.video.priorApproval && it.video.priorApproval.method === "owner-statement")){ keep.push(it); continue; }
  const v = Object.assign({}, o.video, { reviewMethod: "owner-attested", endedSeen: false, attestedAt: "2026-12-05T19:15:28+02:00",
    attestedBasis: "Owner, WhatsApp 2026-12-05 19:15 Cairo: \"أنا شفتهم وموافق عليهم\" (confirmed after the 3.2 audit; a statement, not a per-clip review-page review)" });
  restored.push(Object.assign({}, o, { video: v }));
}
pkg.items = pkg.items.concat(restored); pkg.version = "2026-12-05.5";
writeFileSync(pf, JSON.stringify(pkg, null, 2) + "\n"); writeFileSync(rf, JSON.stringify(keep, null, 2) + "\n");
console.log(`restored ${restored.length}, still pending ${keep.length}`);
