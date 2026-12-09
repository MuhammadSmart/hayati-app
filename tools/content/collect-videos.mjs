#!/usr/bin/env node
/* Collect video CANDIDATES from the approved channels in content/video-policy.json into the review queue
   (content/review/videos.json) as reviewStatus "pending". It never publishes: a person must watch every clip
   (tools/review/videos.html), then tools/content/apply-video-review.mjs moves approved clips into the package.
   Only channels listed in the policy are read; any other channel is ignored, even if a video id is passed in.
   node tools/content/collect-videos.mjs [--ids file.txt] [--per-speaker N] [--source id]   (--ids: extra YouTube ids to check, one per line;
     --per-speaker: stop after N new candidates from each source, for a first queue a person can actually review;
     --source: read one source's channels only)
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

/* the channel's own video grid: every entry carries its id, its title and its length. Used as the record of last
   resort when a watch page cannot be read (YouTube answers a datacenter address with a captcha after a burst of reads),
   so the queue still holds what the channel itself says instead of nothing. */
function gridItems(html){
  const out = new Map();
  const blocks = html.split('"lockupViewModel":{').slice(1);
  for (const b of blocks){
    const id = (b.match(/"contentId":"([\w-]{11})"/) || [])[1];
    if (!id) continue;
    const title = (b.match(/"title":\{"content":"((?:[^"\\]|\\.)*)"/) || [])[1] || "";
    const badge = (b.match(/"thumbnailBadgeViewModel":\{"text":"([^"]*)"/) || [])[1] || "";
    const m = badge.match(/^(\d+):(\d\d)(?::(\d\d))?$/);
    const len = m ? (m[3] ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2]) : null;
    if (!out.has(id)) out.set(id, { title: JSON.parse('"' + title + '"'), len, live: /مباشر|LIVE/i.test(badge) });
  }
  return out;
}
async function listChannel(id){
  const ids = new Map();
  for (const tab of ["shorts", "videos"]){
    try { const t = await (await fetch(`https://www.youtube.com/channel/${id}/${tab}`, { headers: H })).text();
      for (const m of t.matchAll(/"videoId":"([\w-]{11})"/g)) if (!ids.has(m[1])) ids.set(m[1], {});
      for (const [vid, g] of gridItems(t)) ids.set(vid, g); } catch (e){ console.log(`list ${id}/${tab} failed: ${e.message}`); }
    await wait(500);
  }
  return [...ids];
}
/* one attempt: when YouTube refuses a watch page (429 + captcha), the channel grid already read for the listing is the
   fallback, so a run does not sit and wait through a refusal it cannot clear */
async function get(url){
  const r = await fetch(url, { headers: H });
  return r.ok ? r : { ok: false, status: r.status };
}
async function inspect(v){
  const res = await get(`https://www.youtube.com/watch?v=${v}`);
  if (!res.ok) return { v, rateLimited: res.status };
  const t = await res.text();
  const m = t.match(/var ytInitialPlayerResponse = (\{.*?\});(?:var|<\/script>)/s); if (!m) return null;
  const p = JSON.parse(m[1]), d = p.videoDetails || {}, mf = (p.microformat || {}).playerMicroformatRenderer || {}, ps = p.playabilityStatus || {};
  /* a player response that is not OK is either the bot wall (LOGIN_REQUIRED) or a real refusal; the caller tells them apart */
  if (ps.status !== "OK") return { v, refused: ps.status || "no status" };
  return { v, title: d.title || "", channelId: d.channelId, author: d.author, len: d.lengthSeconds ? +d.lengthSeconds : null, live: !!d.isLiveContent,
    playable: true, embeddable: ps.playableInEmbed !== false, familySafe: mf.isFamilySafe !== false, unlisted: !!mf.isUnlisted, published: (mf.publishDate || "").slice(0, 10) };
}
/* the review page shows these two posters; a clip whose posters are gone is not offered for review */
async function thumbnails(v){
  for (const size of ["mqdefault", "hqdefault"]){
    let ok = false;
    try { const r = await fetch(`https://i.ytimg.com/vi/${v}/${size}.jpg`, { method: "HEAD", headers: H }); ok = r.ok && (r.headers.get("content-type") || "").startsWith("image/"); }
    catch (e){ ok = false; }
    if (!ok) return false;
    await wait(200);
  }
  return true;
}

const queue = existsSync(QUEUE) ? JSON.parse(readFileSync(QUEUE, "utf8")) : [];
const pkg = JSON.parse(readFileSync(PKG, "utf8"));
const known = new Set(queue.concat(pkg.items).map(it => it.video && it.video.youtube));
/* the same clip is often uploaded twice (a podcast's main and clips channels, or a re-upload): same title, same length */
const clipKey = (title, len) => norm(title) + "|" + len, knownClips = new Set(queue.concat(pkg.items).filter(it => it.video).map(it => clipKey(it.title, it.video.durationSeconds)));
/* arguments: --ids file.txt (extra ids to check), --per-speaker N (cap per source), --source id (one source only) */
const argVal = name => { const i = process.argv.findIndex(a => a === name || a.startsWith(name + "=")); return i > 0 ? (process.argv[i].includes("=") ? process.argv[i].split("=")[1] : process.argv[i + 1]) : ""; };
const extra = process.argv.indexOf("--ids");
/* a first queue a person can review in one sitting: --per-speaker caps how many new candidates each source adds */
const perSpeaker = +(argVal("--per-speaker") || 0);
/* --source <id>: collect one source at a time, so a long run can be done in short ones */
const onlySource = argVal("--source");
if (onlySource && !POLICY.sources.some(s => s.id === onlySource)){ console.log(`unknown source ${onlySource}; policy has ${POLICY.sources.map(s => s.id).join(", ")}`); process.exit(2); }
let ids = [];
const grid = new Map();
if (extra > 0) ids.push(...readFileSync(process.argv[extra + 1], "utf8").split(/\s+/).filter(x => /^[\w-]{11}$/.test(x)));
for (const id of chanOf.keys()){ if (onlySource && chanOf.get(id).source.id !== onlySource) continue; const l = await listChannel(id);
  console.log(`${chanOf.get(id).channel.handle}: ${l.length} ids listed`);
  for (const [vid, g] of l){ ids.push(vid); if (g.title) grid.set(vid, Object.assign({ channelId: id }, g)); } }
ids = [...new Set(ids)].filter(v => !known.has(v));
const skip = {}, added = {}, addedBy = {};
const { min, max } = POLICY.duration;
for (const v of ids){
  /* one source at a time: stop as soon as its cap is reached instead of reading every id */
  if (onlySource && perSpeaker && (addedBy[onlySource] || 0) >= perSpeaker) break;
  let r = null; try { r = await inspect(v); } catch (e){} await wait(350);
  let how = "watch page";
  if (r && (r.rateLimited || r.refused) && grid.has(v)){
    /* the watch page was refused: what the channel's own grid says is the record, and it says so in the item */
    const g = grid.get(v);
    r = { v, title: g.title, channelId: g.channelId, author: "", len: g.len, live: g.live, fromGrid: true, published: "" };
    how = "channel grid";
  }
  const why = !r ? "no player data" : (r.rateLimited || r.refused) ? `watch page refused (${r.rateLimited || r.refused}), no grid entry` : !chanOf.has(r.channelId) ? "not an approved channel" : !r.fromGrid && !r.fromGrid && !r.playable ? "not playable" : !r.fromGrid && !r.embeddable ? "embedding not allowed"
    : r.live ? "live stream" : !r.fromGrid && r.unlisted ? "unlisted" : !r.fromGrid && !r.familySafe ? "not family-safe" : r.len == null ? "length unknown" : r.len < min ? `shorter than ${min} s` : r.len > max ? `longer than ${max} s` : null;
  if (why){ skip[why] = (skip[why] || 0) + 1; continue; }
  const { source, channel } = chanOf.get(r.channelId);
  if (perSpeaker && (addedBy[source.id] || 0) >= perSpeaker){ skip["reached the per-speaker limit"] = (skip["reached the per-speaker limit"] || 0) + 1; continue; }
  if (!(await thumbnails(v))){ skip["thumbnail missing"] = (skip["thumbnail missing"] || 0) + 1; continue; }
  const title = clean(r.title) || r.title, s = suggest(title);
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
      publishedAt: r.published, checkedAt: today, checkedHow: how, suggested: true }
  });
  addedBy[source.id] = (addedBy[source.id] || 0) + 1;
  added[source.id] = (added[source.id] || 0) + 1;
}
/* keep the main channel's copy first in the policy order when both copies arrive in one run */
queue.sort((a, b) => a.video.speaker.localeCompare(b.video.speaker) || a.video.durationSeconds - b.video.durationSeconds);
writeFileSync(QUEUE, JSON.stringify(queue, null, 2) + "\n");
console.log(`${ids.length} new ids checked, ${Object.values(added).reduce((a, b) => a + b, 0)} added as pending ${JSON.stringify(added)}; skipped: ${JSON.stringify(skip)}`);
