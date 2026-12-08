# Concept B (Quran Journey Map): refinement passes

All screenshots are real Chrome renders from `tools/shot.js`, viewed with the Read tool. Paths are relative to `docs/quran-journey/c-design/shots/b/`.

## Pass 0: a complete first version

All 14 screens were built in `concepts/b.js` and `concepts/b.css`. They were then rendered for all 11 fixtures:

- `wird` for every fixture.
- Every other screen for first, done, hafiz, paused and beginner (the `x-<screen>-<fixture>.jpg` files).

The `shot.js` output for these 70 shots reported no page errors, no horizontal overflow and no controls under 44 px.

Fixed while building:

- **Native radio buttons and checkboxes were under 44 px.** The confirm sheet, the builder and the preview used them. They are now 44 px button controls with `role` radio, switch or checkbox.
- **Self-recitation said the page was outside the passage.** `pageRange()` was intersected as a bare pair rather than as a set.
- **The builder's juz cells drew no material fill.** A CSS rule overrode the tone variable.
- **The preview's mini map did not show the material.** It now draws the material under the strip.
- **The Zad library printed raw `{next}` and `{surah}` placeholders.** It now fills them with the real next passage or a named placeholder.
- **The completion screen left no pin selected.** The next session is now the selected pin.

Shots: `pass0/B-*-390.jpg` (14 screens), `pass0/B-wird-<fixture>-390.jpg` (11 fixtures), `pass0/x-*.jpg`.

## Pass 1: information architecture

| # | Problem seen | Fix | Before | After |
|---|---|---|---|---|
| 1 | At 390x844 the Zad hero line fell under the bottom nav. The fold must hold the title, date, map, next session, primary action and hero line. | The map legend and the table toggle now share one block, and the legend drops its duplicate glyphs. Zad's controls moved into its heading row. "وقتي ضيق" sits beside the primary action. The heading is tighter. | `pass0/B-wird-multi-390.jpg` | `pass1/B-wird-multi-390.jpg` |
| 2 | A complete hafiz was offered "ابدأ الحفظ" in the keyed list. | That line is hidden when the whole Quran is declared. | `pass0/B-wird-hafiz-390.jpg` | `pass1/B-wird-hafiz-390.jpg` |
| 3 | محفوظي: the board, which is the hero, started at y=460. The layer switch had its own row and the quick picks wrapped onto two rows. | The layer switch moved under the board, beside its legend, because it is a layer of the board. The quick-pick label is hidden on phones, so the picks fit one row. The board now starts at y=330. | `pass0/B-hifz-scattered-390.jpg` | `pass1/B-hifz-scattered-390.jpg` |
| 4 | خطتي: the lanes had no labels, so you could not tell which lane was which plan. | Each lane has its plan title above it. The list duplicating the lanes is now screen-reader text; the plan rows below already give the material. | `pass0/B-plans-multi-390.jpg` | `pass1/B-plans-multi-390.jpg` |
| 5 | المصحف: the session bar took three rows (about 150 px). | The record button joined the progress row. Its visible label is "سجّل" and its accessible name is the full phrase. The bar is now two rows. | `pass0/B-mushaf-partial-390.jpg` | `pass1/B-mushaf-partial-390.jpg` |
| 6 | The consolidation queue squeezed seven day names into narrow columns beside a label column. | Each passage label now sits on its own line above its 7-day row, so the days get the full width. | `pass0/B-journey-multi-390.jpg` | `pass1/B-journey-multi-390.jpg` |
| 7 | Self-recitation showed no text. This was the pass 0 bug, re-checked here. | The hidden text now renders as lines, with one line per ayah. | `pass0/B-recite-multi-390.jpg` | `pass1/B-recite-multi-390.jpg` |

## Pass 2: visual composition

| # | Problem seen | Fix | Before | After |
|---|---|---|---|---|
| 1 | At 1440 px the map broke into two rows of 15, so juz 16 to 30 started a second line. At 768 px the tablet layout never switched on, because the container was 753 px and the breakpoint 768 px. | The map is one 30-juz line at every width. On wide screens the pins keep a 6.2% gap and every juz is numbered. The tablet breakpoint is now 720 px. | `pass2/before-wird-1440.jpg`, `pass2/before-wird-768.jpg` | `pass2/after-wird-1440.jpg`, `pass2/after-wird-768.jpg` |
| 2 | The selected pin had a double halo that read as a ring. | The selected pin is now a larger solid disc with a heavier leader line; unselected pins are outlined. | `pass1/B-wird-multi-390.jpg` | `pass2/after-wird-390.jpg` |
| 3 | محفوظي at 1440 px: 10 columns made the cells 52 px wide. The surah bands could not be read, and juz 30's 37 surahs dissolved into gaps. | From 720 px the board has 6 columns with taller cells and a 14 px band. Thin surahs have no gap, and surahs are separated by a hairline. | `pass2/before-hifz-1440.jpg` | `pass2/after-hifz-1440.jpg` |
| 4 | رحلتي: the grey lane backgrounds made a striped block that outweighed the sparse data. | The lanes have no fill. Weeks are separated by hairlines, and the start and end of the Quran are marked. | `pass2/before-journey-1440.jpg` | `pass2/after-journey-1440.jpg` |
| 5 | The session bar kept two rows on wide screens, leaving an empty band. | From 720 px it is one row. | `pass2/before-mushaf-1440.jpg` | `pass2/after-mushaf-1440.jpg` |
| 6 | The notebook and Zad filters wrapped into a two-row box of segments, effectively a pill row. | Each is now one labelled select, with counts in the options. | `pass2/before-notebook-390.jpg` | `pass2/after-notebook-390.jpg` |

## Pass 3: interaction and emotion

| # | Problem seen | Fix | Before | After |
|---|---|---|---|---|
| 1 | "خفّف النهارده" changed nothing you could see. The panel floated, detached from its session. | Applying it re-materializes today's portion at the smaller amount (`HayatiPlan.materialize`). The detail, the map span and the list update, and the note "يوم أخف اخترته: صفحتين بدل 4 صفحات" appears. The panel shares the session's rule. Where the engine says a lighter amount changes nothing (today's consolidation is already under one page), the choice says so instead of offering a no-op. | `pass3/before-short.jpg` | `pass3/after-short-manzil.jpg`, `pass3/after-short-sabqi.jpg` |
| 2 | Return after missed days: the five previewed choices were read-only, with no way to pick one. | Each row is now a radio option ("اختار ده" / "ده اختيارك"). "كمّل من آخر موضع" is the default. | `pass3/before-returning.jpg` | `pass3/after-returning.jpg` |
| 3 | Day complete: the copy said tomorrow's pin is dashed, but the selected pin was drawn solid. Its arrow also pointed against the reading direction. | Tomorrow's pin stays dashed when selected, and its arrow points forward in RTL (←). | `pass3/before-done.jpg` | `pass3/after-done.jpg` |
| 4 | محفوظي: after a quick pick, the review bar appeared below the board, out of view on phones. | The review bar is sticky above the bottom nav while the board is on screen. | `pass3/before-hifz-pick.jpg` | `pass3/after-hifz-pick.jpg` |
| 5 | The inspector for juz 30 listed 37 surahs (about 2,500 px). A fully declared juz drew its shape in brass. | Juz with more than 8 surahs fold into a factual summary ("37 كاملة، 0 جزئية…") that opens on demand. A full juz now draws in emerald. | `pass3/before-hifz-pick.jpg` | `pass3/after-hifz-juz30.jpg` |
| 6 | The recency layer: last-revision dates overlapped the juz numbers. | The date moved to the cell's bottom row, where the surah band sits in the coverage layer. | `pass3/before-hifz-rec.jpg` | `pass3/after-hifz-rec.jpg` |
| 7 | Confirm sheet: the "will be recorded" bar painted ayahs confirmed earlier in the same colour as new ones. | The bar distinguishes "اتأكد قبل كده", "هيتسجّل دلوقتي" and "يفضل مفتوح", with a legend. | `pass3/before-confirm-part.jpg` | `pass3/after-confirm-part.jpg` |
| 8 | Lighter fixture: the lighter session's row gave no sign it was lighter. | The row status now starts "يوم أخف ·". | `pass3/before-lighter.jpg` | `pass3/after-lighter.jpg` |

## Pass 4: Mushaf and Quran usability

| # | Problem seen | Fix | Before | After |
|---|---|---|---|---|
| 1 | The whole session range carried one heavy tint. Confirmed ayahs were only underlined, 12 px below the glyphs. The current ayah had a 2 px box drawn across several lines. | Only the open ayahs are tinted. Confirmed ayahs lose the tint and keep a rule under each line. The current ayah has a stronger tint and no box. A three-item legend (فاضل / اتأكد / انت هنا) sits above the text. Nothing is drawn on page images. | `pass4/before-mushaf.jpg`, `pass2/after-mushaf-1440.jpg` | `pass4/after-mushaf.jpg`, `pass4/after-mushaf-1440.jpg` |
| 2 | Focus mode kept the explanatory note above the text. | In focus mode (`ui.chrome(false)`) the note is hidden: dark session bar, legend, page, rail. | `pass4/before-focus.jpg` | `pass4/after-focus.jpg` |
| 3 | The page buttons wrapped to two lines on phones ("الصفحة اللي قبلها"), and "A+" rendered as "+A". | The buttons read "صفحة 22" / "صفحة 24", with full accessible names. The font-size labels are isolated LTR. The image mode shows the bare page, with the caption explaining why marking is text-only. | `pass4/before-pageimg.jpg` | `pass4/after-pageimg.jpg` |
| 4 | Guided memorization: the hidden ayah was boxed by the current-ayah outline, and the navigation labels wrapped. | The hidden ayah is a soft block with its number visible. The navigation buttons share the width and have shorter labels. | `pass4/before-guided-hide.jpg` | `pass4/after-guided-hide.jpg` |
| 5 | Self-recitation: a revealed long ayah sat in a heavy outline, and hidden ayahs were hard to see as tap targets. | Hidden ayahs are soft blocks; the current one is tinted, without an outline. | `pass4/before-recite-reveal.jpg` | `pass4/after-recite-reveal.jpg` |

## Pass 5: final polish (accessibility, widths, dark, English)

Shots looked at: wird with `--axe` (390, full), wird dark, wird English, wird / hifz / journey / builder at 320, mushaf dark, hifz English, plans dark, preview English, wird at 768 and 1440, and journey at 1440 in dark English.

| # | Problem seen | Fix | Before | After |
|---|---|---|---|---|
| 1 | axe `button-name`: the khatma bookmark pin on the map had no accessible name, and the map-as-table did not list it. Screen-reader users met an unnamed button in the middle of the 30 juz. | The pin is named "علامة الختمة: صفحة 312" / "Khatma bookmark: page 312". The table row for its juz lists it too. | `pass5/before-wird-axe.jpg` | `pass5/after-wird-axe.jpg` |
| 2 | axe `label-content-name-mismatch` on the week columns: the `aria-label` replaced the visible "النهارده / ≈ 60 د", so a voice-control user saying what they see would not reach the button. | The visible text stays the name. The full day summary (date, tracks, estimate) follows it as screen-reader text inside the button. | `pass5/before-journey-320.jpg`, `pass5/before-wird-axe.jpg` | `pass5/after-journey-320.jpg`, `pass5/after-wird-axe.jpg` |
| 3 | At 320 px the builder's unit switch (جزء / حزب وربع / سورة / صفحات / آيات) wrapped "آيات" onto a second row, making a two-row box. The hifz quick picks also pushed "الكل" onto its own row. | Under a 360 px container, segments and quick picks use 8 px side padding. Both now fit one row, and every target is still 44 px. | `pass5/after-builder-320.jpg`, `pass5/after-hifz-320.jpg` (first re-shoot, before this fix) | `pass5/after2-builder-320.jpg`, `pass5/after2-hifz-320.jpg` |
| 4 | At 1440 px the difficult-passages map sits in رحلتي's narrow side column, but it switched to the wide variant, which numbers every juz. The labels 10 to 30 ran together ("101112…"). | Maps in a side column keep the phone variant, numbered at 1, 5, 10 and so on, at every width. | `pass5/after-journey-1440-dark-en.jpg` | `pass5/after2-journey-1440-dark-en.jpg` |
| 5 | Checked with nothing to fix: dark mode (wird, mushaf focus bar and reading marks, plans lanes); English (wird, hifz, preview); 768 and 1440. In English the Zad hero line starts at the bottom edge of the 390x844 fold, because the eyebrow and "Short on time" each take a line. This is left as it is (see notes). | none | `pass5/after-wird-en.jpg` | `pass5/after-wird-en.jpg` |

After this pass, `shot.js --axe` reported "axe ok" with no overflow and no small targets for all 14 pass 5 shots and all 26 final shots.
