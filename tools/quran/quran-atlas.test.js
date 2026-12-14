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
    const none = A.summary(derive({ 2: 50 }, { bounds: undefined }), ctx());
    ok(/Fully memorised pages/.test(none) && /unavailable/.test(none), "pages read unavailable, not 0");
  });

  await test('the continue card names the surah, the juz, the counts and the next ayah, and never claims a next ayah for a finished surah', () => {
    const h = A.hero(derive({ 2: 50 }, { hifzCurrent: 2 }), ctx());
    ok(/Surah 2/.test(h) && /Juz 1/.test(h), "names the surah and its juz");
    ok(/50 of 286 ayahs/.test(h) && /Next: ayah 51/.test(h), "counts and the next ayah");
    ok(/data-act="surah-open" data-n="2"/.test(h) && /atlas-mushaf/.test(h), "both actions present");
    const done = A.hero(derive({ 112: 4, 114: 6 }), ctx());
    ok(!/Next: ayah/.test(done), "finished surahs have no next ayah to offer");
    ok(/Every surah you started is finished/.test(done), "it says so instead");
    ok(/data-act="atlas-filter"/.test(done) && !/surah-open/.test(done), "and offers the map, not a next ayah");
    /* review finding: a fully memorised Quran was asked to "pick the next one from the map" */
    const whole = A.hero(derive(full), ctx());
    ok(/All 114 surahs are recorded as memorised/.test(whole), "a whole Quran is named as such");
    ok(!/Pick the next one|pick a surah|data-act="atlas-filter"/i.test(whole), "and is never asked for a new surah");
    ok(/data-act="atlas-revision"/.test(whole), "it offers revision instead");
    /* review finding: the resume button opened ayah 1 */
    ok(/data-act="atlas-mushaf" data-n="2" data-a="51"/.test(h), "opening the Mushaf resumes at the next ayah, 51, not ayah 1");
    const empty = A.hero(derive({}), ctx());
    ok(/Nothing recorded yet/.test(empty), "an empty record gets its own card, not a zeroed one");
  });

  await test('today revision lists the assigned units and keeps the daily mark separate from per-surah state', () => {
    const r = A.revision(derive({ 2: 50 }), ctx({ today: { units: [{ n: 2 }, { n: 112 }] }, revisionDoneToday: true, revKey: "2026-12-14" }));
    ok(/data-act="hifz-rev" data-k="2026-12-14" aria-pressed="true"/.test(r), "the view carries today's record button, pressed once recorded");
    ok(/S2/.test(r) && /S112/.test(r), "both units are listed");
    ok(/recorded today/.test(r), "the daily mark is shown");
    ok(/Completion is daily/.test(r), "and the note says the mark is daily, not per surah");
    const notYet = A.revision(derive({ 2: 50 }), ctx({ today: { units: [{ n: 2 }] }, revisionDoneToday: false }));
    ok(/not recorded yet/.test(notYet) && !/recorded today/.test(notYet), "an unrecorded day says so");
    ok(/No revision is scheduled today/.test(A.revision(derive({ 2: 50 }), ctx({ today: null }))), "no plan, no invented units");
  });

  await test('the map opens the current juz below a ledger of all 30 ajza, and shows surah names at rest', () => {
    A.reset();
    const m = derive({ 2: 50 }, { hifzCurrent: 2 });
    const html = A.atlas(m, ctx());
    eq((html.match(/class="atlas-led-row/g) || []).length, 30, "the ledger has one row per juz");
    const pressed = [...html.matchAll(/data-act="atlas-juz" data-j="(\d+)" aria-pressed="true"/g)].map(x => +x[1]);
    eq(pressed, [1], "juz 1, the current one, is the picked row");
    eq((html.match(/class="atlas-juz is-open"/g) || []).length, 1, "and the one juz shown below the ledger");
    ok(/<h3 class="atlas-juz-name" tabindex="-1">Juz 1<\/h3>/.test(html), "titled with its juz");
    ok(/Surah 1/.test(html) && /Surah 2/.test(html), "the surah names are in the markup, not behind a tap");
    ok(/0\/7/.test(html), "cells carry memorised over total");
    ok(/50\/141 <span class="atlas-cell-part">in juz 1</.test(html), "al-Baqara in juz 1 shows that juz's segment and says so, never 50/286 beside a juz count");
    ok(!/%/.test(html.replace(/style="[^"]*"/g, "")), "no percentage is shown in the map");
    ok(/aria-label="Surah 2, juz 1: 50 of 141 ayahs in this juz; whole surah Surah 2: in progress, 50 of 286 ayahs/.test(html), "each cell carries its state in words, the juz part and the whole surah, for a screen reader");
    ok(/class="atlas-step" data-act="atlas-juz" data-j="0" data-d="-1" disabled/.test(html) && /class="atlas-step" data-act="atlas-juz" data-j="2" data-d="1" aria-label="Next juz: juz 2"/.test(html), "juz 1 has no previous step and a next step named for juz 2");
  });

  await test('a filter reveals matches across every juz, and an empty result says so', () => {
    A.reset(); A.setFilter("memorised");
    const m = derive({ 2: 50, 112: 4 });
    const html = A.atlas(m, ctx());
    ok(/data-n="112"/.test(html), "the memorised surah in a distant juz is revealed");
    eq([...html.matchAll(/class="atlas-juz-head" data-j="(\d+)"/g)].map(x => +x[1]), [30], "only the juz that holds a match is listed, under its own title");
    ok(!/class="atlas-step"/.test(html), "while filtering there are no step buttons, because no single juz is picked");
    A.reset(); A.setFilter("revision");
    const none = A.atlas(m, ctx());
    ok(/No surahs match this filter/.test(none), "nothing scheduled today: the empty state, not a blank box");
    A.reset();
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

  await test('a juz counts its own segment, not the whole surah: al-Baqara at 50 of 286 leaves juz 2 and 3 with nothing', () => {
    A.reset();
    const early = A.atlas(derive({ 2: 50 }, { hifzCurrent: 2 }), ctx());
    ok(/data-j="2" aria-pressed="false" aria-label="Juz 2: nothing memorised here yet · 111 ayahs"/.test(early), "the ledger says juz 2 holds nothing yet");
    /* al-Baqara's juz 2 segment is ayahs 142-252; at 200 memorised, 59 of those 111 fall inside it */
    const later = A.atlas(derive({ 2: 200 }, { hifzCurrent: 2 }), ctx());
    ok(/aria-label="Juz 2: 0 complete · 1 in progress · 59\/111 ayahs"/.test(later), "juz 2's numbers are that segment's, 59 of 111, not the surah's 200 of 286");
    ok(/<span class="atlas-juz-sum">0 complete · 1 in progress · 59\/111 ayahs<\/span>/.test(later), "and the open juz (2, where al-Baqara continues) shows the same line");
    ok(!/200\/286 ayahs/.test(later), "no juz reports the whole surah's count as its own");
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

  await test('review: the open surah has one details panel, even when it crosses several listed ajza', () => {
    A.reset();
    const html = A.atlas(derive({ 2: 270 }, { hifzCurrent: 2 }), ctx({ openSurah: 2, query: "Surah 2" }));
    eq((html.match(/class="atlas-detail"/g) || []).length, 1, "one panel, under the first cell");
    eq((html.match(/data-act="surah-open" data-n="2" data-j="\d"/g) || []).length, 3, "while the search lists the surah's cell in juz 1, 2 and 3");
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

  await test('picking a juz shows that juz, clears a filter that would hide it, and ignores a juz that does not exist', () => {
    A.reset();
    eq(A.UI.openJuz, null, "the default is the current juz, not a stored one");
    A.setFilter("memorised");
    eq(A.showJuz(5), 5, "picking juz 5 shows it");
    eq(A.UI.filter, "all", "and drops the filter, so the picked juz is not emptied by it");
    eq([A.showJuz(0), A.showJuz(31), A.showJuz(2.5)], [5, 5, 5], "juz 0, 31 or a fraction changes nothing");
    const html = A.atlas(derive({ 2: 50 }, { hifzCurrent: 2 }), ctx());
    ok(/data-act="atlas-juz" data-j="5" aria-pressed="true"/.test(html) && /<h3 class="atlas-juz-name" tabindex="-1">Juz 5<\/h3>/.test(html), "the ledger and the open juz both say 5");
    ok(/data-act="atlas-juz" data-j="1" aria-pressed="false"/.test(html) && /class="atlas-led-row is-cur"/.test(html), "juz 1 stays marked as the current one");
    A.reset();
    eq(A.UI.openJuz, null, "reset returns to the default");
  });
  await test('the ledger: one mark per page, full for a page memorised whole, part for one begun', () => {
    A.reset();
    const html = A.ledger(derive({ 2: 10 }), ctx());
    eq((html.match(/class="atlas-led-p /g) || []).length, 604, "604 page marks");
    ok(/class="atlas-led-p pf-none" data-p="1"><b style="height:0%">/.test(html), "al-Fatihah's page is empty");
    ok(/class="atlas-led-p pf-full" data-p="2"><b style="height:100%">/.test(html), "page 2 (al-Baqarah 1 to 5) is memorised whole");
    ok(/class="atlas-led-p pf-part" data-p="3"><b style="height:45%">/.test(html), "page 3 (5 of its 11 ayahs) is begun");
    ok(/class="atlas-led-p pf-none" data-p="4">/.test(html), "and page 4 is not");
    eq(A.ledger(derive({ 2: 10 }, { bounds: null }), ctx()), "", "without boundaries there is no ledger rather than a blank one");
  });
  await test('three views: memorisation by default, reading shows the khatma page, revision shows today', () => {
    A.reset();
    const m = derive({ 2: 50 }, { hifzCurrent: 2 }), c = ctx({ reading: { page: 50, juz: 3 }, today: { units: [{ n: 2 }] } });
    const hifz = A.render(m, c);
    ok(/data-view="hifz"/.test(hifz) && /data-act="atlas-view" data-v="hifz" aria-pressed="true"/.test(hifz), "the memorisation view is the default and says so");
    ok(/class="atlas-summary"/.test(hifz) && /class="atlas-hero"/.test(hifz) && /class="atlas-ledger"/.test(hifz) && /id="hifz-search"/.test(hifz), "it holds the counts, the continue card, the ledger and the search");
    ok(!/class="atlas-rev"/.test(hifz), "and not the revision, which has its own view");
    eq(A.setView("read"), "read", "the reading view");
    const read = A.render(m, c);
    ok(/Page 50 of 604/.test(read) && /data-act="open-mushaf"/.test(read), "names the khatma page and continues reading with the existing action");
    ok(/class="atlas-led-p pf-none is-here" data-p="50"/.test(read) && /class="atlas-led-row is-here" data-act="atlas-page" data-p="42"/.test(read), "marks page 50 and its juz, whose row opens the Mushaf at the juz's first page");
    ok(/Juz 3, pages 42 to 62, where your reading is: open it in the Mushaf/.test(read), "and says so in words");
    ok(!/class="atlas-summary"/.test(read) && !/data-act="atlas-juz"/.test(read), "the memorisation parts stay in their own view");
    eq(A.setView("rev"), "rev", "the revision view");
    const rev = A.render(m, c);
    ok(/class="atlas-rev"/.test(rev) && /S2/.test(rev), "lists today's scheduled units");
    eq(A.setView("nonsense"), "rev", "an unknown view is ignored");
    A.reset();
    eq(A.UI.view, "hifz", "reset returns to memorisation");
  });
  await test('the view is part of the shape, so a live patch never writes into another view', () => {
    A.reset();
    const m = derive({ 2: 50 }, { hifzCurrent: 2 }), c = ctx();
    const a = A.shapeOf(m, c); A.setView("read"); const b = A.shapeOf(m, c); A.setView("hifz");
    ok(a !== b, "another view is another shape");
    eq(A.patch({ dataset: { view: "read", state: m.dataState } }, m, c), false, "and the patch stands down outside the memorisation view");
    const moved = derive({ 2: 160 }, { hifzCurrent: 2 });
    ok(A.shapeOf(m, c) !== A.shapeOf(moved, c), "the current juz moving (1 to 2) changes the shape too, so the open juz is redrawn whole");
    eq(A.pin(m), 1, "a change pins the juz on screen first");
    eq(A.shapeOf(m, c), A.shapeOf(moved, c), "so once pinned, the current juz moving keeps the same juz on screen and the patch can run");
    eq(A.pin(moved), 1, "and a second pin keeps the first");
    A.reset();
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
