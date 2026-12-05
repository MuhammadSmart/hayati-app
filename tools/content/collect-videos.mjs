#!/usr/bin/env node
/* Collect video CANDIDATES from the approved channels in content/video-policy.json into the review queue
   (content/review/videos.json) as reviewStatus "pending". It never publishes: a person must watch every clip
   (tools/review/videos.html), then tools/content/apply-video-review.mjs moves approved clips into the package.
   Only channels listed in the policy are read; any other channel is ignored, even if a video id is passed in.
   node tools/content/collect-videos.mjs [--ids file.txt]   (--ids: extra YouTube ids to check, one per line)
   Network required; not run in CI. Never downloads a video. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { DIR, norm } from "./lib.mjs";

const POLICY = JSON.parse(readFileSync(join(DIR, "video-policy.json"), "utf8"));
const QUEUE = join(DIR, "review", "videos.json"), PKG = join(DIR, "packages", "videos.json");
const H = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36", "accept-language": "ar,en;q=0.8" };
const wait = ms => new Promise(r => setTimeout(r, ms)), today = new Date().toISOString().slice(0, 10);
const chanOf = new Map(POLICY.sources.flatMap(s => s.channels.map(c => [c.id, { source: s, channel: c }])));

/* suggested topics and role tags from the title only: a hint for the reviewer, who confirms or changes them */
const RULES = [
  [/زوج|زواج|الزوجة|خطوب|الخطيب|شريك/, "family", ["spouse"]],
  [/أبنا|ابنك|أولاد|اولاد|تربية|الطفل|أطفال|بنتك|ابنتك/, "parenting", ["parent"]],
  [/والدي|الأم|الام\b|أمك|امك|أبوك|ابوك|بر |البر|أهل|الأسرة|العائلة/, "family", ["child", "family"]],
  [/قرآن|القرآن|آية|اية|سورة|تدبر/, "quran", ["worshipper"]],
  [/حوار|تواصل|كلام|الكلمة|النقاش|الاستماع|تتكلم/, "communication", ["self", "family"]],
  [/غضب|حزن|مشاعر|قلق|خوف|اكتئاب|ضيق|هم |الهم/, "emotions", ["self"]],
  [/أخلاق|اخلاق|خلق|الصدق|الأمانة|التواضع|الكبر|الحياء/, "character", ["self"]],
  [/مسؤولي|مسئولي|المسؤول|العمل|الوقت|رزق/, "responsibility", ["self", "worker"]],
  [/نفسك|الذات|ذاتك|الثقة|تطوير|عادة|عادات/, "self", ["self"]],
  [/صديق|أصحاب|اصحاب|الصحبة|رفيق/, "character", ["friend"]],
  [/الله|صلاة|الصلاة|توبة|ذنب|الجنة|النار|دعاء|ذكر|إيمان|ايمان|الموت|القبر|رمضان|النبي|سنة/, "islam", ["worshipper"]]
];
function suggest(title){
  const topics = [], roles = new Set();
  for (const [re, t, r] of RULES) if (re.test(title)){ if (!topics.includes(t)) topics.push(t); r.forEach(x => roles.add(x)); }
  if (!topics.length) topics.push("meaning");
  if (!roles.size) roles.add("self");
  return { topics: topics.slice(0, 3), roleTags: [...roles].slice(0, 3) };
}
const clean = t => t.replace(/#[^\s#]+/g, "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{203C}\u{2049}]/gu, "").replace(/\s+/g, " ").replace(/[|\-–—\s]+$/, "").trim();

async function listChannel(id){
  const ids = new Set();
  for (const tab of ["shorts", "videos"]){
    try { const t = await (await fetch(`https://www.youtube.com/channel/${id}/${tab}`, { headers: H })).text();
      for (const m of t.matchAll(/"videoId":"([\w-]{11})"/g)) ids.add(m[1]); } catch (e){ console.log(`list ${id}/${tab} failed: ${e.message}`); }
    await wait(500);
  }
  return [...ids];
}
async function inspect(v){
  const t = await (await fetch(`https://www.youtube.com/watch?v=${v}`, { headers: H })).text();
  const m = t.match(/var ytInitialPlayerResponse = (\{.*?\});(?:var|<\/script>)/s); if (!m) return null;
  const p = JSON.parse(m[1]), d = p.videoDetails || {}, mf = (p.microformat || {}).playerMicroformatRenderer || {}, ps = p.playabilityStatus || {};
  return { v, title: d.title || "", channelId: d.channelId, author: d.author, len: d.lengthSeconds ? +d.lengthSeconds : null, live: !!d.isLiveContent,
    playable: ps.status === "OK", embeddable: ps.playableInEmbed !== false, familySafe: mf.isFamilySafe !== false, unlisted: !!mf.isUnlisted, published: (mf.publishDate || "").slice(0, 10) };
}

const queue = existsSync(QUEUE) ? JSON.parse(readFileSync(QUEUE, "utf8")) : [];
const pkg = JSON.parse(readFileSync(PKG, "utf8"));
const known = new Set(queue.concat(pkg.items).map(it => it.video && it.video.youtube));
/* the same clip is often uploaded twice (a podcast's main and clips channels, or a re-upload): same title, same length */
const clipKey = (title, len) => norm(title) + "|" + len, knownClips = new Set(queue.concat(pkg.items).filter(it => it.video).map(it => clipKey(it.title, it.video.durationSeconds)));
let ids = [];
for (const id of chanOf.keys()){ const l = await listChannel(id); console.log(`${chanOf.get(id).channel.handle}: ${l.length} ids listed`); ids.push(...l); }
const extra = process.argv.indexOf("--ids"); if (extra > 0) ids.push(...readFileSync(process.argv[extra + 1], "utf8").split(/\s+/).filter(x => /^[\w-]{11}$/.test(x)));
ids = [...new Set(ids)].filter(v => !known.has(v));
const skip = {}; let added = 0;
const { min, max } = POLICY.duration;
for (const v of ids){
  let r = null; try { r = await inspect(v); } catch (e){} await wait(350);
  const why = !r ? "no player data" : !chanOf.has(r.channelId) ? "not an approved channel" : !r.playable ? "not playable" : !r.embeddable ? "embedding not allowed"
    : r.live ? "live stream" : r.unlisted ? "unlisted" : !r.familySafe ? "not family-safe" : r.len == null ? "length unknown" : r.len < min ? `shorter than ${min} s` : r.len > max ? `longer than ${max} s` : null;
  if (why){ skip[why] = (skip[why] || 0) + 1; continue; }
  const { source, channel } = chanOf.get(r.channelId), title = clean(r.title) || r.title, s = suggest(title);
  if (knownClips.has(clipKey(title, r.len))){ skip["re-upload of a known clip"] = (skip["re-upload of a known clip"] || 0) + 1; continue; }
  knownClips.add(clipKey(title, r.len));
  queue.push({
    id: `vid-${v}`, type: "video", category: "video", language: "ar", title, summary: "", tags: ["video", source.id],
    source: `YouTube · ${channel.name}`, author: source.speaker.ar, license: "YouTube embed (standard YouTube licence, shown by the channel’s own player)",
    difficulty: 1, estimatedDuration: r.len, offlineAvailable: false, relatedItems: [], createdAt: today, updatedAt: today,
    publicationStatus: "review", verificationStatus: "needs-review",
    video: { youtube: v, channel: channel.name, channelId: r.channelId, speaker: source.id, sourceChannel: channel.handle,
      sourceUrl: `https://www.youtube.com/watch?v=${v}`, durationSeconds: r.len, topic: s.topics[0], topics: s.topics, roleTags: s.roleTags,
      musicFree: null, noFemaleAppearance: null, thumbnailChecked: null, reviewStatus: "pending", reviewedAt: null, reviewedBy: null,
      publishedAt: r.published, checkedAt: today, suggested: true }
  });
  added++;
}
/* keep the main channel's copy first in the policy order when both copies arrive in one run */
queue.sort((a, b) => a.video.speaker.localeCompare(b.video.speaker) || a.video.durationSeconds - b.video.durationSeconds);
writeFileSync(QUEUE, JSON.stringify(queue, null, 2) + "\n");
console.log(`${ids.length} new ids checked, ${added} added as pending; skipped: ${JSON.stringify(skip)}`);
