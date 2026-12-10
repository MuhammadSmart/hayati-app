#!/usr/bin/env node
/* Apply the owner's series review (exported from tools/review/series.html) to the review queue and the series package.
   node tools/content/apply-series-review.mjs <series-review-YYYY-MM-DD.json>   then: npm run content:build && npm run content:validate
   - approve: only with every course-level check in content/series-policy.json recorded true, the owner named, a date and a
     note. The series moves from content/review/series.json into content/packages/series.json as published, with
     series.reviewStatus "approved" and series.ownerApproval {by, at, checks, note}. Anything missing: refused, nothing written.
   - reject: stays in the review queue with series.reviewStatus and publicationStatus "rejected" and the reason, so it is
     never offered again.
   - no decision: stays pending. Unknown is never approved, and no series plays inside the app: every lesson is a link. */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { checkItem, DIR, SERIES_POLICY, norm } from "./lib.mjs";

const file = process.argv[2];
if (!file){ console.log("usage: node tools/content/apply-series-review.mjs <series-review.json>"); process.exit(2); }
const rev = JSON.parse(readFileSync(resolve(file), "utf8"));
const QUEUE = join(DIR, "review", "series.json"), PKG = join(DIR, "packages", "series.json");
const queue = JSON.parse(readFileSync(QUEUE, "utf8")), pack = JSON.parse(readFileSync(PKG, "utf8"));
const CHECKS = SERIES_POLICY.review.courseChecks.map(c => c.id), ISO = /^\d{4}-\d{2}-\d{2}$/, today = new Date().toISOString().slice(0, 10);
const errors = [], moved = [], rejected = [];
if (rev.format !== "hayati-series-review" || !Array.isArray(rev.decisions)) errors.push("not a hayati-series-review export");
const who = String(rev.reviewer || "").trim().slice(0, 80);
if (who.length < 2) errors.push("reviewer name missing: the owner is named for every approval");
if (rev.policyVersion !== SERIES_POLICY.version) errors.push(`exported under series policy ${rev.policyVersion}, current is ${SERIES_POLICY.version}: review again`);
if (SERIES_POLICY.playback !== "external-link") errors.push("series-policy.json playback is no longer external-link: this tool only publishes link-only series");
const byId = new Map(queue.items.map(it => [it.id, it])), inPkg = new Set(pack.items.map(it => it.id));
const key = it => norm(it.title) + "|" + it.series.lessonCount;
const same = new Map(pack.items.map(it => [key(it), it.id]));
for (const d of errors.length ? [] : rev.decisions){
  const it = byId.get(d.id);
  if (!it){ errors.push(`${d.id}: not in content/review/series.json`); continue; }
  if (it.series.reviewStatus !== "pending"){ errors.push(`${d.id}: already ${it.series.reviewStatus}`); continue; }
  const at = ISO.test(d.at || "") ? d.at : today, note = String(d.note || "").trim().slice(0, 400);
  if (d.decision === "approve"){
    const miss = CHECKS.filter(k => !d.checks || d.checks[k] !== true);
    if (miss.length){ errors.push(`${d.id}: approval without ${miss.join(", ")}`); continue; }
    if (note.length < 10){ errors.push(`${d.id}: an approval needs a note saying what you checked against the playlist`); continue; }
    if (d.lessonsWatched === true){ errors.push(`${d.id}: this approval is course level; no lesson was watched, so it cannot record that one was`); continue; }
    if (inPkg.has(d.id)){ errors.push(`${d.id}: already in the package`); continue; }
    if (same.has(key(it))){ errors.push(`${d.id}: the same series as ${same.get(key(it))} (same title and lesson count): approve one copy`); continue; }
    same.set(key(it), d.id);
    const x = Object.assign({}, it.series, { reviewStatus: "approved", ownerApproval: { by: who, at, checks: Object.fromEntries(CHECKS.map(k => [k, true])), note, lessonsWatched: false } });
    const out = Object.assign({}, it, { series: x, publicationStatus: "published", verificationStatus: "curated", publishedAt: today, updatedAt: today });
    const e = []; checkItem(out, "content/packages/series.json", m => e.push(m)); if (e.length){ errors.push(...e); continue; }
    moved.push(out);
  } else if (d.decision === "reject"){
    if (note.length < 3){ errors.push(`${d.id}: a rejection needs a reason`); continue; }
    rejected.push(Object.assign({}, it, { publicationStatus: "rejected", updatedAt: today, series: Object.assign({}, it.series, { reviewStatus: "rejected", reviewNote: note }) }));
  } else errors.push(`${d.id}: unknown decision "${d.decision}"`);
}
if (errors.length){ errors.forEach(m => console.log("ERROR " + m)); console.log("nothing written"); process.exit(1); }
const movedIds = new Set(moved.map(it => it.id));
pack.items.push(...moved);
writeFileSync(PKG, JSON.stringify(pack, null, 2) + "\n");
writeFileSync(QUEUE, JSON.stringify(Object.assign({}, queue, { items: queue.items.filter(it => !movedIds.has(it.id)) }), null, 2) + "\n");
console.log(`approved and published ${moved.length}, rejected ${rejected.length}, still pending ${queue.items.filter(it => it.series.reviewStatus === "pending" && !movedIds.has(it.id)).length}.`);
console.log("Next: npm run content:build && npm run content:validate, then run the tests before asking to deploy.");
