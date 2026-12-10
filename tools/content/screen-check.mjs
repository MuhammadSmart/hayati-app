#!/usr/bin/env node
/* The screen record a clip needs before it can enter the catalog (issue #36).
   node tools/content/screen-check.mjs            every record under docs/evolution-3.4/clip-screen
   node tools/content/screen-check.mjs <id>       one record

   A record is only worth anything if the frames it claims are the frames on disk, at the timestamps it names, with a
   method that says what was checked and a coverage that says what that leaves out. A record that claims an admission
   has to have established both halves - the picture and the sound. Nothing here decides what is good content; it decides
   whether the claim is backed by files. */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DIR = join(ROOT, "docs", "evolution-3.4", "clip-screen");
const only = process.argv[2];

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
  if (Array.isArray(frames)) frames.forEach(f => { const p = join(dir, f); if (!existsSync(p)) errors.push(`frame ${f} is missing`); else if (statSync(p).size < 4000) errors.push(`frame ${f} is too small to be a frame`); });
  const visual = r.visual || {}, audio = r.audio || {};
  if (typeof visual.womanSeen !== "boolean") errors.push("visual.womanSeen must be true or false, never assumed");
  if (typeof audio.established !== "boolean") errors.push("audio.established must say whether the sound was actually checked");
  if (r.admitted === true){
    if (visual.womanSeen !== false) errors.push("a record that admits a clip must have found no woman in the frames");
    if (audio.established !== true) errors.push("a record that admits a clip must have established the audio half too");
    if (visual.note == null) errors.push("a record that admits a clip must say what the frames showed");
  } else if (r.admitted !== false) errors.push("admitted must be true or false");
  return { id, errors, admitted: r.admitted === true, frames: Array.isArray(frames) ? frames.length : 0 };
}

if (!existsSync(DIR)){ console.log("no screen records yet"); process.exit(0); }
const ids = only ? [only] : readdirSync(DIR).filter(d => statSync(join(DIR, d)).isDirectory()).sort();
let bad = 0;
ids.forEach(id => { const r = checkRecord(join(DIR, id), id);
  if (r.errors.length){ bad++; console.log(`ERROR ${id}: ${r.errors.join("; ")}`); }
  else console.log(`${id}: ${r.frames} frame(s), ${r.admitted ? "admitted" : "not admitted"} - the record matches the files it names`); });
console.log(bad ? `${bad} record(s) with errors` : "screen records OK");
process.exit(bad ? 1 : 0);
