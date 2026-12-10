# Removing the roles surface (2026-12-10.30, issue #126)

Owner decision, 2026-12-10: after seeing the أدواري page still reachable, «مش عايز أي حاجة ليها علاقة بالأدواااااااار».

## The evidence in this folder

All shots are 390 x 844 CSS pixels at 2x, Arabic, the same synthetic profile on both sides (two stored roles: «أب» and
«مهندس»), taken from the same script against `main` before the change and against the branch after it.

| File | What it shows |
|---|---|
| `before-phone-today.jpg` / `after-phone-today.jpg` | اليوم. The «أدواري» card sits after the contextual card before; after the change the same Today has no such card and every other card is identical. |
| `before-phone-personalize.jpg` / `after-phone-personalize.jpg` | التخصيص. The «أدواري» group (with its line «بتظهر في اليوم لما تضيفها») is gone; subjects, Today's cards and language stay. |
| `before-phone-roles.jpg` / `after-phone-roles.jpg` | The `#roles` link itself. Before: the roles page. After: اليوم, so an old bookmark lands on a real screen. |
| `before-desktop-sidebar.jpg` / `after-desktop-sidebar.jpg` | The desktop sidebar. Before it lists «أدواري» between اليوم and العبادات; after it does not. |

## What was checked besides the pictures

`tests/e2e/roles-removed.js` is the standing check: no roles route, no door on sixteen screens (اليوم, حياتي, التخصيص,
الإعدادات, المساعدة, استكشف, مكتبتي, تعلّم, المراجعة, العبادات, الشغل, الناس, الفلوس, الجيم, وقفة, البرنامج) and none in the
sidebar or the bottom bar, no roles card and no customizer entry, no Explore role filter, and — the promise — a device
that already stored roles keeps them in localStorage, in `state.roles` and in the backup, unchanged, with no page error on
any screen.

## What stayed, and why

The published content still carries `roleTags` and the Explore engine still understands them; nothing supplies roles to it
any more. `js/projections.js` still counts stored role notes, and the reflection engine still reads stored roles for its
cues. Removing those means editing content packages, the validator and the video review tool, which is a separate
decision. `AGENTS.md` still describes the roles script; that file needs the owner's approval to change.
