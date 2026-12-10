#!/usr/bin/env node
/* Measure each clip's thumbnail once, when the content is built, and store the answer on the item.

   A portrait clip is posted by YouTube into a landscape frame with a blurred copy of itself either side. The clips grid
   uses a tall tile: a portrait clip fills the tile with its own picture (the blurred fill is the only thing thrown away)
   and a frame that is a 16:9 graphic shows whole on the deep field. Deciding which one a clip is needs the picture, and
   doing that per clip on a phone is work the build can do once, so this script does it and writes `video.frame`:

     "portrait"  a sharp picture narrower than the frame, with the blurred fill either side
     "wide"      an ordinary 16:9 frame with no such edge

   Anything left unmeasured (a thumbnail that will not load) keeps no field, and the app shows it whole rather than cropping
   it. Run `npm run content:measure-frames`, then `npm run content:build` to publish the change. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { DIR } from "./lib.mjs";

const SIZES = ["maxresdefault", "sddefault", "hqdefault", "mqdefault"];
/* a size a video does not have answers with a 120x90 placeholder that still loads, so a frame narrower than this is a miss
   and the next size down is tried. The last size is 320 wide, so a real frame always clears it. */
const MINW = 320;
const only = process.argv.includes("--all") ? null : "missing";

const mf = JSON.parse(readFileSync(join(DIR, "manifest.json"), "utf8"));
const files = mf.packages.map(p => p.file.replace(/^content\/packages\//, ""));

/* the same edge finder the app draws with: the strongest vertical edge either side of the middle */
async function measure(page, url){ return page.evaluate((u) => new Promise(res => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  const done = v => res(v);
  img.onerror = () => done(null);
  img.onload = () => {
    if (img.width < MINW) return done(null);
    try {
      const W = 120, H = Math.max(8, Math.round(W * img.height / img.width));
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0, W, H);
      const px = g.getImageData(0, 0, W, H).data;
      const col = x => { let t = 0; for (let y = 0; y < H; y++){ const i = (y * W + x) * 4; t += (px[i] * 299 + px[i+1] * 587 + px[i+2] * 114) / 1000; } return t / H; };
      const d = []; for (let x = 1; x < W - 1; x++) d.push(Math.abs(col(x) - col(x + 1)));
      const sorted = d.slice().sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)] || 0;
      const edge = Math.max(med * 6, 8);
      let left = -1, right = -1;
      for (let x = 1; x < Math.floor(W * 0.45); x++) if (d[x - 1] > edge){ left = x; break; }
      for (let x = W - 2; x > Math.ceil(W * 0.55); x--) if (d[x - 1] > edge){ right = x; break; }
      const frac = (right - left) / W;
      done({ sharp: left > 0 && right > left && frac > 0.18 && frac < 0.75, frac: frac, w: img.width, h: img.height });
    } catch (e){ done(null); }
  };
  img.src = u;
}), url); }

const cands = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(Boolean);
const browser = await chromium.launch({ executablePath: cands.find(p => existsSync(p)), args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.goto("about:blank");

let measured = 0, skipped = 0, failed = 0;
for (const file of files){
  const path = join(DIR, "packages", file);
  const data = JSON.parse(readFileSync(path, "utf8"));
  const vids = (data.items || []).filter(it => it.type === "video" && it.video && it.video.youtube);
  let changed = false;
  for (const it of vids){
    if (only === "missing" && it.video.frame) continue;
    const id = it.video.youtube;
    let r = null, used = null;
    for (const size of SIZES){
      const url = `https://i.ytimg.com/vi/${id}/${size}.jpg`;
      r = await measure(page, url);
      if (r) { used = size; break; }
    }
    if (!r){ failed++; console.log(`  no frame  ${id}`); continue; }
    const frame = r.sharp ? "portrait" : "wide";
    if (it.video.frame !== frame){ it.video.frame = frame; changed = true; }
    /* the size that actually loaded is stored too, so the app asks for a frame that exists instead of guessing */
    if (it.video.frameSize !== used){ it.video.frameSize = used; changed = true; }
    measured++;
    console.log(`  ${frame.padEnd(8)} ${id}  ${r.w}x${r.h} sharp=${r.frac.toFixed(2)} via ${used}`);
  }
  if (changed) writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
  skipped += vids.length - measured;
}
await browser.close();
console.log(`measure-frames: ${measured} measured, ${failed} without a loadable frame, packages written where they changed`);
if (failed) process.exitCode = 0;
