# History remediation: the owner's seven corrections, with the evidence

Prepared 2026-12-09 against revision 2 of the procedure (`docs/audit/quran-geometry-history-remediation.md`, in #61)
and the dry-run evidence (`docs/audit/quran-geometry-dry-run-2026-12-09.md`, in #62). **Nothing here executes anything.**
No remote ref was touched, no ruleset was changed, nobody was contacted.

## 1. The pull refs: 61 on the remote, 36 carrying the geometry, 7 at the tip

Measured on a fresh mirror at 12:24Z today, by `git ls-remote` for the remote totals and `git rev-list --objects <ref>`
per ref for the ones carrying a blob:

| what | count |
| --- | --- |
| `refs/pull/*` on the remote | 61 (52 `.../head`, 9 `.../merge`) |
| pull refs with either blob in their ancestry | 36 |
| pull refs with a blob **at the tip** | 7 |
| branches on the remote | 57 |
| branches with either blob in their ancestry | 24 |
| branches with a blob **at the tip** | 6 |
| tags | 0 |

The two numbers the owner separated are these: **61 is every GitHub-managed pull ref that exists**, and **36 is the
subset that actually carries the restricted bytes**. A mirror push can write neither of them.

Why earlier documents printed different numbers, and why that is not a contradiction: every one of these counts moves
with each push and each PR. Revision 2 recorded 54 pull refs and 18 of 43 fetched PR heads containing `fe497bb`;
#62 recorded 57 pull refs and 34 affected refs; today the same measurements read 61 and 36. The predicate also differed:
containing the commit `fe497bb` is not the same test as containing the blob, and only the second one decides what a
rewrite removes. **The rule from here: no count is ever copied into an execution step. The execution script re-measures
every number and prints it before the rewrite runs.**

## 2. Every ruleset restriction, not only `non_fast_forward`

`GET /repos/MuhammadSmart/hayati-app/rulesets` returns exactly one ruleset: `29006222`, "Protection", target `branch`,
enforcement `active`. Its four rules, with the parameters the API returns:

| rule | parameters | what it does to a rewrite push |
| --- | --- | --- |
| `deletion` | none | `main` cannot be deleted. A mirror push that would delete any protected ref is refused; this rewrite deletes none, but a prune step would. |
| `non_fast_forward` | none | force-pushes to `main` are refused. This is the one that has to be lifted for the duration and restored after. |
| `pull_request` | 0 required approvals, dismiss stale reviews on push, required review thread resolution, merge/squash/rebase allowed | every change to `main` still has to arrive as a PR after the rewrite, so the rewritten `main` cannot be pushed directly; and force-pushing a PR branch dismisses its approvals. |
| `required_status_checks` | `e2e (part 1 of 3)`, `(part 2 of 3)`, `(part 3 of 3)`; `strict` false | the three shards must report on the new heads, not the old ones. Open PRs whose branches are force-pushed to rewritten commits need a fresh run before they can merge. |

Also checked and worth stating: there is no tag ruleset, no push restriction, and **no rule requiring signed commits**,
so the loss of signatures is a factual consequence, not a rule violation. The branch-protection REST endpoint answers
403 for the token used here, so the ruleset above is the whole picture *as far as this token can see*; a second look with
an admin credential is an open item, and it is the owner's to give.

## 3. The Support and copyright route, without assuming a purge

GitHub's own page on removing sensitive data states, in an important note: GitHub Support will not remove non-sensitive
data, and will only help remove sensitive data where the risk cannot be mitigated by rotating credentials
(<https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository>,
read 2026-12-09). The ayah geometry is copyrighted material, not a credential, so **the sensitive-data route does not
cover it**, and the plan must not promise that Support will purge it.

What that leaves, stated plainly:

- A support request is still worth making, but as a request with no guarantee: ask them to garbage-collect the
  repository network, to list forks and network members (the API reports 0 forks today), and to say whether they will
  clear cached views and the pull refs that keep the old objects reachable. They may decline the last part.
- The copyright route is a notice-and-takedown process a rights holder can start. It acts on the repository or the
  material, not on two files inside a history, and it can end with the repository disabled. That is his decision and
  nobody else's, and it should not be started without asking Support first what it would do to the repository.
- The same page adds two operational facts that change the procedure: it recommends merging or closing all open pull
  requests before a rewrite, and the `--sensitive-data-removal` mode of `git-filter-repo` (2.47 and later) also removes
  the internal refs that pull-request diff views depend on, so closed pull requests lose their diffs. Both belong in the
  procedure's publishing section.

## 4. The screenshots and the derived geometry, inspected

**The four frames in `docs/evolution-3.4/ayah-map-removal/` were opened and looked at, one by one** (390x844 each except
the last, 1278x899):

| frame | what it actually shows |
| --- | --- |
| `rm-390-page.png` | the mushaf page for 233 with its ayah markers; no boxes, no bands, no overlay |
| `rm-390-panel.png` | the ayah panel open over the page, with its five tabs (استماع، تدبّر، سبب النزول، إعراب، تفسير) and tafsir text; no rectangles drawn over the text |
| `rm-390-turned.png` | the next page after a page turn; no overlay |
| `rm-1280-page.png` | a two-page spread at 1280; no overlay |

None of the four reproduces the removed coordinate geometry. They are frames of the reader *after* the removal, which is
what they were captured to prove. Recommendation: keep them; they are the visual evidence that the tap and the highlight
bands are gone. If he prefers a stricter line, they can go too, but that removes evidence rather than exposure.

**Derived files, checked on `main` today:**

- `tests/fixtures/ayah-rects-synthetic.json`, 1,346 bytes: its own first line says the numbers are "invented so the rule
  can be held to a shape without shipping anyone's coordinate map; they are not measured from any print or database".
  Not derived from the restricted data.
- `tests/e2e/ayah-boxes.js`: holds the tap rule against that synthetic fixture, and its last check asserts the
  repository ships **no** geometry map: it fails if any `tests/fixtures/ayah-rects*.json` other than the synthetic one
  exists, and asserts the measured fixture is gone. A guard, not a copy.
- `tools/quran-panel/build-boxes.py`, the converter that produced the map: no longer on `main` (removed by #49).
- `NOTICE.md` sections 1 and 2: rewritten by #49.

## 5. The counts and the signatures, reconciled

Every figure below is a measurement, with the method that produced it. The differences are real and explained; none of
them is a contradiction to be papered over.

| quantity | revision 2 | #62 evidence | today, one fresh mirror, 12:24Z | method |
| --- | --- | --- | --- | --- |
| branches on origin | 54 | 55 | 57 | `git ls-remote --heads` |
| pull refs on origin | 54 (48 head) | 57 | 61 (52 head, 9 merge) | `git ls-remote 'refs/pull/*'` |
| refs carrying the geometry | not stated | 54 (20 branches + 34 pull) | 60 (24 branches + 36 pull) | `git rev-list --objects` per ref |
| commits reachable | 539 | 566 | 572 (`--all`) / 554 (`--branches`) | `git rev-list --count` |
| signed commits | 349 of 539 | 350 of 573 | **349 of 554** | `git log --format=%G?` |

The signature line is the one that looked inconsistent and is not: 349 signed commits is the same number in all three
readings, because the signed commits are all on branches, and what moved is the denominator as new branches and PR refs
appeared. The `%G?` census reads `E` for a signed commit whose key is not in an allowed-signers file and `N` for an
unsigned one; over `--all` today that is 360 `E` and 212 `N`, and over `--branches` 349 `E` and 205 `N`. The procedure
must therefore say *which* ref set it counted, and re-count at execution.

## 6. Backup integrity and the restore test

Run locally today, on the same fresh mirror, with no remote involved:

- `git bundle create hayati-backup.bundle --all` produced 142,399,012 bytes.
- SHA-256: `6c16e58f2434ad860bfb4151d1ab82551a9adf2c0e598c960a683ac88eff49a7`.
- `git bundle verify` reports **"The bundle records a complete history"**.
- Restore test, from the bundle alone into an empty directory: `git clone --bare hayati-backup.bundle restored.git`
  gave 57 refs and 554 commits; then `git fetch hayati-backup.bundle '+refs/*:refs/*'` gave **118 refs**, matching the
  mirror's 118. Both blobs are present in the restored copy, and the restored `main` tree equals the live `main` tree.
- The restore is therefore proven for every ref kind that exists today, heads and pull refs alike.

Two consequences for the procedure: the bundle is itself a restricted file and stays on the encrypted volume only, and
the restore test above is the one to repeat on the real backup when it is taken, with its SHA-256 recorded next to the
`refs-before.txt` list.

## 7. The repeat dry run, prepared for after the approved PRs merge

To be run once the approved PRs are on `main`, from an empty directory, with no remote configured after the clone:

```sh
git clone --mirror https://github.com/MuhammadSmart/hayati-app.git hayati-rewrite-2.git
cd hayati-rewrite-2.git
git for-each-ref --format='%(refname) %(objectname)' | sort > refs-before.txt
git rev-list --count --all; git rev-parse main^{tree}
# per-ref expected tree, then:
git filter-repo --force --invert-paths --path quran/ayah-boxes.json --path tests/fixtures/ayah-rects.json
```

Then every check in section 6 of the procedure, plus the four the first dry run added: the per-ref expected-tree
comparison for all refs, the object-database check with `--batch-all-objects` after `reflog expire` and
`gc --prune=now`, the push dry run against a local bare stand-in, and a re-count of every figure in section 5 of this
document. Expected and required: both paths absent from every ref, both blobs absent from the object database, the ref
count preserved, and **`main`'s tree equal to the `main` tree of that day** - whatever it is by then, not the
`a0178e72...` of today.

## Status

Prepared, self-reviewed only. The independent review the procedure requires has not happened, and this document does not
count as it.
