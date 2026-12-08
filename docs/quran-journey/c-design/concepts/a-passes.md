# Concept A: Editorial Quran Companion. Refinement log

Shots live in `docs/quran-journey/c-design/shots/a/passN/`. Every shot listed below was taken with `tools/shot.js` and looked at
(full-height shots were cropped into parts to read them). Phone shots are 390x844, desktop shots 1440x900.

## Pass 0: complete first version

All 14 screens render for all 11 fixtures. A scripted sweep (every screen x fixture at 320 and 390 px, Arabic, light) found no
render errors and no console errors. It found one overflow (محفوظي, `scattered`, 320 px: juz counts) and small targets: nav links,
text toggles, links in the quiet rows and the builder tokens. The small targets were fixed before the shots. The radio inputs
(20 px) sit inside labels that are 44 px tall, so the label is the target.

Shots: `pass0/wird-multi.jpg`, `wird-multi-full.jpg`, `wird-1440.jpg`, `confirm-multi.jpg`, `complete-done.jpg`, `heroes.jpg`,
`hifz-scattered.jpg`, `plans-multi.jpg`, `builder-last5.jpg`, `preview-multi.jpg`, `mushaf-partial.jpg`, `guided-multi.jpg`,
`recite-multi.jpg`, `notebook.jpg`, `journey.jpg`, `zad.jpg`.

## Pass 1: information architecture

Looked at: the pass 0 shots above, plus `pass1/wird-first.jpg`, `wird-returning.jpg` and `wird-hafiz.jpg` for the edge fixtures.

Problems:

1. **وردي says the next session twice** (`pass0/wird-multi-full.jpg`). The standfirst names الكهف 21–40 with «ابدأ», and line 1 of
   the day's order repeats the same passage with a second «ابدأ». Two equal buttons for one action make the order read like a
   second hero.
2. **وردي on a phone is a long scroll of secondary lists** (`pass0/wird-multi-full.jpg`). Under the reading line come suggestions,
   then three marked passages, then the week ahead. The marked passages repeat the notebook. The week ahead, which the brief puts
   right after the order, is last.
3. **For the hafiz the order is a one-line copy of the standfirst** (`pass1/wird-hafiz.jpg`), and its quiet line says «مفيش
   النهارده في: ربط المحفوظ الحديث، الحفظ الجديد», naming tracks he has no plan in.
4. **The preview puts «احفظ الخطة» above its consequences** (`pass0/preview-multi.jpg`). On a phone the overlap note
   («30 آية موجودة كمان في تثبيت المحفوظ الحديث») and the combined load come after the save button.
5. **رحلتي hides its overview at the bottom** (`pass0/journey.jpg`). The calendar with labelled states sits after a long chronicle,
   the memorized-with-dates list and the consolidation queue.
6. **Zād's library is a tab strip that wraps to two lines** (`pass0/zad.jpg`). The four kinds are never seen side by side, so
   "four visibly distinct categories" is not visible. Today's message is in the margin, not the hero. The draft notice is a dashed box.
7. **The builder's step panel repeats the step row** with a heading «١ المادة» (`pass0/builder-last5.jpg`). That heading also used
   an Arabic-Indic digit, which breaks the Latin-digits rule.

Changes:

1. Line 1 of the order keeps its weight and the word «التالي» but drops the button. It reads «فوق» and points to the standfirst.
2. The margin is now: the week ahead, then the suggestions, then the notebook. On narrow screens the notebook is one link
   («دفتر المقاطع الصعبة (6)»). The three marked passages show only in the desktop margin.
3. If the order would hold only the next session, it collapses to one line: «جلسة واحدة النهارده، وهي اللي فوق». "Nothing
   today in" names only tracks that have an active plan.
4. Preview order: the sentence, then the facts, then the proofs, then the notes before saving, then the save button. The load table
   stays in the margin, which comes after the save button on a phone.
5. رحلتي opens with the calendar. On desktop the two months sit side by side. Then come the cycles and the chronicle. The margin
   holds the coming days, the consolidation queue, memorized-with-dates and the links.
6. Zād is now an anthology. Today's message is the hero, set large, with «رسالة تانية», save, and the full / small line / hidden
   setting. A contents list with dotted leaders and counts jumps to the sections: saved, Hayati's words, verses, hadith and advice.
   Each kind keeps its own typography. The draft notice is a footnote with an asterisk.
7. The step heading is now visually hidden. It still takes focus for screen readers, reads «الخطوة 1: المادة» and uses Latin digits.

After: `pass1/wird-multi-full.jpg`, `wird-returning.jpg`, `wird-first.jpg`, `wird-hafiz-after.jpg`, `preview-multi.jpg`,
`journey.jpg`, `journey-1440.jpg`, `zad.jpg`, `builder-last5.jpg`, `wird-1440.jpg`.

## Pass 2: visual composition

Looked at: `pass1/wird-multi-full.jpg`, `pass1/wird-1440.jpg`, `pass0/confirm-multi.jpg`, `pass0/hifz-scattered.jpg`,
`pass0/guided-multi.jpg`, `pass0/recite-multi.jpg` and `pass1/zad.jpg`, plus `pass2/plans-1440.jpg` and `pass2/mushaf-1440.jpg`
for the desktop spread.

Problems:

1. **Every title has a heavy green box around it** (`pass1/wird-multi-full.jpg`, `wird-1440.jpg`, the running head in
   `pass0/mushaf-partial.jpg`). This is the focus outline from the harness moving focus to the h1 on navigation. It breaks the masthead,
   the one place where type should stand alone.
2. **The week ahead is a run-on paragraph** (`pass1/wird-multi-full.jpg`). The phrase «141 آية، حوالي 69 دقيقة · الخميس…» wraps
   mid-figure, so six days can't be compared at a glance.
3. **In the record sheet, the rule runs through the legends** «خلصت قد إيه؟» and «اختياري» (`pass0/confirm-multi.jpg`), because the
   fieldset border is drawn behind them.
4. **محفوظي's juz rows look like rounded cards** (`pass0/hifz-scattered.jpg`) because buttons keep their radius. «غير مسجّل»,
   repeated 24 times at full weight, drowns the six juz that have content. At 320 px the counts overflowed (sweep).
5. **The guided verse sits in a rounded, accent-outlined box** (`pass0/guided-multi.jpg`): the harness's "current ayah" outline on a
   one-ayah view, plus the range tint.
6. **Self-recitation draws each hidden ayah as a large empty outlined rectangle** (`pass0/recite-multi.jpg`, 7815 px tall). The
   hidden text was set inline-block, and the current ayah is outlined.
7. **In Zād, the closing verse ornament wraps onto a line of its own** (`pass1/zad.jpg`), so «﴾» is orphaned under the verse.

Changes:

1. Headings that receive focus only from a script (tabindex -1) draw no outline. Interactive elements keep theirs.
2. The week ahead is a three-column list: weekday, ayahs, minutes, with tabular figures and hairlines. «تقديري» stays in the heading.
3. The legend is now a block heading with its own strong rule under it, and the fieldset has no border.
4. Juz rows are square hairline rows. Unrecorded juz set their word smaller and in --ink-3, so recorded juz lead. Below 380 px the
   contents run in one column.
5. The guided view shows no tint and no outline. The brass bars at the start and end of the passage are enough. A keyboard focus ring
   still shows.
6. Hidden ayahs are now inline dashed lines, so the text reads as the lines of a page. The next ayah to reveal gets a soft tint
   instead of an outline. The page dropped to 5397 px; most of that height is the 60-ayah session.
7. The extra ornaments are gone (the ayah-end marker closes the verse). A thin gold rule sets the verse off instead.

After: `pass2/wird-multi-full.jpg`, `wird-1440.jpg`, `confirm-multi.jpg`, `hifz-scattered.jpg`, `hifz-320.jpg`, `guided-after.jpg`,
`recite-after.jpg`, `zad.jpg`, `plans-1440.jpg`. Seen but left for pass 4: the Mushaf page tint and the outline around the
resume ayah (`pass2/mushaf-1440.jpg`).

## Pass 3: interaction and emotional experience

Looked at, with real clicks through `shot.js click=`: `pass3/short-open.jpg` («وقتي ضيق النهارده» opened), `short-lite-chosen.jpg`
(lighter day chosen), `returning-recov.jpg` («طرق تانية للرجوع» opened), `confirm-partial.jpg`, `lede-menu.jpg` (Zād menu),
`hifz-select.jpg` (selection mode, juz 20 and 21 picked), `wird-paused.jpg`, `wird-done.jpg`, `complete-done.jpg`, `complete-hafiz.jpg`.

Problems:

1. **The lighter day offered something that was not lighter** (`short-open.jpg`): «تثبيت المحفوظ الحديث: الكهف 21–40 بدل
   الكهف 21–40». Consolidation pieces don't split, so half the amount gives the same passage. Choosing it then labelled an
   unchanged session «يوم أخف» (`short-lite-chosen.jpg`). A promise of relief that changes nothing is worse than no offer.
2. **The pause is said twice** (`wird-paused.jpg`): «الحفظ الجديد متوقف، والمراجعة مكمّلة» under the standfirst, and «الحفظ
   الجديد متوقف بطلبك» under the order, each with its own resume link.
3. **A finished day carries two stars** (`wird-done.jpg`): a small star in the kicker and the fleuron closing the order. The star
   should mean one thing once.
4. **Juz selection ends far from where you select** (`hifz-select.jpg`). The review sentence and «أضف لمحفوظي» sit under all 30
   rows and the legend. On a phone you tap juz 3 and then scroll a screen and a half to see what it will do.
5. **The gallery note on the completion screen is a dashed box** (`complete-hafiz.jpg`), the one box left on an otherwise
   typographic page.

What works and was kept: the recovery options state each plan's new last session before anything is saved
(`returning-recov.jpg`). The record sheet shows what was already recorded and what "all of it" now means («البقرة 151–160»)
(`confirm-partial.jpg`). The completion screen thanks without counting.

Changes:

1. A lighter day is offered only for the first plan today where half the amount really gives fewer ayahs, checked through
   `P.materialize` and `Q.count`. New memorization is excluded; its relief is the pause. The offer now reads «مراجعة آخر خمسة
   أجزاء: الملك 1–26 بدل الملك 1 – القلم 42».
2. The pause is said once: under the standfirst when the standfirst can say it, otherwise in the order.
3. The kicker star is gone. The fleuron at the end of the order is the only star on a finished day.
4. In selection mode the review is a sticky line above the bottom nav (at the page bottom on desktop). Before anything is picked it
   says «اضغط على الأجزاء اللي عايز تضيفها أو تشيلها» with «خلّصت اختيار». After a pick it shows the sentence and the button,
   without leaving the rows.
5. Gallery and preview notes are a footnote line with a gold asterisk.

After: `pass3/short-open-after.jpg`, `short-lite-chosen-after.jpg`, `hifz-select-after.jpg`, `wird-paused-after.jpg`,
`wird-done-after.jpg`, `complete-hafiz-after.jpg`.

## Pass 4: Mushaf and Quran usability

Looked at: `pass2/mushaf-1440.jpg`, `pass2/recite-after.jpg`, then `pass4/mushaf-partial.jpg`, `mushaf-tools.jpg` (tools open),
`mushaf-focus.jpg` (focus mode, app chrome hidden), `mushaf-pagemode.jpg` (page-image mode), `mushaf-1440.jpg`,
`mushaf-multi-sabqi.jpg`, `recite-multi.jpg`, `recite-revealed.jpg` (two ayahs revealed, one marked), `guided-recite.jpg`,
`mushaf-reading.jpg` (opened from the reading line on وردي).

Problems:

1. **The page doesn't say where to continue** (`pass2/mushaf-1440.jpg`). The whole session range, already-recorded ayahs included,
   carried the same tint. The resume ayah got a multi-line outline that cut across words. The person returning to البقرة 141–160 with
   141–150 recorded had to read the foot to find ayah 151.
2. **The running foot takes three rows on a phone** (`pass0/mushaf-partial.jpg`): track, passage, what is recorded, next ayah, then
   «مقطع 3 من 4» with the timer, then the button. With the header and the bottom nav, that left about half the screen for the page.
3. **Self-recitation stacks five controls above the text** (`pass2/recite-after.jpg`): two toggles, a primary «اكشف الآية الجاية»,
   reveal-all, hide-all, a hint, a mark link. The first hidden line sits under the fold, and the main action is at the top, away from the thumb.
4. **A whole tinted page reads as a block** (`mushaf-multi-sabqi.jpg`). When the session covers the visible page, the gold tint
   fills it edge to edge and the text loses contrast.
5. **Single-ayah references read «الملك 2–2» and «البقرة 255–255»** (`recite-revealed.jpg`, the favourites line in `mushaf-tools.jpg`).
6. **Opening the khatma reading says «قراءة حرّة»** (`mushaf-reading.jpg`). The foot calls it free reading that records nothing,
   but the person came from «افتح المصحف عند صفحة 312» to read the daily pages. «قريت الصفحة دي» was a link under the page.

Changes:

1. The tint now covers only what is still to do (`HayatiQuran.subtract` of the session minus what is recorded). The first brass bar
   therefore sits at the resume ayah. The current-ayah outline is gone from the page; a keyboard focus ring still shows.
   (`pass4/mushaf-1440.jpg`: the tint starts at 151.)
2. The foot is two rows. Row 1: the passage and «كمّل من الآية 151», with what is recorded kept for screen readers. Row 2: the
   passage stepper («3 / 4», spoken as «مقطع 3 من 4») when there is more than one passage, the timer and «سجّل اللي خلصته».
3. Self-recitation keeps one quiet line above the text (by ayah / by passage, reveal all, hide all) and a one-line hint. The mark
   link appears only after a reveal and names that ayah. «اكشف الآية الجاية» is the foot's primary action until everything is shown.
   Then the foot returns to «سجّل اللي خلصته».
4. The range tint is the track's soft colour at 60 %.
5. Single ayahs are written «البقرة 255».
6. The khatma reading has its own foot: «ورد التلاوة · العلامة صفحة 312 · قريت 2 من 4», with «قريت صفحة 312» as the primary
   action. It counts the page and turns to the next one. The free-reading foot stays for real free reading.

Checked and kept: focus mode hides the app header and bottom nav and keeps the running head and foot (`mushaf-focus.jpg`). Page-image
mode draws nothing on the page frame and offers the text for exact marking (`mushaf-pagemode.jpg`). Guided recitation hides
the ayah as dashed lines with the passage bars at either end (`guided-recite.jpg`).

After: `pass4/mushaf-partial.jpg`, `mushaf-focus.jpg`, `mushaf-1440.jpg`, `recite-revealed-after.jpg`,
`mushaf-multi-sabqi-after.jpg`, `mushaf-reading-after.jpg`, `mushaf-tools-after.jpg`.

## Pass 5: final polish (axe, 320 / 768 / 1440 px, dark, English)

Looked at, all with `--axe`: `pass5/wird-320.jpg`, `wird-768.jpg`, `wird-1440.jpg`, `wird-dark.jpg`, `wird-en.jpg`,
`mushaf-dark.jpg`, `hifz-en.jpg`, `builder-dark.jpg`, `preview-en-1440.jpg`, `journey-dark-768.jpg`, `zad-dark.jpg`,
`confirm-dark.jpg`, `recite-en.jpg`, `plans-en-dark-320.jpg`. Also ran a scripted sweep: every screen x fixture at 320 and 1440 px
in dark (Arabic and English), and at 320 and 768 px in light (Arabic and English). It reports render errors, console errors,
horizontal overflow and targets under 44 px. A request log confirmed no external requests while all screens x fixtures render.

Problems:

1. **axe: label-content-name-mismatch on the 30 juz buttons in English** (`hifz-en.jpg`). The aria-label «Juz 1: Not recorded»
   didn't contain the visible text the way axe expects, which breaks voice control ("click 1").
2. **The sub-nav loses a destination on narrow screens** (`wird-320.jpg`: «رحلتي» is off the edge; `wird-en.jpg`: «Journ…» at
   390 px; `plans-en-dark-320.jpg`: «Today» scrolled away). The row scrolled sideways with no sign that it could.
3. **The running foot overflows at 320 px** (sweep: Mushaf, seven fixtures, both languages). Passage stepper, timer and
   «Record what you finished» didn't fit one row.
4. **Builder tokens were 42–43 px wide** (sweep, every fixture): short tokens such as «من» were inline, and min-width doesn't apply to inline boxes.
5. **At 320 px the plan facts squeeze into a 7.5em label column** (`plans-en-dark-320.jpg`). «Al-Mulk 1 – Al-Qalam 42 · today»
   wraps into three lines next to «Next session».
6. **Stars used as bullets.** The preview marks the shorter last session with a star (`preview-en-1440.jpg`). The hafiz completion
   puts a second star on the cycle line under the fleuron (`complete-hafiz.jpg`). K.STAR should mean completion only.

Changes:

1. The juz buttons have no aria-label. Their name is their visible text plus a visually hidden «الجزء» / «Juz» before the number
   and a comma before the count.
2. Under 720 px the sub-nav spreads its five links across the row. Under 420 px the spacing and size tighten (14 px), and under
   360 px they go to 13 px. A script measured the row: all five links fit at 320, 360, 390 and 768 px, in Arabic and in English.
3. Under 380 px the foot's second row wraps, and «سجّل اللي خلصته» takes a full-width line of its own. The passage in the
   status line no longer breaks.
4. Tokens are inline-block with a 44 px minimum and wrap as units.
5. Facts use a 6em label column under 420 px and stack label over value under 360 px.
6. The shorter last session is marked with a gold footnote asterisk on the row and on its note. The cycle line on the completion
   screen has no star. Each screen now carries at most one star, the fleuron.

Results: axe reports no serious or critical violations on any pass 5 shot. The final sweep (320 and 768 px, light, Arabic and
English) reports no render errors, no console errors, no overflow and no small targets except the 20 px radio inputs, which sit
inside 44 px labels. One sweep run logged a single "Failed to load resource 404" on محفوظي / multi at 320 px dark. It did not recur
in a request-logged rerun of every screen x fixture, which saw only local font subsets loading.

After: `pass5/wird-320-after.jpg`, `wird-en-after.jpg`, `plans-en-dark-320-after.jpg`, `mushaf-en-320-after.jpg`, `hifz-en-after.jpg`,
`preview-en-1440-after.jpg`, `builder-320-after.jpg`, `complete-hafiz-dark-after.jpg`.
