// The restricted-asset policy, enforced at the packaging boundary and in the e2e guard from one file of data.
//
// The list itself is tools/mobile/restricted.json, so the rule does not live inside an editable allowlist and a file
// cannot pass by being relabelled. Three ways to recognise a prohibited asset:
//   the bytes   a SHA-256 of the removed blob, so a copy under another name is still caught
//   the shape   a JSON object of pages and per-ayah rectangles: a reformatted map is still a map
//   the name    a path or a reference that names one of the removed files
//
// The shape test is the one place that has to know what the data looked like, so it lives here and is shared; nothing
// here reads or contains the geometry.
import fs from 'node:fs';
import crypto from 'node:crypto';

/* A second list may only add to the one it is layered on: an override that dropped a production rule would be a way to
   upload something this repository has already decided it may not ship, so the two are merged, never replaced. */
export function loadRestricted(file, base = null) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(raw.paths) || !raw.digests || typeof raw.digests !== 'object') throw new Error('needs "paths" and "digests"');
  const paths = [...new Set([...(base ? base.paths : []), ...raw.paths])];
  const digests = { ...(base ? base.digests : {}), ...raw.digests };
  const sources = [...new Set([...(base ? base.sources : []), ...(raw.tokens || []).map(String)])];
  return {
    paths,
    digests,
    sources,
    tokens: sources.map(t => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')),
    shape: {
      pages: Math.min(base ? base.shape.pages : Infinity, Number(raw.shape && raw.shape.pages) || 50),
      rects: Math.min(base ? base.shape.rects : Infinity, Number(raw.shape && raw.shape.rects) || 500)
    }
  };
}

/* A map is a set of pages, each with ayah entries that carry rectangles. The real one has 604 pages and 87,932
   rectangles; the hand-written fixture has one page and three, which is why it is not one of these. */
export function looksLikeMap(o, shape) {
  const pages = o && (o.pages || o.p);
  if (!Array.isArray(pages)) return false;
  let rects = 0;
  for (const pg of pages) {
    const ayat = pg && (pg.ayat || pg.a);
    if (!Array.isArray(ayat)) continue;
    for (const e of ayat) { const boxes = e && (e[2] || e[1]); if (Array.isArray(boxes)) rects += boxes.length; }
  }
  return pages.length >= shape.pages || rects >= shape.rects;
}

/* Why this file may not be shipped, or null. rel is a canonical relative path, buf its bytes. */
export function restrictedProblem(rel, buf, restricted) {
  const digest = crypto.createHash('sha256').update(buf).digest('hex');
  if (restricted.digests[digest]) return `its bytes are ${restricted.digests[digest]}, which may not be redistributed`;
  if (restricted.paths.includes(rel)) return 'the path is on the restricted list';
  for (const re of restricted.tokens) if (re.test(rel)) return `the path names a restricted asset (${re.source})`;
  if (/\.json$/i.test(rel)) {
    const text = buf.toString('utf8');
    if (/"(pages|ayat)"\s*:/.test(text)) {
      try { if (looksLikeMap(JSON.parse(text), restricted.shape)) return 'it holds page and ayah rectangles, which is the restricted coordinate map'; } catch (e) {}
    }
  }
  return null;
}
