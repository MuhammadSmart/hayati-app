# Content audit (3.1)

Date: 2026-12-05. Scope: every shipped package (373 published items), the review and draft files, the on-device Islamic
items and the new videos. Inventory numbers come from `npm run content:report`.

## Inventory
| | 3.0 (released) | 3.1 |
|---|---:|---:|
| Editorial items | 266 | 266 (same items, migrated to packages) |
| Interactive explainers | 0 | 10 published, 5 in review |
| Videos with a measured length | 0 (all "75 s") | 97 published, 6 in review |
| Video channels | 2 (one speaker) | 47 channel names |
| Published total in packages | 266 | 373 |
| Learning paths | 5 (32 items) | 5 (32 items) |
| Games | 0 | 5 (27 chess puzzles, 150 checked sudokus, 97 word items, 36 memory pairs, 20 logic items) |
| Islamic items built on the device | from quran/tafsir/hadith/adhkar, unchanged | unchanged |

**Items by topic:**

| Topic | Items |
|---|---:|
| video | 97 |
| programming | 57 |
| arabic | 40 |
| science | 28 |
| logic | 26 |
| personal | 23 |
| general | 22 |
| finance | 18 |
| history | 16 |
| health | 12 |
| language | 12 |
| geography | 12 |
| tech | 10 |

**Items by format:**

| Format | Items |
|---|---:|
| video | 97 |
| fact | 78 |
| quiz | 64 |
| flashcard | 35 |
| truefalse | 30 |
| article | 24 |
| puzzle | 23 |
| code | 12 |
| interactive | 10 |

**Other totals:**
- Estimated total time: 438 minutes.
- Distinct sources and channels: 264.
- Available offline: 276 items. Videos are online-only.

## Checks run
| Check | Result |
|---|---|
| Schema, ids, lifecycle, sources, licences (validate.mjs) | content OK |
| Duplicate ids across packages | 0 |
| Duplicate titles within a type | 0 |
| Near-duplicate text (trigram Jaccard over 0.6) | 0 pairs |
| Same YouTube clip twice | 0 |
| Religious quotation inside editorial items (validator markers) | 0 |
| Paths pointing at missing items | 0 |
| Manifest hashes vs files | all match |
| C code questions compiled and run (gcc 15.2.0, `-std=c17 -Wall -Wextra`) | 12/12 compile. 11 output questions print exactly the answer the item marks correct (table below). The double-free question compiles with gcc's own `-Wuse-after-free` warning on the second `free`, which is the bug the item describes. |
| C programs inside interactive explainers | compiled with `-Werror`, every step's variables checked by an instrumented build (widgets agent; tests/e2e/widgets.js re-checks the sort counts against a reference implementation) |
| Videos online, embeddable, length | 97/97 available on 2026-12-05 (`verify-media.mjs --write`), 0 archived |
| Chess puzzles, sudoku, logic answers | games OK (tools/games/verify.mjs) |
| Random sample of 14 editorial facts, questions and cards (seeded) read against general knowledge | no factual error found. Items: lang-salon-living-room, prog-se-testing-tf, ar-tf-laysa-family, ar-quiz-alif-layyina, gen-longitude-hour, prog-c-string-null, tech-wifi-mobile, sci-microwave-oven, health-card-dehydration, gen-pencil-lead, pers-two-minute-rule, sci-solar-jupiter, hist-printing-press, sci-fridge-cooling. This was an AI reading, not a human check, so none of them was promoted to editorial-checked. |

### C code questions
| Item | Program output | Answer the item marks correct |
|---|---|---|
| prog-ptr-deref-check | 10 | 10 |
| prog-ptr-arith-check | 30 20 | 30 20 |
| prog-ptr-to-ptr-check | 1 9 | 1 9 |
| prog-ds-stack-check | 3 4 2 | 3 4 2 |
| prog-c-overflow-unsigned | 0 | 0 |
| prog-c-strlen-sizeof | 3 2 | 3 2 |
| prog-c-int-division | 3 1 3.0 | 3 1 3.0 |
| prog-ptr-func-ptr | 5 | 5 |
| prog-emb-bitmask | 0x8E | 0x8E |
| prog-algo-recursion-digits | 10 | 10 |
| prog-c-char-digit | 14 | 14 |
| prog-mem-double-free | (undefined behaviour; gcc warns `pointer 'q' used after 'free'`) | "double free, undefined behaviour" |

## Defects found and fixed in 3.1
- **Eligibility bypasses** (confirmed in 3.0 code). Search, saved items, the reader, related items and Today read `CONTENT.items` or `CONTENT.byId` directly, so a needs-review item could appear through search or a save. All paths now go through `isContentPublishable`, and a test proves it for draft, review and rejected items.
- **Made-up video lengths.** Every clip claimed 75 s. Lengths are now measured, or `null` and labelled "length unknown".
- **One speaker for every clip.** The videos package now spans 47 channel names, and the viewer never shows two clips in a row from one channel when another is waiting.
- **Videos never verified.** verify-media.mjs now checks availability and length, and archives removed clips.

## Not verified (honest list)
- **Human review.** No editorial item has been checked by a human (`editorial-checked`: 0). The cards say "Editorial, not yet reviewed".
- **Interactive explainers held back.** 5 are in content/review: the i'rab wording and the history timelines need a human reader.
- **Video audio.** The audio of the Quran shorts was not listened to.
- **Arabic word data.** The word-game data was checked for structure, not by a native reader.
- **Sample size.** The 14-item sample is small. It shows the items are not obviously wrong; it does not prove the other 252 correct.
