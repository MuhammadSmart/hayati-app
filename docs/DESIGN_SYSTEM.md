# Hayati design system (v3, 2.1)

Source of truth: the `:root` tokens at the top of `css/app.css`, the identity layer at the top of `css/today.css` (which redefines the colour tokens), and the component rules below them.

## Principles
1. Calm, not loud: no scores that grade the person, no streak that punishes a missed day. Counts and tallies only. Unrecorded is never failure.
2. One strong object per screen. On Today it is the next prayer: a deep-emerald card with a faint geometric pattern, the only dark surface above the fold. On Pause it is the breathing dial.
3. Then quiet: everything else is paper, one border, one shadow, generous space. A page should read top to bottom as one thing to do, then what supports it.
4. Arabic first: RTL by default, logical properties (`inline-start`, `margin-inline`), IBM Plex Sans Arabic for UI, Amiri for scripture and headings, Amiri Quran for Quran text. All bundled in `fonts/`.
5. Phones first: bottom navigation (5 targets, 48 px), sheets for recording, safe-area padding. Two lanes from 900 px, side navigation at 1100 px and up.
6. Every colour pair meets WCAG AA (axe-core runs in the test suite).

## Tokens (identity layer, css/today.css)
| Group | Light | Dark |
|---|---|---|
| Ground | `--bg` #F6F1E8 warm paper | #0D1311 |
| Surface | `--surface` #FFFDF8, `--surface-2` #EEE7D9 | #151D1A, #1E2824 |
| Ink | `--ink` #1B2822, `--ink-2` #44524A, `--ink-3` #59675E | #ECEBE3, #B4BEB7, #8F9C94 |
| Accent | `--accent` #0F6552, `--accent-soft` #DFEDE5 | #46C3A6, #163A32 |
| Brass/gold | `--brass` #B8873A, `--gold` #7E5410, `--gold-soft` #F3E6C9 | #D8A857, #3A2E17 |
| Hero | `--night` #0B4437, `--night-2` #0F5F4D, `--paper-ink` #F4EEDD | same |

`--gold` is the text-safe brass; `--brass` is decoration only (never text on paper). Spacing `--s1..--s6`, radii `--r-sm/r/r-lg`, `--shadow-1/2` come from app.css.

## Components
- **Hero (`.card.hero`)**: next prayer, five tiles, method and city, adhkar and sunnah folded behind summaries. The only card with a gradient and a pattern; text on it is `--paper-ink`, the "in 1h 20m" line is warm brass.
- **Priorities (`.prio`)**: three rows with a round check, title, and at most one chip (in progress, overdue). A past day lists what was finished and has no add form.
- **Timeline (`#timeline`)**: "during the day" rows (tasks, due items, workout or rest, Quran) followed by the prayer times, each with a dot; the next prayer is ringed and labelled. Tasks already shown in priorities are not repeated.
- **Quran card**: one number with a bar; revision and memorising steppers folded behind a summary.
- **Record sheet (`js/record.js`)**: one sheet, six forms, a type switcher inside the sheet, an error line that does not close the sheet. Focus is trapped and restored.
- **Pause stage (`.pz-stage`)**: the same deep emerald as the hero, a dial with a conic progress ring, a segmented switch (breathe/tasbih), one primary action, one quiet skip.
- **Fold (`.pz-fold`, `.pz-help`)**: anything secondary lives behind a summary with a +/－ or ? marker; the summary is the only thing visible.
- **Customize Today**: presets plus a per-card list with checkboxes and up/down buttons; the list is built only when opened.
- **Sheets and navigation**: bottom bar on phones, side navigation at 1100 px, Quick Add and More sheets with focus trap and Esc.

## Breakpoints
| Width | Layout |
|---|---|
| under 700 | one column, bottom navigation, record button in the day bar hidden (the + in the bar is the entry point) |
| 700 to 899 | one column held to 720 px, so rows do not stretch |
| 900 to 1099 | two balanced lanes on Today and Pause |
| 1100 and up | side navigation, two lanes |

## Rules for new UI
- Use tokens, never raw hex. Add a dark value for every new colour.
- At most one dark or gradient surface per screen.
- No numbers that rank or grade a day; show what was recorded.
- Information value: every element must say something the same context does not already say (new information, a real
  interpretation, essential context, a distinct action, orientation, accessibility, error prevention). No insight is
  mandatory, no card exists to look busy, and generic encouragement is not information. See
  `.agents/skills/hayati-product-ux/SKILL.md` and `docs/ux-audit/information-value-audit.md`.
- Text through `esc()`. Touch targets at least 44 px.
- Anything that acts on the view and re-renders must keep keyboard focus on the same control; use the page-level `#live` region for announcements.
- Motion respects `prefers-reduced-motion`.
- Test: Arabic and English, light and dark, 390 / 820 / 1280 px, axe 0 critical/serious.
