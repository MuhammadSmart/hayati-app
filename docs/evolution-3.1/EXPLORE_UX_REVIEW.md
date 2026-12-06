# Explore UX review (3.1)

Compared screen by screen: screenshots/before (3.0) and screenshots/after (3.1), same fixture, same viewports.

## First screen on a phone (390x844)
- **Before:** the title, then three rows of chips (time, mood, topic), then the search field. The first card started about two thirds down.
- **After:**
  - one compact line with the title, search and Library;
  - eight tabs in one scrollable row;
  - a one-line "Filters" summary, for example «الفلاتر 5 دقايق · فاجئني»;
  - then the pick of the day.
  - The first real content starts in the top third of the screen.

## Tabs (لك / جديد / فيديوهات / معرفة / ألعاب / تعلّم / الدين / المحفوظات)
| Tab | What it shows | Finite? |
|---|---|---|
| For you (لك) | the pick of the day (an article or interactive, the same all day) and a set that fits the time budget, then the stopping card and "pick up where you left off" | yes: budget, then a stopping card |
| New (جديد) | newest published items not yet opened | 12 at a time, more only on request |
| Videos (فيديوهات) | poster grid, topic chips; a tap opens the viewer | 12 at a time |
| Knowledge (معرفة) | a budgeted set of facts, articles, explainers, cards and true/false | yes |
| Games (ألعاب) | the five games and a five-minute puzzle set | yes |
| Learning (تعلّم) | review due, learning paths, link to Learn | yes |
| Islam (الدين) | a budgeted set of on-device Quran, hadith, adhkar and Quran questions | yes |
| Saved (المحفوظات) | saved items, newest first | yes |

## Layout variety
- The set uses two columns from 900 px.
  - Articles and interactive explainers span both columns.
  - Every other format keeps its 3.0 surface: puzzles on ink, Quran on paper, true/false as one big statement.
  - Clips are 16:9 posters.
- The pick of the day is a separate editorial block with a coloured edge per topic.

## Card actions
- **Before:** five visible actions on every card (Save, More like this, Less ▾, Why this?), plus a menu.
- **After:** Save, plus one ⋯ button that opens:
  - More like this, Less like this, Not interested, Hide topic;
  - Why this?;
  - Copy link;
  - Report a problem.
- Cards are calmer, and the same controls are still one tap away.

## Other changes
- **Direct links:** `#item/<id>` opens one item. Copy link builds the URL.
- **Unavailable items:** an archived item still opens from a link. A draft, review or rejected item says it is not available.
- **Load problems:** a banner says what failed and offers "Try again". A failed package leaves the rest working ("partial").
- **Filter sheet:** the summary line stays visible, and the open or closed state survives re-renders.

## Problems found during review and fixed
Details are in IMPROVEMENT_PASSES.md.
- A clip inside a set was a 9:16 block about 600 px tall. It is now a compact poster that opens the viewer.
- Today's discoveries rendered whole questions, a code question about 700 px tall. They are now two preview tiles.
- The pick of the day could repeat inside the set below it. It is now excluded when the set is built.
- A set built before the Quran file arrived stayed empty when the library failed to load. It is now rebuilt when more content arrives, as long as the set was untouched.

## Open
- No usability test with a person. The judgement above is from screenshots and walkthroughs.
- Tabs are buttons with `aria-pressed`, not an ARIA tablist. This works with screen readers and keyboards, but is not the tablist pattern.

> Screenshots: removed from the repo on 2026-12-06 to keep it small (200 images, 13 MB across 3.0 to 3.2). They are in git history: `git checkout 1c18890 -- docs/evolution-3.1/screenshots`.
