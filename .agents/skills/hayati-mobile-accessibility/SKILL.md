---
name: hayati-mobile-accessibility
description: Use when a change touches layout, navigation, forms, RTL/Arabic text, touch targets, or accessibility on Hayati.
---
# Hayati mobile, Arabic/RTL and accessibility
## Workflow
1. Render at 360x800, 390x844, 412x915, 768x1024, 1280x800, 1440x900; Arabic and English; light and dark.
2. Mobile: no horizontal overflow (scrollWidth <= innerWidth), safe-area insets, frequent controls >= 44px, bottom nav max 5 items.
3. RTL: logical CSS properties only (inline-start/end), directional icons flip, `dir=auto`/`bdi` for user text, Arabic numerals/dates consistent, Quran diacritics intact.
4. Accessibility: semantic elements, labels, headings order, dialog focus trap and restore, keyboard path for every action, status not by color alone, `prefers-reduced-motion`, 200% zoom reflow. Run axe-core on key screens and do a manual keyboard pass.
## Acceptance
Zero axe critical/serious on tested states; overflow check passes at all sizes; manual checks and gaps written in docs/audit/ACCESSIBILITY_AUDIT.md. Automated scans alone never prove WCAG compliance.
## Common failures
32px tick buttons; physical left/right in CSS; color-only status; focus lost after a dialog closes.

## 2.1
Reorder controls are real buttons with aria-labels, and their result is announced through `#live` (role=status, aria-live=polite) in the page, outside the re-rendered region.
The record sheet traps Tab, closes on Esc, and returns focus to the control that opened it; an error message inside the sheet keeps it open and is announced.
Cards below the first screen use content-visibility with `contain-intrinsic-size:auto`, so they are not laid out until they are near the view; keep the intrinsic size close to the real one or scrolling jumps.

## 3.0 checks
Explore chip rows scroll sideways inside themselves on phones; the page must never scroll sideways (test "English, dark, tablet and desktop…"). Arabic content keeps `dir="rtl"` inside the English UI. Quiz options are buttons with visible right/wrong states and a role="status" feedback line. Explore, Learn and Library are in the axe route list.
