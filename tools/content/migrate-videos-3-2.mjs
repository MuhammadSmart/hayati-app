#!/usr/bin/env node
/* One-off (Hayati 3.2, policy v3): clips approved by the owner's batch statement ("owner-statement", per-clip checks never
   ticked, outro never confirmed) are not an individual audiovisual review. This moves every package clip whose review was not
   a per-clip review-page review with the outro seen back into the review queue as pending. Nothing is deleted: the prior
   approval is kept on the clip as video.priorApproval, ids stay the same (saves and history point at them), and the owner can
   approve each clip again on tools/review/videos.html. Safe to run twice. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DIR } from "./lib.mjs";
const PKG = join(DIR, "packages", "videos.json"), Q = join(DIR, "review", "videos.json");
const pack = JSON.parse(readFileSync(PKG, "utf8")), queue = JSON.parse(readFileSync(Q, "utf8"));
const CHECKS = ["musicFree", "noFemaleAppearance", "thumbnailChecked", "fullClipWatched", "beneficial", "titleAccurate", "contextIntact"];
const keep = [], moved = [], today = "2026-12-05";
for (const it of pack.items){
  const v = it.video || {};
  if (it.type === "video" && !(v.reviewMethod === "review-page" && v.endedSeen === true)) moved.push(it); else keep.push(it);
}
for (const it of moved){
  const v = it.video, prior = { method: v.reviewMethod || "unknown", reviewedAt: v.reviewedAt || null, reviewedBy: v.reviewedBy || null, endedSeen: v.endedSeen === true, note: v.reviewNote || null };
  const nv = { ...v }; for (const k of ["reviewMethod", "endedSeen", "topicsSuggested", "reviewNote"]) delete nv[k];
  Object.assign(nv, Object.fromEntries(CHECKS.map(k => [k, null])), { reviewStatus: "pending", reviewedAt: null, reviewedBy: null, suggested: true, priorApproval: prior });
  const { publishedAt, ...rest } = it;
  queue.push({ ...rest, publicationStatus: "review", verificationStatus: "needs-review", updatedAt: today, video: nv });
}
queue.sort((a, b) => a.video.speaker.localeCompare(b.video.speaker) || a.video.durationSeconds - b.video.durationSeconds);
pack.items = keep; pack.version = "2026-12-05.4";
writeFileSync(Q, JSON.stringify(queue, null, 2) + "\n"); writeFileSync(PKG, JSON.stringify(pack, null, 2) + "\n");
console.log(`moved ${moved.length} clips to the review queue as pending; ${keep.length} stay published; queue now ${queue.length}`);
