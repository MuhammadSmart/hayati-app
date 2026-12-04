# Feature inventory (from code, baseline e661327)

Routes from `VIEWS` in index.html. Rendered at 390 px for all except where noted.

| Route | Nav | What it does | Notes |
|---|---|---|---|
| #today | yes | Day view with date navigator, Pause card, prayer card (5 tiles with status), adhkar and sunnah expanders, daily fact/quiz/story/word card, workday toggle, tasks, top 3, sleep, night review | Long stack |
| #prayers (الدين) | yes | Prayer stats, 30-day grid, which prayer needs work, Giza times, sunnah, fasting, Fridays, Hijri calendar, courses link | Gives 0% when empty |
| #quran | yes | Khatma, reading goal, pages read chart, hifz, review schedule | |
| #mushaf | no | Page images (604 PNGs) or text mode, tafsir, bookmark, audio | Reached from Quran |
| #adhkar | no | Adhkar and dua categories, daily tasbeeh counters, custom adhkar | Counts stored per day key |
| #gym | yes | Workout log, consistency, strength progress, PRs, body weight | |
| #work | yes | Tasks, work pressure, projects, weekly review | |
| #people | yes | Relationship reminders, friends, important people | |
| #money | yes | Income, expense, charity, categories, monthly view, savings goals | Currency shown as ج.م |
| #reflect | yes | Weekly numbers, muhasabah journal, review, mood and energy | |
| #pause | no | 2/5/15-minute pause options, healthy feed link | Existing mindful-tech feature |
| #feed | no | Curated short content deck | Needs review so it stays finite |
| #quick | no | Quick access page | Not a Quick Add sheet |
| #album | no | Photo album by month | Photos in IndexedDB |
| #deen-courses, #work-courses | no | Course tracking | Screenshot not captured (render failed in batch) |

Modes in code: `local` (localStorage), `db` (remote database, likely a hosting-platform feature), `private`. Which modes the GitHub Pages build can reach is unverified.
Settings, language toggle, backup and import live in the settings area (exact location not yet mapped).
