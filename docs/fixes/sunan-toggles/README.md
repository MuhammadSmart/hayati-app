# The sunnah toggles: unreadable when recorded, labels on top of each other (#125)

Reported on 2026-12-10 at 21:32 from a debug build of `main` @ `f2c67d2` on his Android phone, with a screenshot of the
سجل السنن fold: *«دي مشكلة لما بدوس بسجل السنن بتظهر بالشكل دا»*. His follow-up: it is not only the first paint, the
recorded state "turns green" and the label is not clearly readable.

Two defects were in the same rule block, and one of them was found and fixed with measurements.

## 1. A recorded sunnah was drawn dark on dark (reproduced, fixed)

`.hero .btn.on` paints a recorded button cream with dark ink. `.hero .toggles .btn`, added later in the same file with
the same specificity, took the background away and left the colour behind, so the recorded label was the theme's accent
colour on the night card: `#0F6552` on `#0B4437` in the light theme (1.26:1) and `#46C3A6` on `#0B4437` in the dark
theme (3.92:1). The `✓` was the only thing visible, which is what the screenshot shows.

The recorded state now wears the pale green the prayer tiles already use for a recorded prayer, `#EAF4EC` with
`#0E3F33` (10.0:1), so "recorded" looks the same on the toggles as it does on the tiles above them.

Measured from the painted pixels of the screenshots in this folder (`tools/review/measure-sunan.py`), 360 px wide:

| state | before | after |
|---|---|---|
| recorded, light theme | **1.26:1** | 10.5:1 |
| recorded, dark theme | **3.92:1** | 10.6:1 |
| not recorded, light theme | 8.2:1 | 8.3:1 |
| not recorded, dark theme | 9.3:1 | 9.3:1 |

The same pairs measure 1.26–1.29:1 (light) and 2.68–4.50:1 (dark) at 320, 390 and 900 px, so the defect was not a
width-specific one.

## 2. Labels on top of each other (not reproduced in a desktop browser)

In his screenshot a label is wider than the box it sits in and runs over the toggle beside it, and the boxes stay
narrower than their one-line text. **I could not reproduce that in Chrome**: at 320, 360, 390 and 900 px, both themes,
before and after, every label fits inside its own toggle (`scrollWidth == clientWidth` for all eight), and no toggle
leaves the card. A wrapping row sizes each toggle to its own label, so a browser that lays the label out at the size it
paints it cannot produce that overlap.

What is left is the platform drawing the text larger than the box it laid out: Android WebView applies the system font
size to web text as a zoom on the glyphs, which moves the paint and not the box. That matches the screenshot, where the
labels are visibly larger than 13 px beside text the app draws at 13 px, and it explains why nothing reproduces in
Chrome.

The fix does not depend on knowing which of the two it is:

- the toggles are a grid, not a wrapping row, so no toggle can be narrower than its column;
- two to a row on a phone (four from 700 px up). A cell is 145 px wide at 360 px, and the longest label with its `✓`
  is 73 px, so the label has room for roughly twice its width before it would ever touch a neighbour;
- a label that still cannot fit is clipped inside its own cell (`overflow:hidden`, `text-overflow:ellipsis`) instead of
  landing on the toggle beside it.

**Still open:** if it was the WebView zoom, only his phone can confirm it. The panel is also about 50 px taller when
open on a 360 px phone (four rows of two instead of three rows of ragged widths); the fold is closed by default.

## Screens

`.hero .toggles` is used by one place only: the sunan fold in the prayer card (`js/today.js`). The shared `.toggles`
rule in `css/app.css` still styles the fasting and Friday toggles on the العبادات page and was not touched, and neither
was `.hero .btn` or `.hero .btn.on` for the other buttons in the card.

## Files

- `before-360-dark-logged.png`, `after-360-dark-logged.png`: 360 px, dark theme, two sunnah recorded.
- `before-360-light-logged.png`, `after-360-light-logged.png`: the same in the light theme (the same night card).
- `after-320-dark-logged.png`, `after-900-dark-unlogged.png`: the narrow and the wide case.
- `tools/review/shoot-sunan.mjs` takes the shots, `tools/review/measure-sunan.py` reads the painted colours out of them.
- `tests/e2e/sunan-toggles.js` holds both properties at 320, 360, 390 and 900 px in both themes: every label fits its
  own toggle, no two toggles overlap, and every label clears 4.5:1 recorded and not recorded.
