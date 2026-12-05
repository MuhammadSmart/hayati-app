# Not done in this pass (so not release-ready)
- Phase 3 visual pass over the other routes (finance, tasks, Quran, settings...): only audited for render errors by existing tests, no redesign.
- Phase 8 performance: measured (PERFORMANCE.md); 2.2 is a few points below baseline and misses 95+ and TBT 200 ms; not optimised.
- Quick Add: still a sheet (a centred dialog on wide screens). Undo exists only for the six quick-record forms, not for task toggles or steppers.
- Timezone: the app uses a fixed Africa/Cairo calendar (const TZ). Every prayer city in the list is in Egypt, so this is correct for all of them; supporting other countries needs non-Egypt cities and a stored timezone, which would change how day keys are cut, so it was deliberately not done.
- Quran 30-day chart reference line uses today's goal.
- Two tabs editing the same document at the same moment: the later save wins for that document (documented, tested).
- IndexedDB photo path was not re-audited. Fonts test fails until fonts/ is uploaded.
- Five improvement passes: only a partial UX/visual pass (Now card contrast and buttons, timeline fold, desktop columns) was done.
- No numeric re-score given: not enough evidence to claim 93.
