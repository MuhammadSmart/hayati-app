#!/usr/bin/env node
/* Record each clip's shape and cover size once, when the content is built, as `video.frame` and `video.frameSize`:

     "portrait"  a tall clip: its own picture fills the tall tile and the player frames it 9/16
     "wide"      an ordinary 16:9 video: shown whole, and framed 16/9

   YouTube says which one it is: asked for a clip's /shorts/ address, its oEmbed answer is taller than wide for a tall clip
   and wider than tall for the rest. The cover's edges were the first way and got 44 of 249 wrong (2026-12-24): a dark
   cover hid the edge, and a window frame behind the speaker looked like one.
   shortcut: a tall video YouTube does not count as a Short (over 3 minutes) would read as wide; check such a clip by eye.

   A clip YouTube does not answer for keeps no field, and content:validate refuses to publish it.
   Network required, not run in CI. `npm run content:measure-frames` (add `-- --all` to measure every clip again), then
   `npm run content:build` to publish the change. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DIR, FRAME_SIZES } from "./lib.mjs";

const all = process.argv.includes("--all");
const mf = JSON.parse(readFileSync(join(DIR, "manifest.json"), "utf8"));

async function frameOf(id){
  const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/shorts/${id}&format=json`);
  if (!r.ok) return null;
  const { width, height } = await r.json();
  return width && height ? (height > width ? "portrait" : "wide") : null;
}
/* the largest cover the clip has; a size it does not have answers 404 */
async function sizeOf(id){
  for (const size of FRAME_SIZES) if ((await fetch(`https://i.ytimg.com/vi/${id}/${size}.jpg`, { method: "HEAD" })).ok) return size;
  return null;
}

let measured = 0, failed = 0;
for (const { file } of mf.packages){
  const path = join(DIR, "packages", file.replace(/^content\/packages\//, "")), raw = readFileSync(path, "utf8"), data = JSON.parse(raw);
  for (const it of data.items.filter(it => it.type === "video" && (all || !it.video.frame || !it.video.frameSize))){
    const id = it.video.youtube, frame = await frameOf(id), frameSize = await sizeOf(id);
    if (!frame || !frameSize){ failed++; console.log(`  no answer ${id}`); continue; }
    Object.assign(it.video, { frame, frameSize });
    measured++;
    console.log(`  ${frame.padEnd(8)} ${id}  ${frameSize}`);
  }
  const out = JSON.stringify(data, null, 2) + "\n";
  if (out !== raw) writeFileSync(path, out);
}
console.log(`measure-frames: ${measured} measured, ${failed} without an answer`);
