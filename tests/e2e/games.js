// Hayati 3.1: Play & Discover (تسلية مفيدة). Synthetic data only. js/games.js and css/games.css are injected after load
// (until they are wired into index.html), then the page goes to #games.
const path = require('path'), { execFileSync } = require('child_process');
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const ROOT = path.resolve(__dirname, '../..');
const JS = path.join(ROOT, 'js/games.js'), CSS = path.join(ROOT, 'css/games.css');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const T = '2026-12-05T13:10:00Z';
  /* inject the games files (no-op if index.html already loads them) and open #games */
  const inject = async p => {
    await p.evaluate(() => { if (location.hash === '#games') location.hash = '#today'; });
    if (!(await p.evaluate(() => typeof viewGames === 'function'))){ await p.addScriptTag({ path: JS }); await p.addStyleTag({ path: CSS }); }
    await p.evaluate(() => { location.hash = '#games'; }); await p.waitForTimeout(150);
    await p.evaluate(() => { if (state.view !== 'games') route(); render(); });
  };
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: opts.w || 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: opts.dark ? 'dark' : 'light', reducedMotion: opts.motion ? 'no-preference' : 'reduce' });
    await ctx.clock.setFixedTime(new Date(T));
    const d = populated('2026-12-05'); if (opts.lang) d.settings.lang = opts.lang; await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    if (opts.lang) await ctx.addInitScript(l => localStorage.setItem('hayati-lang', l), opts.lang);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); }); p.ctx = ctx;
    await p.goto(url + '#today'); await p.waitForTimeout(1200); await inject(p); return p;
  };
  const noSideways = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  const open = (p, k, extra) => p.evaluate(([k, extra]) => { gOpen(k, extra || {}); render(); }, [k, extra]);

  await test('verify.mjs: perft, puzzles, sudoku uniqueness, word data and logic answers all pass', async () => {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/games/verify.mjs')], { encoding: 'utf8' }); ok(/games OK/.test(out), out.slice(-600)); });

  await test('hub: nine games, Arabic and English, no page errors; the Today tile is self-contained', async () => {
    let p = await mk(); const ar = await p.locator('#games').innerText();
    ok(ar.includes('تسلية مفيدة'), 'Arabic title'); eq(await p.locator('.g-tile').count(), 9); eq(await p.evaluate(() => document.documentElement.dir), 'rtl');
    eq(await p.evaluate(() => GAMES_LIST.map(g => g.id)), ['chess', 'sudoku', 'words', 'memory', 'logic', 'nonogram', 'hanoi', 'kenken', 'mastermind']);
    const tile = await p.evaluate(() => gamesTodayTile()); ok(/data-act="g-go"/.test(tile) && /g-today/.test(tile), 'tile markup');
    await p.evaluate(t => { location.hash = '#today'; }); await p.waitForTimeout(300);
    await p.evaluate(t => { document.getElementById('main').insertAdjacentHTML('afterbegin', t); }, tile); await p.click('#g-today [data-act=g-go]'); await p.waitForTimeout(400);
    eq(await p.evaluate(() => [location.hash, state.game && state.game.k]), ['#games', 'words'], 'tile opens the day\'s game (2026-12-05 is the third in the list)'); ok(await p.locator('.g-back').count() === 1, 'game shown');
    eq(p.errs, []); await p.ctx.close();
    p = await mk({ lang: 'en', dark: true }); const en = await p.locator('#games').innerText(); ok(en.includes('Play & Discover') && en.includes('Chess puzzles'), en.slice(0, 200));
    eq(await p.evaluate(() => document.documentElement.dir), 'ltr');
    for (const k of ['chess', 'sudoku', 'words', 'memory', 'logic', 'nonogram', 'hanoi', 'kenken', 'mastermind']){ await open(p, k); await p.waitForTimeout(250); ok(await p.locator('.g-back').count() === 1, k + ' has a back control'); }
    await p.click('.g-back'); eq(await p.locator('.g-tile').count(), 9, 'back to the hub'); eq(p.errs, []); await p.ctx.close(); });

  await test('today tile: a different game each day, the chess puzzle on chess days, and «كمّل» when the day\'s game is unfinished', async () => {
    const p = await mk({ w: 360 });
    const tile = () => p.evaluate(() => { const d = new DOMParser().parseFromString(gamesTodayTile(), 'text/html'); const b = d.querySelector('[data-act="g-go"]');
      return [d.querySelector('.g-today-t b').textContent, d.querySelector('.g-today-t span').textContent, b.dataset.k, b.textContent]; });
    const day = async iso => { await p.ctx.clock.setFixedTime(new Date(iso + 'T10:00:00Z')); return tile(); };
    const seen = [];
    for (let i = 5; i <= 13; i++) seen.push((await day(`2026-12-${String(i).padStart(2, '0')}`))[2]);
    eq([...new Set(seen)].sort(), ['chess', 'hanoi', 'kenken', 'logic', 'mastermind', 'memory', 'nonogram', 'sudoku', 'words'], 'nine days, nine games');
    let t = await day('2026-12-05'); eq([t[0], t[2], t[3]], ['لعبة اليوم: كلمات', 'words', 'العب'], 'the day\'s game, with its description'); ok(t[1].length > 0, 'a description');
    t = await day('2026-12-12'); eq([t[0], t[2], t[3]], ['لغز شطرنج اليوم', 'chess', 'حلّه'], 'chess days keep the puzzle of the day');
    eq(await p.evaluate(() => new DOMParser().parseFromString(gamesTodayTile(), 'text/html').querySelector('[data-act="g-go"]').dataset.p === chessToday().id), true, 'with that puzzle\'s id');
    await open(p, 'hanoi'); await p.waitForTimeout(200);
    t = await day('2026-12-09'); eq([t[2], t[3]], ['hanoi', 'كمّل'], 'an unfinished day\'s game says continue'); ok(/كمّل/.test(t[1]), 'with the games page label');
    await p.evaluate(() => { location.hash = '#today'; }); await p.waitForTimeout(400);
    await p.evaluate(t => { document.getElementById('main').insertAdjacentHTML('afterbegin', t); }, await p.evaluate(() => gamesTodayTile()));
    ok(await noSideways(p), 'no sideways scroll at 360');
    await p.click('#g-today [data-act=g-go]'); await p.waitForTimeout(300);
    eq(await p.evaluate(() => [location.hash, state.game && state.game.k]), ['#games', 'hanoi'], 'the tile opens it');
    eq(p.errs, []); await p.ctx.close();
    const n = await mk({ w: 360, lang: 'en' });
    eq(await n.evaluate(() => { const d = new DOMParser().parseFromString(gamesTodayTile(), 'text/html'); return [d.querySelector('.g-today-t b').textContent, d.querySelector('[data-act="g-go"]').textContent]; }), ['Today\'s game: Arabic words', 'Play'], 'English');
    eq(n.errs, []); await n.ctx.close(); });

  await test('chess: illegal and wrong moves are refused; a mate in one solved by tapping squares; accessible squares', async () => {
    const p = await mk(); await open(p, 'chess', { p: 'c01' }); const fen0 = await p.evaluate(() => state.game.fen);
    eq(await p.locator('[data-act=g-sq][data-id=g1]').getAttribute('aria-label'), 'g1، ملك أبيض');
    eq(await p.evaluate(() => getComputedStyle(document.querySelector('.g-board')).direction), 'ltr', 'board stays left-to-right');
    await p.click('[data-id=d1]'); ok(await p.locator('.g-sq.dest').count() > 3, 'legal destinations highlighted'); eq(await p.locator('[data-id=d1]').getAttribute('aria-pressed'), 'true');
    await p.click('[data-id=e2]'); eq(await p.evaluate(() => [state.game.fen, state.game.msg]), [fen0, 'illegal'], 'diagonal rook move refused');
    await p.click('[data-id=d1]'); await p.click('[data-id=d5]'); eq(await p.evaluate(() => [state.game.fen, state.game.msg]), [fen0, 'try'], 'legal but not mate: try again');
    ok((await p.locator('.g-msg').innerText()).includes('جرّب'), 'gentle message');
    await p.click('[data-act=g-c-hint]'); eq(await p.locator('.g-sq.hint').getAttribute('data-id'), 'd1', 'hint highlights the piece');
    await p.click('[data-id=d1]'); await p.click('[data-id=d8]');
    ok((await p.locator('.g-msg').innerText()).includes('كش مات'), 'success'); ok(await p.locator('.g-explain').isVisible(), 'pattern explanation');
    ok((await p.locator('.g-explain').innerText()).includes('Rd8#'), 'solution line');
    eq(await p.evaluate(() => state.games.chess.solved), ['c01']); eq(p.errs, []); await p.ctx.close(); });

  await test('chess: mate in two, the defence is played automatically; show solution and next', async () => {
    const p = await mk(); await open(p, 'chess', { p: 'c18' });
    await p.click('[data-id=c4]'); await p.click('[data-id=g8]'); await p.waitForTimeout(400);
    eq(await p.evaluate(() => state.game.line), ['c4g8', 'd8g8'], 'Black recaptured'); ok((await p.locator('.g-msg').innerText()).includes('Rxg8'), 'reply named');
    await p.click('[data-id=h6]'); await p.click('[data-id=f7]'); eq(await p.evaluate(() => [state.game.done, state.game.msg]), [true, 'solved']);
    await p.click('[data-act=g-c-next]'); eq(await p.evaluate(() => state.game.pid), 'c19');
    await p.click('[data-act=g-c-show]'); eq(await p.evaluate(() => [state.game.done, state.game.msg]), [true, 'shown']); ok(!(await p.evaluate(() => state.games.chess.solved)).includes('c19'), 'shown is not solved');
    await open(p, 'chess', { p: 'c05' }); eq(await p.evaluate(() => document.querySelector('.g-board .g-sq').dataset.id), 'h1', 'Black to move: board seen from Black');
    eq(p.errs, []); await p.ctx.close(); });

  await test('sudoku: notes, undo, conflicts, progress survives a reload, the full solution shows completion', async () => {
    let p = await mk(); await open(p, 'sudoku'); await p.click('[data-act=g-s-new][data-l=easy]');
    const r = await p.evaluate(() => state.games.sudoku); eq(r.seed, 20261205, 'seed from the fixed clock'); eq([...r.puzzle].filter(c => c !== '0').length, 40);
    const empty = [...r.puzzle].map((c, i) => c === '0' ? i : -1).filter(i => i >= 0);
    const [a, b] = empty; const da = r.solution[a];
    await p.click(`[data-id=c${a}]`); await p.click(`[data-act=g-num][data-d="${da}"]`); eq(await p.evaluate(i => state.games.sudoku.board[i], a), da, 'digit entered');
    await p.click(`[data-id=c${b}]`); await p.click('[data-act=g-s-notes]'); await p.click('[data-act=g-num][data-d="1"]'); await p.click('[data-act=g-num][data-d="2"]');
    eq(await p.evaluate(i => state.games.sudoku.notes[i], b), '12', 'notes'); await p.click('[data-act=g-s-notes]');
    await p.click('[data-act=g-s-undo]'); eq(await p.evaluate(i => state.games.sudoku.notes[i], b), '1', 'undo removes the last note');
    /* a clashing digit is flagged */
    const clash = r.solution[a]; const peer = empty.find(i => i !== a && i !== b && Math.floor(i / 9) === Math.floor(a / 9));
    if (peer != null){ await p.click(`[data-id=c${peer}]`); await p.click(`[data-act=g-num][data-d="${clash}"]`); ok(await p.locator(`[data-id=c${peer}].conf`).count() === 1, 'conflict highlighted');
      await p.click('[data-act=g-s-undo]'); eq(await p.evaluate(i => state.games.sudoku.board[i], peer), '0', 'undo clears the digit'); }
    await p.evaluate(async () => { await saveNow(); }); await p.reload(); await p.waitForTimeout(1200); await inject(p);
    ok((await p.locator('.g-tile.g-k-sudoku .g-cont').innerText()).includes('كمّل'), 'hub offers to continue');
    await p.click('[data-act=g-open][data-k=sudoku]'); eq(await p.evaluate(i => state.games.sudoku.board[i], a), da, 'progress restored after reload');
    ok((await p.locator(`[data-id=c${a}]`).innerText()).trim() === da, 'digit on screen');
    /* fill the rest through the same action the number pad uses */
    await p.evaluate(() => { const r = state.games.sudoku; for (let i = 0; i < 81; i++){ if (r.puzzle[i] === '0' && state.games.sudoku.board[i] !== r.solution[i]){ state.game.sel = i; state.game.notes = false; sdkPut(+r.solution[i]); } } });
    await p.waitForTimeout(200); ok(await p.locator('.g-end').isVisible(), 'completion message'); eq(await p.evaluate(() => state.games.sudoku.done), true);
    ok(await p.locator('.g-end [data-act=g-s-pick]').count() === 1 && await p.locator('.g-end [data-act=g-back]').count() === 1, 'another one / back');
    eq(p.errs, []); await p.ctx.close(); });

  await test('sudoku: hint fills a correct cell; keyboard digits work', async () => {
    const p = await mk({ lang: 'en' }); await open(p, 'sudoku'); await p.click('[data-act=g-s-new][data-l=hard]');
    const before = await p.evaluate(() => [...state.games.sudoku.board].filter(c => c !== '0').length); eq(before, 26);
    await p.click('[data-act=g-s-hint]'); const s = await p.evaluate(() => { const r = state.games.sudoku, i = state.game.sel; return [r.board[i] === r.solution[i], [...r.board].filter(c => c !== '0').length]; }); eq(s, [true, 27]);
    const i = await p.evaluate(() => state.games.sudoku.puzzle.indexOf('0', state.game.sel + 1)); await p.click(`[data-id=c${i}]`);
    await p.keyboard.press('7'); eq(await p.evaluate(i => state.games.sudoku.board[i], i), '7'); await p.keyboard.press('Backspace'); eq(await p.evaluate(i => state.games.sudoku.board[i], i), '0');
    eq(p.errs, []); await p.ctx.close(); });

  await test('words: answering shows the explanation (root and missing letter)', async () => {
    const p = await mk(); await open(p, 'words'); await p.waitForTimeout(500);
    await p.click('[data-act=g-w-new][data-m=root]'); ok(await p.locator('.g-word').isVisible(), 'word shown'); eq(await p.locator('.g-opt').count(), 4);
    await p.locator('.g-opt').first().click(); const fb = await p.locator('.g-fb').innerText(); ok(/على وزن .+ من الجذر/.test(fb), fb);
    eq(await p.locator('.g-opt.right').count(), 1, 'right answer marked');
    for (let k = 1; k < 6; k++){ await p.click('[data-act=g-w-next]'); await p.locator('.g-opt').first().click(); }
    await p.click('[data-act=g-w-next]'); ok((await p.locator('.g-end').innerText()).includes('انتهت الجولة'), 'finite round with a stopping point');
    await p.click('[data-act=g-w-pick]'); await p.click('[data-act=g-w-new][data-m=missing]'); await p.locator('.g-opt').nth(2).click();
    ok((await p.locator('.g-fb').innerText()).includes('الكلمة'), 'missing-letter explanation'); eq(p.errs, []); await p.ctx.close(); });

  await test('memory: every card is a labelled button; a game can be completed; play again', async () => {
    const p = await mk(); await open(p, 'memory'); await p.click('[data-act=g-m-theme][data-t=capitals]'); await p.click('[data-act=g-m-new][data-s="12"]');
    eq(await p.locator('.g-card').count(), 12); eq(await p.locator('.g-card').first().getAttribute('aria-label'), 'بطاقة 1، مقلوبة');
    const deck = await p.evaluate(() => state.games.memory.deck);
    /* one deliberate miss first */
    const a = 0, miss = deck.findIndex((c, i) => i > 0 && parseInt(c, 10) !== parseInt(deck[0], 10));
    await p.click('[data-id=m0]'); ok(!/مقلوبة/.test(await p.locator('[data-id=m0]').getAttribute('aria-label')), 'flipped card announces its text');
    await p.click(`[data-id=m${miss}]`); eq(await p.evaluate(() => state.games.memory.moves), 1); ok((await p.locator('.g-msg').innerText()).includes('ليستا'), 'mismatch said in words');
    const done = new Set();
    for (let i = 0; i < deck.length; i++){ if (done.has(i)) continue; const j = deck.findIndex((c, k) => k !== i && parseInt(c, 10) === parseInt(deck[i], 10)); await p.click(`[data-id=m${i}]`); await p.click(`[data-id=m${j}]`); done.add(i); done.add(j); }
    ok(await p.locator('.g-end').isVisible(), 'completion'); ok((await p.locator('.g-end').innerText()).includes('7'), 'moves in the message (6 pairs + 1 miss)');
    ok(await p.locator('#games').innerText().then(t => !/[0-9]+:[0-9]{2}/.test(t)), 'no timer');
    await p.click('[data-act=g-m-again]'); eq(await p.evaluate(() => [state.games.memory.moves, state.games.memory.matched.length]), [0, 0]); eq(p.errs, []); await p.ctx.close(); });

  await test('logic: a continuous run of medium puzzles, a skip, and a way to stop', async () => {
    const p = await mk({ lang: 'en' }); await open(p, 'logic');
    /* the bank is content: once it arrives the picker offers the levels, and every answer is read from the pack itself */
    await p.waitForSelector('[data-act=g-l-new][data-t="2"]');
    const bank = await p.evaluate(async () => (await (await fetch('content/games/logic-pack.json')).json()).puzzles.map(x => ({ id: x.id, a: x.a, t: x.t })));
    const by = new Map(bank.map(x => [x.id, x]));
    ok(bank.length >= 400, 'the pack holds ' + bank.length + ' puzzles');
    await p.click('[data-act=g-l-new][data-t="2"]');
    const queue = await p.evaluate(() => state.games.logic.round);
    ok(queue.length > 5, 'a sitting is an open queue, not a round of five (' + queue.length + ' dealt)');
    ok(queue.every(id => by.get(id) && by.get(id).t === 2), 'every puzzle is a medium one from the pack');
    /* he asked for no round and no counter: nothing on the screen counts how far he has got, and there is no finish line */
    ok(!/\d+\s*(of|من)\s*\d+/.test(await p.locator('#games').innerText()), 'no progress line');
    eq(await p.locator('.g-end').count(), 0, 'no end card');
    const seen = [];
    for (let k = 0; k < 3; k++){
      const id = await p.evaluate(() => state.games.logic.round[state.games.logic.i]);
      seen.push(id);
      await p.locator('.g-opt').nth(by.get(id).a).click(); ok(await p.locator('.g-fb.ok').isVisible(), 'explanation after answering'); await p.click('[data-act=g-l-next]');
    }
    eq(new Set(seen).size, 3, 'three different puzzles, one after another');
    /* a skip: one tap moves on, the answer stays hidden, and nothing goes into the record */
    const before = await p.evaluate(() => ({ id: state.games.logic.round[state.games.logic.i], n: Object.keys(state.games.logic.ans).length }));
    await p.click('[data-act=g-l-skip]');
    const after = await p.evaluate(() => { const r = state.games.logic; return { id: r.round[r.i], n: Object.keys(r.ans).length, skipped: r.ans[r.round[r.i - 1]] }; });
    ok(after.id !== before.id, 'the skip moves to the next puzzle');
    eq(after.n, before.n, 'the skipped puzzle is not written into the record');
    eq(after.skipped, undefined, 'and it is not counted as a wrong answer');
    eq(await p.locator('.g-fb').count(), 0, 'the skipped answer is not revealed');
    ok(await p.locator('.g-opt').first().isEnabled(), 'the next puzzle is answerable straight away');
    /* the way out does not feel like abandoning anything: it keeps his place and the level picker stays */
    const here = await p.evaluate(() => state.games.logic.round[state.games.logic.i]);
    await p.click('[data-act=g-l-stop]');
    ok(await p.locator('[data-act=g-l-continue]').isVisible(), 'stopping offers to pick up where he left off');
    ok(await p.locator('[data-act=g-l-new][data-t="2"]').isVisible(), 'the level picker is still on the screen');
    await p.click('[data-act=g-l-continue]');
    eq(await p.evaluate(() => state.games.logic.round[state.games.logic.i]), here, 'and it comes back to the same puzzle');
    eq(p.errs, []); await p.ctx.close(); });

  await test('360 px wide: no sideways scroll on any game screen; touch targets', async () => {
    const p = await mk({ w: 360 }); ok(await noSideways(p), 'hub');
    await open(p, 'chess', { p: 'c13' }); ok(await noSideways(p), 'chess'); const sq = await p.evaluate(() => document.querySelector('.g-sq').getBoundingClientRect().width); ok(sq >= 43.5, 'chess square ' + sq);
    await open(p, 'sudoku'); await p.click('[data-act=g-s-new][data-l=medium]'); ok(await noSideways(p), 'sudoku');
    const num = await p.evaluate(() => { const r = document.querySelector('.g-num').getBoundingClientRect(); return Math.min(r.height, 99); }); ok(num >= 44, 'number pad height ' + num);
    await open(p, 'memory'); await p.click('[data-act=g-m-theme][data-t=elements]'); await p.click('[data-act=g-m-new][data-s="16"]'); ok(await noSideways(p), 'memory 4x4');
    await open(p, 'words'); await p.waitForTimeout(400); await p.click('[data-act=g-w-new][data-m=missing]'); ok(await noSideways(p), 'words');
    await open(p, 'logic'); await p.click('[data-act=g-l-new][data-t="0"]'); ok(await noSideways(p), 'logic');
    const small = await p.evaluate(() => [...document.querySelectorAll('#games button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 44).map(b => b.className)); eq(small, [], 'buttons at least 44px tall');
    eq(p.errs, []); await p.ctx.close(); });

  await test('axe: no critical or serious accessibility issues on the game screens (light and dark)', async () => {
    const axeSrc = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'), found = [];
    for (const dark of [false, true]){
      const p = await mk({ dark }); await p.evaluate(axeSrc);
      const scan = async name => { const v = await p.evaluate(async () => (await axe.run(document.getElementById('games'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'critical' || x.impact === 'serious').map(x => x.id + ' ' + x.nodes.length + ' ' + x.nodes[0].target.join(' ')));
        v.forEach(x => found.push(`${dark ? 'dark' : 'light'}:${name}: ${x}`)); };
      await scan('hub');
      await open(p, 'chess', { p: 'c18' }); await p.click('[data-id=h6]'); await scan('chess');
      await open(p, 'sudoku'); await p.click('[data-act=g-s-new][data-l=easy]'); await p.click('[data-id=c3]'); await scan('sudoku');
      await open(p, 'words'); await p.waitForTimeout(400); await p.click('[data-act=g-w-new][data-m=root]'); await p.locator('.g-opt').first().click(); await scan('words');
      await open(p, 'memory'); await p.click('[data-act=g-m-theme][data-t=words]'); await p.click('[data-act=g-m-new][data-s="12"]'); await p.click('[data-id=m0]'); await scan('memory');
      await open(p, 'logic'); await p.click('[data-act=g-l-new][data-t="0"]'); await p.locator('.g-opt').first().click(); await scan('logic');
      await p.ctx.close();
    }
    eq(found, [], 'axe'); });

  await test('games are part of backups and validate', async () => {
    const p = await mk(); await open(p, 'chess', { p: 'c01' }); await p.click('[data-id=d1]'); await p.click('[data-id=d8]');
    const b = await p.evaluate(async () => { const o = await buildBackup(); return { has: !!(o.games && o.games.chess), v: validateBackup(JSON.parse(JSON.stringify(o))).ok }; }); eq(b, { has: true, v: true });
    /* malformed records (say, from an edited backup) are ignored, never rendered or fatal */
    await p.evaluate(() => { Object.assign(state.games, { sudoku: { level: 'easy', board: '<img src=x onerror=alert(1)>', puzzle: 1 }, memory: { theme: '__proto__', deck: ['99a'] }, words: { mode: 'constructor', round: 5 }, logic: { round: ['nope'], i: 'x' }, chess: { solved: 'c01' } }); state.game = null; render(); });
    for (const k of ['sudoku', 'memory', 'words', 'logic', 'chess']){ await open(p, k); await p.waitForTimeout(150); }
    eq(await p.locator('#games img').count(), 0, 'nothing injected'); ok(await p.evaluate(() => /سودوكو|Sudoku/.test(gamesTodayTile()) || /g-go/.test(gamesTodayTile())), 'tile still renders');
    eq(p.errs, []); await p.ctx.close(); });

  await test('nonogram: a proved puzzle, a saved board, a named contradiction and a calm end card', async () => {
    const p = await mk(); await open(p, 'nonogram'); await p.waitForTimeout(500);
    const first = await p.evaluate(() => ({ pid: state.game.pid, cells: document.querySelectorAll('.g-nono-cell').length, clues: document.querySelectorAll('.g-nono-clue').length }));
    eq(first.cells, 25); eq(first.clues, 10); ok(!!first.pid, 'puzzle picked');
    for (let j = 0; j < 5; j++) await p.click(`.g-nono-cell[data-i="0"][data-j="${j}"]`);
    await p.click('[data-act="g-n-check"]'); await p.waitForTimeout(120);
    ok(await p.evaluate(() => /مربّع يخالف|contradicts/.test(document.querySelector('#games').textContent)), 'contradiction named');
    await p.click('[data-act="g-n-clear"]'); await p.waitForTimeout(120);
    eq(await p.evaluate(() => document.querySelectorAll('.g-nono-cell.on').length), 0, 'cleared');
    const sol = await p.evaluate(() => { const q = NONO.puzzles.find(x => x.id === state.game.pid); return q.solution; });
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (sol[i][j] === 1) await p.click(`.g-nono-cell[data-i="${i}"][data-j="${j}"]`);
    await p.waitForTimeout(200);
    ok(await p.evaluate(() => /اكتملت الصورة|picture is complete/.test(document.querySelector('#games').textContent)), 'end card');
    const saved = await p.evaluate(() => { const r = (state.games || {}).nonogram; return { done: !!(r && r.done), b: r && r.b }; });
    ok(saved.done && typeof saved.b === 'string' && saved.b.length === 25, 'saved as done');
    await p.click('[data-act="g-n-new"]'); await p.waitForTimeout(200); await p.click('[data-act="g-n-hint"]'); await p.waitForTimeout(120);
    ok(await p.evaluate(() => !!document.querySelector('.g-nono-cell.hint')), 'nudge marks a square');
    ok(await noSideways(p), 'no sideways scroll'); eq(p.errs, []); await p.ctx.close(); });

  await test('hanoi: an empty peg is refused, the nudge is the shortest path, and three discs end in seven moves', async () => {
    const p = await mk(); await open(p, 'hanoi'); await p.waitForTimeout(300);
    eq(await p.locator('.g-hanoi-peg').count(), 3, 'three pegs'); eq(await p.locator('.g-hanoi-disc').count(), 3, 'three discs');
    await p.click('.g-hanoi-peg[data-i="1"]'); await p.waitForTimeout(120);
    ok(await p.evaluate(() => /فاضي|empty/.test(document.querySelector('#games').textContent)), 'empty peg named');
    await p.click('[data-act="g-h-hint"]'); await p.waitForTimeout(120);
    eq(await p.locator('.g-hanoi-peg.from').count(), 1, 'nudge marks a peg to lift'); eq(await p.locator('.g-hanoi-peg.to').count(), 1, 'and a peg to drop on');
    /* play the whole shortest path the way a player would, one peg tap at a time */
    const path = await p.evaluate(() => HayatiHanoi.pathFrom(HayatiHanoi.start(3), 3));
    eq(path.length, 7, 'seven moves for three discs');
    for (const m of path){ await p.click(`.g-hanoi-peg[data-i="${m.from}"]`); await p.click(`.g-hanoi-peg[data-i="${m.to}"]`); }
    await p.waitForTimeout(200);
    ok(await p.evaluate(() => /انتهت الجولة|Round finished/.test(document.querySelector('#games').textContent)), 'round card');
    ok(await p.evaluate(() => /7/.test(document.querySelector('#games').textContent)), 'seven moves counted');
    /* an illegal drop is refused and leaves the board where it was */
    await p.click('[data-act="g-h-next"]'); await p.waitForTimeout(250);
    eq(await p.locator('.g-hanoi-disc').count(), 4, 'next round has four discs');
    const before = await p.evaluate(() => JSON.stringify(state.game.pegs));
    await p.evaluate(() => { state.game.pegs = [[3, 2], [1], [4]]; state.game.sel = null; render(); });
    await p.click('.g-hanoi-peg[data-i="0"]'); await p.click('.g-hanoi-peg[data-i="1"]'); await p.waitForTimeout(120);
    ok(await p.evaluate(() => /قرص أكبر|larger disc/.test(document.querySelector('#games').textContent)), 'larger disc refused');
    eq(await p.evaluate(() => state.game.pegs[0].length), 2, 'board unchanged by the refused move');
    ok(await noSideways(p), 'no sideways scroll'); eq(p.errs, []); await p.ctx.close(); });

  await test('kenken: a wrong number is named only when asked, a nudge gives one square, and the square completes', async () => {
    const p = await mk(); await open(p, 'kenken'); await p.waitForTimeout(600);
    eq(await p.locator('.g-kk-cell').count(), 16, '4x4 grid'); eq(await p.locator('.g-kk-num[data-v]').count(), 4, 'numbers 1 to 4');
    const info = await p.evaluate(() => { const q = KENK.puzzles.find(x => x.id === state.game.pid); return {n: q.n, sol: HayatiKenKen.solutionOf(q.n, q.cages)}; });
    ok(!!info.sol, 'puzzle has a solution');
    const bad = info.sol[0][0] === 1 ? 2 : 1;
    await p.click('.g-kk-cell[data-i="0"][data-j="0"]'); await p.click(`.g-kk-num[data-v="${bad}"]`); await p.waitForTimeout(150);
    eq(await p.locator('.g-kk-cell.wrong').count(), 0, 'nothing marked before asking');
    await p.click('[data-act="g-k-check"]'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => /ما ينفعش تكون|cannot be/.test(document.querySelector('#games').textContent)), 'wrong named on request');
    await p.click('[data-act="g-k-clear"]'); await p.waitForTimeout(150);
    await p.click('[data-act="g-k-hint"]'); await p.waitForTimeout(150);
    eq(await p.locator('.g-kk-cell.given').count(), 1, 'one square given');
    for (let r = 0; r < info.n; r++) for (let c = 0; c < info.n; c++){
      const cur = await p.evaluate(([r, c]) => state.game.b[r][c], [r, c]);
      if (cur === info.sol[r][c]) continue;
      await p.click(`.g-kk-cell[data-i="${r}"][data-j="${c}"]`); await p.click(`.g-kk-num[data-v="${info.sol[r][c]}"]`);
    }
    await p.waitForTimeout(250);
    ok(await p.evaluate(() => /اكتمل المربّع|square is complete/.test(document.querySelector('#games').textContent)), 'end card');
    ok(await noSideways(p), 'no sideways scroll'); eq(p.errs, []); await p.ctx.close(); });

  await test('mastermind: two numbers per guess, a nudge that fits every answer, a loss that names the code, and resume', async () => {
    const p = await mk(); await open(p, 'mastermind'); await p.waitForTimeout(300);
    eq(await p.locator('.g-kk-num[data-v]').count(), 4, 'round one uses digits 1 to 4');
    ok(await p.locator('[data-act="g-mm-try"]').isDisabled(), 'an unfinished guess cannot be tried');
    await p.evaluate(() => { state.game.secret = '213'; state.game.guesses = []; state.game.cur = ''; mmSave(); render(); });
    for (const d of '112') await p.click(`[data-act="g-mm-d"][data-v="${d}"]`);
    await p.click('[data-act="g-mm-del"]'); await p.click('[data-act="g-mm-d"][data-v="2"]');
    await p.click('[data-act="g-mm-try"]'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => /1 في مكانه · 1 في مكان آخر/.test(document.querySelector('.g-mm-log').textContent)), 'the clue for 112 against 213');
    /* the nudge is a code that would have given the same answer, and the count of what is still possible is said */
    await p.click('[data-act="g-mm-hint"]'); await p.waitForTimeout(150);
    const cur = await p.evaluate(() => state.game.cur); eq(cur.length, 3, 'the nudge fills the guess');
    eq(await p.evaluate(c => JSON.stringify(HayatiMastermind.score(c, '112')), cur), JSON.stringify({exact: 1, near: 1}), 'the nudge fits the answer so far');
    ok(await p.evaluate(() => /الأكواد الممكنة الباقية: 8/.test(document.querySelector('#games').textContent)), 'eight codes still possible');
    /* a reload keeps the guesses and the guess being built */
    await p.evaluate(async () => { await saveNow(); }); await p.reload(); await p.waitForTimeout(1200); await inject(p); await open(p, 'mastermind'); await p.waitForTimeout(300);
    eq(await p.evaluate(() => [state.game.secret, state.game.guesses.join(','), state.game.cur]), ['213', '112', cur], 'resumed where it was');
    await p.click('[data-act="g-mm-del"]'); await p.click('[data-act="g-mm-del"]'); await p.click('[data-act="g-mm-del"]');
    for (const d of '213') await p.click(`[data-act="g-mm-d"][data-v="${d}"]`);
    await p.click('[data-act="g-mm-try"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /وجدت الكود في 2 من 10/.test(document.querySelector('#games').textContent)), 'found in two guesses');
    await p.click('[data-act="g-mm-next"]'); await p.waitForTimeout(250);
    eq(await p.locator('.g-kk-num[data-v]').count(), 5, 'round two uses digits 1 to 5');
    /* ten wrong guesses end the round and say what the code was */
    await p.evaluate(() => { state.game.secret = '1234'; state.game.guesses = Array(9).fill('5555'); state.game.cur = '5555'; render(); });
    await p.click('[data-act="g-mm-try"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /الكود كان 1234/.test(document.querySelector('#games').textContent)), 'the code is named after ten guesses');
    await p.click('[data-act="g-mm-reset"]'); await p.waitForTimeout(200);
    eq(await p.evaluate(() => [state.game.round, state.game.guesses.length, state.game.done]), [1, 0, false], 'a new code in the same round');
    const small = await p.evaluate(() => [...document.querySelectorAll('#games button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 44).map(b => b.className)); eq(small, [], 'buttons at least 44px tall');
    ok(await noSideways(p), 'no sideways scroll'); eq(p.errs, []); await p.ctx.close();
    const n = await mk({ w: 360, lang: 'en', dark: true }); await open(n, 'mastermind'); await n.waitForTimeout(300);
    ok(await n.evaluate(() => /in place|Round 1 of 3/.test(document.querySelector('#games').textContent)), 'English');
    ok(await noSideways(n), 'no sideways scroll at 360'); eq(n.errs, []); await n.ctx.close(); });

  await test('first time: a game opened with nothing saved points to «كيف تُلعب؟» once, and Explore marks a game to continue', async () => {
    const p = await mk({ w: 360 });
    const first = () => p.evaluate(() => { const e = document.querySelector('#games .g-first'); return e ? e.textContent : ''; });
    await open(p, 'hanoi'); await p.waitForTimeout(300);
    ok(/أول مرة/.test(await first()), 'the first opening points to the tutorial');
    ok(await noSideways(p), 'no sideways scroll at 360');
    await p.click('[data-act="g-back"]'); await p.waitForTimeout(150);
    await open(p, 'hanoi'); await p.waitForTimeout(300);
    eq(await first(), '', 'not on the second opening');
    await open(p, 'mastermind'); await p.waitForTimeout(300);
    ok(/أول مرة/.test(await first()), 'another new game points to it too');
    await p.click('[data-act="g-tut-open"][data-k="mastermind"]'); await p.waitForTimeout(200);
    for (let i = 0; i < 4; i++){ await p.click('[data-act="g-tut-next"]'); await p.waitForTimeout(120); }
    eq(await first(), '', 'gone after the tutorial');
    /* hanoi was started and not finished, so Explore's games list says so, the same words as the games page */
    const cont = await p.evaluate(() => { const d = new DOMParser().parseFromString(exGamesSec(), 'text/html');
      const c = k => { const e = d.querySelector(`[data-act="g-go"][data-k="${k}"] .g-cont`); return e ? e.textContent : ''; }; return [c('hanoi'), c('sudoku'), gContinue('hanoi')]; });
    eq(cont, [cont[2], '', cont[2]], 'continue label on hanoi only'); ok(/كمّل/.test(cont[0]), 'it says continue');
    eq(p.errs, []); await p.ctx.close();
    const n = await mk({ w: 360, lang: 'en' }); await open(n, 'hanoi'); await n.waitForTimeout(300);
    ok(await n.evaluate(() => /First time\?/.test((document.querySelector('#games .g-first') || {}).textContent || '')), 'English');
    ok(await noSideways(n), 'no sideways scroll at 360 in English'); eq(n.errs, []); await n.ctx.close(); });

  await test('tutorials: four nonogram steps that name the rule, seven hanoi steps that name the recursion, then play', async () => {
    const p = await mk(); await open(p, 'nonogram'); await p.waitForTimeout(500);
    await p.click('[data-act="g-tut-open"][data-k="nonogram"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /1 من 4|1 of 4/.test(document.querySelector('#games').textContent)), 'four steps');
    ok(await p.evaluate(() => /أطوال المربّعات|lengths of its filled runs/.test(document.querySelector('#games').textContent)), 'the rule is named');
    await p.click('[data-act="g-tut-next"]'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => /2 من 4|2 of 4/.test(document.querySelector('#games').textContent)), 'second step');
    await p.click('[data-act="g-tut-prev"]'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => /1 من 4|1 of 4/.test(document.querySelector('#games').textContent)), 'back a step');
    for (let i = 0; i < 3; i++){ await p.click('[data-act="g-tut-next"]'); await p.waitForTimeout(120); }
    ok(await p.evaluate(() => /4 من 4|4 of 4/.test(document.querySelector('#games').textContent)), 'last step');
    await p.click('[data-act="g-tut-next"]'); await p.waitForTimeout(300);
    await p.waitForTimeout(300);
    eq(await p.locator('.g-nono-cell').count(), 25, 'play starts the game');
    await open(p, 'hanoi'); await p.waitForTimeout(300);
    await p.click('[data-act="g-tut-open"][data-k="hanoi"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /1 من 7|1 of 7/.test(document.querySelector('#games').textContent)), 'seven steps');
    ok(await p.evaluate(() => /القرصين الصغيرين|two smaller discs/.test(document.querySelector('#games').textContent)), 'recursion named');
    await p.click('[data-act="g-back"]'); await p.waitForTimeout(200);
    await open(p, 'kenken'); await p.waitForTimeout(500);
    await p.click('[data-act="g-tut-open"][data-k="kenken"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /1 من 4|1 of 4/.test(document.querySelector('#games').textContent)), 'four kenken steps');
    await p.click('[data-act="g-tut-next"]'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => /6\+|٦\+/.test(document.querySelector('#games').textContent)), 'cage arithmetic said out loud');
    await p.click('[data-act="g-back"]'); await p.waitForTimeout(200);
    await open(p, 'mastermind'); await p.waitForTimeout(300);
    await p.click('[data-act="g-tut-open"][data-k="mastermind"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /1 من 4|1 of 4/.test(document.querySelector('#games').textContent)), 'four mastermind steps');
    await p.click('[data-act="g-tut-next"]'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => /٢١٣|213/.test(document.querySelector('#games').textContent)), 'a worked clue');
    ok(await noSideways(p), 'no sideways scroll'); eq(p.errs, []); await p.ctx.close(); });

  await test('tutorials by keyboard: focus moves into the steps, Escape returns to the game and its button, play returns focus too', async () => {
    const p = await mk({ w: 360 });
    const act = () => p.evaluate(() => { const a = document.activeElement; return a ? (a.classList.contains('g-tut') ? 'steps' : (a.dataset.act || a.tagName) + (a.dataset.k ? ':' + a.dataset.k : '')) : ''; });
    await open(p, 'hanoi'); await p.waitForTimeout(300);
    await p.focus('[data-act="g-tut-open"][data-k="hanoi"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    eq(await act(), 'steps', 'opening the tutorial puts focus on the step');
    await p.focus('[data-act="g-tut-next"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    eq(await act(), 'steps', 'next keeps focus on the new step');
    ok(await p.evaluate(() => /2 من 7/.test(document.querySelector('#games').textContent)), 'second step shown');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    eq(await p.evaluate(() => [state.tut, state.game && state.game.k]), [null, 'hanoi'], 'Escape returns to the game');
    eq(await act(), 'g-tut-open:hanoi', 'focus back on the button that opened it');
    /* a sheet opened over the tutorial takes the first Escape alone */
    await p.click('[data-act="g-tut-open"][data-k="hanoi"]'); await p.waitForTimeout(200);
    await p.evaluate(() => openSheet('add')); await p.waitForTimeout(200);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    eq(await p.evaluate(() => [document.getElementById('sheet-bg').classList.contains('open'), !!state.tut]), [false, true], 'Escape closes the sheet and leaves the tutorial open');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    eq(await p.evaluate(() => state.tut), null, 'the next Escape closes the tutorial');
    await open(p, 'mastermind'); await p.waitForTimeout(300);
    await p.click('[data-act="g-tut-open"][data-k="mastermind"]'); await p.waitForTimeout(200);
    for (let i = 0; i < 4; i++){ await p.click('[data-act="g-tut-next"]'); await p.waitForTimeout(120); }
    eq(await act(), 'g-tut-open:mastermind', 'play puts focus back on the button');
    /* digits typed while the sudoku tutorial is open do not reach the grid behind it */
    await open(p, 'sudoku'); await p.click('[data-act=g-s-new][data-l=easy]'); await p.waitForTimeout(200);
    const board = await p.evaluate(() => { const r = state.games.sudoku, i = r.puzzle.indexOf('0'); state.game.sel = i; return r.board; });
    await p.evaluate(() => { state.tut = {k: 'sudoku', i: 0}; render(); });
    await p.keyboard.press('5'); await p.waitForTimeout(150);
    eq(await p.evaluate(() => state.games.sudoku.board), board, 'grid unchanged');
    ok(await noSideways(p), 'no sideways scroll at 360'); eq(p.errs, []); await p.ctx.close();
    const n = await mk({ w: 360, lang: 'en' }); await open(n, 'hanoi'); await n.waitForTimeout(300);
    await n.focus('[data-act="g-tut-open"][data-k="hanoi"]'); await n.keyboard.press('Enter'); await n.waitForTimeout(200);
    ok(await n.evaluate(() => document.activeElement.classList.contains('g-tut') && /How to play Tower of Hanoi/.test(document.querySelector('#games').textContent)), 'English: focus on the step');
    await n.keyboard.press('Escape'); await n.waitForTimeout(200);
    eq(await n.evaluate(() => [state.tut, document.activeElement.dataset.k]), [null, 'hanoi'], 'English: Escape returns to the game');
    eq(n.errs, []); await n.ctx.close(); });

  await test('tutorials: chess, sudoku, words, memory and logic each have three steps, then play returns to the game', async () => {
    const p = await mk({ w: 360 });
    const said = { chess: /كش مات في نقلة أو نقلتين/, sudoku: /لا يتكرّر رقم في صف/, words: /جذر من ثلاثة حروف/, memory: /لكل بطاقة زوج واحد/, logic: /سهل أو متوسط أو صعب/ };
    for (const k of Object.keys(said)){
      await open(p, k); await p.waitForTimeout(400);
      await p.click(`[data-act="g-tut-open"][data-k="${k}"]`); await p.waitForTimeout(200);
      ok(await p.evaluate(() => /1 من 3/.test(document.querySelector('#games').textContent)), `${k}: three steps`);
      ok(await p.evaluate(re => new RegExp(re).test(document.querySelector('#games').textContent), said[k].source), `${k}: the first step says the goal`);
      for (let i = 0; i < 3; i++){ await p.click('[data-act="g-tut-next"]'); await p.waitForTimeout(150); }
      eq(await p.evaluate(() => [state.tut, state.game && state.game.k]), [null, k], `${k}: play goes back to the game`);
      ok(await noSideways(p), `${k}: no sideways scroll at 360`);
    }
    eq(p.errs, []); await p.ctx.close();
    const n = await mk({ w: 360, lang: 'en' }); await open(n, 'sudoku'); await n.waitForTimeout(300);
    await n.click('[data-act="g-tut-open"][data-k="sudoku"]'); await n.waitForTimeout(200);
    ok(await n.evaluate(() => /How to play Sudoku/.test(document.querySelector('#games').textContent) && /1 of 3/.test(document.querySelector('#games').textContent)), 'English');
    eq(n.errs, []); await n.ctx.close(); });

  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
