#!/usr/bin/env node
/* Apply the owner's video review (exported from tools/review/videos.html) to the review queue and the videos package.
   node tools/content/apply-video-review.mjs <video-review-YYYY-MM-DD.json>      then: npm run content:build && npm run content:validate
   - approve: only with every check in content/video-policy.json recorded true, a reviewer name and at least one topic.
     The clip moves from content/review/videos.json into content/packages/videos.json as published, with
     reviewStatus "approved", reviewedAt, reviewedBy and the checks. Anything missing: refused, nothing is written.
   - reject: stays in the review queue with reviewStatus and publicationStatus "rejected" and the reason, so the
     collector never offers it again.
   - no decision: stays pending. Unknown is never approved. */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { checkItem, DIR, VIDEO_POLICY, norm } from "./lib.mjs";

const file = process.argv[2];
if (!file){ console.log("usage: node tools/content/apply-video-review.mjs <video-review.json>"); process.exit(2); }
const rev = JSON.parse(readFileSync(resolve(file), "utf8"));
const QUEUE = join(DIR, "review", "videos.json"), PKG = join(DIR, "packages", "videos.json");
const queue = JSON.parse(readFileSync(QUEUE, "utf8")), pack = JSON.parse(readFileSync(PKG, "utf8"));
const CHECKS = Object.keys(VIDEO_POLICY.requiredChecks), ISO = /^\d{4}-\d{2}-\d{2}$/, today = new Date().toISOString().slice(0, 10);
const errors = [], moved = [], rejected = [];
if (rev.format !== "hayati-video-review" || !Array.isArray(rev.decisions)) errors.push("not a hayati-video-review export");
const who = String(rev.reviewer || "").trim().slice(0, 80);
if (who.length < 2) errors.push("reviewer name missing: a person must be named for every approval");
if (rev.policyVersion !== VIDEO_POLICY.version) errors.push(`exported under video policy ${rev.policyVersion}, current is ${VIDEO_POLICY.version}: review again`);
const byId = new Map(queue.map(it => [it.id, it])), inPkg = new Set(pack.items.map(it => it.id));
/* a re-upload (same title and length, e.g. a podcast's main and clips channels) is the same clip: approve one copy */
const clipKey = it => norm(it.title) + "|" + it.video.durationSeconds, clips = new Map(pack.items.filter(it => it.video).map(it => [clipKey(it), it.id]));
for (const d of errors.length ? [] : rev.decisions){
  const it = byId.get(d.id);
  if (!it){ errors.push(`${d.id}: not in content/review/videos.json`); continue; }
  if (it.video.reviewStatus !== "pending"){ errors.push(`${d.id}: already ${it.video.reviewStatus}`); continue; }
  const at = ISO.test(d.at || "") ? d.at : today, topics = (d.topics || []).filter(t => VIDEO_POLICY.topics.includes(t)), roles = (d.roleTags || []).filter(t => VIDEO_POLICY.roleTags.includes(t));
  const note = String(d.note || "").trim().slice(0, 400);
  if (d.decision === "approve"){
    const miss = CHECKS.filter(k => !d.checks || d.checks[k] !== true);
    if (miss.length){ errors.push(`${d.id}: approval without ${miss.join(", ")}`); continue; }
    if (!topics.length){ errors.push(`${d.id}: approval without a topic`); continue; }
    if (inPkg.has(d.id)){ errors.push(`${d.id}: already in the package`); continue; }
    if (clips.has(clipKey(it))){ errors.push(`${d.id}: the same clip as ${clips.get(clipKey(it))} (same title and length): approve one copy, reject the other as a re-upload`); continue; }
    clips.set(clipKey(it), d.id);
    /* reviewMethod keeps the provenance honest: "review-page" = checks ticked per clip on tools/review/videos.html;
       "owner-statement" = the owner approved the clips in one statement without the review page (topics stay as suggested from the title) */
    if (rev.method === "owner-statement"){ errors.push(`${d.id}: a batch statement is not an individual review (policy v3): approve each clip on the review page`); continue; }
    if (d.endedSeen !== true){ errors.push(`${d.id}: approval needs the clip played to its end on the review page (endedSeen), so the outro was reviewed too`); continue; }
    const method = "review-page";
    const v = Object.assign({}, it.video, Object.fromEntries(CHECKS.map(k => [k, true])), { topics, topic: topics[0], roleTags: roles, reviewStatus: "approved", reviewedAt: at, reviewedBy: who, reviewMethod: method, endedSeen: !!d.endedSeen });
    delete v.priorApproval;
    delete v.suggested; if (note) v.reviewNote = note; else delete v.reviewNote;
    const out = Object.assign({}, it, { video: v, publicationStatus: "published", verificationStatus: "curated", publishedAt: today, updatedAt: today });
    const e = []; checkItem(out, "content/packages/videos.json", m => e.push(m)); if (e.length){ errors.push(...e); continue; }
    moved.push(out);
  } else if (d.decision === "trusted"){
    /* the owner's trusted-source authorization (2026-12-09): no viewing, the automated checks recorded, and the record says
       plainly that nobody watched it. Only the three sources the owner named. */
    const ts = (VIDEO_POLICY.approval || {}).trustedSource || {};
    if (!(ts.scope || []).includes(it.video.speaker)){ errors.push(`${d.id}: a trusted-source approval is only for the sources the owner named (${(ts.scope || []).join(", ")})`); continue; }
    const miss = (ts.automatedChecks || []).filter(k => !d.checks || d.checks[k] !== true);
    if (miss.length){ errors.push(`${d.id}: trusted-source approval without the automated check ${miss.join(", ")}`); continue; }
    if (d.viewingPerformed === true){ errors.push(`${d.id}: a trusted-source approval cannot record that someone watched it`); continue; }
    if (note.length < 10){ errors.push(`${d.id}: a trusted-source approval needs a note saying why this clip fits the source`); continue; }
    if (!topics.length){ errors.push(`${d.id}: approval without a topic`); continue; }
    if (inPkg.has(d.id)){ errors.push(`${d.id}: already in the package`); continue; }
    if (clips.has(clipKey(it))){ errors.push(`${d.id}: the same clip as ${clips.get(clipKey(it))} (same title and length): approve one copy, reject the other as a re-upload`); continue; }
    clips.set(clipKey(it), d.id);
    const v = Object.assign({}, it.video, Object.fromEntries(CHECKS.map(k => [k, null])), { topics, topic: topics[0], roleTags: roles,
      reviewStatus: "approved", reviewedAt: at, reviewedBy: who, reviewMethod: "trusted-source", endedSeen: false,
      trustedSourceApproval: { authorizedBy: "owner", authorizedAt: ts.authorizedAt, basis: ts.basis,
        checks: Object.fromEntries((ts.automatedChecks || []).map(k => [k, true])), viewingPerformed: false, note },
      sourceVerified: true, speakerVerified: true, availability: "listing", playback: "unverified" });
    delete v.priorApproval; delete v.suggested; v.reviewNote = note;
    const out = Object.assign({}, it, { video: v, publicationStatus: "published", verificationStatus: "curated", publishedAt: today, updatedAt: today });
    const e = []; checkItem(out, "content/packages/videos.json", m => e.push(m)); if (e.length){ errors.push(...e); continue; }
    moved.push(out);
  } else if (d.decision === "reject"){
    if (note.length < 3){ errors.push(`${d.id}: a rejection needs a reason`); continue; }
    rejected.push(Object.assign(it, { publicationStatus: "rejected", updatedAt: today, video: Object.assign({}, it.video, { reviewStatus: "rejected", reviewedAt: at, reviewedBy: String(d.reviewedBy || who).slice(0, 80), reviewNote: note }) }));
  } else errors.push(`${d.id}: unknown decision "${d.decision}"`);
}
if (errors.length){ errors.forEach(m => console.log("ERROR " + m)); console.log("nothing written"); process.exit(1); }
const movedIds = new Set(moved.map(it => it.id));
pack.items.push(...moved);
writeFileSync(PKG, JSON.stringify(pack, null, 2) + "\n");
writeFileSync(QUEUE, JSON.stringify(queue.filter(it => !movedIds.has(it.id)), null, 2) + "\n");
console.log(`approved and published ${moved.length}, rejected ${rejected.length}, still pending ${queue.filter(it => it.video.reviewStatus === "pending" && !movedIds.has(it.id)).length}.`);
console.log("Next: npm run content:build && npm run content:validate, then run the tests before asking to deploy.");
