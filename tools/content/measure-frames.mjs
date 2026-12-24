#!/usr/bin/env node
/* Record each clip's shape and cover size once, when the content is built, as `video.frame` and `video.frameSize`:

     "portrait"  a tall clip: its own picture fills the tall tile and the player frames it 9/16
     "wide"      an ordinary 16:9 video: shown whole, and framed 16/9

   The shape is the size of the video stream itself, read from the clip's watch page. Nothing else tells the two apart
   (2026-12-24): the cover's edges got 46 of 249 wrong, and for a tall clip that is not a Short, oEmbed and the page's
   own og:video size answer with the default wide player.

   A clip whose stream size cannot be read is named and left as it was, never guessed. A new one then has no shape, and
   content:build refuses it until someone looks at the clip and records it.
   Network required, not run in CI. `npm run content:measure-frames` (add `-- --all` to measure every clip again), then
   `npm run content:build` to publish the change. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DIR, FRAME_SIZES } from "./lib.mjs";

const all = process.argv.includes("--all");
const mf = JSON.parse(readFileSync(join(DIR, "manifest.json"), "utf8"));

async function frameOf(id){
  const html = await (await fetch(`https://www.youtube.com/watch?v=${id}`, { headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en" } })).text();
  const m = html.match(/var ytInitialPlayerResponse = (\{.*?\});(?:var|<\/script>)/s), stream = m && JSON.parse(m[1]).streamingData?.adaptiveFormats?.find(f => f.width && f.height);
  return stream ? (stream.height > stream.width ? "portrait" : "wide") : null;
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
