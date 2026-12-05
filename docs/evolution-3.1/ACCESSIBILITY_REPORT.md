# Accessibility report (3.1)

## Automated checks
| Check | Scope | Result |
|---|---|---|
| tests/e2e/axe.js (axe-core 4.10) | 15 routes (today, prayers, quran, gym, work, people, money, reflect, adhkar, pause, explore, learn, library, **watch**, **games**) × light and dark, at 390x844 | 0 critical or serious nodes. One minor rule, empty-table-header, on 2 screens (a 2.x table, unchanged) |
| games.js "axe" test | every game screen, light and dark | 0 critical or serious |
| Lighthouse accessibility category | today, explore, learn, library, watch, games (mobile) | 100 on every route (PERFORMANCE_REPORT.md) |

axe found one real issue during 3.1: "page-has-heading-one" on the viewer. The clip title is now the page's h1.

## What 3.1 added, and how it is accessible
- **Explore tabs:**
  - buttons with `aria-pressed`, in one horizontally scrollable row;
  - the filter sheet is a native `<details>`, so it opens with the keyboard and screen readers announce it as expanded or collapsed;
  - its open state survives re-renders.
  - Not the ARIA tablist pattern (KNOWN_LIMITATIONS.md).
- **⋯ menu:** a native `<details>` with real buttons (`.ex-mi`), every one with a text label. Nothing depends on hover.
- **Viewer (`#watch`):**
  - the title is an h1;
  - Previous, Next, Play, Stop, captions and "Not playing? Skip it" are buttons with text labels;
  - the up and down arrow keys (and Page Up and Page Down) move between clips;
  - nothing plays before a tap; moving on stops the player;
  - offline, it says so in text;
  - the captions toggle asks YouTube for Arabic captions (`cc_load_policy`).
- **Games** (GAME_EXPERIENCE.md):
  - chess squares and memory cards are labelled buttons; sudoku takes digits from the keyboard;
  - no timers;
  - every answer gets a text explanation.
  - Sudoku cells are about 39 px at 360 px wide, because nine columns cannot reach 44 px.
- **Interactive explainers:**
  - every step has a text description, so the picture is not the only carrier of meaning;
  - Next and Back are buttons, and focus stays on Next after a re-render;
  - Play starts only on a tap and stops at the last step;
  - `prefers-reduced-motion` turns transitions off (widgets.js "play" test).
- **Video posters in sets** are buttons labelled «افتح المقطع: title» / "Open the clip: title". The length is shown as text on the badge. On the Videos tab, each tile is a button whose name is its visible text: length, title and channel.
- **Learn levels** are text and numbers, not colour alone.

## Layout
- **No sideways scroll** at 360, 390, 412, 768, 1280 and 1440 px, on today, explore, watch, games, learn and library, in Arabic and English, light and dark. Checked by the screenshot script's per-shot overflow measurement (TEST_REPORT.md).
- **The 768 px overflow present in 3.0 is fixed:** the header tabs scroll inside the header.
- **Touch targets:** 44 px or more on the new controls (games.js and widgets.js 360 px tests), except the sudoku cells.

## Not done
- No test with TalkBack or VoiceOver. Only axe, Lighthouse and the accessibility tree.
- No test with 200% text zoom.
- Colour contrast of YouTube's own player UI is outside the app's control.
