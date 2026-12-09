// The tafsir credit on every surface that shows the tafsir, in both languages.
//
// #70 replaced Tanzil's copy of al-Muyassar with QuranEnc's arabic_moyassar dataset, whose conditions ask for the
// publisher, QuranEnc.com and the version to be named wherever the text is shown. So the panel's tafsir tab, the Sources
// screen and the Explore card must all carry the pinned attribution from quran/tafsir-muyassar-quranenc.source.json, in
// the language on screen, and none of them may still name tanzil.net as the tafsir's source.
//
// The expected strings are written out here rather than read from the app, so a swap of publisher, source or version
// fails this test instead of passing it. They are copied verbatim from that source file, which pins them.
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

  const mk = async (lang) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: lang === 'en' ? 'en-GB' : 'ar-EG', serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.ctx = ctx; page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
    await page.addInitScript(l => { try { localStorage.setItem('hayati-lang', l); localStorage.setItem('hayati-mmode', 'text'); } catch (e) {} }, lang);
    await page.goto(url + '#today'); await settle(page);
    console.error('[' + lang + '] page ready');
    return page;
  };

  for (const lang of ['ar', 'en']) {
    /* 1. the Sources screen: the tafsir card names the publisher, QuranEnc.com and the version, and links quranenc.com */
    await test('Sources names QuranEnc, the publisher and the version, and does not call Tanzil the tafsir source (' + lang + ')', async () => {
      console.error('[' + lang + '] sources: open');
      const page = await mk(lang);
      await page.evaluate(() => { location.hash = '#sources'; }); await settle(page);
      console.error('[' + lang + '] sources: read');
      const cards = await page.evaluate(() => [...document.querySelectorAll('section.card')].map(s => s.innerText));
      const card = cards.find(t => /QuranEnc\.com/.test(t));
      ok(card, lang + ': no Sources card mentions QuranEnc.com; cards were: ' + JSON.stringify(cards).slice(0, 400));
      if (card) {
        ok(card.includes(VERSION), lang + ': the tafsir card does not give version ' + VERSION);
        ok(card.includes('QuranEnc.com'), lang + ': the tafsir card does not name QuranEnc.com');
        ok(lang === 'en' ? /King Fahd Complex/.test(card) : /مجمع الملك فهد/.test(card), lang + ': the tafsir card does not name the publisher');
        ok(!/tanzil/i.test(card), lang + ': the tafsir card still names tanzil: ' + card.slice(0, 200));
        const hrefs = await page.evaluate(() => [...document.querySelectorAll('section.card a')].map(a => a.getAttribute('href')));
        ok(hrefs.some(h => /quranenc\.com/.test(h || '')), lang + ': no link to quranenc.com on the Sources screen');
      }
      eq(page.errs, []); await page.ctx.close();
    });

    /* 2. the panel's tafsir tab: the source line under the text is the pinned credit, exactly, in this language.
       Reached the way a reader reaches it: search, open the result, open the tafsir. */
    await test('The panel tafsir tab carries the pinned credit exactly, in this language (' + lang + ')', async () => {
      console.error('[' + lang + '] panel: open');
      const page = await mk(lang);
      await page.goto(url + '#mushaf'); await settle(page);
      console.error('[' + lang + '] panel: search');
      await page.fill('#q-search', lang === 'en' ? 'الخمر' : 'الخمر');
      await page.press('#q-search', 'Enter');
      await page.waitForSelector('.qres[data-act="q-go"]', { timeout: 20000 });
      await page.click('.qres[data-act="q-go"]'); await settle(page);
      console.error('[' + lang + '] panel: result opened');
      const at = await page.evaluate(() => { const el = document.querySelector('[data-act="aya-open"]'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; });
      ok(at && at.w > 0, lang + ': the reader offered no tafsir button for the ayah it opened');
      if (at) { await page.mouse.click(at.x, at.y); }
      const open = !!at;
      ok(open, lang + ': the reader offered no tafsir button for the ayah it opened');
      console.error('[' + lang + '] panel: waiting for credit');
      await page.waitForSelector('#sheet-bg .asheet', { timeout: 20000 }).catch(() => {});
      let src = null;
      for (let i = 0; i < 40 && !src; i++) { await page.waitForTimeout(500); src = await page.evaluate(() => { const el = document.querySelector('#sheet-bg .asheet-src'); return el && el.textContent.trim() ? el.textContent.trim() : null; }); }
      if (!src) { const body = await page.evaluate(() => { const el = document.querySelector('#sheet-bg'); return el ? el.innerText.slice(0, 400) : '(no sheet)'; }); console.error('[' + lang + '] panel body was: ' + JSON.stringify(body)); }
      eq(src, CREDIT[lang], lang + ': the tafsir tab credit is not the pinned one');
      ok(!OLD_SOURCE.test(src || ''), lang + ': the tafsir tab still names tanzil: ' + src);
      eq(page.errs, []); await page.ctx.close();
    });

    /* 3. the Explore ayah card, once opened, shows the tafsir: the credit sits under that text. A first visit asks which
       topics to show, so the test picks Islamiat the way a reader does and saves, then opens the first ayah card. */
    await test('The Explore ayah card carries the pinned credit under the tafsir (' + lang + ')', async () => {
      const page = await mk(lang);
      await page.goto(url + '#explore'); await settle(page);
      await page.waitForTimeout(2000);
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
      for (let i = 0; i < 20 && !at; i++) {
        await page.waitForTimeout(500);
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
      eq(page.errs, []); await page.ctx.close();
    });
  }

  summary();
})().catch(e => { console.error(e); process.exit(1); });
