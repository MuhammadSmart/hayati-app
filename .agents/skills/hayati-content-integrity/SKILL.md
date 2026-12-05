---
name: hayati-content-integrity
description: Use when adding, editing or reviewing any content Hayati shows: editorial packages (content/packages), learning paths, dataset-derived Islamic items, video lists, sources, licences, verification status, or external media. Covers source verification, Islamic authenticity, educational accuracy, copyright, licensing and external media safety. Also the content-quality skill (3.1): publication states, the content audit, executed code examples.
---
# Hayati content integrity
**Activate when** any file under content/ changes, when Islamic items or videos are added, or when an item's verificationStatus changes.

**Inputs** docs/evolution-3.0/CONTENT_ARCHITECTURE.md (schema) and CONTENT_VERIFICATION.md (status of every pack), `node tools/content/validate.mjs` output.

## Rules
1. Islamic text comes only from the bundled datasets (quran.json Tanzil text, tafsir.json al-Muyassar, hadith.json Riyad as-Salihin with references, adhkar.json Hisn al-Muslim) and is generated on the device with `verificationStatus: "dataset"`. Editorial packs never contain Quran, hadith or sayings of the Prophet ﷺ or the Companions; the validator rejects the markers.
2. Every editorial item names a specific, checkable `source`, `author: "تحرير حياتي"` and `license: "CC BY 4.0 (original Hayati text)"`. Nothing is copied from books, sites or courses: write original text.
3. Status is honest:
   - `editorial-unreviewed`: written, and at most read by an automated reviewer. The card says "Editorial, not yet reviewed".
   - `editorial-checked`: a human second reader checked every claim against the named source. Only the owner or a person they appoint sets this.
   - `needs-review`: doubt found; hidden from recommendations until fixed.
   - `dataset`: generated from the bundled religious datasets.
4. Myths, contested history, health advice and money advice need extra care: fix to the accurate version, soften to general education, or mark needs-review. No personalised financial or medical advice.
5. External media: YouTube only through youtube-nocookie, only after a tap, labelled "Online only", never autoplayed in a list, dropped when offline.

## Workflow
1. Write or edit the item; run `node tools/content/validate.mjs` (schema, ids, duplicates and near-duplicates, path order, religious markers, manifest sync).
2. Fact-check every claim, answer index and distractor; run code snippets mentally or for real against the stated standard.
3. Set the status honestly and record what was checked, by whom, in CONTENT_VERIFICATION.md.
4. `npm run content:build`, `npm run content:validate`, then `node tests/e2e/explore.js` and `node tests/e2e/content.js`.

## Acceptance
Validator prints "content OK"; no religious text in packs; every status in CONTENT_VERIFICATION.md matches the files; needs-review items never appear in a set (engine test).

## Verification
Validator, explore tests, and a spot check of 10 random items per pack against their sources by a human before any item is promoted to editorial-checked.

## Common failures
Calling AI-reviewed text "checked"; vague sources ("the internet", "studies show"); popular misattributed quotes; Quran examples inside grammar lessons; renaming an id (breaks saves and progress); copying a textbook paragraph.

## Project constraints
AGENTS.md rule 5: religious text is never edited by hand, unverified religious claims are flagged, not invented. Content is Arabic only for now; the English UI shows it right-to-left.

## 3.1: content quality (this skill is also "hayati-content-quality")
- Two separate fields: `publicationStatus` (draft, review, approved, published, archived, rejected) says whether it may ship; `verificationStatus` (editorial-unreviewed, editorial-checked, needs-review, curated, rejected; "dataset" for on-device Islamic items) says how far it was checked. `isContentPublishable` needs both to allow it.
- Code examples are executed, not eyeballed: every C snippet in the programming package compiles and prints what its answer claims (docs/evolution-3.1/CONTENT_AUDIT.md lists the run and its output). A snippet that cannot run is fixed or rewritten as a non-code question.
- The audit (CONTENT_AUDIT.md) records per package: items, duplicates and near-duplicates, sources checked, factual problems found and fixed, and what is still unverified. CONTENT_VERIFICATION.md says plainly that editorial items are AI-written and not yet human-checked.
- A wrong item is fixed in place (same id) or archived; never deleted while someone may have it saved.

## Video policy v2 (2026-12-05)
- Videos have their own, stricter gate: `HayatiExplore.videoAllowed` inside `isContentPublishable`, in every mode. A clip
  needs `video.reviewStatus: "approved"`, `reviewedAt`, `reviewedBy` and every check in content/video-policy.json set to
  `true` by a person who watched the whole clip (no music, no woman in the clip or thumbnail, beneficial, honest title,
  in context). Only the three approved sources on their verified channels; no excerpts. Unknown is never approval.
- AI or tools may collect candidates and suggest topics, never approve. See hayati-video-experience.

## 3.2: semantic duplicates
- `validate.mjs` runs `semanticPairs` on live non-video items. Each flagged pair must share a `knowledge` key or declare `distinctFrom`, otherwise validation fails. What counts as a pair, and how to resolve one: docs/evolution-3.1/CONTENT_UPDATE_GUIDE.md, "Knowledge ids, distinct items and role tags".
- Resolve every pair by reading both items. Never add a shared key just to silence the check when the items teach different things.
- Limits: videos have no text to compare. Short items give TF-IDF little to work with. Across languages, only a shared source or shared anchors are caught.
