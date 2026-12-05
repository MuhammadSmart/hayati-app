---
name: hayati-visual-design
description: Use when styling or restyling Hayati: tokens, typography, spacing, components, light/dark themes, or reviewing a screen for generic AI-dashboard patterns. Also the visual-audit skill (3.1): screenshot audits across six viewports, both languages and themes.
---
# Hayati visual design
**Identity** calm, editorial, warm, restrained; green primary #0E7563, gold accent #9A6510, background #F2F4F0. Islamic without cliches or heavy ornament.
## Workflow
1. Use tokens from `:root` only (colors, 4/8/12/16/24/32/48 spacing, radii, shadows). Add a token before adding a one-off value.
2. Typography: Arabic line-height 1.6+, clear scale, few weights; no external font requests added.
3. Components: define default/hover/active/focus/disabled/error states for buttons, inputs, selects, tabs, dialogs, sheets, toasts.
4. Unslop review of the rendered screen: no nested cards, gradients, glass, neon, heavy shadows, oversized headings, decorative icon tiles, random badges, needless charts, generic motivational copy.
5. Check both themes and compare rendered screenshots, not CSS.
## Acceptance
Contrast measured (text 4.5:1, large 3:1, UI 3:1) for both themes; focus ring visible; consistent radius and spacing; documented in docs/DESIGN_SYSTEM.md.
## Common failures
Default browser blue buttons; mixed icon styles; spacing off the scale; dark theme with unchecked contrast.

## 2.1 identity (css/today.css)
Ground is warm paper (#F6F1E8 light, #0D1311 dark), ink is deep green-black, accent is #0F6552 (#46C3A6 dark), brass #B8873A is decoration only, `--gold` #7E5410 is the text-safe brass.
One dark or gradient surface per screen, and it is the one thing the page is about: the next-prayer hero on Today, the breathing dial on Pause. It uses `--night` to `--night-2` with a 5.5% white geometric pattern at 72px.
Everything else is paper: one border (`--line`), one soft shadow, 18px radius, 14px section headings in `--ink-3`.
Do not give a card a gradient, a coloured border or an icon tile just to make it feel important; importance comes from position and from being the only dark object.
When a screen's job changes (a past day, an empty profile), change its shape, not just its copy: a past day has no add form, an empty screen-time card has no dash-filled metric boxes.

## 3.0: Explore look
Each card type has its own surface so a set reads like a magazine, not a list: article (.ex-mag, display type), ayah and Quran questions (.ex-paper), hadith and dhikr (.ex-calm), true/false (.ex-tf), flashcard (.ex-flash), puzzle (.ex-puz, ink background), code (.ex-code, dark, LTR). Topic colour comes from .k-<category> on a small label only. Two columns from 900 px; articles and the stopping card span both.

## 3.1: visual audit (this skill is also "hayati-visual-audit")
- Audit rendered screens, not CSS: 360x800, 390x844, 412x915, 768x1024, 1280x800, 1440x900; Arabic and English; light and dark. Store them under docs/evolution-3.1/screenshots/{before,after}.
- Check per screen: no horizontal overflow, the first screen shows content (not controls), text never clipped, chips scroll instead of wrapping into tall blocks, cards vary by content type, tap targets at least 44 px, focus visible.
- Identity tokens are the ones in css/app.css :root (green #0E7563, gold, paper-like background). Do not introduce a new palette without the owner.
