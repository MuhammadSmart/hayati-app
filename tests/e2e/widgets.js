// Interactive knowledge widgets (js/widgets.js, css/widgets.css) with every interactive item: published (content/packages/interactive.json) and waiting for review (content/review/interactive.json). Synthetic data only.
// js/widgets.js loads on demand (3.2); the tests inject it when it is not there yet and render every draft item into a test view.
const path = require('path'), fs = require('fs');
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const ROOT = path.resolve(__dirname, '../..');
const ITEMS = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/packages/interactive.json'), 'utf8')).items.concat(JSON.parse(fs.readFileSync(path.join(ROOT, 'content/review/interactive.json'), 'utf8')));
const byKind = k => ITEMS.filter(it => it.widget.kind === k);

/* reference implementations, written independently of js/widgets.js */
function refBubble(arr){ const a = arr.slice(), n = a.length; let c = 0, s = 0;
  for (let i = 0; i < n - 1; i++){ let sw = false; for (let j = 0; j < n - 1 - i; j++){ c++; if (a[j] > a[j + 1]){ const t = a[j]; a[j] = a[j + 1]; a[j + 1] = t; s++; sw = true; } } if (!sw) break; }
  return { c, s, a }; }
function refInsertion(arr){ const a = arr.slice(); let c = 0, s = 0; // shifting form: one shift = one adjacent swap of the key
  for (let i = 1; i < a.length; i++){ const key = a[i]; let j = i - 1; while (j >= 0){ c++; if (a[j] > key){ a[j + 1] = a[j]; s++; j--; } else break; } a[j + 1] = key; }
  return { c, s, a }; }
const inversions = a => { let n = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) n++; return n; };
const signed8 = v => v & 0x80 ? v - 256 : v, hex8 = v => '0x' + v.toString(16).toUpperCase().padStart(2, '0');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const T = '2026-12-05T13:10:00Z';
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: opts.w || 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: opts.dark ? 'dark' : 'light', reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
    await ctx.clock.setFixedTime(new Date(T));
    const d = populated('2026-12-05'); if (opts.lang) d.settings.lang = opts.lang; await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    if (opts.lang) await ctx.addInitScript(l => localStorage.setItem('hayati-lang', l), opts.lang);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); }); p.ctx = ctx;
    await p.goto(url + '#today'); await settle(p, 1200);
    if (!(await p.evaluate(() => typeof widgetCard === 'function'))){ await p.addStyleTag({ url: url + 'css/widgets.css' }); await p.addScriptTag({ url: url + 'js/widgets.js' }); }
    await p.evaluate(items => { VIEWS.wtest = () => `<section class="ex-set">${items.map(it => `<article class="ex-card" id="ex-${it.id}">${widgetCard(it)}</article>`).join('')}</section>`; state.view = 'wtest'; render(); }, ITEMS);
    return p;
  };
  const W = id => `#w-${id}`;
  const curLine = (p, id) => p.evaluate(s => { const l = [...document.querySelectorAll(s + ' .wg-ln')]; return l.findIndex(x => x.classList.contains('cur')) + 1; }, W(id));
  const noteText = (p, id) => p.locator(`${W(id)} .wg-note`).innerText();
  const norm = s => String(s).replace(new RegExp('[' + String.fromCharCode(0x200e, 0x200f) + '`]', 'g'), '').replace(/\s+/g, ' ').trim(); // ignore bidi marks and `code` marks

  await test('API: six kinds, every draft item renders its widget, unknown kinds and hostile text are safe, rendering is pure', async () => {
    const p = await mk();
    eq(await p.evaluate(() => WIDGET_KINDS), ['pointer', 'stack', 'sort', 'binary', 'irab', 'timeline']);
    ok(ITEMS.length >= 12 && ITEMS.length <= 16, 'items: ' + ITEMS.length);
    eq(await p.locator('.wg').count(), ITEMS.length); eq(await p.locator('.wg-unknown').count(), 0, 'no fallback for real items');
    for (const it of ITEMS) eq(await p.locator(`${W(it.id)}`).getAttribute('data-kind'), it.widget.kind, it.id);
    const pure = await p.evaluate(it => { delete state.w; const a = widgetCard(it), b = widgetCard(it); return a === b && typeof state.w === 'undefined'; }, ITEMS[0]);
    ok(pure, 'widgetCard is pure: same output, no state written');
    const safe = await p.evaluate(() => ({
      bad: widgetCard({ id: 'x-bad', title: '<img src=x onerror=alert(1)>', language: 'ar', widget: { kind: 'nope' } }),
      none: widgetCard({ id: 'x-none', title: 'No widget' }),
      xss: widgetCard({ id: 'x-xss', title: 't', widget: { kind: 'pointer', code: ['<script>x</script>'], steps: [{ line: 1, vars: [{ name: '<b>', type: 'int', addr: '0x1', value: '"><svg onload=1>' }], note: { ar: '<i>n</i>', en: '<i>n</i>' } }] } }),
      empty: ['pointer', 'stack', 'sort', 'binary', 'irab', 'timeline'].map(k => widgetCard({ id: 'x-' + k, title: 'e', widget: { kind: k } })) }));
    ok(/wg-unknown/.test(safe.bad) && !/<img/.test(safe.bad), 'unknown kind: safe fallback, title escaped');
    ok(/wg-unknown/.test(safe.none), 'no widget: fallback');
    ok(!/<script>|<b>|<svg onload|<i>n/.test(safe.xss), 'code, names, values and notes are escaped');
    ok(safe.empty.every(h => /class="wg wg-/.test(h)), 'empty data renders without throwing');
    eq(p.errs, []); await p.ctx.close(); });

  for (const lang of ['ar', 'en']){
    await test(`pointer (${lang}): Next and Back move the highlighted line, the boxes, the arrows and the explanation`, async () => {
      const p = await mk({ lang });
      for (const it of byKind('pointer')){
        const st = it.widget.steps; eq(+(await p.locator(W(it.id)).getAttribute('data-n')), st.length, it.id + ' step count');
        for (let k = 0; k < st.length; k++){
          eq(await curLine(p, it.id), st[k].line, `${it.id} step ${k + 1} line`);
          eq(norm(await noteText(p, it.id)), norm(st[k].note[lang]), `${it.id} step ${k + 1} note`);
          const svg = await p.evaluate(s => { const e = document.querySelector(s + ' .wg-svg'); return { arrows: e.querySelectorAll('.wg-arr').length, vals: [...e.querySelectorAll('.wg-val')].map(t => t.textContent), names: [...e.querySelectorAll('.wg-nm')].map(t => t.textContent), addr: [...e.querySelectorAll('.wg-ad')].map(t => t.textContent) }; }, W(it.id));
          eq(svg.arrows, st[k].vars.filter(v => v.pointsTo).length, `${it.id} step ${k + 1} arrows`);
          eq(svg.names, st[k].vars.map(v => v.name)); eq(svg.vals, st[k].vars.map(v => v.value)); eq(svg.addr, st[k].vars.map(v => v.addr));
          const next = p.locator(`${W(it.id)} [data-act=w-next]`);
          if (k < st.length - 1) await next.click(); else eq(await next.getAttribute('aria-disabled'), 'true', 'Next is off on the last step');
        }
        await p.click(`${W(it.id)} [data-act=w-prev]`); eq(await curLine(p, it.id), st[st.length - 2].line, 'Back goes one step back');
        await p.click(`${W(it.id)} [data-act=w-first]`); eq(await curLine(p, it.id), st[0].line, 'Restart');
        eq(await p.locator(`${W(it.id)} [data-act=w-prev]`).getAttribute('aria-disabled'), 'true', 'Back is off on the first step');
        ok(/illustrative|للتوضيح/.test(await p.locator(`${W(it.id)} .wg-foot`).innerText()), 'addresses are marked as illustrative');
      }
      eq(p.errs, []); await p.ctx.close(); });

    await test(`stack (${lang}): each step shows the right frames, the top frame, return values and the line`, async () => {
      const p = await mk({ lang });
      for (const it of byKind('stack')){
        const st = it.widget.steps;
        for (let k = 0; k < st.length; k++){
          const fr = st[k].frames; eq(await curLine(p, it.id), st[k].line, `${it.id} step ${k + 1} line`);
          const got = await p.evaluate(s => [...document.querySelectorAll(s + ' .wg-frame')].map(f => ({ fn: f.querySelector('.wg-fh b').textContent, top: f.classList.contains('top'), ret: (f.querySelector('.chip.gold') || {}).textContent || null })), W(it.id));
          eq(got.map(f => f.fn), fr.map(f => f.fn).reverse(), `${it.id} step ${k + 1} frames, top first`);
          eq(got.map(f => f.top), fr.map((f, i) => i === fr.length - 1).reverse());
          eq(got.map(f => f.ret), fr.map(f => f.ret != null ? 'return ' + f.ret : null).reverse(), 'return values');
          eq(norm(await noteText(p, it.id)), norm(st[k].note[lang]));
          if (k < st.length - 1) await p.click(`${W(it.id)} [data-act=w-next]`);
        }
      }
      eq(p.errs, []); await p.ctx.close(); });

    await test(`sort (${lang}): comparisons and swaps at the end match a reference implementation for both algorithms, and the array ends sorted`, async () => {
      const p = await mk({ lang });
      for (const it of byKind('sort')){
        const arr = it.widget.array;
        for (const algo of ['bubble', 'insertion']){
          await p.click(`${W(it.id)} [data-act=w-algo][data-d=${algo}]`);
          eq(await p.locator(`${W(it.id)} [data-act=w-algo][data-d=${algo}]`).getAttribute('aria-pressed'), 'true');
          eq(await p.locator(`${W(it.id)} .wg-counts`).getAttribute('data-cmp'), '0', 'counts start at zero');
          const n = +(await p.locator(W(it.id)).getAttribute('data-n'));
          let prevC = 0;
          for (let k = 1; k < n; k++){ await p.click(`${W(it.id)} [data-act=w-next]`); const c = +(await p.locator(`${W(it.id)} .wg-counts`).getAttribute('data-cmp')); ok(c === prevC || c === prevC + 1, 'one comparison per step'); prevC = c; }
          eq(await p.locator(`${W(it.id)} [data-act=w-next]`).getAttribute('aria-disabled'), 'true', 'stops at the end');
          const ref = algo === 'bubble' ? refBubble(arr) : refInsertion(arr);
          const got = await p.evaluate(s => ({ c: +document.querySelector(s + ' .wg-counts').dataset.cmp, s: +document.querySelector(s + ' .wg-counts').dataset.swp, a: [...document.querySelectorAll(s + ' .wg-bar span')].map(x => +x.textContent) }), W(it.id));
          eq(got, { c: ref.c, s: ref.s, a: ref.a }, `${it.id} ${algo}`);
          eq(got.s, inversions(arr), 'swaps = inversions');
          eq(n, ref.c + 2, 'one step per comparison plus start and end');
          ok(norm(await noteText(p, it.id)).includes(String(ref.c)), 'the closing note gives the count');
        }
      }
      // the numbers quoted in the item bodies
      eq([refBubble([5, 1, 4, 2, 8]), refInsertion([5, 1, 4, 2, 8])].map(r => [r.c, r.s]), [[9, 4], [7, 4]]);
      eq([refBubble([1, 2, 3, 5, 4, 6, 7]), refInsertion([1, 2, 3, 5, 4, 6, 7])].map(r => [r.c, r.s]), [[11, 1], [7, 1]]);
      eq(p.errs, []); await p.ctx.close(); });

    await test(`binary (${lang}): bit toggles, flip and +1 give the right unsigned, hex and two's-complement values`, async () => {
      const p = await mk({ lang });
      const read = id => p.evaluate(s => { const r = document.querySelector(s + ' .wg-read'); return { u: +r.dataset.u, h: r.dataset.h, s: +r.dataset.s, shown: [...r.querySelectorAll('.wg-kv b')].map(b => b.textContent) }; }, W(id));
      const want = v => ({ u: v, h: hex8(v), s: signed8(v), shown: [String(v), hex8(v), String(signed8(v)).replace('-', '−')] });
      for (const it of byKind('binary')){
        eq(await read(it.id), want(it.widget.bits), it.id + ' initial');
        for (const v of [0x80, 0xFF, 0x7F, 0xFB, 0x2D, 0x01, 0xA5]){
          await p.click(`${W(it.id)} [data-act=w-bset]`); eq((await read(it.id)).u, 0, 'cleared');
          for (let k = 0; k < 8; k++) if (v >> k & 1) await p.click(`${W(it.id)} [data-act=w-bit][data-d="${k}"]`);
          eq(await read(it.id), want(v), `${it.id} pattern ${v.toString(2).padStart(8, '0')}`);
          eq(await p.evaluate(s => [...document.querySelectorAll(s + ' .wg-bit')].map(b => b.getAttribute('aria-pressed') === 'true' ? 1 : 0).join(''), W(it.id)), v.toString(2).padStart(8, '0'), 'cells show the bits, top bit first');
        }
      }
      const id = byKind('binary')[0].id;
      await p.click(`${W(id)} [data-act=w-bset]`); for (const k of [0, 1, 3, 4, 5, 6, 7]) await p.click(`${W(id)} [data-act=w-bit][data-d="${k}"]`); eq((await read(id)).s, -5);
      await p.click(`${W(id)} [data-act=w-binv]`); eq(await read(id), want(4), 'flip −5 → 4');
      await p.click(`${W(id)} [data-act=w-binc]`); eq(await read(id), want(5), '+1 → 5: −(−5)');
      await p.click(`${W(id)} [data-act=w-bset]`); for (let k = 0; k < 7; k++) await p.click(`${W(id)} [data-act=w-bit][data-d="${k}"]`);
      eq((await read(id)).s, 127); await p.click(`${W(id)} [data-act=w-binc]`); eq(await read(id), want(128), '127 + 1 overflows to −128'); ok(norm(await noteText(p, id)).includes('128 − 256 = −128'), 'the note shows the subtraction');
      for (let k = 0; k < 127; k++) await p.evaluate(s => document.querySelector(s + ' [data-act=w-binc]').click(), W(id));
      eq(await read(id), want(255)); await p.click(`${W(id)} [data-act=w-binc]`); eq(await read(id), want(0), '255 + 1 wraps to 0');
      eq(p.errs, []); await p.ctx.close(); });

    await test(`irab (${lang}): tapping each word of each sentence shows its role and case`, async () => {
      const p = await mk({ lang });
      for (const it of byKind('irab')){
        const S = it.widget.sentences;
        for (let si = 0; si < S.length; si++){
          if (S.length > 1){ await p.click(`${W(it.id)} [data-act=w-sent][data-d="${si}"]`); eq(await p.locator(`${W(it.id)} [data-act=w-sent][data-d="${si}"]`).getAttribute('aria-pressed'), 'true'); }
          eq(await p.locator(`${W(it.id)} .wg-sent`).getAttribute('dir'), 'rtl', 'the sentence is right-to-left');
          eq(await p.evaluate(s => [...document.querySelectorAll(s + ' .wg-word')].map(b => b.textContent), W(it.id)), S[si].words.map(w => w.w));
          for (let wi = 0; wi < S[si].words.length; wi++){
            const w = S[si].words[wi]; await p.click(`${W(it.id)} [data-act=w-word][data-d="${wi}"]`);
            const txt = norm(await p.locator(`${W(it.id)} .wg-role`).innerText());
            ok(txt.includes(norm(w.w)) && txt.includes(norm(w.role.ar)), `${it.id} ${w.w}: ${txt}`);
            if (lang === 'en') ok(txt.includes(norm(w.role.en)), 'English gloss shown in English');
            eq(await p.locator(`${W(it.id)} [data-act=w-word][data-d="${wi}"]`).getAttribute('aria-pressed'), 'true');
            ok(await p.locator(`${W(it.id)} .wg-case.c-${w.c}`).count() === 1, 'case badge');
          }
        }
      }
      // every i'rab entry is internally consistent: the case word in the role matches the case badge
      const caseWord = { raf: /مرفوع/, nasb: /منصوب/, jarr: /مجرور/, mabni: /مبني/ };
      for (const it of byKind('irab')) for (const s of it.widget.sentences) for (const w of s.words) ok(caseWord[w.c].test(w.role.ar), `${w.w}: ${w.c} vs ${w.role.ar}`);
      const types = byKind('irab').flatMap(it => it.widget.sentences.map(s => s.type.ar)).join(' ');
      for (const t of ['جملة اسمية', 'جملة فعلية', 'كان', 'إنّ']) ok(types.includes(t), 'covers ' + t);
      eq(p.errs, []); await p.ctx.close(); });

    await test(`timeline (${lang}): tapping an event and Next/Back show its details; events are in date order`, async () => {
      const p = await mk({ lang, w: 360 });
      for (const it of byKind('timeline')){
        const ev = it.widget.events; for (let k = 1; k < ev.length; k++) ok(ev[k].year > ev[k - 1].year, 'dates in order');
        const last = ev.length - 1; await p.click(`${W(it.id)} [data-act=w-ev][data-d="${last}"]`);
        let t = norm(await noteText(p, it.id)); ok(t.includes(String(ev[last].year)) && t.includes(norm(ev[last].label[lang])) && t.includes(norm(ev[last].note[lang])), t);
        eq(await p.locator(`${W(it.id)} [data-act=w-ev][data-d="${last}"]`).getAttribute('aria-pressed'), 'true');
        ok(await p.evaluate(s => { const b = document.querySelector(s + ' .wg-tl-scroll').getBoundingClientRect(), c = document.querySelector(s + ' .wg-ev.cur').getBoundingClientRect(); return c.left >= b.left - 1 && c.right <= b.right + 1; }, W(it.id)), 'the chosen event stays in view after the re-render');
        await p.click(`${W(it.id)} [data-act=w-prev]`); t = norm(await noteText(p, it.id)); ok(t.includes(norm(ev[last - 1].note[lang])), 'Back');
        await p.click(`${W(it.id)} [data-act=w-first]`); await p.click(`${W(it.id)} [data-act=w-next]`); t = norm(await noteText(p, it.id)); ok(t.includes(norm(ev[1].note[lang])), 'Next');
      }
      eq(p.errs, []); await p.ctx.close(); });

    await test(`360 px (${lang}): no sideways page scroll, nothing spills out of a card, touch targets at least 44 px`, async () => {
      const p = await mk({ lang, w: 360 });
      // open a step with arrows and the deepest stack so the widest states are measured
      for (const it of byKind('pointer')) for (let k = 1; k < it.widget.steps.length; k++) await p.evaluate(s => document.querySelector(s + ' [data-act=w-next]').click(), W(it.id));
      for (const it of byKind('stack')) for (let k = 0; k < 4; k++) await p.evaluate(s => document.querySelector(s + ' [data-act=w-next]').click(), W(it.id));
      for (const it of byKind('irab')) await p.click(`${W(it.id)} [data-act=w-word][data-d="0"]`);
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll');
      const spill = await p.evaluate(() => [...document.querySelectorAll('.wg')].filter(w => w.scrollWidth > w.clientWidth + 1 || w.getBoundingClientRect().right > w.parentElement.getBoundingClientRect().right + 1).map(w => w.id));
      eq(spill, [], 'every widget fits its card');
      const small = await p.evaluate(() => [...document.querySelectorAll('.wg button')].filter(b => b.offsetParent).map(b => ({ b, r: b.getBoundingClientRect() })).filter(x => x.r.height < 44 - 0.5 || x.r.width < 44 - 0.5).map(x => x.b.dataset.act + ':' + Math.round(x.r.width) + 'x' + Math.round(x.r.height)));
      eq(small, [], 'touch targets');
      eq(await p.evaluate(() => [...document.querySelectorAll('.wg-code, .wg-bits, .wg-bars')].every(e => e.getAttribute('dir') === 'ltr')), true, 'code, bits and bars are left-to-right');
      eq(p.errs, []); await p.ctx.close(); });
  }

  await test('play: starts only on a tap, advances, pauses, stops by itself at the last step; reduced motion turns transitions off', async () => {
    /* fixed waits on purpose: this test is about time passing (play steps on a setInterval), not about the page settling */
    const p = await mk({ lang: 'en' }); const id = byKind('sort')[0].id;
    const i = () => p.evaluate(id => (state.w && state.w[id] && state.w[id].i) || 0, id);
    await p.waitForTimeout(900); eq(await i(), 0, 'nothing moves before a tap');
    await p.click(`${W(id)} [data-act=w-play]`); await p.waitForTimeout(1600); const a = await i(); ok(a >= 1, 'advanced: ' + a);
    eq(await p.locator(`${W(id)} [data-act=w-play]`).getAttribute('aria-pressed'), 'true');
    await p.click(`${W(id)} [data-act=w-play]`); const b = await i(); await p.waitForTimeout(1000); eq(await i(), b, 'paused');
    const n = +(await p.locator(W(id)).getAttribute('data-n'));
    await p.evaluate(([id, k]) => { state.w[id].i = k; render(); }, [id, n - 2]); await p.click(`${W(id)} [data-act=w-play]`); await p.waitForTimeout(1500);
    eq(await i(), n - 1, 'reached the end'); eq(await p.evaluate(id => !!state.w[id].play, id), false, 'stopped by itself');
    eq(await p.locator(`${W(id)} [data-act=w-play]`).getAttribute('aria-pressed'), 'false');
    await p.click(`${W(id)} [data-act=w-play]`); await p.waitForTimeout(100); eq(await i(), 0, 'Play at the end starts over'); await p.click(`${W(id)} [data-act=w-play]`);
    await p.click(`${W(id)} [data-act=w-play]`); await p.evaluate(() => { state.view = 'today'; render(); }); await p.waitForTimeout(1600);
    eq(await p.evaluate(id => !!state.w[id].play, id), false, 'leaving the view stops play');
    eq(p.errs, []); await p.ctx.close();
    const r = await mk({ reduced: true });
    eq(await r.evaluate(() => getComputedStyle(document.querySelector('.wg-bar')).transitionDuration.split(',').every(d => parseFloat(d) === 0)), true, 'no transitions under reduced motion');
    const m = await mk({}); ok(await m.evaluate(() => getComputedStyle(document.querySelector('.wg-bar')).transitionDuration.split(',').some(d => parseFloat(d) > 0)), 'transitions otherwise');
    eq(r.errs.concat(m.errs), []); await r.ctx.close(); await m.ctx.close(); });

  await test('keyboard and dark mode: focus stays on Next after a re-render; dark theme renders with theme colours and no errors', async () => {
    const p = await mk({ dark: true }); const id = byKind('pointer')[0].id;
    await p.focus(`${W(id)} [data-act=w-next]`); await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
    eq(await p.evaluate(() => [document.activeElement.dataset.act, document.activeElement.dataset.id]), ['w-next', id], 'focus kept');
    eq(await curLine(p, id), byKind('pointer')[0].widget.steps[2].line);
    const dark = await p.evaluate(() => getComputedStyle(document.querySelector('.wg-code')).backgroundColor); const l = await mk();
    const light = await l.evaluate(() => getComputedStyle(document.querySelector('.wg-code')).backgroundColor); ok(dark !== light, `code background follows the theme: ${dark} vs ${light}`);
    eq(p.errs.concat(l.errs), []); await p.ctx.close(); await l.ctx.close(); });

  await test('on demand (3.2): js/widgets.js is not loaded at startup; drawing an interactive item loads it once and shows the widget', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(T));
    const d = populated('2026-12-05'); d.settings.explore = { interests: ['programming'] }; await ctx.addInitScript(x => localStorage.setItem('hayati-v1', x), JSON.stringify(d));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); let reqs = 0; p.on('request', r => { if (/\/js\/widgets\.js/.test(r.url())) reqs++; });
    await p.goto(url + '#today'); await settle(p, 1200);
    eq([reqs, await p.evaluate(() => typeof widgetCard)], [0, 'undefined'], 'Today does not download or parse it');
    await p.goto(url + '#item/prog-wg-ptr-basics'); await settle(p, 1500);
    eq(reqs, 1, 'opening an explainer loads it once');
    ok(await p.locator('#w-prog-wg-ptr-basics[data-kind=pointer]').isVisible(), 'and the widget replaces the title-and-summary placeholder');
    await p.click('#w-prog-wg-ptr-basics [data-act=w-next]'); await settle(p, 150);
    ok(await p.locator('#w-prog-wg-ptr-basics .wg-ln.cur').count() === 1, 'its controls work'); eq(errs, []); await ctx.close(); });

  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
