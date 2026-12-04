# Hayati design system (v2 layer)

Source of truth: the `:root` tokens at the top of `css/app.css` and the "Design layer (v2)" block at its end.

## Principles
1. Calm, not loud: no scores that grade the person, no streak that punishes a missed day. Counts and tallies only. Unrecorded is never failure.
2. One hero per screen: the first card on a page gets an accent border and a soft tint (the next prayer on Today).
3. Arabic first: RTL by default, logical properties (`inline-start`, `margin-inline`), IBM Plex Sans Arabic for UI, Amiri for scripture and headings, Amiri Quran for Quran text. All bundled in `fonts/`.
4. Phones first: bottom navigation (5 targets, 48 px), Quick Add sheet, safe-area padding. Desktop at 1100 px and up gets a side navigation.
5. Every colour pair meets WCAG AA (axe-core is part of the test run).

## Tokens
| Group | Tokens |
|---|---|
| Colour (light/dark) | `--bg --surface --surface-2 --line --ink --ink-2 --ink-3 --accent --accent-soft --gold --good --warn --bad --mosque` (+ `-soft` variants) |
| Spacing | `--s1..--s6` = 4, 8, 12, 16, 24, 32 px |
| Radius | `--r-sm` 10, `--r` 16, `--r-lg` 22 |
| Elevation | `--shadow-1` (cards), `--shadow-2` (hover) |
| Type | `--t-title` 26, `--t-h2` 16, `--t-body` 15, `--t-small` 13 (px) |

## Components
- Card (`.card`, grid classes `c4 c6 c8 c12`, `md6` on tablets): 16 px radius, 1 px line, shadow-1; heading with a 4 px accent marker (gold on full-width cards).
- Prayer tile (`.ptile`): name, time (no wrapping), state chip.
- Timeline (`#timeline .tl`): vertical list of the day's times with a dot, past dots filled, the next one ringed.
- Plan card: bars with counts; chips for done, partial, missed (only if recorded), not recorded, pending.
- Navigation: sidebar (desktop), bottom bar (phone), sheets for Quick Add and More with focus trap and Esc.
- Customize Today: presets Focused / Balanced / Everything plus one switch per card.

## Rules for new UI
- Use tokens, never raw hex. Add a dark value for every new colour.
- No numbers that rank or grade a day; show what was recorded.
- Text through `esc()`. Buttons at least 44 px on touch.
- Motion respects `prefers-reduced-motion`.
- Test: Arabic and English, light and dark, 390 px and 1366 px, axe 0 critical/serious.
