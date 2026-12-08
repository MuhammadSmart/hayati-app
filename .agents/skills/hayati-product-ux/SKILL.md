---
name: hayati-product-ux
description: Use when changing what Hayati shows or how users move through it: Today dashboard, navigation, Quick Add, empty states, scoring or any feature flow. Covers product design, information architecture, behavioral design and UX audit.
---
# Hayati product and UX
**Activate when** a change affects screens, flows, copy, metrics or reminders.
**Inputs** feature inventory (docs/audit/FEATURE_INVENTORY.md), screenshots of current state, the user task in one sentence.
## Workflow
1. State the user question the screen answers (done today? do now? what remains?).
2. Rank content: Level 1 essential (greeting, date, next prayer, up to 3 priorities, next action); Level 2 daily progress; Level 3 optional modules (collapsible).
3. Count steps for the 5 most frequent actions; remove steps, add defaults.
4. Check every metric: can it say "not recorded", "rest day", "excused"? Missing data is never failure. No numeric judgment of faith or worth.
5. Check copy: calm, no guilt, no streak shaming, no fake urgency. Arabic first.
6. Keep every existing feature reachable (route list in FEATURE_INVENTORY.md).
## Checklist
- Next action visible without scrolling at 390x844. Max 5 primary destinations. Empty states say what, why, next step. Undo for reversible actions. No success message before persistence completes.
## Acceptance
Before/after screenshots at 390 and 1280; step counts recorded in docs/ITERATION_LOG.md; no feature lost.
## Common failures
Equal-weight card stacks; 0% shown for new users; penalizing rest days; hiding features without a route.

## 2.1 rules that came out of the second audit
Focused by default: Today opens with priorities, timeline, Quran and pause. Balanced and Everything are one tap away, and a saved per-card choice always wins over the default.
Record where you are: if the user is looking at Today, the action to record a prayer, a task, an expense, a workout, a page of Quran or a reflection happens in a sheet on Today and closes there. Never send someone to another page to record one thing.
A past day is a record, not a to-do list: show what was finished, hide add forms, never show overdue chips for a day that is over.
One timeline, not two: if a list and a card print the same times, merge them.
Pause is one decision: a minute to settle, then one choice. Everything else (progress, reasons, screen time, badges) waits below, folded where it is secondary.

## 3.0 rules (Beyond Scrolling)
Hayati serves two intentions: managing the day and enjoying free time well. Today shows both: the next prayer and the day first, then "Got time?" (discover card) right under it, with one-tap entries for 1, 5, 15 and 30 minutes, puzzles, reading, Quran questions and the calm round.
Bottom nav is Today, Explore, Add, Worship, More. Learn and Library are in More and in Explore's header; Progress (#reflect) moved to More. The desktop sidebar groups Daily life and Discover.
Old routes keep working: #feed is the calm round (labelled "الجولة الهادية"), and its parent tab is Explore.
For free-time screens, also apply hayati-meaningful-engagement (finite sets, stopping points, no guilt) and hayati-content-experience.

## Information value rule (issue #28)
Every visible element must communicate something useful that is not already adequately communicated in the same context:
new information, a meaningful interpretation, essential context, a distinct action, orientation, accessibility or error
prevention. If it does none of those, remove it, merge it or fold it away; never replace redundant text with different
wording that says the same thing. Semantic duplication matters more than exact duplication, so check what the screen
already shows (a matrix, a chart, a chip, a total) before writing a sentence about it.
- No mandatory insight per card and no decorative information card. When there is nothing useful to say, render nothing
  and remove the wrapper too; the chart builders already draw nothing for empty input.
- No generic encouragement. Encouragement is not information; it survives only where there is nothing else to read (an
  empty period) or where it prevents a wrong reading («الصلاة اللي مش مسجّلة مش معناها إنها فاتت»).
- Keep a summary and its breakdown only when both are needed in different contexts; a total printed next to the numbers
  it is the sum of is a duplicate.
- Never turn recorded figures into a different claim to make them sound better: unspent recorded money is not "saved".
- Preserve chart legends, units, period labels, accessible labels, screen-reader table alternatives, errors, undo and
  useful empty states: those carry information a sighted reading of the chart does not.
- The test for a removal is the rendered screen at 390 px, not the source: open it, read it top to bottom, and ask what
  each line adds that the lines above and below it do not.
