# Information architecture (3.0)

## Destinations
| Area | Route | Purpose |
|---|---|---|
| Today | `#today` | the day: hero with next prayer, "Got time?", Now, priorities, timeline, Quran, optional cards |
| Explore | `#explore` | finite sets of varied content by time, mood and topic; search; collections |
| Learn | `#learn` | paths, due reviews, five-minute lessons, hifz revision, link to courses |
| Library | `#library` | saved, in progress, finished, notes, history |
| Pause | `#pause` | a calm minute, then one choice |
| Calm round | `#feed` | the old healthy feed, renamed, no cap, optional night lock |
| Daily life | `#prayers #quran #mushaf #adhkar #gym #work #people #money #album #deen-courses #work-courses #reflect …` | unchanged from 2.2 |

All 2.2 routes still resolve. `#feed` keeps working and highlights Explore in the nav.

## Phone bottom navigation
Today · Explore · Add · Worship · More

- Explore replaced Progress. Progress (`#reflect`, "Review and progress") moved to the top of More with Learn and My library.
- Add stays in the centre (record sheets).
- Explore stays highlighted on `#explore`, `#learn`, `#library` and `#feed` (BNAV_OF in js/shell.js).

Why Learn has no tab: five tabs is the comfortable maximum at 390 px, and Learn is reached from Explore's header, More, Today's discover card (continue a path) and the desktop sidebar.

## Desktop and tablet navigation
The top/side tabs are grouped with a small label: **Daily life** (Today, Prayers, Quran, …) and **Discover** (Explore, Learn, Library, Pause), separated by a divider (NAV_DISCOVER in js/app.js, `.tabgrp`/`.tabsep` in css/explore.css).

## Today order (focused default)
hero → discover ("Got time?": read, watch, learn, challenge, surprise, continue; two daily discoveries) → Now → priorities → timeline → Quran. Balanced adds the plan and daily-life cards. A saved custom order still wins. The old Pause card left the presets; Pause is linked from the discover card and More.

## Parent mapping for the back gesture and highlighting
`PARENT` in js/app.js: `feed → explore`, `pause → pause`; learn and library are children of explore in the nav highlight.
