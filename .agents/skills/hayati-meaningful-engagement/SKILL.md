---
name: hayati-meaningful-engagement
description: Use when a change affects how Hayati competes with social media for free time: Explore sets, stopping points, session reminders, night lock, calm mode, Today's "Got time?" entry, end-of-set copy, or any engagement mechanic (streaks, badges, counters, notifications). Covers social-media substitution, ethical behavioural design, digital well-being and user autonomy.
---
# Hayati meaningful engagement
**Activate when** a change touches Explore (js/explore.js, js/explore-engine.js), Pause and the calm round (js/pause.js), the discover card or the free-time Now rule (js/today.js, js/context-engine.js), or adds any counter, badge, reminder, limit or "one more" prompt.

**Inputs** the scenario it serves (A boredom, B five minutes, C thirty minutes, D evening, E everything done, F repeated opens; docs/evolution-3.0/USER_JOURNEYS.md), the current screenshots at 390 px, and the tap count from opening the app to the first piece of real content.

## Principles (non-negotiable)
1. Engagement is earned by value, never extracted. No infinite feed, no autoplay, no variable-reward tricks, no streak loss, no fake scarcity, no "you'll miss out".
2. Every collection is finite (SET_SIZE in js/explore-engine.js: 2 to 10 items by time chosen) and ends in a stopping card that offers, with equal weight, another set, a different topic, and going back to the day.
3. No rigid daily caps and no guilt. The old "كده كفاية… قوم" copy and the weekly taper were removed in 3.0 on purpose; do not reintroduce them. Limits are the person's choice: `settings.explore.limit` (session reminder) and `settings.explore.nightLock` (off by default).
4. Evening is calm, not locked: after Isha (or at night) `exCalm()` favours ayah, dhikr, hadith and short facts and avoids difficult or code items, unless the person sets calm to "off".
5. Worship and commitments outrank leisure: the discover Now rule has priority 40, below prayer, Quran and task rules; it only shows free-time content when nothing more important is due.
6. The person can see why (explain), steer (more, less, not interested, hide topic, interests, reset) and leave (Back to today) on every screen.

## Workflow
1. Name the scenario and count taps from Today to real content (target: 1 for B, 2 for C).
2. Check the end state: is there a stopping card? Does it guilt or pressure? Does "another set" avoid repeats in the session (`state.exSession.ids`)?
3. Check time fit: items longer than BUDGET[minutes] are excluded; the set size matches the time chosen.
4. Check autonomy: are limits opt-in and reversible in Explore settings? Is the night lock off by default?
5. Check copy in Arabic first, then English: calm, specific, no shame, no urgency.
6. Run tests/e2e/explore.js (bored, thirty minutes, calm round, Now journeys) and look at the screens in both languages and themes.

## Acceptance
- Scenario B reaches content in one tap from Today; scenario C gives three sets of about ten items with no repeats and at least five topics and five formats (test "thirty minutes").
- No daily cap message at any count; the optional night lock works when enabled (test "calm round").
- Discover never outranks a due prayer or commitment (test "Now offers free-time content…").

## Verification
`node tests/e2e/explore.js`, plus a manual pass through scenarios A to F at 390 px recorded in docs/evolution-3.0/USER_JOURNEYS.md.

## Common failures
An endless list disguised as "load more"; badges for time spent; a red counter on Explore; a stopping card whose only big button is "more"; locking content at night by default; nagging reminders the person did not ask for; treating minutes in the app as success (success is items finished, learned or saved, and the person leaving when they want).

## Project constraints
No notifications, telemetry or analytics (AGENTS.md rule 4). Session and history live only in localStorage (`library` collection, `settings.explore`).
