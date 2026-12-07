# Hayati — Unified Product Roadmap

**Revision:** 1.0 · 6 December 2026  
**Companion:** `Hayati_Product_Manifesto.md`  
**Status:** Consolidated planning baseline. Execute only the next explicitly authorized phase.  
**Repository:** https://github.com/MuhammadSmart/hayati-app  
**Live:** https://muhammadsmart.github.io/hayati-app/

## 1. Starting point and evidence

- The independent UI/UX audit gave 58/100 and identified H-01–H-29 against version `2026-12-05.12` / commit `7ce2207`. The score measures the original audit's UX rubric, not all product capabilities.
- Claude's `RESPONSE-AND-PLAN.md` reconciled the audit and proposed four original phases. This roadmap retains that backlog, integrates subsequent owner decisions and adds newly discussed capabilities. The original timing estimates are not delivery commitments.
- Phase 0 plus Reels was implemented in PR #1 on `claude/ux-consolidation`. Instinct reported final head `1501e64e`, version `2026-12-06.15`, 236 preserved clips, and 48/48 tests (7 acceptance, 15 Reels, 10 videos, 16 Explore). The owner reported merging PR #1.
- This closes Phase 0 for implementation tracking, not independent verification. The current deployed SHA, actual physical-device playback and full-suite results have not been independently checked. Before Phase 1, fetch latest main, check deployment and record any real blockers. Do not reopen completed work without evidence.
- Previous instructions to keep pushing to PR #1 are historical: it is merged according to the owner. Future approved work uses a fresh branch and separate PR from current main; never push directly to main or deploy without explicit approval.

## 2. Roadmap at a glance

| Phase | Scope | Depends on | State |
|---|---|---|---|
| 0 | Critical fixes and Reels | — | Merged, reported; device/deployment verification pending |
| 1 | Interaction consistency and low-friction entry | Baseline check | Next proposed implementation |
| 2 | Adaptive experience, navigation and onboarding | 1 | Planned |
| 3A | Shared personal data projections and interactive reflection | 1–2 | Merged according to the owner (docs/phase-3a/README.md) |
| 3B | Category progress dashboards | 3A | Batch 1 (shared analytics foundation, Worship, Fitness) merged in PR #17 (docs/phase-3b/README.md). Batch 2 (3B.3 Finance and Learning) implemented on branch feat/phase-3b3-finance-learning, in review; not merged or deployed (docs/phase-3b/finance-learning.md). The remaining categories planned |
| 3C | Weekly Story and archive | 3A; dashboard metrics reused where relevant | Planned |
| 4A | In-app notification center and local event engine | 2–3 | Planned |
| 4B | Smart reminders and background delivery feasibility | 4A | Planned, platform constraints apply |
| 5 | Performance, trust, accessibility and polish | All implemented scopes | Planned; safety/performance checks also continuous |
| 6 | Independent re-audit and real-world validation | 5 | Planned |

Phase numbering is a new proposed sequencing decision: original Phase 3 performance/trust work is now Phase 5, but critical safeguards are not postponed. Phase 3 and 4 are split to keep reviewable deliverables. The owner has agreed to the overall direction; detailed technical choices remain subject to evidence and approval.

## 3. Phase 1 — Interaction consistency & fast entry

**Objective:** Make everyday actions reliable, quick and predictable before rebuilding navigation or adding insight surfaces.

Original audit work:
- H-12: consistent six recording forms; visible 44 px close control, sticky header, primary Save, focus trap/restore, unsaved draft protection. Do not rely on swipe or backdrop alone.
- H-13: consistent undo for reversible operations, completed-priorities section, safe recovery. Confirm only destructive or consequential actions, not every ordinary tap.
- H-09: approximately 44 px touch targets with safe spacing; fix actual overlap, not just CSS measurements.
- H-08: browser/Android Back across articles, quizzes, videos, games and nested pages; restore scroll, collection and meaningful playback state; preserve route aliases and deep links.
- H-22: route titles, skip link, meaningful heading focus, accessible control names and a single labelled date control.
- H-25: design-token links, remove duplicate Library controls, flatten needless nested cards.
- H-14/H-15: consistent Arabic plurals, numerals and date formatting; English interface labels and typography; keep religious quotations unchanged; native Arabic copy review.

New additions, within this phase's entry work (IDEA-017/018):
- Audit high-frequency logging paths, measure tap count, reuse existing records and add one-tap/quick choices or templates where useful: worship, recurring expenses, workouts, tasks and selected relationship activities.
- Provide edit/undo and explicit save feedback only after persistence succeeds. Templates are editable and never record an action merely because it was suggested.
- Keep free-form notes available. No speech recording or new complex tracker.

Exit: existing and new regression tests, navigation and state restoration, accessible interactive states in both themes and languages, documented reductions in friction for selected common flows. No repeated redesign of already fixed Phase 0 controls. If low-friction entry becomes broad, ship it in a separately approved Phase 1B.

## 4. Phase 2 — Adaptive experience & information architecture

**Objective:** Explain value at first launch and let Hayati fit the user's life.

### 2A — Navigation and Today (H-04, H-05, H-17, H-21)
- Replace More with a grouped My Life (حياتي) hub: Plan (roles/goals/work/tasks/relationships), Track (health/fitness/finance/memories), Reflect (review/annual goals), App (settings/preferences/backup/help).
- Proposed mobile primary navigation: Today, Explore, Quick Record, Worship, My Life. Use consistent hierarchy across desktop/tablet; preserve useful desktop two-lane layout and legacy routes.
- One Settings destination, with contextual shortcuts to relevant sections. Retain convenient backup access. Curator tools are separate; a visibility toggle is not a security boundary.
- Consolidate Now, Got Time and Today Discoveries into one contextual area. No mandatory intent toggle. Show meaningful discovery immediately along with appropriate daily actions and direct access to content formats. Use the shared eligibility pipeline with fresh preferences/history.
- Keep prayer hero, quick recording, Quran progress and priorities where relevant. Remove duplication, shorten Focused, migrate old card IDs and preserve existing visibility/order preferences. Adapt through explicit customization and local usage signals only when explainable and reversible.

### 2B — First-run & personalization (H-06, H-19, H-20, H-23; IDEA-001–006)
- Short skippable introduction: tagline, daily life plus meaningful leisure, selected interests, basic navigation. Use actual implemented destinations, not promises of unavailable features.
- Explicit subject choices; no inferred subject opt-in from roles or format. If skipped, allow browsing manually and offer a clear interests empty state without unselected automatic recommendations.
- No mandatory roles, goals, work hours, location, exercise or other detailed setup; request only when relevant. Do not invent prayer times for unsupported locations.
- Personalization center for subjects, formats, roles, Today cards, theme/language and available reminders. Make interest editing directly reachable from Explore.
- First-use contextual tips, dismissible and replayable; a help guide and optional replay of onboarding. No forced re-onboarding for existing users or repeated tutorial interruption.
- Empty states distinguish no data from zero, offer one useful action and avoid fake metrics. New-profile streaks off; garden optional and outside Focused; preserve factual progress and existing preferences. Qada confirmation retained.
- Video opt-in is an explicit format choice, never a bypass of subject filters. Neutral thumbnail fallback. Do not add visible review-status copy.

Exit: new and existing user journeys tested; navigation paths shorter or no worse; settings discoverable; layout migrations and backup restore tested; no lost preferences, no unsolicited recommendations, no new users forced through lengthy forms.

## 5. Phase 3 — Personal insights

### 3A — Data foundation & daily reflection (IDEA-014, 016, 019)
- Reuse current source records and existing review/reflection features. Introduce shared read-only projections/aggregators rather than duplicate activity stores; stable event IDs, local dates, source links, units and meaningful consumption. Avoid double-counting linked roles/goals/tasks.
- Local calendar week defaults to Saturday–Friday. Use explicit timezone/date boundaries, handle year/month crossing, edits, deletions and incomplete weeks. Week-start customization is a future option; do not add it unless approved.
- “وقفة مع نفسك” / “دقيقة مع حياتي”: optional, short adaptive questions, mood selections, gratitude or meaningful moments, chosen next steps. Provide skip and optional text. Questions vary by actual activity and user interests; no unsupported mood inference or obligation.
- Keep one record model for reflection and weekly insights. Missing days remain unknown. No cloud AI or voice input.

Exit: test projections against real record fixtures, duplicate links, missing values, edits, time boundaries and old backups; no additional logging required to generate insights.

Status (2026-12-07): implemented for review on `feat/phase-3a-reflection`.
- `js/projections.js` (`HayatiData`) is the read-only foundation.
- «وقفة النهارده» (`js/reflect.js`, `reflection.json`) reuses `days/<k>.reflect` with additive fields.
- The exit tests are in `tests/e2e/projections.js` and `tests/e2e/reflect.js`.
- Merged according to the owner. 3B batch 1 builds on it (below); 3C and notifications are not started.

### 3B — Category-specific visual dashboards (IDEA-020–026)
Build reusable accessible local chart primitives, not a separate chart engine per screen. Provide a category overview, 2–4 meaningful charts by default, optional detail, factual insight and time-period control (week/month/year when supported). Preserve operational actions as easy to reach; dashboards complement logging rather than replacing it.

| Category | Suggested visualizations; only if supported by existing data |
|---|---|
| Worship | Prayer record heatmap with missing-data states; Quran pages trend; recorded adhkar continuity |
| Fitness | Workout frequency/duration; exercise load or weight trends; activity distribution |
| Finance | Spending categories donut; income vs expenses; savings goal progress; correct currency |
| Learning | Actual recorded learning time; lesson completion; topic distribution; course progress |
| Work | Completed tasks, recorded time, project milestones |
| Goals and roles | Per-goal milestones and progress, linked actions without role grading |
| Relationships | Meaningful events, contact history and memories timeline; no relationship score |
| Reflection | User-selected mood patterns and themes; no diagnosis |
| Explore | Consumed knowledge topics, content formats and learning history |

Start with Worship, Fitness, Finance and Learning. Expand to remaining enabled sections after validating the first set. Use accurate denominators, accessible table/text alternatives, reduced motion, RTL and themes, configurable visibility, responsive layout and offline support. No invented steps, sleep-quality scores, learning minutes or data integrations. No comparative ranking of users or faith.

Exit: chart values match source records; empty states, filters, selected data points, calendar aggregation and period comparisons tested; visual hierarchy and performance verified on mobile/desktop. Charts remain optional and do not add clutter to Today.

Status (2026-12-07): batch 1 (3B.1 shared analytics foundation, 3B.2 Worship and Fitness) implemented for review on `feat/phase-3b-dashboards`.
- `js/insights-engine.js` (`HayatiInsights`) is the one aggregation layer and the local insight engine. It reads the 3A projections, and `HayatiData.exerciseSessions()` was added for like-for-like progression.
- `js/charts.js` (`HayatiCharts`) holds the dependency-free SVG/CSS chart primitives. `js/insights.js` draws the dashboards «عباداتي» and «رياضتي» behind a Track / Insights switch; Track stays the default.
- Recorded, zero, unrecorded, future and before-the-first-record are kept apart. Comparisons are calendar-aligned and only valid with records in both windows, and a decrease is never a message.
- Exit tests are in `tests/e2e/insights.js`.
- Merged in PR #17.

Status (2026-12-07): batch 2 (3B.3 Finance and Learning) implemented for review on `feat/phase-3b3-finance-learning`.
- «مالي» on `#money` and «تعلّمي» on `#deen-courses` and `#work-courses`, behind the same Track / Insights switch; Track stays the default and the existing workflows are unchanged.
- `HayatiInsights.finance()` adds money up in integer piastres; budgets and savings goals are today's snapshot, labelled so, and never scaled or inferred from cash flow. `HayatiInsights.learning()` counts lessons from the course logs; a course's done/total is its current progress, shown apart from the period. Explore history is never counted as lessons.
- `HayatiCharts.pairs()` (grouped income/expense bars) was added; 30 encouragement wordings per area.
- Exit tests are in `tests/e2e/insights-fl.js`. Details, screenshots and known limitations: docs/phase-3b/finance-learning.md.
- Not started: 3B.4 (the remaining categories), configurable visibility of single cards, and 3C.

Priority (owner's brief, 2026-12-07): the Quran Journey «رحلتي مع القرآن» comes before 3B.4, in four batches A to D, each merged before the next starts. Roadmap: docs/quran-journey/ROADMAP.md. Batch A (data foundation): docs/quran-journey/A-SPEC.md.

### 3C — “حكاية أسبوعك” (IDEA-007–009, 019)
- Generate a personalized narrative for Saturday–Friday from actual records, with a unique factual title, chronology, meaningful moments, learning, worship, chosen roles and optional reflection. No generic motivational boilerplate or invented feelings/events. Omit unused modules and describe gaps as missing records.
- Prefer a local deterministic narrative system with varied Arabic templates and fact-grounded sentences; no mandatory AI service. Support a readable long-form report and optional calm chapter/story presentation without forced auto-advance.
- Allow viewing current week as a draft and completed weeks in an archive. Proposed behavior: retain a stable completed-week snapshot, mark it stale if historical records are edited, and offer explicit regeneration. Store only what is necessary and preserve backup compatibility.
- Export a private PDF or image version with preview and explicit user choice of sensitive sections; no auto-sharing. Export implementation may be staged separately after core story/archive.
- Annual story is a future extension, not current scope.

Exit: sparse, empty, populated and edited weeks tested; all factual statements traceable to records; archive survives restore; no guilt or worship ranking; user can read the story without having entered free-text notes.

## 6. Phase 4 — Intelligent engagement

### 4A — In-app notifications (IDEA-027–032)
- Add a bell and accessible notification center with true unread count, individual read state, mark all read, dismiss and relevant destination links. Red badge reflects genuine unread events, not a generated lure.
- Build a local event-driven engine shared by future reminder delivery. Stable deduplication IDs, timestamp, category, source record, expiry, read state, and idempotent event processing. Re-evaluate when the app opens or data changes, without claiming background scheduling.
- Notify about chosen reminders, goal completions, real milestones, new eligible knowledge, weekly story availability, memories when opted in, and sparse genuine appreciation messages. No invented achievements, notification spam or engagement-only triggers. A feature tip appears only when relevant and dismissible.
- Discovery notification links must revalidate interests, hidden topics and knowledge novelty at opening. Marking read must not mark content consumed. Notifications must not reproduce private details in exposed contexts without consent.
- Settings: categories independently enabled/disabled, read history and quiet hours as appropriate. Proposed policy: conservative frequency caps for nonessential messages; deduplicate and expire outdated reminders. Keep essential user-chosen reminders distinct from discretionary encouragement.

Exit: true unread counts, deduplication, no notifications for already recorded activities, expiry, preference changes, routing, offline behavior, and privacy tests. No server or native requirement for this in-app phase.

### 4B — Smart reminders (IDEA-010–013)
- Opt-in prayer reminders, including near-end-of-window reminders only when prayer is not recorded; use conditional language and configured offsets, accurate local times and appropriate religious timing guidance. Do not infer nonperformance. Acknowledging a notification is not a prayer log unless the user explicitly confirms the action/date.
- Optional adhkar, Quran, user-chosen roles/relationships/goals, workouts and weekly story reminders. Respect quiet hours with any prayer exceptions explicitly chosen by user. Avoid repeated reminders once recorded or declined.
- First implement reliable foreground/in-app delivery and test rule evaluation. A static GitHub Pages PWA cannot guarantee exact background alarms merely through a service worker. Do not promise delivery when closed without a tested supported mechanism.
- Conduct a separate feasibility decision for closed-app delivery: Web Push normally needs a push sender/backend and consent; native local scheduling through an optional Capacitor wrapper could preserve local data but depends on permissions, OS restrictions, schedule refresh/cancellation, timezone and reboot behavior. No native migration, backend or third-party transmission without explicit owner approval.
- If feasibility is insufficient, ship honest in-app reminders only. Action buttons may require opening the app to confirm, depending on platform support.

Exit: simulated time and state changes, no double delivery, cancellation after completion, quiet hours, permission denied, daylight/timezone changes, offline and actual device validation for any claimed closed-app support.

## 7. Phase 5 — Performance, trust and polish

- H-28: measure startup, interaction latency, memory and network; compare consistent device/viewport/throttle baselines. Defer noncritical modules only if measurement supports it; preserve critical offline startup. GitHub Pages cache-header control is limited. Test SW update and migration.
- H-07/D-3: maintain internal specialist-content eligibility safeguards and a review queue for future content; no ordinary UI review statements. Preserve owner-approved catalogue, attribution and honest internal metadata. If a critical safety or eligibility issue exists, address immediately instead of waiting for Phase 5.
- Reconcile visual spacing, localization, accessibility, empty states and cross-device UX. Retain existing visual identity.
- Update repository product and digital well-being documents to match the manifesto. Maintain content policy documentation without reintroducing superseded owner-facing label decisions.
- Verify no regression from new charts, stories or notification processing. Report real performance deltas and limitations, not fabricated improvements.

## 8. Phase 6 — Independent audit and actual use

- Re-run original weighted audit rubric and H-01–H-29 resolution matrix. Compare 58/100 baseline fairly; no target score treated as a guaranteed result.
- Capture first-run, empty and populated profiles, interactive overlays, Arabic/English, RTL/LTR, light/dark, mobile/tablet/desktop. Reuse original responsive matrix (384 combinations where applicable), axe, keyboard and visual regression tests.
- Test actual mobile devices and YouTube playback wherever available; distinguish browser emulation and mock-player tests from real use. Verify backup restore, offline startup, SW upgrade, role and goal history, strict interests and cross-format deduplication.
- Proposed owner field trial: approximately one week of ordinary use, including moments of boredom and free time. Record friction and usefulness without mandatory usage quotas. Assess whether Hayati is actually chosen instead of social media, not whether users spend the maximum number of minutes inside.

## 9. Crosswalk — original audit backlog

| Original findings | Roadmap disposition |
|---|---|
| H-01, H-02, H-03, H-10, H-11, H-16, H-24, H-26, H-27, H-29 | Phase 0 reported implemented; verify baseline and regressions; do not reopen absent evidence |
| H-04 | Phase 0 label; Phase 2 navigation structure |
| H-08, H-09, H-12, H-13, H-14, H-15, H-22, H-25 | Phase 1 (H-12/H-27 header work already partly delivered) |
| H-05, H-06, H-17, H-19, H-20, H-21, H-23 | Phase 2; preserve any already delivered fixes and Qada confirmation |
| H-18 | Phase 0 counts; Phase 2 curator tools |
| H-07 | Continuous eligibility/trust; Phase 5 queue and final verification; ordinary review labels superseded by owner decision |
| H-28 | Baseline and regressions every phase; Phase 5 measured optimization |

## 10. Deferred or separate proposals

- IDEA-015: voice entry, speech-to-text and automatic extraction (explicitly deferred by owner).
- IDEA-013: native Android/iOS conversion is a feasibility study, not approved implementation.
- Annual narrative, configurable week start, wearable/device data integrations, external AI, sync/backend or sharing services: future decisions only. Do not silently add data collection or dependencies to enable attractive mockups.

## 11. Delivery contract for every phase

1. Fetch latest main; record actual baseline SHA, version, deployment status and relevant tests. Check existing implementations before editing.
2. Create a new scoped branch after approval (suggested Phase 1 branch: `hayati/phase-1-interaction`). Preserve unrelated work. Implement in reviewable commits. No force push, no direct main changes, no unapproved deployment.
3. Run applicable existing and new tests; report exact commands, counts, failures, skips and blocked checks. Compare before/after interaction and performance measurements where relevant. Include real screenshots. Maintain H/IDEA traceability.
4. Protect user data: compatible migrations, backup restoration, offline startup, stable IDs and no duplicate records. Revalidate recommendations with current preferences and history. Preserve content decisions and authorized video embeds.
5. Open/update only the scoped PR, then stop for manual owner/technical review. Do not automatically move to the next phase. Version/cache changes should follow existing repository conventions; avoid unnecessary bumps for unpublished iterations.

## 12. Source and decision boundaries

Planning sources: the independent audit reconciliation `RESPONSE-AND-PLAN.md` (sections 5–8), `Hayati_UIUX_Audit_Response_EN.md`, `Hayati_3.3_Instinct_Implementation_Prompt.md`, the subsequent Instinct acceptance report and owner discussions. Later explicit decisions supersede conflicting earlier ones: owner-approved current videos, no user-facing editorial review labels, no mandatory Today intent toggle, optional setup, deferred voice entry, manual handoffs. This document is a proposed consolidation, not evidence that planned features already exist or that all tests have run. No new repository changes were made while preparing it.
