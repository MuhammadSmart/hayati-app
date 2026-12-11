#!/usr/bin/env node
/* The screen record a clip needs before it can enter the catalog (issue #36).
   node tools/content/screen-check.mjs            every record under docs/evolution-3.4/clip-screen
   node tools/content/screen-check.mjs <id>       one record

   A record is only worth anything if the frames it claims are the frames on disk, at the timestamps it names, with a
   method that says what was checked and a coverage that says what that leaves out. A record that claims an admission
   has to have cleared the picture. The audio is not screened and does not need to be: the owner decided on 2026-12-11
   that clean frames are enough. Nothing here decides what is good content; it decides whether the claim is backed by
   files. */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DIR = join(ROOT, "docs", "evolution-3.4", "clip-screen");
const only = process.argv[2];

/* A frame is judged by its bytes, not its size: a whole JPEG (start and end markers) or PNG (signature) whose own header
   gives a picture of at least 160x90. Returns why it is not one, or "" when it is. */
export function imageProblem(b){
  let w = 0, h = 0;
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a && b.toString("latin1", 12, 16) === "IHDR"){ w = b.readUInt32BE(16); h = b.readUInt32BE(20); }
  else if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff){
    if (b[b.length - 2] !== 0xff || b[b.length - 1] !== 0xd9) return "a JPEG cut short (no end marker)";
    for (let i = 2; i + 9 < b.length; ){            // walk the segments to the frame header (SOF0-SOF15, not DHT/JPG/DAC)
      if (b[i] !== 0xff){ i++; continue; }
      const m = b[i + 1]; if (m === 0xff){ i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc){ h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; }
      if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7)){ i += 2; continue; }
      i += 2 + b.readUInt16BE(i + 2);
    }
    if (!w) return "a JPEG with no frame header";
  } else return "not a JPEG or PNG";
  return w >= 160 && h >= 90 ? "" : `a ${w}x${h} picture, too small to be a frame`;
}

function checkRecord(dir, id){
  const errors = [], file = join(dir, "screen.json");
  if (!existsSync(file)) return { id, errors: ["screen.json missing"], admitted: false };
  let r; try { r = JSON.parse(readFileSync(file, "utf8")); } catch (x){ return { id, errors: ["screen.json is not valid JSON: " + x.message], admitted: false }; }
  if (r.youtube !== id) errors.push(`youtube is "${r.youtube}" but the folder is "${id}"`);
  if (!/^[\w-]{11}$/.test(r.youtube || "")) errors.push("youtube must be an 11 character video id");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.screenedAt || "")) errors.push("screenedAt must be the date the screen ran");
  if (!r.method || String(r.method).length < 40) errors.push("method must say how the frames were taken and looked at");
  if (!r.coverage || String(r.coverage).length < 40) errors.push("coverage must say what the frames cover and what they leave out");
  const ts = r.timestamps, frames = r.frames;
  if (!Array.isArray(ts) || !ts.length) errors.push("timestamps must list the moments looked at");
  if (!Array.isArray(frames) || !frames.length) errors.push("frames must list the files kept");
  if (Array.isArray(ts) && Array.isArray(frames) && ts.length !== frames.length) errors.push(`timestamps (${ts.length}) and frames (${frames.length}) must match one to one`);
  if (Array.isArray(ts)){ ts.forEach((t, i) => { if (!Number.isFinite(t) || t < 0) errors.push(`timestamp ${i} is not a number of seconds`); if (i && t <= ts[i-1]) errors.push("timestamps must be in order, with no repeats"); });
    if (Number.isFinite(r.durationSeconds) && ts.some(t => t > r.durationSeconds)) errors.push("a timestamp is past the end of the clip"); }
  if (Array.isArray(frames)) frames.forEach(f => { const p = join(dir, f); if (!existsSync(p)) errors.push(`frame ${f} is missing`); else { const why = imageProblem(readFileSync(p)); if (why) errors.push(`frame ${f} is ${why}`); } });
  const visual = r.visual || {};
  if (typeof visual.womanSeen !== "boolean") errors.push("visual.womanSeen must be true or false, never assumed");
  if (r.admitted === true){
    if (Array.isArray(frames) && frames.length < 6) errors.push(`a record that clears a clip needs at least 6 frames, and this one has ${frames.length}`);
    if (visual.womanSeen !== false) errors.push("a record that admits a clip must have found no woman in the frames");
    if (visual.note == null) errors.push("a record that admits a clip must say what the frames showed");
  } else if (r.admitted !== false) errors.push("admitted must be true or false");
  return { id, errors, admitted: r.admitted === true, frames: Array.isArray(frames) ? frames.length : 0 };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]){
if (!existsSync(DIR)){ console.log("no screen records yet"); process.exit(0); }
const ids = only ? [only] : readdirSync(DIR).filter(d => statSync(join(DIR, d)).isDirectory()).sort();
let bad = 0;
ids.forEach(id => { const r = checkRecord(join(DIR, id), id);
  if (r.errors.length){ bad++; console.log(`ERROR ${id}: ${r.errors.join("; ")}`); }
  else console.log(`${id}: ${r.frames} frame(s), ${r.admitted ? "admitted" : "not admitted"} - the record matches the files it names`); });
console.log(bad ? `${bad} record(s) with errors` : "screen records OK");
process.exit(bad ? 1 : 0);
}
