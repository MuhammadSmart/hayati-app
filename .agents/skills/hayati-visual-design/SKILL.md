---
name: hayati-visual-design
description: Use when styling or restyling Hayati: tokens, typography, spacing, components, light/dark themes, or reviewing a screen for generic AI-dashboard patterns.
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
