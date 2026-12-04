# Accessibility audit (baseline)

Done: grep-level review only. 149 `aria-` attributes, `prefers-reduced-motion` rule, `lang`/`dir` handled by app, visible text labels on forms in the code samples read.

Not done (no tool run yet): axe-core, keyboard walk, focus visibility, dialog focus handling, contrast ratios, touch target measurement, 200% zoom, screen reader. Nothing here claims WCAG compliance.

Likely issues to test first: 32 px tick buttons (A1), default blue link buttons on the green banner (contrast, U4), tab strip scrolling on small screens, color-only status in the 30-day grid (legend exists, but check non-color cues).
