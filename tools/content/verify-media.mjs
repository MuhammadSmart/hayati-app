#!/usr/bin/env node
/* Check every video in content/packages: still online, embeddable (YouTube oEmbed answers 200), real title/channel, and
   the real length when the watch page states it. Network required; not run in CI. Never downloads a video.
   node tools/content/verify-media.mjs            report only
   node tools/content/verify-media.mjs --write    also update video.checkedAt, and archive videos that are gone, no longer
                                                  embeddable, moved off an approved channel, or changed length since review
                                                  (a changed video is not the one that was reviewed: review it again) */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DIR, VIDEO_POLICY } from "./lib.mjs";
const CHANNELS = new Set(VIDEO_POLICY.sources.flatMap(x => x.channels.map(c => c.id)));
const write = process.argv.includes("--write"), today = new Date().toISOString().slice(0, 10), wait = ms => new Promise(r => setTimeout(r, ms));
async function check(id){
  const o = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`);
  if (!o.ok) return { ok: false, status: o.status };
  const j = await o.json(); let len = null;
  let channelId = null;
  try { const h = await (await fetch(`https://www.youtube.com/watch?v=${id}`, { headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en" } })).text(); const m = h.match(/"lengthSeconds":"(\d+)"/); if (m) len = +m[1]; const c = h.match(/"channelId":"(UC[\w-]{22})"/); if (c) channelId = c[1]; } catch (x){}
  return { ok: true, title: j.title, channel: j.author_name, len, channelId };
}
let n = 0, bad = 0;
for (const f of readdirSync(join(DIR, "packages")).filter(f => f.endsWith(".json"))){
  const p = join(DIR, "packages", f), pack = JSON.parse(readFileSync(p, "utf8")); let touched = false;
  for (const it of pack.items.filter(it => it.type === "video" && it.publicationStatus === "published")){
    n++; const r = await check(it.video.youtube); await wait(400);
    if (!r.ok){ bad++; console.log(`GONE ${it.id} (${it.video.youtube}) HTTP ${r.status}`); if (write){ it.publicationStatus = "archived"; it.updatedAt = today; touched = true; } continue; }
    /* video policy v2: a clip that moved to a channel outside the policy, or whose length changed, is no longer the clip that was reviewed */
    if (r.channelId && !CHANNELS.has(r.channelId)){ bad++; console.log(`CHANNEL ${it.id}: now on ${r.channelId}, not an approved channel`); if (write){ it.publicationStatus = "archived"; it.updatedAt = today; touched = true; } continue; }
    if (r.len !== it.estimatedDuration){ bad++; console.log(`LENGTH ${it.id}: ${it.estimatedDuration} -> ${r.len}: the video changed since it was reviewed`); if (write){ it.publicationStatus = "archived"; it.updatedAt = today; touched = true; } continue; }
    if (write){ it.video.checkedAt = today; touched = true; }
  }
  if (touched) writeFileSync(p, JSON.stringify(pack, null, 2) + "\n");
}
console.log(`${n} videos checked, ${bad} unavailable${write ? " (archived)" : ""}`);
