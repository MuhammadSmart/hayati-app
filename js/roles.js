/* أدواري / My roles (Hayati 3.2). Loaded on demand by needRoles() in js/app.js (a role is stored, or #roles is opened),
   after every shell script; shares the global scope.
   A role (عبد لله، أب، زوج…) keeps a vision, reflections and LINKS to records that already exist elsewhere: year goals with
   their milestones (ygoals), recurring commitments (goals), tasks, courses, learning paths and the built-in trackers
   (prayers, Quran, adhkar, gym, fasting, hifz). One record can be linked to several roles; nothing is ever copied.
   Progress is shown per goal (value against target, milestones done) and as what was recorded. It is never a score of
   the person as a parent, spouse or Muslim, and a week without records says so plainly: a missing record is not a failure.
   Storage: state.roles[id] = {name, tpl, tag, vision, order, status: active|paused|archived, links: [{k, id}], notes: [{d, t}],
   created, updated}. Settings: rolesToday [ids] | undefined, rolesWeekly bool, rolesSkip bool. Weekly priorities live in
   the weekly review record: reviews[weekStart].roles[roleId]. Everything stays on the device and travels with backups. */

const ROLE_TAG_L = {self: ["نفسي", "Myself"], worshipper: ["العبادة", "Worship"], spouse: ["الزواج", "Marriage"], parent: ["التربية", "Parenting"], child: ["بر الوالدين", "Caring for parents"],
  family: ["العيلة", "Family"], friend: ["الأصحاب", "Friends"], worker: ["الشغل", "Work"], learner: ["طلب العلم", "Learning"], community: ["المجتمع", "Community"]};
/* optional starting points; every name, vision and goal can be changed. Suggestions are only offered, never added by themselves. */
const ROLE_TPLS = [
  {k: "worship", ar: "عبد لله", en: "A servant of Allah", tags: ["worshipper"], acts: ["prayers", "quran", "adhkar"],
    sug: [{ar: "ختمة قرآن السنة دي", en: "Finish the Quran this year", kind: "goal", metric: "khatma", target: 1, term: "long"}, {ar: "أذكار الصباح والمساء", en: "Morning and evening adhkar", kind: "commit", cad: "daily"}]},
  {k: "father", ar: "أب", en: "Father", tags: ["parent", "family"],
    sug: [{ar: "وقت مع الولاد من غير موبايل", en: "Time with the children, phones away", kind: "commit", cad: "weekly"}, {ar: "نقرا قصة سوا", en: "Read a story together", kind: "commit", cad: "weekly"}]},
  {k: "husband", ar: "زوج", en: "Husband", tags: ["spouse", "family"], sug: [{ar: "وقت لينا إحنا الاتنين", en: "Time for the two of us", kind: "commit", cad: "weekly"}]},
  {k: "son", ar: "ابن", en: "Son", tags: ["child", "family"], sug: [{ar: "أكلّم والدي ووالدتي", en: "Call my parents", kind: "commit", cad: "daily"}, {ar: "أزور والدي ووالدتي", en: "Visit my parents", kind: "commit", cad: "weekly"}]},
  {k: "brother", ar: "أخ", en: "Brother", tags: ["family"], sug: [{ar: "أطمّن على إخواتي", en: "Check on my siblings", kind: "commit", cad: "weekly"}]},
  {k: "engineer", ar: "مهندس", en: "Engineer", tags: ["worker", "learner"], sug: [{ar: "أخلّص كورس في مجالي", en: "Finish a course in my field", kind: "goal", metric: "manual", target: 1, term: "short"}]},
  {k: "seeker", ar: "طالب علم", en: "Seeker of knowledge", tags: ["learner", "worshipper"], acts: ["hifz"], sug: [{ar: "درس علم كل أسبوع", en: "A lesson of knowledge every week", kind: "commit", cad: "weekly"}]},
  {k: "self", ar: "نفسي", en: "Myself", tags: ["self"], acts: ["gym"], sug: [{ar: "وقت لنفسي: قراية أو مشي", en: "Time for myself: reading or a walk", kind: "commit", cad: "weekly"}]}];
const roleTpl = k => ROLE_TPLS.find(t => t.k === k) || null;
/* the built-in trackers a role can show (read-only numbers for the week; they are recorded on their own screens) */
const ROLE_ACTS = {
  prayers: {ar: "الصلوات المسجّلة", en: "Prayers logged", week: ks => ks.reduce((a, k) => a + PRAYERS.filter(x => { const v = ((state.days[k] || {}).prayers || {})[x.k]; return v && v !== "missed"; }).length, 0), href: "#prayers"},
  quran: {ar: "صفحات قرآن", en: "Quran pages", week: ks => ks.reduce((a, k) => a + (quranOf(k).read || 0), 0), href: "#quran"},
  adhkar: {ar: "أيام فيها أذكار", en: "Days with adhkar", week: ks => ks.filter(k => { const a = (state.days[k] || {}).adhkar || {}; return a.morning || a.evening; }).length, href: "#adhkar"},
  gym: {ar: "أيام تمرين", en: "Workout days", week: ks => ks.filter(k => (((state.days[k] || {}).workout || {}).ex || []).length).length, href: "#gym"},
  fast: {ar: "أيام صيام", en: "Fasting days", week: ks => ks.filter(k => (state.days[k] || {}).fast).length, href: "#prayers"},
  hifz: {ar: "آيات محفوظة (الإجمالي)", en: "Ayahs memorized (total)", week: () => hifzTotal(S().hifz || {}), total: true, href: "#quran"}};
const ROLE_LINK_KINDS = ["ygoal", "goal", "task", "course", "path", "act"];

/* ---------- data ---------- */
const rolesArr = () => Object.entries(state.roles || {}).filter(([, r]) => isObj(r)).map(([id, r]) => Object.assign({id}, r)).sort((a, b) => (a.order || 0) - (b.order || 0) || (a.created || 0) - (b.created || 0));
const rolesActive = () => rolesArr().filter(r => (r.status || "active") === "active");
const roleById = id => { const r = (state.roles || {})[id]; return isObj(r) ? Object.assign({id}, r, {status: r.status || "active"}) : null; };
const roleName = r => (typeof r.name === "string" && r.name.trim()) || (roleTpl(r.tpl) ? L(roleTpl(r.tpl).ar, roleTpl(r.tpl).en) : L("دور", "Role"));
const arrOf = x => Array.isArray(x) ? x : []; /* a restored backup may carry anything: never trust a shape */
/* the content tags a role stands for: its template's, or the one chosen for a custom role */
const roleTagsFor = r => { const t = roleTpl(r.tpl); return t ? t.tags : HayatiExplore.ROLE_TAGS.includes(r.tag) ? [r.tag] : ["self"]; };
function rolePut(id, patch){ const cur = (state.roles || {})[id]; if (!cur) return; put("roles/" + id, Object.assign({}, cur, patch, {updated: Date.now()})); }
const roleLinks = (r, k) => arrOf(r.links).filter(x => x && x.k === k && typeof x.id === "string").map(x => x.id);
function roleLink(id, k, rid){ const r = (state.roles || {})[id]; if (!r || !ROLE_LINK_KINDS.includes(k)) return; const links = arrOf(r.links).filter(x => x && !(x.k === k && x.id === rid)).concat([{k, id: rid}]).slice(-200); rolePut(id, {links}); }
/* for ranking (3.2): active roles in the order the person put them, earlier ones weigh a little more */
function rolesRankCtx(){
  const out = [], seen = new Map();
  rolesActive().forEach((r, i) => { const w = Math.max(0.5, 1 - i * 0.15); roleTagsFor(r).forEach(tag => { if (!seen.has(tag) || seen.get(tag).w < w){ const x = {tag, w, name: roleName(r)}; seen.set(tag, x); } }); });
  seen.forEach(x => out.push(x)); return out;
}
/* words from the titles of the active roles' open goals: an item about the same thing ranks a little higher */
function rolesGoalWords(){
  const w = new Set();
  rolesActive().forEach(r => roleLinks(r, "ygoal").forEach(id => { const g = state.ygoals[id]; if (g && !(goalValue(Object.assign({id}, g)) >= (+g.target || 1))) HayatiExplore.wordsOf(g.title).forEach(x => w.add(x)); }));
  return [...w].slice(0, 40);
}
const roleWeekDays = ws => Array.from({length: 7}, (_, i) => addDays(ws, i)).filter(k => k <= todayKey());
/* what was recorded for a role in one week (Saturday to Friday): a tally, never a grade */
function roleWeek(r, ws){
  const we = addDays(ws, 6), inW = d => d && d >= ws && d <= we, days = roleWeekDays(ws), out = {done: [], notes: [], acts: []};
  roleLinks(r, "task").forEach(id => { const t = state.tasks[id]; if (t && t.status === "done" && inW(t.doneAt)) out.done.push({ar: `مهمة: ${t.title}`, en: `Task: ${t.title}`}); });
  roleLinks(r, "goal").forEach(id => { const g = state.goals[id]; const n = g ? (g.checkins || []).filter(inW).length : 0; if (n) out.done.push({ar: `${g.title} (${toArDigits(n)} ${n === 1 ? "مرة" : "مرات"})`, en: `${g.title} (${n} ${n === 1 ? "time" : "times"})`}); });
  roleLinks(r, "ygoal").forEach(id => { const g = state.ygoals[id]; (g ? g.steps || [] : []).forEach(s => { if (s.done && inW(s.d)) out.done.push({ar: `خطوة: ${s.t}`, en: `Milestone: ${s.t}`}); }); });
  roleLinks(r, "course").forEach(id => { const c = state.courses[id]; const n = c ? (c.log || []).filter(inW).length : 0; if (n) out.done.push({ar: `${c.title}: ${toArDigits(n)} ${n === 1 ? "درس" : "دروس"}`, en: `${c.title}: ${n} lesson${n === 1 ? "" : "s"}`}); });
  roleLinks(r, "act").forEach(id => { const a = ROLE_ACTS[id]; if (a) out.acts.push({id, n: a.week(days), a}); });
  out.notes = arrOf(r.notes).filter(n => n && inW(n.d) && typeof n.t === "string");
  return out;
}
/* the one next step for Today's card: something due, a commitment still open this period, or the next milestone */
function roleNext(r){
  const k = todayKey();
  const tasks = roleLinks(r, "task").map(id => [id, state.tasks[id]]).filter(([, t]) => t && t.status !== "done");
  const due = tasks.filter(([, t]) => t.due && t.due <= k).sort((a, b) => String(a[1].due).localeCompare(String(b[1].due)))[0];
  if (due) return {act: `<button class="check" data-act="task-toggle" data-id="${esc(due[0])}" aria-label="${L("تم", "Done")}: ${esc(due[1].title)}"></button>`, t: due[1].title, k: L("مهمة", "Task")};
  const open = roleLinks(r, "goal").map(id => [id, state.goals[id]]).find(([id, g]) => g && g.cadence !== "once" && !goalDoneNow(Object.assign({id}, g)));
  if (open) return {act: `<button class="check" data-act="goal-check" data-id="${esc(open[0])}" aria-label="${L("تم", "Done")}: ${esc(open[1].title)}"></button>`, t: open[1].title, k: cadLabel(open[1])};
  for (const id of roleLinks(r, "ygoal")){ const g = state.ygoals[id], steps = g ? g.steps || [] : [], i = steps.findIndex(s => !s.done);
    if (i >= 0) return {act: `<button class="check" data-act="ygoal-step" data-id="${esc(id)}" data-i="${i}" aria-label="${L("تم", "Done")}: ${esc(steps[i].t)}"></button>`, t: steps[i].t, k: L("خطوة", "Milestone")}; }
  if (tasks.length) return {act: `<button class="check" data-act="task-toggle" data-id="${esc(tasks[0][0])}" aria-label="${L("تم", "Done")}: ${esc(tasks[0][1].title)}"></button>`, t: tasks[0][1].title, k: L("مهمة", "Task")};
  return null;
}

/* ---------- Today: a compact card (on/off and order in Today's settings; which roles in the Roles page) ---------- */
function rolesTodayCard(){
  const act = rolesActive(); if (!act.length) return "";
  const pick = Array.isArray(S().rolesToday) ? act.filter(r => S().rolesToday.includes(r.id)) : act.slice(0, 3);
  if (!pick.length) return "";
  const row = r => { const n = roleNext(r);
    return `<div class="item role-row">${n ? n.act : `<span class="role-dot" aria-hidden="true"></span>`}<div class="t"><b><bdi>${esc(roleName(r))}</bdi></b> <span class="small muted meta">${n ? `${esc(n.k)}: <bdi>${esc(n.t)}</bdi>` : L("مفيش خطوة جاية محددة", "No next step set")}</span></div>
      <button type="button" class="btn sm ghost" data-act="role-open" data-id="${esc(r.id)}">${n ? "›" : L("حدد خطوة ›", "Set one ›")}</button></div>`; };
  return `<section class="card c12 roles-today" id="roles-today"><h2>${L("أدواري", "My roles")} <span class="right"><a class="btn sm ghost" href="#roles">${L("كل الأدوار", "All roles")}</a></span></h2><div class="list">${pick.map(row).join("")}</div></section>`;
}

/* ---------- the Roles page ---------- */
function viewRoles(){
  if (state.roleOpen){ const r = roleById(state.roleOpen); if (r) return roleDetail(r); state.roleOpen = null; }
  const all = rolesArr(), act = all.filter(r => r.status === "active" || !r.status), paused = all.filter(r => r.status === "paused"), arch = all.filter(r => r.status === "archived");
  const head = `<div class="daybar"><div><h1>${L("أدواري", "My roles")}</h1><div class="sub">${L("الأدوار اللي بتعيشها، ورؤيتك وأهدافك في كل دور. التقدم هنا عن أهدافك إنت، مش حكم عليك كأب أو زوج أو مسلم، واليوم اللي مفيهوش تسجيل مش تقصير.", "The roles you live, with your vision and goals for each. Progress here is about your own goals, never a verdict on you as a parent, spouse or Muslim, and a day without records is not a shortcoming.")}</div></div></div>`;
  /* #88: the form is not the page. With no roles the page carries the roles that exist (none) and one action to add the
     first; the setup form appears only when that action is taken. */
  if (!all.length) return head + rolesSetup(true);
  const card = (r, i, list) => { const w = roleWeek(r, weekStart(todayKey())), goals = roleLinks(r, "ygoal").filter(id => state.ygoals[id]).length, commits = roleLinks(r, "goal").filter(id => state.goals[id]).length;
    const facts = [goals ? L(`${toArDigits(goals)} ${goals === 1 ? "هدف" : "أهداف"}`, `${goals} goal${goals === 1 ? "" : "s"}`) : "", commits ? L(`${toArDigits(commits)} ${commits === 1 ? "التزام" : "التزامات"}`, `${commits} commitment${commits === 1 ? "" : "s"}`) : "", w.done.length ? L(`${toArDigits(w.done.length)} اتسجّل الأسبوع ده`, `${w.done.length} recorded this week`) : ""].filter(Boolean);
    return `<div class="card role-card ${r.status === "active" || !r.status ? "" : "muted-card"}"><div class="row"><button type="button" class="role-name" data-act="role-open" data-id="${esc(r.id)}"><b>${esc(roleName(r))}</b>${r.status === "paused" ? ` <span class="chip">${L("متوقف مؤقتًا", "Paused")}</span>` : r.status === "archived" ? ` <span class="chip">${L("في الأرشيف", "Archived")}</span>` : ""}</button><span class="spacer"></span>
      ${r.status === "active" || !r.status ? `<button type="button" class="btn sm ghost" data-act="role-move" data-id="${esc(r.id)}" data-d="-1" ${i === 0 ? "disabled" : ""} aria-label="${L("لفوق", "Move up")}: ${esc(roleName(r))}">↑</button><button type="button" class="btn sm ghost" data-act="role-move" data-id="${esc(r.id)}" data-d="1" ${i === list.length - 1 ? "disabled" : ""} aria-label="${L("لتحت", "Move down")}: ${esc(roleName(r))}">↓</button>` : ""}</div>
      ${r.vision ? `<p class="small role-vision">${esc(r.vision.slice(0, 160))}${r.vision.length > 160 ? "…" : ""}</p>` : ""}<div class="small muted">${facts.join(" · ") || L("لسه مفيش أهداف أو التزامات. افتح الدور وضيف اللي يناسبك.", "No goals or commitments yet. Open the role to add what suits you.")}</div></div>`; };
  return head + `<div class="roles-list">${act.map((r, i) => card(r, i, act)).join("")}</div>
    ${rolesWeeklyReview(act)}
    <details class="card" ${state.roleAddOpen ? "open" : ""}><summary><b>${L("ضيف دور", "Add a role")}</b></summary>${roleAddForm()}</details>
    ${paused.length ? `<details class="ex-sec"><summary><b>${L(`متوقف مؤقتًا (${toArDigits(paused.length)})`, `Paused (${paused.length})`)}</b></summary><div class="roles-list" style="margin-top:8px">${paused.map((r, i) => card(r, i, paused)).join("")}</div></details>` : ""}
    ${arch.length ? `<details class="ex-sec"><summary><b>${L(`الأرشيف (${toArDigits(arch.length)})`, `Archive (${arch.length})`)}</b></summary><div class="roles-list" style="margin-top:8px">${arch.map((r, i) => card(r, i, arch)).join("")}</div></details>` : ""}
    ${rolesSettings(act)}`;
}
/* optional first setup: pick any templates (or none), or write your own */
function rolesSetup(skipped){
  const pick = state.roleTplPick || new Set();
  if (skipped && !state.roleSetupOpen) return `<section class="card role-empty"><h2>${L("مفيش أدوار لسه", "No roles yet")}</h2><p style="margin:0 0 10px">${L("الأدوار اختيارية، وتقدر تبدأها وقت ما تحب.", "Roles are optional; start whenever you like.")}</p><button type="button" class="btn primary" data-act="role-setup-open">${L("ضيف أول دور", "Add your first role")}</button></section>`;
  return `<section class="card role-setup" id="role-setup"><h2>${L("إيه الأدوار اللي بتعيشها؟", "Which roles do you live?")}</h2>
    <p class="small muted" style="margin:0 0 10px">${L("اختار اللي يناسبك (تقدر تغيّر الأسامي بعدين)، أو اكتب دورك بنفسك. ده اختياري تمامًا.", "Pick what fits (you can rename them later), or write your own. Entirely optional.")}</p>
    <div class="ex-chips">${ROLE_TPLS.map(t => `<button type="button" class="ex-chip" data-act="role-tpl" data-k="${t.k}" aria-pressed="${pick.has(t.k)}">${L(t.ar, t.en)}</button>`).join("")}</div>
    <div class="row" style="gap:8px;margin-top:12px"><button type="button" class="btn primary" data-act="role-setup" ${pick.size ? "" : "disabled"}>${L(pick.size ? `ابدأ بـ ${toArDigits(pick.size)}` : "اختار دور على الأقل", pick.size ? `Start with ${pick.size}` : "Pick at least one")}</button><button type="button" class="btn ghost" data-act="role-skip">${L("مش دلوقتي", "Not now")}</button></div>
    <details style="margin-top:12px"><summary class="small">${L("أو اكتب دور بنفسك", "Or write your own")}</summary>${roleAddForm()}</details></section>`;
}
function roleTagSelect(sel){ return `<select name="tag" aria-label="${L("الدور ده عن إيه؟", "What is this role about?")}">${Object.entries(ROLE_TAG_L).map(([k, v]) => `<option value="${k}" ${sel === k ? "selected" : ""}>${L(v[0], v[1])}</option>`).join("")}</select>`; }
function roleAddForm(){
  return `<form class="inline" data-form="role-add" style="margin-top:10px"><input type="text" name="name" required maxlength="60" placeholder="${L("مثلًا: جار، مدرّس، صاحب", "e.g. Neighbour, Teacher, Friend")}" aria-label="${L("اسم الدور", "Role name")}">${roleTagSelect("self")}<button class="btn primary">${L("ضيف", "Add")}</button></form>
    <p class="small muted" style="margin:6px 0 0">${L("الاختيار التاني بيحدد نوع المحتوى اللي بنقترحه للدور ده.", "The second choice decides which content we suggest for this role.")}</p>`;
}
function rolesSettings(act){
  const s = S(), shown = Array.isArray(s.rolesToday) ? s.rolesToday : act.slice(0, 3).map(r => r.id);
  return `<details class="card" id="roles-settings"><summary><b>${L("إعدادات الأدوار", "Role settings")}</b></summary><div class="stack" style="gap:10px;margin-top:10px">
    <div><div class="small muted" style="margin-bottom:6px">${L("الأدوار اللي تظهر في كارت «أدواري» في اليوم:", "Roles shown on Today's “My roles” card:")}</div><div class="ex-chips">${act.map(r => `<button type="button" class="ex-chip" data-act="role-today" data-id="${esc(r.id)}" aria-pressed="${shown.includes(r.id)}">${esc(roleName(r))}</button>`).join("") || `<span class="small muted">${L("مفيش أدوار نشطة.", "No active roles.")}</span>`}</div>
      <p class="small muted" style="margin:6px 0 0">${L("تقدر تخفي الكارت كله أو تحرّكه من «تخصيص اليوم».", "Hide or move the whole card in Today's customize panel.")}</p></div>
    <label class="row small" style="gap:8px"><input type="checkbox" data-change="role-weekly" ${s.rolesWeekly ? "checked" : ""}> ${L("مراجعة أسبوعية لأدواري (اللي اتعمل، الأهداف، تأملاتي، والجاي)", "A weekly review of my roles (what was done, goals, reflections, what's next)")}</label></div></details>`;
}
/* the optional weekly review: achievements, goal progress, reflections and priorities, per active role.
   Any week can be reviewed, not only this one: the arrows move back and forward, and a priority is saved
   against the week you were looking at, so last week's intention is still there when you look back. */
function roleReviewWeek(){ const cur = weekStart(todayKey()), ws = state.roleWeek; return (typeof ws === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ws) && ws <= cur) ? ws : cur; }
function rolesWeeklyReview(act){
  if (!S().rolesWeekly || !act.length) return "";
  const cur = weekStart(todayKey()), ws = roleReviewWeek(), we = addDays(ws, 6), isCur = ws === cur;
  const rev = (state.reviews[ws] || {}).roles || {}, k = todayKey(), soon = addDays(k, 7), day = w => fmtDay(w, {day: "numeric", month: "short"});
  const block = r => { const w = roleWeek(r, ws);
    const goals = roleLinks(r, "ygoal").map(id => [id, state.ygoals[id]]).filter(x => x[1]).map(([id, g]) => { const v = goalValue(Object.assign({id}, g)), tg = +g.target || 1; return `<li><bdi>${esc(g.title)}</bdi>: <span class="num">${L(toArDigits(nf(v)), nf(v))} / ${L(toArDigits(nf(tg)), nf(tg))}</span></li>`; });
    const next = isCur ? [].concat(
      roleLinks(r, "task").map(id => state.tasks[id]).filter(t => t && t.status !== "done" && t.due && t.due <= soon).map(t => `<li><bdi>${esc(t.title)}</bdi> <span class="small muted meta">${esc(t.due)}</span></li>`),
      roleLinks(r, "ygoal").map(id => state.ygoals[id]).filter(Boolean).map(g => (g.steps || []).find(s => !s.done)).filter(Boolean).map(s => `<li>${L("خطوة", "Milestone")}: <bdi>${esc(s.t)}</bdi></li>`),
      roleLinks(r, "goal").map(id => [id, state.goals[id]]).filter(([id, g]) => g && g.cadence !== "once" && !goalDoneNow(Object.assign({id}, g))).map(([, g]) => `<li><bdi>${esc(g.title)}</bdi> <span class="small muted meta">${esc(cadLabel(g))}</span></li>`)) : [];
    return `<div class="role-week"><h3>${esc(roleName(r))}</h3>
      <div class="small"><b>${L("اللي اتعمل", "Done")}:</b> ${w.done.length ? `<ul>${w.done.map(x => `<li><bdi>${esc(L(x.ar, x.en))}</bdi></li>`).join("")}</ul>` : `<span class="muted">${L("مفيش تسجيلات الأسبوع ده، وده عادي.", "Nothing recorded this week, and that's fine.")}</span>`}</div>
      ${w.acts.length ? `<div class="small">${w.acts.map(x => `<bdi>${esc(L(x.a.ar, x.a.en))}</bdi>: <span class="num">${toArDigits(x.n)}</span>`).join(" · ")}</div>` : ""}
      ${goals.length ? `<div class="small"><b>${L("الأهداف", "Goals")}:</b><ul>${goals.join("")}</ul></div>` : ""}
      ${w.notes.length ? `<div class="small"><b>${L("تأملاتك", "Your reflections")}:</b><ul>${w.notes.map(n => `<li><bdi>${esc(n.t)}</bdi></li>`).join("")}</ul></div>` : ""}
      ${next.length ? `<div class="small"><b>${L("الجاي", "Coming up")}:</b><ul>${next.slice(0, 5).join("")}</ul></div>` : ""}
      <label class="stack small"><span class="lbl">${L("أولويتي في الدور ده (اختياري)", "My priority in this role (optional)")}</span><textarea data-change="role-week" data-id="${esc(r.id)}" data-ws="${esc(ws)}" maxlength="600" rows="2" placeholder="${isCur ? L("حاجة واحدة صغيرة للأسبوع الجاي", "One small thing for next week") : L("أولويتك في الأسبوع ده", "Your priority for that week")}">${esc(rev[r.id] || "")}</textarea></label></div>`; };
  return `<section class="card role-review" id="role-review"><h2>${L("مراجعة الأسبوع", "Weekly review")}
      <span class="right small muted rv-range">${esc(day(ws))} – ${esc(day(we))}${isCur ? ` · ${L("الأسبوع ده", "this week")}` : ""}</span></h2>
    <div class="row rv-nav" style="gap:6px;margin:0 0 8px">
      <button type="button" class="iconbtn" data-act="role-rv-week" data-d="-7" aria-label="${L("الأسبوع السابق", "Previous week")}">${L("›", "‹")}</button>
      ${isCur ? "" : `<button type="button" class="btn sm ghost" data-act="role-rv-now">${L("الأسبوع ده", "This week")}</button>`}
      <button type="button" class="iconbtn" data-act="role-rv-week" data-d="7" aria-label="${L("الأسبوع الجاي", "Next week")}" ${isCur ? "disabled" : ""}>${L("‹", "›")}</button>
      <span class="spacer"></span><span class="small muted">${L("من السبت للجمعة", "Saturday to Friday")}</span></div>
    ${act.map(block).join("")}</section>`;
}

/* ---------- one role ---------- */
function roleDetail(r){
  const id = esc(r.id), t = roleTpl(r.tpl), k = todayKey(), yr = +k.slice(0, 4);
  const goals = roleLinks(r, "ygoal").map(x => [x, state.ygoals[x]]).filter(x => x[1]), commits = roleLinks(r, "goal").map(x => [x, state.goals[x]]).filter(x => x[1]);
  const tasks = roleLinks(r, "task").map(x => [x, state.tasks[x]]).filter(x => x[1]), courses = roleLinks(r, "course").map(x => [x, state.courses[x]]).filter(x => x[1]);
  const paths = roleLinks(r, "path").map(x => (todayPool().paths || []).find(p => p.id === x)).filter(Boolean), acts = roleLinks(r, "act").filter(x => ROLE_ACTS[x]);
  const unlink = (kk, x, name) => `<button type="button" class="btn sm ghost" data-act="role-unlink" data-id="${id}" data-k="${kk}" data-x="${esc(x)}" aria-label="${L("فك الربط", "Unlink")}: ${esc(name)}">${L("فك", "Unlink")}</button>`;
  const goalHtml = ([gid, g]) => { const v = goalValue(Object.assign({id: gid}, g)), tg = +g.target || 1, steps = g.steps || [], doneSteps = steps.filter(s => s.done).length;
    return `<div class="role-goal"><div class="row"><b style="flex:1;min-width:0"><bdi>${esc(g.title)}</bdi></b>${unlink("ygoal", gid, g.title)}</div>
      <div class="row small" style="gap:8px;flex-wrap:wrap;margin-top:4px"><span class="chip">${g.term === "short" ? L("قصير المدى", "Short-term") : L("طويل المدى", "Long-term")}</span>${g.due ? `<span class="muted">${L("لحد", "by")} ${esc(g.due)}</span>` : ""}</div>
      <div class="row small" style="margin:6px 0"><span class="num"><b>${nf(v)}</b> <span class="muted">/ ${nf(tg)}</span></span>${g.metric === "manual" ? `<button class="btn sm" data-act="ygoal-val" data-id="${esc(gid)}" data-d="1" aria-label="${L("زود واحد", "Plus one")}">+${toArDigits(1)}</button><button class="btn sm ghost" data-act="ygoal-val" data-id="${esc(gid)}" data-d="-1" aria-label="${L("ناقص واحد", "Minus one")}">−${toArDigits(1)}</button>` : `<span class="chip">${esc(L(GOAL_METRICS[g.metric]?.[0] || "", GOAL_METRICS[g.metric]?.[1] || ""))}</span>`}${steps.length ? `<span class="muted">${L(`${toArDigits(doneSteps)} من ${toArDigits(steps.length)} خطوات`, `${doneSteps} of ${steps.length} milestones`)}</span>` : ""}</div>
      <div class="bar" role="img" aria-label="${L(`${nf(v)} من ${nf(tg)}`, `${nf(v)} of ${nf(tg)}`)}"><i style="width:${Math.min(100, pct(v, tg))}%"></i></div>
      <div class="list" style="margin-top:6px">${steps.map((s, i) => `<div class="item small ${s.done ? "done" : ""}"><button class="check ${s.done ? "on" : ""}" data-act="ygoal-step" data-id="${esc(gid)}" data-i="${i}" aria-label="${L("تم", "Done")}: ${esc(s.t)}"></button><div class="t"><bdi>${esc(s.t)}</bdi></div></div>`).join("")}</div>
      <form class="inline" data-form="ygoal-step-add" data-id="${esc(gid)}" style="margin-top:6px"><input type="text" name="t" required maxlength="150" placeholder="${L("خطوة (milestone)", "A milestone")}" aria-label="${L("خطوة جديدة", "New milestone")}: ${esc(g.title)}"><button class="btn sm">${L("ضيف خطوة", "Add milestone")}</button></form></div>`; };
  const commitHtml = ([gid, g]) => { const done = goalDoneNow(Object.assign({id: gid}, g)), n = (g.checkins || []).filter(d => d >= weekStart(k)).length;
    return `<div class="item ${done ? "done" : ""}"><button class="check ${done ? "on" : ""}" data-act="goal-check" data-id="${esc(gid)}" aria-label="${L("تم", "Done")}: ${esc(g.title)}"></button><div class="t"><bdi>${esc(g.title)}</bdi> <span class="small muted meta">${esc(cadLabel(g))}${n && g.cadence === "daily" ? L(` · ${toArDigits(n)} الأسبوع ده`, ` · ${n} this week`) : ""}</span></div>${unlink("goal", gid, g.title)}</div>`; };
  const taskHtml = ([tid, x]) => `<div class="item ${x.status === "done" ? "done" : ""}"><button class="check ${x.status === "done" ? "on" : ""}" data-act="task-toggle" data-id="${esc(tid)}" aria-label="${L("تم", "Done")}: ${esc(x.title)}"></button><div class="t"><bdi>${esc(x.title)}</bdi>${x.due ? ` <span class="small muted meta">${esc(x.due)}</span>` : ""}</div>${unlink("task", tid, x.title)}</div>`;
  const courseHtml = ([cid, c]) => `<div class="item"><div class="t">${esc(c.title)} <span class="small muted meta">${+c.total ? L(`${toArDigits(+c.done || 0)} من ${toArDigits(+c.total)}`, `${+c.done || 0} of ${+c.total}`) : ""}</span></div><a class="btn sm ghost" href="#${c.cat === "work" ? "work" : "deen"}-courses">›</a>${unlink("course", cid, c.title)}</div>`;
  const pathHtml = p => { const done = p.items.filter(x => (libOf(x) || {}).st === "done").length; return `<div class="item"><div class="t">${esc(p.title)} <span class="small muted meta">${L(`${toArDigits(done)} من ${toArDigits(p.items.length)} دروس`, `${done} of ${p.items.length} lessons`)}</span></div><button type="button" class="btn sm ghost" data-act="ex-path" data-p="${esc(p.id)}">›</button>${unlink("path", p.id, p.title)}</div>`; };
  const days = roleWeekDays(weekStart(k)), actHtml = x => { const a = ROLE_ACTS[x]; return `<div class="item"><div class="t">${esc(L(a.ar, a.en))}: <b class="num">${toArDigits(a.week(days))}</b> <span class="small muted meta">${a.total ? "" : L("الأسبوع ده", "this week")}</span></div><a class="btn sm ghost" href="${a.href}">›</a>${unlink("act", x, L(a.ar, a.en))}</div>`; };
  const sug = (t ? t.sug : []).filter(s => !goals.some(([, g]) => g.title === L(s.ar, s.en) || g.title === s.ar) && !commits.some(([, g]) => g.title === L(s.ar, s.en) || g.title === s.ar));
  const sugActs = (t && t.acts || []).filter(a => !acts.includes(a));
  /* link something that already exists: one record, several roles, no copy */
  const opts = [].concat(
    ygoalsArr().filter(g => !goals.some(x => x[0] === g.id)).map(g => [`ygoal:${g.id}`, L(`هدف: ${g.title}`, `Goal: ${g.title}`)]),
    goalsArr().filter(g => !commits.some(x => x[0] === g.id)).map(g => [`goal:${g.id}`, L(`التزام: ${g.title}`, `Commitment: ${g.title}`)]),
    tasksArr().filter(x => x.status !== "done" && !tasks.some(y => y[0] === x.id)).slice(0, 60).map(x => [`task:${x.id}`, L(`مهمة: ${x.title}`, `Task: ${x.title}`)]),
    coursesArr().filter(c => !courses.some(y => y[0] === c.id)).map(c => [`course:${c.id}`, L(`كورس: ${c.title}`, `Course: ${c.title}`)]),
    (todayPool().paths || []).filter(p => !paths.some(y => y.id === p.id)).map(p => [`path:${p.id}`, L(`مسار تعلّم: ${p.title}`, `Learning path: ${p.title}`)]),
    Object.keys(ROLE_ACTS).filter(a => !acts.includes(a)).map(a => [`act:${a}`, L(`متابعة: ${ROLE_ACTS[a].ar}`, `Tracker: ${ROLE_ACTS[a].en}`)]));
  const w = roleWeek(r, weekStart(k)), notes = arrOf(r.notes).filter(n => n && typeof n.t === "string").slice().reverse();
  return `<button type="button" class="btn ghost" data-act="role-close">${L("‹ كل الأدوار", "‹ All roles")}</button>
    <div class="daybar"><div><h1>${esc(roleName(r))}</h1><div class="sub">${esc(L(ROLE_TAG_L[roleTagsFor(r)[0]]?.[0] || "", ROLE_TAG_L[roleTagsFor(r)[0]]?.[1] || ""))}${r.status === "paused" ? ` · ${L("متوقف مؤقتًا", "Paused")}` : r.status === "archived" ? ` · ${L("في الأرشيف", "Archived")}` : ""}</div></div></div>
    <section class="card"><h2>${L("رؤيتي في الدور ده", "My vision for this role")}</h2><label class="stack"><span class="small muted">${L("عايز تبقى إزاي في الدور ده؟ بكلامك إنت.", "Who do you want to be in this role? In your own words.")}</span><textarea data-change="role-vision" data-id="${id}" maxlength="600" rows="3">${esc(r.vision || "")}</textarea></label></section>
    <section class="card"><h2>${L("أهدافي", "My goals")}</h2>${goals.length ? goals.map(goalHtml).join("") : `<p class="small muted" style="margin:0">${L("لسه مفيش أهداف للدور ده.", "No goals for this role yet.")}</p>`}
      <details style="margin-top:10px"><summary class="small"><b>${L("هدف جديد", "New goal")}</b></summary><form class="stack" data-form="role-goal-add" data-id="${id}" style="gap:8px;margin-top:8px">
        <input type="text" name="title" required maxlength="150" placeholder="${L("مثلًا: أحفظ جزء عمّ", "e.g. Memorize Juz Amma")}" aria-label="${L("الهدف", "Goal")}">
        <div class="row" style="gap:8px;flex-wrap:wrap"><select name="term" aria-label="${L("المدة", "Term")}"><option value="short">${L("قصير المدى", "Short-term")}</option><option value="long">${L("طويل المدى", "Long-term")}</option></select>
          <select name="metric" aria-label="${L("طريقة القياس", "How it's measured")}">${Object.entries(GOAL_METRICS).map(([kk, v]) => `<option value="${kk}">${L(v[0], v[1])}</option>`).join("")}</select>
          <input type="number" name="target" min="1" value="1" required aria-label="${L("الرقم المستهدف", "Target number")}" style="width:110px"><input type="date" name="due" aria-label="${L("لحد إمتى (اختياري)", "By when (optional)")}"></div>
        <button class="btn primary">${L("ضيف الهدف", "Add goal")}</button><span class="small muted">${L(`بيتسجّل كمان في «أهداف ${yr}» في صفحة المراجعة، مرة واحدة بس.`, `It also appears once under “Goals for ${yr}” on the review page.`)}</span></form></details></section>
    <section class="card"><h2>${L("التزامات بتتكرر", "Recurring commitments")}</h2><div class="list">${commits.map(commitHtml).join("") || `<p class="small muted" style="margin:0">${L("مفيش التزامات لسه.", "No commitments yet.")}</p>`}</div>
      <form class="inline" data-form="role-commit-add" data-id="${id}" style="margin-top:10px"><input type="text" name="title" required maxlength="150" placeholder="${L("مثلًا: أكلّم والدتي", "e.g. Call my mother")}" aria-label="${L("التزام جديد", "New commitment")}"><select name="cadence" aria-label="${L("كل قد إيه", "How often")}"><option value="weekly">${L("كل أسبوع", "Every week")}</option><option value="daily">${L("كل يوم", "Every day")}</option><option value="monthly">${L("كل شهر", "Every month")}</option></select><button class="btn">${L("ضيف", "Add")}</button></form></section>
    ${sug.length || sugActs.length ? `<section class="card role-sug"><h2>${L("اقتراحات (اختياري)", "Suggestions (optional)")}</h2><p class="small muted" style="margin:0 0 8px">${L("مجرد أفكار للبداية. مفيش حاجة بتتضاف غير لما تدوس عليها.", "Just ideas to start with. Nothing is added unless you tap it.")}</p><div class="ex-chips">${sug.map(s => `<button type="button" class="ex-chip" data-act="role-sug" data-id="${id}" data-t="${esc(s.ar)}">+ ${esc(L(s.ar, s.en))}</button>`).join("")}${sugActs.map(a => `<button type="button" class="ex-chip" data-act="role-link-act" data-id="${id}" data-x="${a}">+ ${esc(L(ROLE_ACTS[a].ar, ROLE_ACTS[a].en))}</button>`).join("")}</div></section>` : ""}
    <section class="card"><h2>${L("مربوط بالدور ده", "Linked to this role")}</h2>
      <div class="list">${tasks.map(taskHtml).join("")}${courses.map(courseHtml).join("")}${paths.map(pathHtml).join("")}${acts.map(actHtml).join("")}</div>${tasks.length + courses.length + paths.length + acts.length ? "" : `<p class="small muted" style="margin:0">${L("اربط مهام أو كورسات أو مسارات أو متابعات موجودة، من غير ما تتكرر.", "Link existing tasks, courses, paths or trackers. Nothing is duplicated.")}</p>`}
      <form class="inline" data-form="role-task-add" data-id="${id}" style="margin-top:10px"><input type="text" name="title" required maxlength="200" placeholder="${L("مهمة جديدة للدور ده", "A new task for this role")}" aria-label="${L("مهمة جديدة", "New task")}"><input type="date" name="due" aria-label="${L("ميعادها (اختياري)", "Due (optional)")}"><button class="btn">${L("ضيف مهمة", "Add task")}</button></form>
      ${opts.length ? `<form class="inline" data-form="role-link" data-id="${id}" style="margin-top:8px"><select name="x" aria-label="${L("اربط حاجة موجودة", "Link something that exists")}">${opts.map(([v, lab]) => `<option value="${esc(v)}">${esc(lab.slice(0, 90))}</option>`).join("")}</select><button class="btn">${L("اربط", "Link")}</button></form><p class="small muted" style="margin:4px 0 0">${L("نفس الهدف أو المهمة ممكن تتربط بأكتر من دور، وبتفضل سجل واحد.", "The same goal or task can belong to several roles and stays one record.")}</p>` : ""}</section>
    <section class="card"><h2>${L("الأسبوع ده", "This week")}</h2>${w.done.length || w.acts.length ? `${w.done.length ? `<ul class="small">${w.done.map(x => `<li>${esc(L(x.ar, x.en))}</li>`).join("")}</ul>` : ""}${w.acts.length ? `<div class="small">${w.acts.map(x => `${esc(L(x.a.ar, x.a.en))}: <b class="num">${toArDigits(x.n)}</b>`).join(" · ")}</div>` : ""}` : `<p class="small muted" style="margin:0">${L("لسه مفيش تسجيلات الأسبوع ده. ده عادي، ومش معناه تقصير.", "Nothing recorded this week yet. That's fine and doesn't mean anything was neglected.")}</p>`}</section>
    <section class="card"><h2>${L("تأملاتي", "My reflections")}</h2><form class="stack" data-form="role-note-add" data-id="${id}" style="gap:8px"><textarea name="t" required maxlength="1000" rows="2" aria-label="${L("تأمل جديد", "New reflection")}" placeholder="${L("إيه اللي لاحظته في الدور ده مؤخرًا؟", "What have you noticed in this role lately?")}"></textarea><button class="btn">${L("احفظ التأمل", "Save reflection")}</button></form>
      ${notes.length ? `<div class="list" style="margin-top:10px">${notes.slice(0, state.roleNotesAll ? 200 : 5).map(n => `<div class="item small"><div class="t"><span class="muted">${esc(n.d)}</span> <bdi>${esc(n.t)}</bdi></div></div>`).join("")}</div>${notes.length > 5 && !state.roleNotesAll ? `<button type="button" class="btn sm ghost" data-act="role-notes-all">${L(`كل التأملات (${toArDigits(notes.length)})`, `All reflections (${notes.length})`)}</button>` : ""}` : ""}</section>
    ${roleContent(r)}
    <details class="card"><summary><b>${L("إعدادات الدور", "Role settings")}</b></summary><div class="stack" style="gap:10px;margin-top:10px">
      <form class="inline" data-form="role-rename" data-id="${id}"><input type="text" name="name" required maxlength="60" value="${esc(roleName(r))}" aria-label="${L("اسم الدور", "Role name")}">${t ? "" : roleTagSelect(r.tag)}<button class="btn">${L("حفظ", "Save")}</button></form>
      <div class="row" style="gap:8px;flex-wrap:wrap">${r.status !== "active" ? `<button type="button" class="btn" data-act="role-status" data-id="${id}" data-s="active">${L("رجّعه نشط", "Make active")}</button>` : ""}${r.status !== "paused" ? `<button type="button" class="btn" data-act="role-status" data-id="${id}" data-s="paused">${L("وقّفه مؤقتًا", "Pause")}</button>` : ""}${r.status !== "archived" ? `<button type="button" class="btn" data-act="role-status" data-id="${id}" data-s="archived">${L("انقله للأرشيف", "Archive")}</button>` : ""}
        <button type="button" class="btn ${state.armed === "role-del-" + r.id ? "danger" : "ghost"}" data-act="role-del" data-id="${id}">${state.armed === "role-del-" + r.id ? L("متأكد؟ دوس تاني", "Sure? Tap again") : L("امسح الدور", "Delete the role")}</button></div>
      <p class="small muted" style="margin:0">${L("المسح بيشيل الدور بس. الأهداف والمهام والالتزامات المربوطة بيه بتفضل زي ما هي.", "Deleting removes the role only. Linked goals, tasks and commitments stay as they are.")}</p></div></details>`;
}
/* content for this role: the same pipeline as Explore (policy, interests, history), with the role as the filter */
function roleContent(r){
  needContent();
  const pool = contentUsable() ? exAll() : todayPool().items.filter(it => exOk(it)), prof = exProfile(), tags = roleTagsFor(r);
  const ctx = exCtx({role: tags, minutes: 0, intent: null, only: null, exclude: [], seed: +todayKey().replace(/-/g, "") + r.id.length});
  state.roleRecs = state.roleRecs || {};
  const free = Object.assign({}, ctx, {history: {}, known: null}), byId = new Map(pool.map(it => [it.id, it]));
  let items = (state.roleRecs[r.id] || []).map(x => byId.get(x)).filter(it => it && !HayatiExplore.blocked(it, prof, free));
  if (!items.length || items.length < (state.roleRecs[r.id] || []).length){ items = HayatiExplore.collection(pool, prof, ctx, 3); state.roleRecs[r.id] = items.map(x => x.id); }
  let note = "";
  if (!items.length){
    if (!prof.interests.length) note = L("اختار اهتماماتك عشان نقترح محتوى للدور ده.", "Pick your interests to get content for this role.");
    else { const e = {}; pool.forEach(it => { if (HayatiExplore.blocked(it, prof, Object.assign({}, ctx, {history: {}, known: null})) === "outside-interests" && HayatiExplore.roleTagsOf(it).tags.some(x => tags.includes(x))) e[it.category] = (e[it.category] || 0) + 1; });
      const cats = Object.keys(e).sort((a, b) => e[b] - e[a]).slice(0, 3);
      note = cats.length ? L("محتوى الدور ده موجود في مواضيع مش ضمن اهتماماتك. لو حبيت، ضيف واحد منها:", "Content for this role is in topics outside your interests. Add one if you like:") + `<div class="ex-chips" style="margin-top:8px">${cats.map(c => `<button type="button" class="ex-chip" data-act="ex-add-interest" data-c="${esc(c)}">+ ${esc(exCatL(c))}</button>`).join("")}</div>`
        : L("شفت كل المحتوى المناسب للدور ده في اهتماماتك. هيظهر هنا الجديد أول ما ينزل.", "You've seen all the content for this role in your interests. New items will show up here."); }
  }
  const row = it => { const t = EX_TYPE[it.type] || ["", ""]; return `<a class="ex-row" href="#item/${encodeURIComponent(it.id)}" data-seen="${esc(it.id)}"><span class="ex-cat k-${esc(it.category)}">${esc(exCatL(it.category))}</span><span class="ex-row-t" ${exDir(it)}>${esc(it.title)}</span><span class="small muted">${esc(L(t[0], t[1]))} · ${exDur(it.estimatedDuration || 60)}</span></a>`; };
  return `<section class="card"><h2>${L("محتوى يفيدك في الدور ده", "Content for this role")}</h2>${items.length ? `<div class="ex-list">${items.map(row).join("")}</div><button type="button" class="btn sm" data-act="role-more-content" data-id="${esc(r.id)}" style="margin-top:8px">${L("أكتر في الاستكشاف ›", "More in Explore ›")}</button>` : `<div class="small muted">${note}</div>`}
    <p class="small muted" style="margin:8px 0 0">${L("من اهتماماتك بس، ومن غير ما نكرر حاجة شفتها.", "Only from your interests, never repeating what you've seen.")}</p></section>`;
}

/* ---------- actions ---------- */
function roleNew(name, tpl, tag){ const id = uid(), order = rolesArr().reduce((a, r) => Math.max(a, r.order || 0), 0) + 1;
  put("roles/" + id, {name: String(name || "").trim().slice(0, 60), tpl: tpl || "custom", tag: HayatiExplore.ROLE_TAGS.includes(tag) ? tag : (roleTpl(tpl) ? roleTpl(tpl).tags[0] : "self"), vision: "", order, status: "active", links: [], notes: [], created: Date.now(), updated: Date.now()}); return id; }
/* a commitment made from a role is a normal recurring goal; family roles put it in the family circle (so it also shows
   under People), other roles in the "self" circle (Roles page only) */
const roleCircle = r => { const tg = roleTagsFor(r); return tg.includes("friend") ? "friends" : tg.some(x => ["parent", "spouse", "child", "family"].includes(x)) ? "family" : "self"; };
function roleAddGoal(rid, title, o){ const gid = uid(), due = /^\d{4}-\d{2}-\d{2}$/.test(o.due || "") ? o.due : null, year = due ? +due.slice(0, 4) : +todayKey().slice(0, 4);
  put("ygoals/" + gid, Object.assign({year, title: String(title).trim().slice(0, 150), metric: GOAL_METRICS[o.metric] ? o.metric : "manual", target: Math.max(1, Math.min(100000, parseInt(o.target, 10) || 1)), val: 0, steps: [], term: o.term === "long" ? "long" : "short", created: Date.now()}, due ? {due} : {}));
  roleLink(rid, "ygoal", gid); return gid; }
function roleAddCommit(rid, title, cad){ const r = roleById(rid); if (!r) return; const gid = uid();
  put("goals/" + gid, {title: String(title).trim().slice(0, 200), who: "", circle: roleCircle(r), cadence: ["daily", "weekly", "monthly"].includes(cad) ? cad : "weekly", checkins: [], created: Date.now()}); roleLink(rid, "goal", gid); }
Object.assign(ACT, {
  "role-rv-week": el => { const cur = weekStart(todayKey()), ws = addDays(roleReviewWeek(), +el.dataset.d || 0); if (ws > cur) return;
    state.roleWeek = ws === cur ? null : ws; render();
    const live = document.getElementById("live"); if (live) live.textContent = L(`مراجعة الأسبوع من ${fmtDay(ws, {day: "numeric", month: "short"})}`, `Reviewing the week from ${fmtDay(ws, {day: "numeric", month: "short"})}`); },
  "role-rv-now": () => { state.roleWeek = null; render(); },
  "role-tpl": el => { const s = new Set(state.roleTplPick || []), k = el.dataset.k; if (s.has(k)) s.delete(k); else s.add(k); state.roleTplPick = s; render(); },
  "role-setup": () => { const pick = [...(state.roleTplPick || [])]; if (!pick.length) return; ROLE_TPLS.filter(t => pick.includes(t.k)).forEach(t => roleNew(L(t.ar, t.en), t.k)); state.roleTplPick = null; state.roleSetupOpen = false; toast(L("أدوارك جاهزة. افتح أي دور وضيف رؤيتك وأهدافك.", "Your roles are ready. Open one to add your vision and goals.")); },
  "role-skip": () => { saveSettings({rolesSkip: true}); state.roleSetupOpen = false; state.roleTplPick = null; },
  "role-setup-open": () => { state.roleSetupOpen = true; render(); },
  "role-open": el => { state.roleOpen = el.dataset.id; state.roleNotesAll = false; if (state.view !== "roles") location.hash = "#roles"; else { render(); window.scrollTo(0, 0); } },
  "role-close": () => { state.roleOpen = null; render(); window.scrollTo(0, 0); },
  "role-move": el => { const list = rolesActive(), i = list.findIndex(r => r.id === el.dataset.id), j = i + (+el.dataset.d || 0); if (i < 0 || j < 0 || j >= list.length) return;
    const a = list[i], b = list[j]; list.forEach((r, n) => { const o = n === i ? j + 1 : n === j ? i + 1 : n + 1; if ((r.order || 0) !== o) rolePut(r.id, {order: o}); });
    const live = document.getElementById("live"); if (live) live.textContent = L(`${roleName(a)} بقى رقم ${j + 1}`, `${roleName(a)} is now number ${j + 1}`); void b; },
  "role-status": el => { const s = el.dataset.s; if (!["active", "paused", "archived"].includes(s)) return; rolePut(el.dataset.id, {status: s}); toast(s === "active" ? L("الدور رجع نشط.", "The role is active again.") : s === "paused" ? L("الدور متوقف مؤقتًا. مش هيظهر في اليوم ولا هيأثر على الاقتراحات.", "Paused. It leaves Today and no longer shapes suggestions.") : L("الدور اتنقل للأرشيف. بياناته محفوظة.", "Archived. Its data is kept.")); },
  "role-del": el => { const key = "role-del-" + el.dataset.id; if (!arm(key)) return; put("roles/" + el.dataset.id, null); state.armed = null; state.roleOpen = null; const s = S(); if (Array.isArray(s.rolesToday)) saveSettings({rolesToday: s.rolesToday.filter(x => x !== el.dataset.id)}); toast(L("الدور اتمسح. الحاجات المربوطة بيه زي ما هي.", "Role deleted. Its linked records are unchanged.")); },
  "role-unlink": el => { const r = (state.roles || {})[el.dataset.id]; if (!r) return; rolePut(el.dataset.id, {links: arrOf(r.links).filter(x => x && !(x.k === el.dataset.k && x.id === el.dataset.x))}); },
  "role-link-act": el => { if (ROLE_ACTS[el.dataset.x]) roleLink(el.dataset.id, "act", el.dataset.x); },
  "role-sug": el => { const r = roleById(el.dataset.id), t = r && roleTpl(r.tpl), s = t && t.sug.find(x => x.ar === el.dataset.t); if (!s) return;
    if (s.kind === "goal") roleAddGoal(r.id, L(s.ar, s.en), {metric: s.metric, target: s.target, term: s.term}); else roleAddCommit(r.id, L(s.ar, s.en), s.cad); },
  "role-today": el => { const act = rolesActive().map(r => r.id), cur = Array.isArray(S().rolesToday) ? S().rolesToday.filter(x => act.includes(x)) : act.slice(0, 3), id = el.dataset.id;
    saveSettings({rolesToday: cur.includes(id) ? cur.filter(x => x !== id) : cur.concat([id])}); },
  "role-notes-all": () => { state.roleNotesAll = true; render(); },
  "role-more-content": el => { state.exRole = el.dataset.id; state.exOnly = null; state.exTab = "for"; state.exQ = ""; if (typeof exNewSet === "function") exNewSet(); location.hash = "#explore"; }
});
Object.assign(FORMS, {
  "role-add": f => { const name = f.name.value.trim(); if (!name) return; const id = roleNew(name, "custom", f.tag ? f.tag.value : "self"); state.roleAddOpen = false; state.roleSetupOpen = false; f.reset(); toast(L("الدور اتضاف.", "Role added.")); void id; },
  "role-goal-add": f => { const t = f.title.value.trim(); if (!t) return; roleAddGoal(f.dataset.id, t, {term: f.term.value, metric: f.metric.value, target: f.target.value, due: f.due.value}); f.reset(); },
  "role-commit-add": f => { const t = f.title.value.trim(); if (!t) return; roleAddCommit(f.dataset.id, t, f.cadence.value); f.reset(); },
  "role-task-add": f => { const t = f.title.value.trim(); if (!t) return; const tid = uid(), task = {title: t.slice(0, 200), status: "todo", prio: "normal", created: Date.now()}; if (/^\d{4}-\d{2}-\d{2}$/.test(f.due.value)) task.due = f.due.value;
    put("tasks/" + tid, task); roleLink(f.dataset.id, "task", tid); f.reset(); },
  "role-link": f => { const m = /^(ygoal|goal|task|course|path|act):(.+)$/.exec(f.x.value || ""); if (m) roleLink(f.dataset.id, m[1], m[2]); },
  "role-note-add": f => { const t = f.t.value.trim(); if (!t) return; const r = (state.roles || {})[f.dataset.id]; if (!r) return; rolePut(f.dataset.id, {notes: arrOf(r.notes).concat([{d: todayKey(), t: t.slice(0, 1000)}]).slice(-200)}); f.reset(); },
  "role-rename": f => { const n = f.name.value.trim(); if (!n) return; rolePut(f.dataset.id, Object.assign({name: n.slice(0, 60)}, f.tag && HayatiExplore.ROLE_TAGS.includes(f.tag.value) ? {tag: f.tag.value} : {})); toast(L("اتحفظ.", "Saved.")); }
});
Object.assign(CHANGE, {
  "role-vision": el => rolePut(el.dataset.id, {vision: el.value.slice(0, 600)}),
  "role-weekly": el => saveSettings({rolesWeekly: el.checked}),
  "role-week": el => { const ws = /^\d{4}-\d{2}-\d{2}$/.test(el.dataset.ws || "") ? el.dataset.ws : roleReviewWeek(), r = clone(state.reviews[ws]) || {week: ws}, roles = Object.assign({}, r.roles || {}), v = el.value.trim().slice(0, 600);
    if (v) roles[el.dataset.id] = v; else delete roles[el.dataset.id]; r.roles = roles; put("reviews/" + ws, r); }
});
Object.assign(VIEWS, {roles: () => viewRoles()});
