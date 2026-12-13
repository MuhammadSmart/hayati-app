// The tafsir credit on the Explore card, in both languages.
//
// #70 replaced Tanzil's copy of al-Muyassar with QuranEnc's arabic_moyassar dataset, whose conditions ask for the
// publisher, QuranEnc.com and the version to be named wherever the text is shown. The Sources screen and the panel's
// tafsir tab must carry the pinned attribution from quran/tafsir-muyassar-quranenc.source.json, in the language on
// screen, and neither may still name tanzil.net as the tafsir's source.
//
// The expected strings are written out here rather than read from the app, so a swap of publisher, source or version
// fails this test instead of passing it. They are copied verbatim from that source file, which pins them.
//
// Split from credit-tafsir (Sources and the panel) so that no single suite can approach the per-suite cap CI enforces.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

const VERSION = '1.0.1';
const CREDIT = {
  ar: 'التفسير الميسر · مجمع الملك فهد لطباعة المصحف الشريف · عن QuranEnc.com · الإصدار ' + VERSION,
  en: 'Tafsir al-Muyassar · King Fahd Complex for the Printing of the Holy Quran · via QuranEnc.com · version ' + VERSION
};
/* the one thing the credit must never say again: the tafsir used to come from Tanzil */
const OLD_SOURCE = /tanzil/i;

(async () => {
  const browser = await launch(); const { server, url } = await serve();

  /* one page per language, shared by that language's tests: a page load of this app costs more than both checks together */
  const mk = async (lang) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: lang === 'en' ? 'en-GB' : 'ar-EG', serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.ctx = ctx; page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
    page.setDefaultTimeout(20000);
    await page.addInitScript(l => { try { localStorage.setItem('hayati-lang', l); localStorage.setItem('hayati-mmode', 'text'); } catch (e) {} }, lang);
    await page.goto(url + '#today'); await settle(page);
    return page;
  };

  for (const lang of ['ar', 'en']) {
    const page = await mk(lang);

    /* the Explore ayah card, once opened, shows the tafsir: the credit sits under that text. A first visit asks which
       topics to show, so the test picks Islamiat the way a reader does and saves, then opens the first ayah card. */
    await test('The Explore ayah card carries the pinned credit under the tafsir (' + lang + ')', async () => {
      page.errs.length = 0;
      await page.goto(url + '#explore'); await settle(page);
      await page.waitForTimeout(1500);
      const pick = await page.evaluate(() => {
        const b = [...document.querySelectorAll('[data-act="ex-pick"]')].find(x => /إسلاميات|\bIslam\b/.test(x.textContent));
        if (!b) return null;
        b.scrollIntoView({ block: 'center' });
        const r = b.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
      ok(pick, lang + ': the Explore topic picker did not offer Islamiat');
      await page.mouse.click(pick.x, pick.y);
      await page.waitForTimeout(600);
      const save = await page.$('[data-act="ex-pick-save"]');
      if (save) { const r = await save.boundingBox(); if (r) await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); }
      let at = null;
      /* Explore draws its ayahs only from the hand-picked list, so a given set may hold none: ask for a new set when it
         does not, rather than depend on the first set's luck. */
      for (let i = 0; i < 60 && !at; i++) {
        await page.waitForTimeout(500);
        if (i % 4 === 3) await page.evaluate(() => { if (!document.querySelector('.ex-card.t-ayah')) { const n = document.querySelector('[data-act="ex-next"]'); if (n) n.click(); } });
        at = await page.evaluate(() => {
          const card = document.querySelector('.ex-card.t-ayah');
          const b = card && card.querySelector('[data-act="ex-open"]');
          if (!b) return null;
          b.scrollIntoView({ block: 'center' });
          const r = b.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        });
      }
      ok(at, lang + ': the Explore feed showed no ayah card to open');
      await page.mouse.click(at.x, at.y);
      let credit = null;
      for (let i = 0; i < 40 && !credit; i++) {
        await page.waitForTimeout(500);
        credit = await page.evaluate(() => { const c = document.querySelector('.ex-card.t-ayah .fc-ref.small'); return c && c.textContent.trim() ? c.textContent.trim() : null; });
      }
      eq(credit, CREDIT[lang], lang + ': the Explore ayah card does not carry the pinned credit');
      ok(!OLD_SOURCE.test(credit || ''), lang + ': the Explore card still names tanzil: ' + credit);
      eq(page.errs, []);
    });

    await page.ctx.close();
  }

  const s = summary();
  await browser.close(); server.close();
  process.exit(s.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
