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

async function main() {
  if (DO_FETCH) {
    for (const [k, f] of Object.entries(DUMPS)) await fetchTo(QURANPEDIA + f, path.join(RAW, f));
    const todo = []; for (let p = 1; p <= 604; p++) if (!fs.existsSync(path.join(QDC, `p${p}.json`))) todo.push(p);
    let i = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < todo.length) { const p = todo[i++]; await fetchTo(QDC_PAGE(p), path.join(QDC, `p${p}.json`)); } }));
  }
  const quran = readJson(path.join(ROOT, 'quran.json'));
  const juzOf = (s, a) => quran.s[s - 1].j[a - 1];

  /* 1. page line maps: which ayah owns which share of each of the 15 lines */
  const pages = [];
  for (let p = 1; p <= 604; p++) {
    const d = readJson(path.join(QDC, `p${p}.json`));
    const per = new Map();
    for (const v of d.verses) {
      const [s, a] = v.verse_key.split(':').map(Number);
      for (const w of v.words || []) {
        const ln = w.line_number; if (!ln) continue;
        const t = String(w.text || '').replace(/[\u0640\u06DD\u06DE\u06E9]/g, '');
        if (!per.has(ln)) per.set(ln, []);
        const runs = per.get(ln), last = runs[runs.length - 1];
        if (last && last[1] === a) last[2] += t.length; else runs.push([s, a, t.length]);
      }
    }
    const lines = [];
    for (let ln = 1; ln <= 15; ln++) {
      const runs = per.get(ln) || [];
      const tot = runs.reduce((n, r) => n + r[2], 0);
      lines.push(tot ? runs.map(r => [r[0], r[1], Math.round((r[2] / tot) * 1000) / 10]) : []);
    }
    pages.push(lines);
  }
  const linesFile = { v: 1, src: 'Line numbers per word: Quran.com QDC API, /api/qdc/verses/by_page/{page}?words=true&word_fields=line_number. The 15-line page grid (y0 67, pitch 107, image 1024x1656) was measured from the bundled leaves.', grid: { y0: 67, pitch: 107, lines: 15, w: 1024, h: 1656 }, pages };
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
