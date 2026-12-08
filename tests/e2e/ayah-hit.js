// The ayah highlight and the tap must land on the words of that ayah and nothing else.
// Page 233 is where the owner saw it land on the next ayah; the same walk runs over a sample of pages
// across the mushaf, because any page with two ayat on one line could have the same cut.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const fs = require('fs'), path = require('path');
const LINES = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../quran/lines.json'), 'utf8'));
const GRID = LINES.grid;

/* pages with several shared lines, one from each juz we sample */
function samplePages() {
  const out = [233];
  for (const juzPage of [1, 22, 102, 187, 293, 382, 467, 582]) {
    for (let p = juzPage; p < juzPage + 20 && p <= 604; p++) {
      const shared = (LINES.pages[p - 1] || []).filter(r => r.length > 1).length;
      if (shared >= 4 && !out.includes(p)) { out.push(p); break; }
    }
  }
  return out;
}

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', colorScheme: 'light', serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx;
    await page.goto(url + '#mushaf'); await settle(page);
    await page.waitForFunction(() => { const f = document.querySelector('.mp-frame'); return f && /\b(ok|err)\b/.test(f.className); }, { timeout: 20000 }).catch(() => {});
    return page;
  };
  const goPage = async (page, pg) => {
    await page.evaluate(p => { const r = document.querySelector('.mrange'); r.value = String(p); r.dispatchEvent(new Event('change', { bubbles: true })); }, pg);
    await settle(page);
    await page.waitForFunction(p => { const i = document.querySelector('#mpaper .mp img[data-pg="' + p + '"]'); return i && i.complete && i.naturalWidth; }, pg, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(250);
  };
  /* ink columns of every line of the leaf, read once per page from the page image itself.
     The image is decoded before drawing: after a panel opens the reader can swap in a fresh <img>, and a canvas of a
     not-yet-loaded image is 0 wide (that is how this failed in CI). */
  const inkAll = (page, pg) => page.evaluate(async ([pg, G]) => {
    const img = document.querySelector('#mpaper .mp img[data-pg="' + pg + '"]');
    for (let i = 0; i < 100 && (!img.complete || !img.naturalWidth); i++) await new Promise(r => setTimeout(r, 100));
    if (!img.naturalWidth) throw new Error('leaf ' + pg + ' never loaded');
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const out = [];
    for (let ln = 1; ln <= G.lines; ln++) {
      const y0 = Math.max(0, Math.round(G.y0 + (ln - 1) * G.pitch - G.pitch * 0.44));
      const y1 = Math.min(c.height, Math.round(G.y0 + (ln - 1) * G.pitch + G.pitch * 0.44));
      const d = g.getImageData(0, y0, c.width, y1 - y0).data, cols = new Array(c.width).fill(0);
      for (let y = 0; y < y1 - y0; y += 2) for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i + 3] > 0 && (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) < 140) cols[x] = 1;
      }
      out.push(cols);
    }
    return out;
  }, [pg, GRID]);
  /* what the reader painted for one ayah, in leaf pixels */
  const painted = (page, s, a) => page.evaluate(async ([s, a]) => {
    const read = () => {
      const img = document.querySelector('#mpaper .mp img[data-pg]');
      const r = img.getBoundingClientRect(), W = img.naturalWidth;
      return [...document.querySelectorAll('#mpaper .mhit i')].map(el => {
        const b = el.getBoundingClientRect();
        return { right: Math.round(W * (r.right - b.right) / r.width), left: Math.round(W * (r.right - b.left) / r.width) };
      });
    };
    openAyaSheet(s, a, 'tafsir');
    for (let i = 0; i < 3; i++) {
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const boxes = read();
      if (boxes.length && boxes.every(b => b.left - b.right > 2)) return boxes;
    }
    return read();
  }, [s, a]);

  const walk = async (page, pg, say) => {
    const lines = LINES.pages[pg - 1] || [];
    const inkLines = await inkAll(page, pg);
    const ayat = [];
    lines.forEach((runs, i) => { for (const r of runs) if (!ayat.find(x => x[0] === r[0] && x[1] === r[1])) ayat.push([r[0], r[1]]); });
    ok(ayat.length > 0, `${say} page ${pg} carries ayat`);
    for (const [s, a] of ayat) {
      const rects = await painted(page, s, a);
      const mine = [];
      /* only a verified run is painted: a line the scan does not fix gets no highlight, so it owns no box */
      lines.forEach((runs, i) => { for (const r of runs) if (r[0] === s && r[1] === a && r[4] === 1) mine.push({ line: i + 1, right: Math.round(1024 * r[2] / 100), left: Math.round(1024 * (r[2] + r[3]) / 100) }); });
      eq(rects.length, mine.length, `${say} ${s}:${a} paints one box per line it owns`);
      for (const m of mine) {
        const hit = rects.find(x => Math.abs(x.right - m.right) <= 3 && Math.abs(x.left - m.left) <= 3);
        ok(hit, `${say} ${s}:${a} line ${m.line} box is ${m.right}..${m.left}px, painted ${JSON.stringify(rects)}`);
        const runs = lines[m.line - 1], idx = runs.findIndex(r => r[0] === s && r[1] === a);
        if (idx >= 0 && idx < runs.length - 1) {
          /* the cut to the next ayah must sit in the whitespace between the two words, not inside a word */
          const cut = 1024 - m.left;                 /* boxes carry their offset from the right edge */
          const cols = inkLines[m.line - 1];
          let lo = cut, hi = cut;
          while (lo > 0 && !cols[lo - 1]) lo--;
          while (hi < cols.length - 1 && !cols[hi + 1]) hi++;
          const gapW = cols[cut] ? 0 : hi - lo + 1;
          ok(gapW >= 2, `${say} ${s}:${a} line ${m.line} ends at x=${cut}px, inside a ${gapW}px gap between words`);
          /* and the next ayah's box starts where this one ends, never inside it */
          const nx = runs[idx + 1], nr = Math.round(1024 * nx[2] / 100);
          ok(m.left >= nr - 1, `${say} ${s}:${a} ends before ${nx[0]}:${nx[1]} starts (${m.left} vs ${nr})`);
        }
      }
    }
  };

  await test('On page 233 every ayah highlights its own words, and the cut sits in the gap before the next ayah', async () => {
    const page = await mk(); await goPage(page, 233);
    await walk(page, 233, 'page 233');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The same walk over pages across the mushaf, wherever two ayat share a line', async () => {
    const page = await mk();
    for (const pg of samplePages()) { await goPage(page, pg); await walk(page, pg, 'sample'); }
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The panel preview shows the ayah the highlight marks', async () => {
    const page = await mk(); await goPage(page, 233);
    const r = await page.evaluate(async () => {
      openAyaSheet(11, 105, 'tafsir');
      for (let i = 0; i < 60 && !panelAya(11, 105); i++) await new Promise(r => setTimeout(r, 100));
      const t = document.querySelector('.asheet-title').textContent;
      const box = document.querySelector('.asheet-aya').textContent.trim().replace(/\s+/g, ' ');
      const want = String(panelAya(11, 105)).trim().replace(/\s+/g, ' ');
      return { t, box, want, same: !!box && !!want && (want === box || want.startsWith(box) || box.startsWith(want)) };
    });
    ok(r.t.includes('105') || r.t.includes('١٠٥'), 'the panel names 11:105: ' + r.t);
    eq(r.same, true, 'the panel quotes 11:105 itself: ' + JSON.stringify(r).slice(0, 220));
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A tap inside a highlighted box lands on that ayah, and one just past it lands on the next', async () => {
    const page = await mk(); await goPage(page, 233);
    const r = await page.evaluate(() => {
      const img = document.querySelector('#mpaper .mp img[data-pg="233"]'), b = img.getBoundingClientRect();
      const runs = PANEL.lines.pages[232][9];           /* line 10: 11:104 then 11:105 */
      const x = pct => b.left + b.width * (1 - pct / 100);
      const at = pct => { const h = ayaAtPoint(x(pct), b.top + b.height * ((67 + 9 * 107) / 1656)); return h ? h.s + ':' + h.a : null; };
      return { inside104: at(20), inside105: at(80), nearCut104: at(52), nearCut105: at(56) };
    });
    eq(r.inside104, '11:104', 'a tap in the middle of 104');
    eq(r.inside105, '11:105', 'a tap in the middle of 105');
    eq(r.nearCut104, '11:104', 'just right of the cut is still 104');
    eq(r.nearCut105, '11:105', 'just left of the cut is 105');
    eq(page.errs, []); await page.ctx.close();
  });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
