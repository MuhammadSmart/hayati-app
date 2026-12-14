// The memorisation atlas (js/quran-atlas.js): pure node tests, no browser. Every claim here is read from the rendered
// HTML or from the helpers, never from a screenshot.
const { test, eq, ok, summary } = require('../../tests/e2e/lib.js');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../..');
const A = require('../../js/quran-atlas.js');
const M = require('../../js/hifz-model.js');
const Q = JSON.parse(fs.readFileSync(path.join(ROOT, 'quran.json'), 'utf8'));
const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'quran-bounds.json'), 'utf8'));
const AYAHS = Q.s.map(s => s.a.length);
const SURAH_AR = 'الفاتحة|البقرة|آل عمران'.split('|').concat(Array.from({ length: 111 }, (_, i) => `س${i + 4}`));
const SURAH_TR = Q.s.map((s, i) => `Surah ${i + 1}`);
const L = (ar, en) => en;
const ctx = (extra) => Object.assign({
  L, LANG: "en", SURAH_AR, SURAH_TR, esc: s => String(s ?? ""), nf: v => (v === null || v === undefined ? "unavailable" : String(v)),
  unitLabel: u => `S${u.n}`, query: "", openSurah: null, today: null, revisionDoneToday: false, details: n => `<i data-details="${n}"></i>`
}, extra || {});
const derive = (hifz, extra) => M.derive(Object.assign({ hifz, hifzCurrent: null, ayahs: AYAHS, bounds: B, scheduled: [], recordedToday: false }, extra || {}));
const full = {}; AYAHS.forEach((n, i) => { full[i + 1] = n; });

(async () => {
  A.reset();
  await test('thirty juz groups, in order, each listing the surahs that touch it, with a cross-juz surah in both', () => {
    const g = A.groups(derive({ 2: 50 }));
    eq(g.length, 30, "30 ajza"); eq(g.map(x => x.j), Array.from({ length: 30 }, (_, i) => i + 1), "1 to 30 in order");
    eq([g[0].surahs.includes(2), g[1].surahs.includes(2), g[2].surahs.includes(2)], [true, true, true], "al-Baqarah appears in juz 1, 2 and 3");
    eq(g[0].surahs.includes(3), false, "and a juz it does not touch does not list it");
    eq(A.groups(null).length, 0, "no model, no groups");
  });

  await test('filters: memorised is full surahs, progress is started ones, revision is today assigned units, all is everything', () => {
    const m = derive({ 2: 50, 112: 4 });
    const rev = A.revisionSet({ units: [{ n: 2 }, { n: 78 }] });
    const s2 = m.surahs[1], s112 = m.surahs[111], s3 = m.surahs[2];
    eq([A.matches("all", s2, rev), A.matches("all", s3, rev)], [true, true], "all keeps every surah, memorised or not");
    eq([A.matches("memorised", s112, rev), A.matches("memorised", s2, rev)], [true, false], "memorised keeps only complete surahs");
    eq([A.matches("progress", s2, rev), A.matches("progress", s112, rev), A.matches("progress", s3, rev)], [true, false, false], "progress keeps started, unfinished surahs");
    eq([A.matches("revision", s2, rev), A.matches("revision", s3, rev)], [true, false], "revision keeps exactly today's units");
    eq([...rev].sort((a, b) => a - b), [2, 78], "the revision set comes from the units the plan assigns");
    eq(A.matches("all", null, rev), false, "a missing surah matches nothing");
  });

  await test('the summary counts ayahs, surahs and pages, and says unavailable rather than zero when the metadata is missing', () => {
    const ok1 = A.summary(derive({ 2: 50, 112: 4 }), ctx());
    ok(/Ayahs memorised/.test(ok1) && />54</.test(ok1), "54 memorised ayahs");
    ok(/of 6236/.test(ok1), "out of 6,236");
    ok(!/%/.test(ok1.replace(/style="[^"]*"/g, "")), "and no percentages anywhere");
    ok(/Surahs complete/.test(ok1) && /Pages complete/.test(ok1), "the three approved numbers: ayahs, complete surahs, complete pages");
    ok((ok1.match(/class="metric atlas-metric"/g) || []).length === 3, "and exactly three of them");
    const none = A.summary(derive({ 2: 50 }, { bounds: undefined }), ctx());
    ok(/Pages complete/.test(none) && /unavailable/.test(none), "pages read unavailable, not 0");
  });

  await test('the continue card names the surah, the juz, the counts and the next ayah, and never claims a next ayah for a finished surah', () => {
    const h = A.hero(derive({ 2: 50 }, { hifzCurrent: 2 }), ctx());
    ok(/Surah 2/.test(h) && /Juz 1/.test(h), "names the surah and its juz");
    ok(/50 of 286 ayahs/.test(h) && /Next: ayah 51/.test(h), "counts and the next ayah");
    ok(/Continue memorising Surah 2 from ayah 51/.test(h) && /Open Musshaf/.test(h), "the two approved actions are named with the ayah");
    ok(/class="atlas-hero-bar"[^>]*><i style="width:17%"/.test(h), "the bar shows the recorded fraction");
    ok(/data-act="surah-open" data-n="2"/.test(h) && /atlas-mushaf/.test(h), "both actions present");
    const done = A.hero(derive({ 112: 4, 114: 6 }), ctx());
    ok(!/Next: ayah/.test(done), "finished surahs have no next ayah to offer");
    ok(/Every surah you started is finished/.test(done), "it says so instead");
    ok(/data-act="atlas-view" data-v="hifz"/.test(done) && !/surah-open/.test(done), "and offers the map, not a next ayah");
    /* review finding: a fully memorised Quran was asked to "pick the next one from the map" */
    const whole = A.hero(derive(full), ctx());
    ok(/All 114 surahs are recorded as memorised/.test(whole), "a whole Quran is named as such");
    ok(!/Pick the next one|pick a surah|data-act="atlas-filter"/i.test(whole), "and is never asked for a new surah");
    ok(/data-act="atlas-view" data-v="revision"/.test(whole), "it offers revision instead");
    /* review finding: the resume button opened ayah 1 */
    ok(/data-act="atlas-mushaf" data-n="2" data-a="51"/.test(h), "opening the Mushaf resumes at the next ayah, 51, not ayah 1");
    const empty = A.hero(derive({}), ctx());
    ok(/Nothing recorded yet/.test(empty), "an empty record gets its own card, not a zeroed one");
  });

  await test('today revision lists the assigned units and keeps the daily mark separate from per-surah state', () => {
    const due = { units: [{ n: 2, m: 50, parts: [[1, 50]] }, { n: 112, m: 4, full: true, parts: [[1, 4]] }] };
    const recorded = A.revision(derive({ 2: 50 }), ctx({ today: due, revisionDoneToday: true }));
    ok(/Surah 2/.test(recorded) && /Surah 112/.test(recorded), "both units are named");
    ok(/Ayahs 1–50/.test(recorded) && /Whole surah/.test(recorded), "ranges and whole surahs are distinguished");
    ok(/Start revision/.test(recorded) && /data-act="atlas-mushaf" data-review="true" data-n="2" data-a="1"/.test(recorded), "the start action opens the first due ayah in review mode");
    ok((recorded.match(/scheduled/g) || []).length >= 2 && /today's revision complete/.test(recorded), "scheduled units and daily completion stay separate");
    const notYet = A.revision(derive({ 2: 50 }), ctx({ today: due, revisionDoneToday: false }));
    ok(/today's revision not complete/.test(notYet) && !/✓ today's/.test(notYet), "an unfinished day says so");
    ok(/Nothing is recorded yet/.test(A.revision(derive({ 2: 50 }), ctx({ today: null }))), "no plan, no invented units");
  });

  await test('the map opens the current juz, shows surah names at rest, and keeps the other ajza as compact rows', () => {
    A.reset();
    const m = derive({ 2: 50 }, { hifzCurrent: 2 });
    const html = A.atlas(m, ctx());
    const open = [...html.matchAll(/data-act="atlas-juz" data-j="(\d+)" aria-expanded="true"/g)].map(x => +x[1]);
    eq(open, [1], "juz 1 is the one open group");
    ok(/Surah 1/.test(html) && /Surah 2/.test(html), "the surah names are in the markup, not behind a tap");
    /* al-Baqara's 50 ayahs sit inside juz 1's own segment, so no other juz holds memorisation: 26 untouched ajza beyond the first four fold away */
    ok(/data-act="atlas-rest"/.test(html), "the ajza that hold nothing fold into one row");
    eq((html.match(/class="atlas-juz atlas-rest/g) || []).length, 1, "one folded row for the remaining ajza");
    ok(/29 ajza with nothing yet/.test(html), "and it says how many there are");
    eq((html.match(/data-act="atlas-juz" data-j="\d+" aria-expanded="false"/g) || []).length, 0, "no ajza holding nothing gets a row of its own: they all share the one group");
    ok(/0\/7/.test(html), "cells carry memorised over total");
    ok(/50\/141 <span class="atlas-cell-part">in juz 1</.test(html), "al-Baqara in juz 1 shows that juz's segment and says so, never 50/286 beside a juz count");
    /* the fill is a CSS width; what must not appear is a percentage the user reads */
    ok(!/%/.test(html.replace(/style="[^"]*"/g, "")), "no percentage is shown in the map");
    ok(/aria-label="Surah 2, juz 1: 50 of 141 ayahs in this juz; whole surah Surah 2: in progress, 50 of 286 ayahs/.test(html), "each cell carries its state in words, the juz part and the whole surah, for a screen reader");
  });

  await test('a filter reveals matches across collapsed groups, and an empty result says so', () => {
    A.reset(); A.setFilter("memorised");
    const m = derive({ 2: 50, 112: 4 });
    const html = A.atlas(m, ctx());
    ok(/data-n="112"/.test(html), "the memorised surah in a distant juz is revealed");
    const openGroups = [...html.matchAll(/data-act="atlas-juz" data-j="(\d+)" aria-expanded="true"/g)].map(x => +x[1]);
    ok(openGroups.length > 0, `every group that still has a match is open while filtering (${openGroups.join(",")})`);
    /* a filter with no match still says so rather than showing a blank box; the day's revision is no longer a filter here */
    A.reset(); A.setFilter("progress");
    const none = A.atlas(derive({ 112: 4 }), ctx());
    ok(/No surahs match this filter/.test(none), "nothing in progress: the empty state, not a blank box");
    A.reset();
    eq(A.setFilter("revision"), "all", "the revision filter is gone from the memorisation map");
    eq(A.setFilter("nonsense"), "all", "an unknown filter is ignored");
  });

  await test('tapping a surah opens its details in place, with the existing controls and the juz segments', () => {
    A.reset();
    const html = A.atlas(derive({ 2: 50 }, { hifzCurrent: 2 }), ctx({ openSurah: 2 }));
    ok(/class="atlas-detail"/.test(html), "a details panel is rendered");
    ok(/data-details="2"/.test(html), "holding the existing manual controls");
    ok(/Juz 1 · 50\/141/.test(html), "and the surah's own juz segment, memorised over its length");
    ok(/data-act="surah-open" data-n="2" data-j="1" aria-expanded="true"/.test(html), "the cell uses the app's existing expansion action and says it is expanded");
  });

  await test('without boundaries the map still lists every surah with its counts, and says the boundaries are missing', () => {
    A.reset();
    const html = A.atlas(derive({ 2: 50 }, { bounds: undefined }), ctx());
    ok(/juz boundaries unavailable/.test(html), "the note says the boundaries are unavailable");
    eq((html.match(/data-act="surah-open"/g) || []).length, 114, "all 114 surahs are still listed");
    ok(/50 of 286 ayahs/.test(html), "with their real counts");
  });

  await test('a juz row counts its own segment, not the whole surah, and only a juz holding memorisation gets a row', () => {
    A.reset();
    const early = A.atlas(derive({ 2: 50 }, { hifzCurrent: 2 }), ctx());
    eq((early.match(/data-act="atlas-juz" data-j="\d+"/g) || []).length, 1, "only juz 1 has its own row: the ajza holding nothing share one group");
    ok(/29 ajza with nothing yet/.test(early), "and the group says how many it folded");
    /* al-Baqara's juz 2 segment is ayahs 142-252; at 200 memorised, 59 of those 111 fall inside it */
    const later = A.atlas(derive({ 2: 200 }, { hifzCurrent: 2 }), ctx());
    ok(/data-j="2"/.test(later), "the second juz has its own row once it holds memorisation");
    ok(/0 complete · 1 in progress · 59\/111 ayahs/.test(later), "and its numbers are that segment's, 59 of 111, not the surah's 200 of 286");
    ok(!/200\/286 ayahs/.test(later), "the row never reports the whole surah's count as its own");
    ok(/28 ajza with nothing yet/.test(later), "the folded group counts down as a juz earns its row");
  });

  await test('review: a search finds a surah in a folded, untouched juz, and the folded row never hides it', () => {
    A.reset();
    const m = derive({ 2: 50 }, { hifzCurrent: 2 });
    const html = A.atlas(m, ctx({ query: "Surah 67" }));
    ok(/data-act="surah-open" data-n="67"/.test(html), "al-Mulk (juz 29, nothing memorised there) is found");
    ok(!/atlas-rest/.test(html), "no folded row while searching");
    ok(!/No surahs match/.test(html), "and the result is not the empty state");
    const num = A.atlas(m, ctx({ query: "110" }));
    ok(/data-n="110"/.test(num), "a number finds its surah in an untouched juz too");
  });

  await test('review: the open surah has one details panel, even when it crosses several open ajza', () => {
    A.reset(); A.toggleJuz(2, 1); A.toggleJuz(3, 1);
    const html = A.atlas(derive({ 2: 270 }, { hifzCurrent: 2 }), ctx({ openSurah: 2 }));
    eq((html.match(/class="atlas-detail"/g) || []).length, 1, "one panel, under the first cell");
    eq((html.match(/data-act="surah-open" data-n="2" data-j="\d"/g) || []).length, 3, "while the surah's cell is in juz 1, 2 and 3");
    ok(/data-j="2" aria-expanded="true" aria-label="Surah 2, juz 2: 111 of 111 ayahs in this juz/.test(html), "each cell counts its own juz");
    A.reset();
  });

  await test('review: without boundaries the open surah still gets its panel and the existing controls', () => {
    A.reset();
    const html = A.atlas(derive({ 2: 50 }, { bounds: undefined }), ctx({ openSurah: 2 }));
    ok(/class="atlas-detail" data-n="2"/.test(html), "the panel is there");
    ok(/data-details="2"/.test(html), "with the controls");
    ok(/juz boundaries unavailable/.test(html), "and it says the juz split is unavailable");
  });

  await test('review: the English panel names the status in English', () => {
    A.reset();
    const en = A.atlas(derive({ 2: 50, 112: 4 }, { hifzCurrent: 2 }), ctx({ openSurah: 2 }));
    ok(/<span>Status<\/span><b>in progress<\/b>/.test(en), "in progress, in English");
    ok(!/قيد الحفظ|محفوظة|لم يبدأ/.test(en.replace(/data-[a-z]+="[^"]*"/g, "")), "no Arabic status word in the English markup");
    const ar = A.atlas(derive({ 2: 50 }, { hifzCurrent: 2 }), ctx({ openSurah: 2, L: (a, e) => a }));
    ok(/<b>قيد الحفظ<\/b>/.test(ar), "and in Arabic, the Arabic word");
  });

  await test('review: a change that moves a surah into or out of the active filter changes the shape, so the live patch stands down', () => {
    A.reset(); A.setFilter("progress");
    const c = ctx();
    const a = A.shapeOf(derive({ 2: 50 }), c), b = A.shapeOf(derive({ 2: 286 }), c), same = A.shapeOf(derive({ 2: 55 }), c);
    ok(a !== b, "al-Baqara finished leaves 'in progress': a full render");
    eq(a, same, "a count moving inside the filter keeps the shape, so it can be patched");
    A.reset();
    eq(A.shapeOf(derive({ 2: 50 }), c), A.shapeOf(derive({ 2: 100 }), c), "with no filter, a count moving inside the same ajza is a patch");
  });

  await test('toggling a juz works from the default state: a collapsed group opens, the open one closes', () => {
    A.reset();
    eq(A.UI.openJuz, null, "the default is not a stored set");
    eq(A.toggleJuz(2, 1), [1, 2], "tapping juz 2 opens it beside the current one");
    eq(A.toggleJuz(1, 1), [2], "tapping the open juz closes it");
    A.reset();
    eq(A.UI.openJuz, null, "reset returns to the default");
  });

  await test('UI state lives in memory only: the module keeps no store and the app gains no saved field', () => {
    const src = fs.readFileSync(path.join(ROOT, 'js/quran-atlas.js'), 'utf8');
    ok(!/localStorage|sessionStorage|indexedDB|fetch\(/.test(src), "the atlas never reads storage and never fetches");
    ok(/const UI = \{/.test(src), "its open/filter state is a module constant");
  });

  await test('the live planner names only what moved, with the fill and the count the cell must show', () => {
    const a = derive({ 2: 50 }), b = derive({ 2: 55 });
    const up = A.cellUpdates(a, b, ctx());
    eq(up.length, 1, "one surah moved, so one cell is named");
    eq([up[0].n, up[0].mem, up[0].total, up[0].label], [2, 55, 286, "55/286"], "al-Baqara at 55 of 286");
    ok(up[0].fill === Math.round(55 / 286 * 100), `its fill comes from the count (${up[0].fill})`);
    ok(/in progress, 55 of 286 ayahs/.test(up[0].aria), "and its spoken label moves with it");
    eq(A.cellUpdates(a, a, ctx()), [], "nothing moved, nothing is rewritten");
    const down = A.cellUpdates(b, a, ctx());
    eq([down[0].mem, down[0].fill], [50, Math.round(50 / 286 * 100)], "a decrease comes back as a smaller fill, so an undo is visible");
    const whole = A.cellUpdates(derive({ 2: 50 }), derive({ 2: 286 }), ctx());
    eq([whole[0].state, whole[0].fill], ["full", 100], "a finished surah reads full with a full fill");
  });

  const r = summary(); console.log(`\n${r.pass} passed, ${r.fail} failed`); process.exit(r.fail ? 1 : 0);
})();
