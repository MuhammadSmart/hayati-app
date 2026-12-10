// Hayati 3.2 Life Roles (js/roles.js): optional setup, customizing, goals/milestones/commitments that reuse the existing
// records (one record can count for several roles), neutral progress, the optional weekly review, the Today card, role
// content through the discovery pipeline, storage and backups, broken or hostile records, accessibility. Synthetic data only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const T = '2026-12-05T13:10:00Z', TODAY = '2026-12-05'; // a Saturday: the week starts today
  const role = (o) => Object.assign({ name: '', tpl: 'custom', tag: 'self', vision: '', order: 1, status: 'active', links: [], notes: [], created: 1, updated: 1 }, o);
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: opts.w || 390, height: 900 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block', colorScheme: opts.dark ? 'dark' : 'light' });
    await ctx.clock.setFixedTime(new Date(T));
    const d = populated(TODAY); d.settings.explore = { interests: opts.interests || ['family', 'career', 'personal', 'science'] };
    if (opts.settings) Object.assign(d.settings, opts.settings); if (opts.roles) d.roles = opts.roles; if (opts.data) opts.data(d);
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#' + (opts.route || 'roles')); await settle(p, opts.wait || 1300); return p;
  };
  const S = (p, fn, arg) => p.evaluate(fn, arg);
  const openDetails = p => p.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; }));
  const text = p => p.locator('#main').innerText();

  await test('setup is optional: pick templates, write your own role, or choose "not now"', async () => {
    let p = await mk();
    /* #88 (intent change): the form is not the page. A first visit shows the roles that exist (none) and one action to add
       the first one; the setup form appears only when that action is taken. */
    eq(await p.locator('#role-setup').count(), 0, 'the setup form is not the page');
    ok(await p.locator('[data-act=role-setup-open]').isVisible(), 'one clear action to add the first role');
    await p.click('[data-act=role-setup-open]'); await settle(p, 150);
    ok(await p.locator('#role-setup').isVisible(), 'the action opens the setup');
    ok(await p.locator('[data-act=role-setup]').isDisabled(), 'nothing is created before a choice');
    eq(await p.locator('[data-act=role-tpl]').count(), 8, 'eight optional templates');
    await p.click('[data-act=role-tpl][data-k=father]'); await p.click('[data-act=role-tpl][data-k=worship]');
    eq(await p.locator('[data-act=role-tpl][aria-pressed=true]').count(), 2);
    await p.click('[data-act=role-setup]'); await settle(p, 250);
    const rs = await S(p, () => rolesArr().map(r => [r.tpl, r.name, r.order, r.status]));
    eq(rs, [['worship', 'عبد لله', 1, 'active'], ['father', 'أب', 2, 'active']], 'templates become roles, in template order');
    eq(await S(p, () => roleTagsFor(rolesArr()[1])), ['parent', 'family'], 'a template carries content tags');
    eq(await S(p, () => Object.keys(state.ygoals).length + Object.keys(state.goals).length), 1, 'templates add no goals by themselves (only the fixture goal exists)');
    eq(await p.locator('.role-card').count(), 2); eq(p.errs, []); await p.ctx.close();
    p = await mk();
    await p.click('[data-act=role-setup-open]'); await settle(p, 150);
    await p.click('[data-act=role-skip]'); await settle(p, 200);
    eq(await S(p, () => state.settings.rolesSkip), true); eq(await p.locator('#role-setup').count(), 0, '"not now" hides the setup');
    await p.click('[data-act=role-setup-open]'); await settle(p, 150); ok(await p.locator('#role-setup').isVisible(), 'and it can be opened later');
    await openDetails(p); await p.fill('#role-setup [data-form=role-add] input[name=name]', 'جار'); await p.selectOption('#role-setup [data-form=role-add] select[name=tag]', 'community');
    await p.click('#role-setup [data-form=role-add] button'); await settle(p, 250);
    eq(await S(p, () => rolesArr().map(r => [r.name, r.tpl, r.tag])), [['جار', 'custom', 'community']], 'a custom role with its own content tag');
    eq(await S(p, () => roleTagsFor(rolesArr()[0])), ['community']); eq(p.errs, []); await p.ctx.close(); });

  await test('customize: reorder, rename, pause, archive, reactivate; deleting a role keeps its linked records', async () => {
    const roles = { r1: role({ name: 'أب', tpl: 'father', order: 1, links: [{ k: 'task', id: 't2' }] }), r2: role({ name: 'مهندس', tpl: 'engineer', order: 2 }), r3: role({ name: 'نفسي', tpl: 'self', order: 3 }) };
    const p = await mk({ roles });
    eq(await S(p, () => rolesActive().map(r => r.id)), ['r1', 'r2', 'r3']);
    ok(await p.locator('[data-act=role-move][data-id=r1][data-d="-1"]').isDisabled(), 'the first role cannot move up');
    await p.click('[data-act=role-move][data-id=r1][data-d="1"]'); await settle(p, 200);
    eq(await S(p, () => rolesActive().map(r => r.id)), ['r2', 'r1', 'r3'], 'moved down one place');
    eq(await S(p, () => rolesRankCtx().map(x => x.tag)), ['worker', 'learner', 'parent', 'family', 'self'], 'earlier roles weigh more in ranking');
    await p.click('[data-act=role-open][data-id=r3]'); await settle(p, 200); await openDetails(p);
    await p.fill('[data-form=role-rename] input[name=name]', 'وقتي لنفسي'); await p.click('[data-form=role-rename] button'); await settle(p, 200);
    eq(await S(p, () => state.roles.r3.name), 'وقتي لنفسي');
    await openDetails(p); await p.click('[data-act=role-status][data-s=paused]'); await settle(p, 200);
    eq(await S(p, () => state.roles.r3.status), 'paused');
    ok(!(await S(p, () => rolesRankCtx().map(x => x.tag))).includes('self'), 'a paused role no longer shapes suggestions');
    await openDetails(p); await p.click('[data-act=role-status][data-s=archived]'); await settle(p, 150); eq(await S(p, () => state.roles.r3.status), 'archived');
    await openDetails(p); await p.click('[data-act=role-status][data-s=active]'); await settle(p, 150); eq(await S(p, () => state.roles.r3.status), 'active', 'and back to active');
    await p.click('[data-act=role-close]'); await settle(p, 150);
    await p.click('[data-act=role-open][data-id=r1]'); await settle(p, 150); await openDetails(p);
    await p.click('[data-act=role-del][data-id=r1]'); await settle(p, 100); eq(await S(p, () => !!state.roles.r1), true, 'the first tap only arms the delete');
    await openDetails(p); await p.click('[data-act=role-del][data-id=r1]'); await settle(p, 200);
    eq(await S(p, () => !!state.roles.r1), false, 'deleted'); eq(await S(p, () => state.tasks.t2.title), 'Reply to the landlord', 'the linked task is untouched');
    eq(p.errs, []); await p.ctx.close(); });

  await test('goals, milestones and commitments are the existing records; one goal counts for two roles without a copy', async () => {
    const roles = { r1: role({ name: 'أب', tpl: 'father', order: 1 }), r2: role({ name: 'زوج', tpl: 'husband', order: 2 }), r3: role({ name: 'مهندس', tpl: 'engineer', order: 3 }) };
    const p = await mk({ roles });
    await p.click('[data-act=role-open][data-id=r1]'); await settle(p, 200); await openDetails(p);
    await p.fill('[data-form=role-goal-add] input[name=title]', 'Read 12 books with the kids'); await p.selectOption('[data-form=role-goal-add] select[name=term]', 'long');
    await p.fill('[data-form=role-goal-add] input[name=target]', '12'); await p.fill('[data-form=role-goal-add] input[name=due]', '2026-12-31');
    await p.click('[data-form=role-goal-add] button.primary'); await settle(p, 200);
    const g = await S(p, () => ygoalsArr().filter(x => x.title === 'Read 12 books with the kids'));
    eq(g.length, 1, 'one year goal'); eq([g[0].term, g[0].due, g[0].year, g[0].metric, g[0].target], ['long', '2026-12-31', 2026, 'manual', 12]);
    eq(await S(p, id => roleLinks(state.roles.r1, 'ygoal'), null), [g[0].id], 'linked, not copied');
    await p.fill(`[data-form=ygoal-step-add][data-id="${g[0].id}"] input[name=t]`, 'First book this month'); await p.click(`[data-form=ygoal-step-add][data-id="${g[0].id}"] button`); await settle(p, 150);
    await p.click(`[data-act=ygoal-step][data-id="${g[0].id}"][data-i="0"]`); await settle(p, 150);
    eq(await S(p, id => state.ygoals[id].steps[0], g[0].id), { t: 'First book this month', done: true, d: TODAY }, 'a milestone records the day it was done');
    await p.click(`[data-act=ygoal-val][data-id="${g[0].id}"][data-d="1"]`); await settle(p, 150);
    ok((await text(p)).includes('1 / 12') || (await p.locator('.role-goal .num').first().innerText()).replace(/\s/g, '') === '1/12', 'progress toward the goal: 1 / 12');
    await p.fill('[data-form=role-commit-add] input[name=title]', 'Bedtime story'); await p.selectOption('[data-form=role-commit-add] select[name=cadence]', 'daily'); await p.click('[data-form=role-commit-add] button'); await settle(p, 200);
    const c = await S(p, () => goalsArr().find(x => x.title === 'Bedtime story'));
    eq([c.circle, c.cadence], ['family', 'daily'], 'a parent role commitment is a family goal'); ok(await S(p, id => peopleGoalsArr().some(x => x.id === id), c.id), 'so it also shows under People');
    await p.click(`[data-act=goal-check][data-id="${c.id}"]`); await settle(p, 150);
    eq(await S(p, id => state.goals[id].checkins, c.id), [TODAY], 'checked in on the shared record');
    ok(await S(p, () => roleWeek(roleById('r1'), weekStart(todayKey())).done.length >= 2), 'this week lists the milestone and the check-in');
    await p.click('[data-act=role-close]'); await p.click('[data-act=role-open][data-id=r2]'); await settle(p, 200);
    await p.selectOption('[data-form=role-link] select[name=x]', 'ygoal:' + g[0].id); await p.click('[data-form=role-link] button'); await settle(p, 200);
    eq(await S(p, () => roleLinks(state.roles.r2, 'ygoal')), [g[0].id], 'the same goal now belongs to a second role');
    eq(await S(p, () => ygoalsArr().filter(x => x.title === 'Read 12 books with the kids').length), 1, 'still one record');
    ok((await p.locator('.role-goal').first().innerText()).includes('Read 12 books with the kids'), 'shown in the second role with the same progress');
    await p.click('[data-act=role-close]'); await p.click('[data-act=role-open][data-id=r3]'); await settle(p, 200);
    await p.fill('[data-form=role-commit-add] input[name=title]', 'Code review hour'); await p.click('[data-form=role-commit-add] button'); await settle(p, 200);
    const w = await S(p, () => goalsArr().find(x => x.title === 'Code review hour'));
    eq(w.circle, 'self', 'a work commitment stays out of People'); ok(!(await S(p, id => peopleGoalsArr().some(x => x.id === id), w.id)), 'not counted as a people goal');
    await p.fill('[data-form=role-task-add] input[name=title]', 'Prepare the design review'); await p.fill('[data-form=role-task-add] input[name=due]', TODAY); await p.click('[data-form=role-task-add] button'); await settle(p, 200);
    const t = await S(p, () => tasksArr().find(x => x.title === 'Prepare the design review'));
    ok(t && t.status === 'todo' && t.due === TODAY, 'a normal task in the task list'); eq(await S(p, () => roleLinks(state.roles.r3, 'task').length), 1);
    eq(p.errs, []); await p.ctx.close(); });

  await test('progress is about goals, never a grade; an empty week is "fine"; the weekly review is optional and saved per week', async () => {
    const roles = { r1: role({ name: 'ابن', tpl: 'son', order: 1 }) };
    const p = await mk({ roles });
    const list = await text(p);
    ok(!/%|\/ ?100|درجة|score/i.test(list), 'no percentage or score of the person on the roles list');
    await p.click('[data-act=role-open][data-id=r1]'); await settle(p, 200);
    const det = await text(p);
    ok(det.includes('ده عادي'), 'an empty week is described as normal'); ok(!/%|\/ ?100|score/i.test(det), 'no score on the role page');
    eq(await p.locator('#role-review').count(), 0, 'the weekly review is off by default');
    await p.click('[data-act=role-close]'); await openDetails(p); await p.check('[data-change=role-weekly]'); await settle(p, 200);
    eq(await S(p, () => state.settings.rolesWeekly), true); ok(await p.locator('#role-review').isVisible(), 'turned on in the role settings');
    ok((await p.locator('#role-review').innerText()).includes('وده عادي'), 'no records is not a failure');
    await p.fill('#role-review textarea[data-change=role-week]', 'Visit on Friday'); await p.locator('#role-review textarea[data-change=role-week]').dispatchEvent('change'); await settle(p, 200);
    eq(await S(p, () => state.reviews['2026-12-05'].roles), { r1: 'Visit on Friday' }, 'priority stored in this week\'s review record');
    await settle(p, 700); await p.reload(); await settle(p, 1200); /* writes are flushed 500 ms after the last change */
    eq(await p.locator('#role-review textarea').inputValue(), 'Visit on Friday', 'kept after a reload');
    await p.click('[data-act=role-open][data-id=r1]'); await settle(p, 150);
    await p.fill('[data-form=role-note-add] textarea', 'He liked the call today'); await p.click('[data-form=role-note-add] button'); await settle(p, 150);
    eq(await S(p, () => state.roles.r1.notes), [{ d: TODAY, t: 'He liked the call today' }], 'a dated reflection');
    await p.fill('[data-change=role-vision]', 'Patient and present'); await p.locator('[data-change=role-vision]').dispatchEvent('change'); await settle(p, 150);
    eq(await S(p, () => state.roles.r1.vision), 'Patient and present');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Today card: compact, up to three roles, one next step each, acts on the shared record, customizable', async () => {
    const goals = { gw: { title: 'Call my mother', who: '', circle: 'family', cadence: 'daily', checkins: [], created: 2 } };
    const roles = { r1: role({ name: 'ابن', tpl: 'son', order: 1, links: [{ k: 'goal', id: 'gw' }] }), r2: role({ name: 'مهندس', tpl: 'engineer', order: 2, links: [{ k: 'task', id: 't2' }] }),
      r3: role({ name: 'نفسي', tpl: 'self', order: 3 }), r4: role({ name: 'عبد لله', tpl: 'worship', order: 4 }) };
    let p = await mk({ roles, route: 'today', data: d => Object.assign(d.goals, goals) });
    /* #74 and the owner's decision: the roles card is not on the home by default. It is switched on from
       Personalization, and this test covers the card itself, so it turns it on first. */
    eq(await p.locator('#roles-today').count(), 0, 'not on Today by default');
    await p.evaluate(() => { location.hash = '#personalize'; }); await p.waitForTimeout(800);
    await p.evaluate(() => { state.custToday = true; render(); }); await p.waitForTimeout(300);
    await p.click('[data-act="cust-card"][data-id="roles"]'); await p.waitForTimeout(300);
    await p.goto(url + '#today'); await p.waitForTimeout(1200);
    ok(await p.locator('#roles-today').isVisible(), 'shown on Today once it is switched on');
    eq(await p.locator('#roles-today .role-row').count(), 3, 'three roles at most');
    const rows = await p.locator('#roles-today .role-row').allInnerTexts();
    ok(rows[0].includes('Call my mother') && rows[1].includes('Reply to the landlord'), 'the next step for each role: ' + JSON.stringify(rows));
    await p.click('#roles-today [data-act=goal-check][data-id=gw]'); await settle(p, 200);
    eq(await S(p, () => state.goals.gw.checkins), [TODAY], 'checked from Today, recorded on the commitment');
    await S(p, () => saveSettings({ rolesToday: ['r4'] })); await settle(p, 150);
    eq(await p.locator('#roles-today .role-row').count(), 1, 'the person chooses which roles appear');
    ok((await p.locator('#roles-today').innerText()).includes('عبد لله'));
    await S(p, () => { state.roles.r4.status = 'paused'; render(); }); await settle(p, 150);
    eq(await p.locator('#roles-today').count(), 0, 'a paused role leaves Today');
    await S(p, () => saveSettings({ rolesToday: undefined, todayHidden: ['roles'] })); await settle(p, 150);
    eq(await p.locator('#roles-today').count(), 0, 'the whole card can be hidden'); eq(p.errs, []); await p.ctx.close();
    p = await mk({ route: 'today' }); eq(await p.locator('#roles-today').count(), 0, 'no roles, no card'); eq(p.errs, []); await p.ctx.close();
    p = await mk({ roles, route: 'today', settings: { todayOrder: ['priorities', 'timeline', 'quran'] } });
    /* #74: priorities moved to Work, so the card roles used to follow is the contextual one that took its place */
    eq(await S(p, () => { const o = todayOrder(); return o.indexOf('roles') - o.indexOf('context'); }), 1, 'a saved order that names priorities puts roles right after the contextual card');
    await p.ctx.close(); });

  await test('role content goes through the same pipeline: interests only, nothing consumed, role tags first', async () => {
    const roles = { r1: role({ name: 'أب', tpl: 'father', order: 1 }) };
    let p = await mk({ roles, interests: ['family', 'career', 'personal'] });
    await p.click('[data-act=role-open][data-id=r1]'); await settle(p, 1500); await S(p, () => render()); await settle(p, 300);
    const recs = await S(p, () => (state.roleRecs.r1 || []).map(id => { const it = exGet(id); return { id, cat: it.category, tags: HayatiExplore.roleTagsOf(it).tags }; }));
    eq(recs.length, 3, 'three suggestions'); ok(recs.every(x => ['family', 'career', 'personal'].includes(x.cat)), 'from the interests only: ' + JSON.stringify(recs));
    ok(recs.every(x => x.tags.some(t => ['parent', 'family'].includes(t))), 'each one fits the role');
    const first = recs[0].id; await S(p, id => { libTouch(id, 'opened'); state.roleRecs = null; render(); }, first); await settle(p, 200);
    ok(!(await S(p, () => state.roleRecs.r1)).includes(first), 'an opened item is never suggested again');
    await p.click('[data-act=role-more-content]'); await settle(p, 500);
    eq(await S(p, () => [location.hash, state.exRole]), ['#explore', 'r1'], '"more" opens Explore filtered by the role');
    const set = await S(p, () => ((state.exSet || {}).ids || []).map(id => HayatiExplore.roleTagsOf(exGet(id)).tags));
    ok(set.length && set.every(t => t.some(x => ['parent', 'family'].includes(x))), 'the Explore set respects the role filter'); eq(p.errs, []); await p.ctx.close();
    p = await mk({ roles, interests: ['science'] });
    await p.click('[data-act=role-open][data-id=r1]'); await settle(p, 1500); await S(p, () => render()); await settle(p, 300);
    eq(await S(p, () => (state.roleRecs.r1 || []).length), 0, 'a role never brings in a topic outside the interests');
    ok(await p.locator('[data-act=ex-add-interest][data-c=family]').count() === 1, 'it offers to add the topic instead');
    await p.click('[data-act=ex-add-interest][data-c=family]'); await settle(p, 400); await S(p, () => { state.roleRecs = null; location.hash = '#roles'; }); await settle(p, 300);
    await S(p, () => { state.roleOpen = 'r1'; render(); }); await settle(p, 300);
    ok(await S(p, () => state.settings.explore.interests.includes('family') && (state.roleRecs.r1 || []).length > 0), 'after adding it, suggestions appear');
    eq(p.errs, []); await p.ctx.close(); });

  await test('storage: roles survive reloads and backups; broken or hostile records never break the page', async () => {
    const roles = { r1: role({ name: '<img src=x onerror="window.__x=1">', order: 1, vision: '<script>window.__y=1</script>', notes: [{ d: TODAY, t: '<b>bold</b>' }] }) };
    let p = await mk({ roles });
    ok(await S(p, () => typeof window.__x === 'undefined' && typeof window.__y === 'undefined'), 'names and visions are escaped');
    await p.click('[data-act=role-open][data-id=r1]'); await settle(p, 200);
    eq(await p.locator('#main b:text("bold")').count(), 0, 'reflections are escaped'); ok(await S(p, () => typeof window.__x === 'undefined'));
    const bk = await S(p, async () => { const b = await buildBackup(); const v = validateBackup(JSON.parse(JSON.stringify(b))); return { has: !!b.roles.r1, ok: v.ok, kept: !!v.clean.roles.r1, n: v.summary.roles }; });
    eq(bk, { has: true, ok: true, kept: true, n: 1 }, 'roles travel with the backup and pass validation');
    const imp = await S(p, async () => { const b = await buildBackup(); const v = validateBackup(JSON.parse(JSON.stringify(b))); state.roles = {}; state.importData = v; await applyImport('replace'); return Object.keys(state.roles); });
    eq(imp, ['r1'], 'restored by a replace import'); await p.ctx.close();
    p = await mk({ roles: { a: 'not a role', b: { name: 5, links: 'bad', notes: 7, status: 'active' }, c: { name: 'ok', order: 2, links: [null, { k: 'task', id: 5 }, { k: 'ygoal', id: 'missing' }], notes: [null, { d: 'x', t: 3 }] } } });
    eq(await p.locator('.role-card').count(), 2, 'non-object records are skipped');
    await p.click('[data-act=role-open][data-id=c]'); await settle(p, 200); ok(await p.locator('h1').innerText() === 'ok', 'a damaged role still opens');
    await p.click('[data-act=role-close]'); await p.click('[data-act=role-open][data-id=b]'); await settle(p, 200);
    await p.goto(url + '#today'); await settle(p, 400);
    eq(p.errs, [], 'no errors with broken records'); await p.ctx.close(); });

  await test('startup: js/roles.js is not loaded without roles; with roles it is there before the first screen; a failed load never blocks', async () => {
    const watch = p => { p.rolesReq = 0; p.on('request', r => { if (/\/js\/roles\.js/.test(r.url())) p.rolesReq++; }); };
    let p = await mk({ route: 'today' }); watch(p); await p.reload(); await settle(p, 900);
    eq(p.rolesReq, 0, 'a profile without roles never downloads js/roles.js'); eq(await S(p, () => document.querySelectorAll('link[rel=preload][href="js/roles.js"]').length), 0, 'not even a preload');
    eq(await S(p, () => typeof viewRoles), 'undefined', 'nor parses it');
    /* the home is the prayer card, the free-time card and the contextual card since #74, so "renders as before" is three */
    ok(await p.locator('#main .card').count() >= 2, 'Today still renders its own cards without roles'); eq(await p.locator('#roles-today').count(), 0);
    await p.goto(url + '#roles'); await settle(p, 600);
    eq(p.rolesReq, 1, 'opening the Roles page loads it once'); ok(await p.locator('[data-act=role-setup-open]').isVisible(), 'and shows the page with one action to add a role'); eq(p.errs, []); await p.ctx.close();
    const roles = { r1: role({ name: 'أب', tpl: 'father', tag: 'parent', order: 1 }) };
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(T));
    const d = populated(TODAY); d.settings.explore = { interests: ['family'] }; d.roles = roles;
    await ctx.addInitScript(x => { localStorage.setItem('hayati-v1', x); window.__shown = [];
      new MutationObserver(() => { const el = document.getElementById('main'); if (el && el.querySelector('.card') && el.style.visibility !== 'hidden') window.__shown.push({ roles: !!el.querySelector('#roles-today'), loaded: typeof viewRoles === 'function' }); }).observe(document, { childList: true, subtree: true }); }, JSON.stringify(d));
    p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#today'); await settle(p, 1200);
    const shown = await S(p, () => window.__shown); ok(shown.length > 0, 'Today was shown');
    /* #74 and the owner's decision: the roles card is off on the home by default, so it is never drawn and cannot
       jump when js/roles.js arrives. The claim this line can still make is that none is drawn at all. */
    eq(shown.filter(x => x.roles), [], 'no roles card is drawn on Today by default, so nothing jumps when js/roles.js arrives');
    eq(await S(p, () => !!document.querySelector('link[rel=preload][href="js/roles.js"]')), true, 'stored roles start the download early (preload)');
    await p.goto(url + '#explore'); await settle(p, 500);
    eq(await S(p, () => exCtx().roles.map(x => x.tag).sort()), ['family', 'parent'], 'so the first Explore set is ranked with the roles'); eq(p.errs, []); await p.close();
    p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.route('**/js/roles.js', r => r.abort());
    await p.goto(url + '#today'); await settle(p, 1200);
    ok(await p.locator('#main .card').count() >= 2, 'if js/roles.js cannot load, Today still renders its own cards');
    await p.goto(url + '#roles'); await settle(p, 400);
    ok(/ما اتحمّلتش/.test(await text(p)), 'the Roles page says it did not load'); ok(await p.locator('[data-act=roles-retry]').isVisible(), 'with a retry');
    await p.unroute('**/js/roles.js'); await p.click('[data-act=roles-retry]'); await settle(p, 600);
    ok(await p.locator('.role-card').count() === 1, 'retry loads the page with the stored role');
    eq(await S(p, () => Object.keys(JSON.parse(localStorage.getItem('hayati-v1')).roles)), ['r1'], 'and nothing was lost'); eq(p.errs, []); await ctx.close(); });

  await test('axe: no critical or serious issues on the roles pages and the Today card (light and dark)', async () => {
    const axeSrc = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'), found = [];
    const goals = { gw: { title: 'Call my mother', who: '', circle: 'family', cadence: 'daily', checkins: [], created: 2 } };
    const roles = { r1: role({ name: 'ابن', tpl: 'son', order: 1, links: [{ k: 'goal', id: 'gw' }] }), r2: role({ name: 'مهندس', tpl: 'engineer', order: 2, status: 'paused' }) };
    for (const dark of [false, true]){
      for (const [name, o] of [['setup', {}], ['list', { roles, settings: { rolesWeekly: true } }], ['today', { roles, route: 'today' }]]){
        const p = await mk(Object.assign({ dark, data: d => Object.assign(d.goals, goals) }, o)); await p.evaluate(axeSrc);
        const scan = async label => { const v = await p.evaluate(async () => (await axe.run(document.getElementById('main'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'critical' || x.impact === 'serious').map(x => x.id + ' ' + x.nodes.length + ' ' + x.nodes[0].target.join(' ')));
          v.forEach(x => found.push(`${dark ? 'dark' : 'light'} ${label}: ${x}`)); };
        await openDetails(p); await scan(name);
        if (name === 'list'){ await p.click('[data-act=role-open][data-id=r1]'); await settle(p, 300); await openDetails(p); await scan('detail'); }
        await p.ctx.close();
      }
    }
    eq(found, [], 'axe'); });

  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
