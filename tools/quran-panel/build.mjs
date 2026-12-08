/* Builds the ayah panel's data files from their published sources.
   Usage: node tools/quran-panel/build.mjs --raw <dir with quranpedia dumps> --qdc <dir with QDC page json> [--fetch]
   Sources (see README.md in this folder): Quran.com QDC line numbers, Quranpedia ayah-service dumps. */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const RAW = arg('raw', 'raw');
const QDC = arg('qdc', 'raw/qdc');
const ROOT = arg('out', '.');
const DO_FETCH = args.includes('--fetch');
const QURANPEDIA = 'https://quranpedia.net/dumps/';
const DUMPS = { irab: 'e3rab-book-318.json.gz', asbab: 'asbab-book-2919.json.gz', tadabbur: 'notes.json.gz' };
const QDC_PAGE = p => `https://api.qurancdn.com/api/qdc/verses/by_page/${p}?words=true&word_fields=line_number&per_page=50`;

const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o)); return fs.statSync(f).size; };
const MB = n => (n / 1048576).toFixed(1) + ' MB';

/* HTML from the dumps becomes plain text: line breaks survive, tags and entities do not */
function plain(s) {
  return String(s == null ? '' : s)
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
async function fetchTo(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} -> ${r.status}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}
const gunzip = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));

/* --- the leaf, read as ink: palette PNG, 4 bits per pixel, no dependencies --- */
const LEAVES = arg('leaves', path.join(ROOT, 'mushaf'));
const leafCache = new Map();
function pngLeaf(file){
  const b = fs.readFileSync(file);
  let i = 8, ihdr = null, plte = null, trns = null; const idat = [];
  while (i + 8 <= b.length) {
    const len = b.readUInt32BE(i), type = b.toString('ascii', i + 4, i + 8), data = b.subarray(i + 8, i + 8 + len);
    if (type === 'IHDR') ihdr = { w: data.readUInt32BE(0), h: data.readUInt32BE(4), bd: data[8], ct: data[9], il: data[12] };
    else if (type === 'PLTE') plte = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idat.push(data);
    i += 12 + len;
  }
  if (!ihdr || ihdr.ct !== 3 || ihdr.bd !== 4 || ihdr.il) throw new Error('unexpected leaf png: ' + file);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const { w, h } = ihdr, stride = Math.ceil(w * 4 / 8), bpp = 1, out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = out.subarray(y * stride, (y + 1) * stride), prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, up = prev ? prev[x] : 0, c = (prev && x >= bpp) ? prev[x - bpp] : 0;
      let v = line[x];
      if (ft === 1) v += a; else if (ft === 2) v += up; else if (ft === 3) v += (a + up) >> 1;
      else if (ft === 4) { const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? up : c); }
      cur[x] = v & 0xff;
    }
  }
  const gray = k => plte[k * 3], alpha = k => (trns && k < trns.length) ? trns[k] : 255;
  return { w, h, dark: (x, y) => { const byte = out[y * stride + (x >> 1)], k = (x & 1) ? (byte & 0x0f) : (byte >> 4);
    return alpha(k) !== 0 && gray(k) < 140; } };
}
function leafOf(p){
  if (leafCache.has(p)) return leafCache.get(p);
  const f = path.join(LEAVES, 'page' + String(p).padStart(3, '0') + '.png');
  let img = null; try { if (fs.existsSync(f)) img = pngLeaf(f); } catch (e) { img = null; }
  leafCache.set(p, img); return img;
}
/* the words on one line, as x spans. Gaps of 5px or less are inside a word (a detached letter), not between words */
function inkSegments(img, ln){
  const G = { y0: 67, pitch: 107 }, y0 = Math.max(0, Math.round(G.y0 + (ln - 1) * G.pitch - G.pitch * 0.44));
  const y1 = Math.min(img.h, Math.round(G.y0 + (ln - 1) * G.pitch + G.pitch * 0.44));
  const segs = []; let s = null;
  for (let x = 40; x < img.w - 40; x++) {
    let d = false; for (let y = y0; y < y1; y += 2) { if (img.dark(x, y)) { d = true; break; } }
    if (d && s === null) s = x;
    if (!d && s !== null) { segs.push([s, x - 1]); s = null; }
  }
  if (s !== null) segs.push([s, img.w - 41]);
  const merged = [];
  for (const g of segs) { const last = merged[merged.length - 1];
    if (last && g[0] - last[1] <= 5) last[1] = g[1]; else merged.push([g[0], g[1]]); }
  return merged;
}
/* runs: [surah, ayah, chars, words, heading] in reading order (right to left).
   Out: [surah, ayah, right%, width%, verified]. verified is 1 only when the leaf itself fixes the span: the words were
   found as ink, the segments line up one for one with the words, and every cut sits in a real gap. Anything else is 0,
   and the reader draws nothing there and offers the text instead. */
function placeRuns(runs, leaf, ln, badLine){
  const W = 1024; if (!runs.length) return [];
  const segs = leaf ? inkSegments(leaf, ln) : null;
  const words = runs.reduce((n, r) => n + r[3], 0), chars = runs.reduce((n, r) => n + r[2], 0);
  let cuts = [], exact = false, gapsOk = true, cum = 0;
  for (let k = 0; k < runs.length - 1; k++) { cum += runs[k][2]; cuts.push(W * (1 - cum / chars)); }
  /* exact means the leaf's own ink agrees with the text: one segment per word on that line, no more and no fewer.
     A line that carries a single ayah has to pass the same test, so it earns verification instead of being given it,
     and a line where no ink was found fails closed rather than passing on the truthiness of an empty array. */
  if (segs && segs.length && segs.length === words) {
    exact = true;
    if (runs.length > 1){
      cuts = []; let wi = 0;
      for (let k = 0; k < runs.length - 1; k++) { wi += runs[k][3];
        const hi = segs.length - wi, lo = hi - 1;       /* the gap between word wi and wi+1, counted from the right */
        if (segs[hi][0] - segs[lo][1] < 2) gapsOk = false;
        cuts.push((segs[lo][1] + segs[hi][0]) / 2); }
    }
  } else if (segs && runs.length > 1 && segs.length > 1) {
    /* a word that renders as two segments throws the count off: aim by word count and snap to the nearest real gap.
       This is a guess, so the line is not verified. */
    const gaps = []; for (let k = 1; k < segs.length; k++) gaps.push((segs[k - 1][1] + segs[k][0]) / 2);
    let wcum = 0; cuts = [];
    for (let k = 0; k < runs.length - 1; k++) { wcum += runs[k][3];
      const t = W * (1 - wcum / words); let best = gaps[0], bd = Infinity;
      for (const g of gaps) { const d2 = Math.abs(g - t); if (d2 < bd) { bd = d2; best = g; } }
      cuts.push(best); }
  }
  const right = segs && segs.length ? segs[segs.length - 1][1] : W, left = segs && segs.length ? segs[0][0] : 0;
  const ok = (segs && segs.length && !badLine && exact && gapsOk) ? 1 : 0;
  const edges = [right, ...cuts, left], out = [];
  for (let k = 0; k < runs.length; k++) {
    const r = edges[k], l = Math.min(edges[k + 1], r - 1);
    out.push([runs[k][0], runs[k][1], +((W - r) / W * 100).toFixed(2), +((r - l) / W * 100).toFixed(2), ok]);
  }
  return out;
}

async function main() {
  if (DO_FETCH) {
    for (const [k, f] of Object.entries(DUMPS)) await fetchTo(QURANPEDIA + f, path.join(RAW, f));
    const todo = []; for (let p = 1; p <= 604; p++) if (!fs.existsSync(path.join(QDC, `p${p}.json`))) todo.push(p);
    let i = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < todo.length) { const p = todo[i++]; await fetchTo(QDC_PAGE(p), path.join(QDC, `p${p}.json`)); } }));
  }
  const quran = readJson(path.join(ROOT, 'quran.json'));
  const juzOf = (s, a) => quran.s[s - 1].j[a - 1];

  /* 1. page line maps: which ayah owns which span of each of the 15 lines.
     The span comes from the leaf itself: the words are found as ink, and the cut between two ayat is placed in the
     whitespace between their words. Character counts alone put the cut inside the next ayah (an ayah marker adds
     characters but little width), which is the bug this replaced. */
  const pages = [];
  for (let p = 1; p <= 604; p++) {
    const d = readJson(path.join(QDC, `p${p}.json`));
    const per = new Map();
    for (const v of d.verses) {
      const [s, a] = v.verse_key.split(':').map(Number);
      for (const w of v.words || []) {
        if (+w.page_number !== p) continue;               /* a verse that runs over two pages brings both pages' words */
        const ln = w.line_number; if (!ln) continue;
        const t = String(w.text || '').replace(/[\u0640\u06DD\u06DE\u06E9]/g, '');
        if (!per.has(ln)) per.set(ln, []);
        const runs = per.get(ln), last = runs[runs.length - 1];
        const head = /bismillah|surah_name|sajda/.test(String(w.char_type_name || ''));
        if (last && last[1] === a && !head && !last[4]) { last[2] += t.length; last[3] += 1; }
        else runs.push([s, a, t.length, 1, head ? 1 : 0]);
      }
    }
    const leaf = leafOf(p);
    const lines = [];
    for (let ln = 1; ln <= 15; ln++) {
      const runs = per.get(ln) || [];
      const bad = p <= 2 || runs.some(r => r[4]);      /* decorated opening pages, surah headings and basmala */
      lines.push(placeRuns(runs, leaf, ln, bad));
    }
    pages.push(lines);
  }
  let vRuns = 0, aRuns = 0, vLines = 0, aLines = 0, vPages = 0;
  for (const pg of pages) { let pageOk = true;
    for (const ln of pg) { if (!ln.length) continue; const ok = ln.every(r => r[4] === 1);
      aLines++; if (ok) { vLines++; vRuns += ln.length; aRuns += ln.length; } else { aRuns += ln.length; pageOk = false; } }
    if (pageOk) vPages++; }
  const linesFile = { v: 3, src: 'Line numbers per word: Quran.com QDC API, /api/qdc/verses/by_page/{page}?words=true&word_fields=line_number. Each run\'s right offset and width are measured from the bundled leaf: the cut between two ayat sits in the whitespace between their words. The 15-line page grid (y0 67, pitch 107, image 1024x1656) was measured from the same leaves. verified=1 means the leaf fixes the span exactly: the ink segments on that line equal the words of its runs one for one, every gap between two ayat is at least 2px, and the line is not a decorated opening, heading or basmala. verified=0 means the reader must not draw it and must offer the text instead.', verified: { runs: vRuns, runsTotal: aRuns, lines: vLines, linesTotal: aLines, pages: vPages, pagesTotal: 604 }, grid: { y0: 67, pitch: 107, lines: 15, w: 1024, h: 1656 }, pages };
  console.log('quran/lines.json', MB(writeJson(path.join(ROOT, 'quran/lines.json'), linesFile)));

  /* 2. i'rab and tadabbur per juz, asbab as one file */
  const irab = gunzip(path.join(RAW, DUMPS.irab)), asbab = gunzip(path.join(RAW, DUMPS.asbab)), notes = gunzip(path.join(RAW, DUMPS.tadabbur));
  const book = b => ({ id: b.id, name: b.name, author: b.author ? (b.author.full_name || b.author.ar_name) : null, edition: b.edition || null, publish_year: b.publish_year || null, nasher: b.nasher || null });
  const irabBy = new Map(), tadaBy = new Map();
  for (const it of irab.ayahs) {
    const txt = plain((it.content || []).map(c => c.text || '').join('\n\n')); if (!txt) continue;
    const k = juzOf(+it.surah, +it.ayah); if (!irabBy.has(k)) irabBy.set(k, {});
    irabBy.get(k)[`${it.surah}:${it.ayah}`] = txt;
  }
  for (const it of notes.data) {
    const list = (it.notes || []).map(n => ({ t: plain(n.ar_note), by: n.author || '' })).filter(n => n.t);
    if (!list.length) continue;
    const k = juzOf(+it.surah, +it.ayah); if (!tadaBy.has(k)) tadaBy.set(k, {});
    tadaBy.get(k)[`${it.surah}:${it.ayah}`] = list;
  }
  let t = 0;
  for (let j = 1; j <= 30; j++) {
    t += writeJson(path.join(ROOT, `quran/irab/${String(j).padStart(2, '0')}.json`),
      { v: 1, juz: j, src: 'Quranpedia.net', ver: irab.license.version, book: book(irab.book), a: irabBy.get(j) || {} });
    t += writeJson(path.join(ROOT, `quran/tadabbur/${String(j).padStart(2, '0')}.json`),
      { v: 1, juz: j, src: 'Quranpedia.net', ver: notes.license.version, a: tadaBy.get(j) || {} });
  }
  const asb = {};
  for (const it of asbab.ayahs) { const txt = plain((it.content || []).map(c => c.text || '').join('\n\n')); if (txt) asb[`${it.surah}:${it.ayah}`] = txt; }
  t += writeJson(path.join(ROOT, 'quran/asbab.json'), { v: 1, src: 'Quranpedia.net', ver: asbab.license.version, book: book(asbab.book), a: asb });
  console.log('quran/irab + quran/tadabbur (30 juz each) + quran/asbab.json', MB(t));
  console.log('ayahs: irab', irab.ayahs.length, 'asbab', Object.keys(asb).length, 'tadabbur', notes.data.length);
}
main().catch(e => { console.error(e); process.exit(1); });
