# Removing the ayah coordinate map from history

Status: revised procedure, not executed. **Revision 3, 2026-12-09, against `origin/main`
`e601acabce85236c314a8449b9b5ed53cc3c92d2`.** Nothing in this document has been run against the remote.

The owner approved the principle of removing the restricted Quran geometry from Git history (decision D-10 in
`docs/mobile/OWNER_DECISIONS.md`). That is not authorization to force-push, delete a branch or rewrite any remote ref.
Every remote step below waits for the owner's explicit approval of the final, reviewed procedure, with the dry-run
evidence in front of him.

**What revision 3 changes.** Revision 2 (in #61) was written by the Mobile documentation author and had not been run.
The seven corrections in `docs/audit/quran-geometry-history-corrections.md` are folded in here, so this file is now the
single authoritative procedure:

1. the pull-ref census, with the rule that no count is ever copied into an execution step (section 2);
2. all four ruleset rules, not only `non_fast_forward` (section 3);
3. the Support route stated without promising a purge, plus the two operational facts from GitHub's own page
   (section 8);
4. the four screenshot frames opened and looked at, and the derived files checked (section 1);
5. the counts reconciled across the three earlier readings, with the ref set named for each (section 2);
6. the backup and restore test, with its size and SHA-256 (section 4);
7. the repeat dry run, run against the merged `main` and recorded in
   `docs/audit/quran-geometry-dry-run-2-2026-12-09.md` (section 6).

And one addition after the first review of this revision: the **owner's own branch-protection inspection** of 2026-12-09
15:01 EET is recorded in section 3, with what it settles, what the screenshots did not cover, and the correction that
disabling `non_fast_forward` alone would not permit the rewrite.

The first dry run's evidence (`docs/audit/quran-geometry-dry-run-2026-12-09.md` and its `commit-map` / `ref-map`) stays
exactly as it was merged in #62. It is the record of what was measured at `21224ac`, and a later measurement does not
edit it.

Split of work: this document is the procedure. The dry runs, their mapping files and their verification output belong
to the Hayati worker. Section 6 is not evidence until the worker has attached the output; the attached output today is
the second dry run in the file named above, which is a dry run and nothing more.

## 1. What has to go

Two paths, one blob each. A search of every ref for any other path carrying either blob, or any other blob over 1.6 MB
that is geometry, found none (`git rev-list --objects --all`, re-checked 2026-12-09 on the fresh mirror at `e601aca`).

| path | blob | added in | removed in |
|---|---|---|---|
| `quran/ayah-boxes.json` | `a8111989f136e56ad39dfa25052edaaf87e2d101`, 1,703,582 bytes | `fe497bb` | PR #49 |
| `tests/fixtures/ayah-rects.json` | `b01b863a1bf7c1ca3bdf92e8e463ef2078194fd1` | `9992c56` | PR #49 |

Not to be removed, and checked so the filter does not take them: `tests/fixtures/ayah-rects-synthetic.json` (hand-written,
no derived coordinates) and `tests/e2e/ayah-boxes.js` (a test that asserts the map is gone; it names the path but holds no
geometry). Both names match a loose pattern, so the filter must use exact paths, never a glob.

**The screenshots: opened and looked at, one by one.** `docs/evolution-3.4/ayah-map-removal/` holds four frames (390x844
each except the last, 1278x899). Each was inspected directly:

| frame | what it actually shows |
|---|---|
| `rm-390-page.png` | the mushaf page for 233 with its ayah markers; no boxes, no bands, no overlay |
| `rm-390-panel.png` | the ayah panel open over the page, with its five tabs (استماع، تدبّر، سبب النزول، إعراب، تفسير) and tafsir text; no rectangles drawn over the text |
| `rm-390-turned.png` | the next page after a page turn; no overlay |
| `rm-1280-page.png` | a two-page spread at 1280; no overlay |

None of the four reproduces the removed coordinate geometry. They are frames of the reader *after* the removal, which is
what they were captured to prove. They stay, and they are the visual evidence that the tap and the highlight bands are
gone. A stricter line could drop them too, but that removes evidence rather than exposure.

**The derived files, checked on `main` at `e601aca`:**

- `tests/fixtures/ayah-rects-synthetic.json`, 1,346 bytes: its own first line says the numbers are "invented so the rule
  can be held to a shape without shipping anyone's coordinate map; they are not measured from any print or database".
  Not derived from the restricted data.
- `tests/e2e/ayah-boxes.js`: holds the tap rule against that synthetic fixture, and its last check asserts the
  repository ships **no** geometry map: it fails if any `tests/fixtures/ayah-rects*.json` other than the synthetic one
  exists, and asserts the measured fixture is gone. A guard, not a copy.
- `tools/quran-panel/build-boxes.py`, the converter that produced the map: no longer on `main` (removed by #49).
- `NOTICE.md` sections 1 and 2: rewritten by #49.

## 2. The census, and the rule that governs it

Measured 2026-12-09 at 14:44 EET on a fresh `git clone --mirror` of `origin`, at `main` `e601aca`. Every figure carries
the command that produced it.

| what | value | how |
|---|---|---|
| refs in the mirror | 114 | `git for-each-ref \| wc -l` |
| branches | 58 | `git for-each-ref refs/heads` |
| pull refs | 56 (53 `.../head`, 3 `.../merge`) | `git for-each-ref refs/pull` |
| tags | 0 | `git for-each-ref refs/tags` |
| commits reachable | 575 (`--all`) | `git rev-list --count --all` |
| refs carrying either blob in their ancestry | 56 (25 branches + 31 pull) | `git rev-list --objects <ref>` per ref |
| refs carrying the file **at the tip** | 13 (6 branches + 7 pull) | `git cat-file -e <ref>:quran/ayah-boxes.json` per ref |
| signed commits | 356 `E` of 563 reachable from `origin`'s heads | `git log --remotes=origin --format=%G?` |
| forks | 0 | GitHub API |
| repository visibility | public | GitHub API |
| live URLs | `/quran/ayah-boxes.json` and `/tests/fixtures/ayah-rects.json` answer 404 | `curl`, 2026-12-09 |
| deployed worker | `hayati-shell-v98` | live `sw.js` |

**The rule, and it binds every execution:** no count is ever copied into an execution step. The script re-measures every
number, prints it, and writes it to the evidence file before the rewrite runs. The numbers above describe `e601aca`; by
the time anyone executes this, they will be wrong.

Why earlier documents printed different numbers, and why that is not a contradiction: every count here moves with each
push and each PR. Revision 2 recorded 54 pull refs and 18 of 43 fetched PR heads containing `fe497bb`; the #62 evidence
recorded 57 pull refs and 34 affected refs; today the same measurements read 56 and 56. The predicate also differed:
containing the commit `fe497bb` is not the same test as containing the blob, and only the second one decides what a
rewrite removes. The reconciliation, with each method, is:

| quantity | rev 2 (at `21224ac`) | #62 evidence | this revision (at `e601aca`) |
| --- | --- | --- | --- |
| branches on origin | 54 | 55 | 58 |
| pull refs on origin | 54 (48 head) | 57 | 56 (53 head, 3 merge) |
| refs carrying the geometry | not stated | 54 (20 branches + 34 pull) | 56 (25 branches + 31 pull) |
| commits reachable | 539 | 566 | 575 |
| signed commits | 349 of 539 | 350 of 573 | 356 of 563 (heads only) |

The signature line looked inconsistent across the earlier readings and is not: the signed set has not changed, and what
moved is the denominator as branches and pull refs appeared. `%G?` reads `E` for a signature that is present and whose
key is not in an allowed-signers file, and `N` for no signature. Signature *validity* is not checked anywhere in this
procedure, because no allowed-signers file exists in the repository; the procedure counts presence only, and says which
ref set it counted.

## 3. Constraints that change the procedure

`GET /repos/MuhammadSmart/hayati-app/rulesets` returns exactly one ruleset: `29006222`, "Protection", target `branch`,
enforcement `active`. All four of its rules matter, not only the one that refuses a force-push:

| rule | parameters | what it does to a rewrite push |
| --- | --- | --- |
| `deletion` | none | `main` cannot be deleted. A mirror push that would delete any protected ref is refused. This rewrite deletes none, but a prune step would. |
| `non_fast_forward` | none | force-pushes to `main` are refused. This is the one that has to be lifted for the duration and restored after. |
| `pull_request` | 0 required approvals, dismiss stale reviews on push, required review thread resolution, merge/squash/rebase allowed | every change to `main` still has to arrive as a PR after the rewrite, so the rewritten `main` cannot be pushed directly; and force-pushing a PR branch dismisses its approvals. |
| `required_status_checks` | `e2e (part 1 of 3)`, `(part 2 of 3)`, `(part 3 of 3)`; `strict` false | the three shards must report on the new heads, not the old ones. Open PRs whose branches are force-pushed to rewritten commits need a fresh run before they can merge. |

Also checked, and worth stating: there is no tag ruleset, no push restriction, and **no rule requiring signed commits**,
so the loss of signatures is a factual consequence of the rewrite, not a rule violation. The branch-protection REST
endpoint answers 403 for the token available to the worker, so the table above is the whole picture *as far as that
token can see*.

### The owner's own inspection, 2026-12-09 15:01 EET

He read the settings himself in the GitHub repository settings UI and reported back. This is owner-side verification,
supported by screenshots he holds; the screenshots are not committed to the repository.

- **No classic branch protection rules are displayed.** So nothing applies on top of the ruleset.
- Ruleset `29006222` "Protection" is active, and its target is the default branch, `main`.
- **The bypass list is empty.** No account is listed as able to go past these rules.
- Restrict deletions: enabled. Require a pull request before merging: enabled. Require status checks: enabled.
  Block force pushes: enabled.
- Require signed commits: disabled. Require linear history: disabled. Restrict creations and updates: disabled.
  Require successful deployments: disabled.
- The nested pull-request and status-check settings were **not expanded** in the screenshots, so their parameters are
  not owner-verified. The parameters in the table above come from the ruleset API reply the worker read, and that is
  where they stand until someone expands those panels.

**What that settles:** no classic rule on top of the ruleset; no listed bypass; signed commits not required, so the loss
of signatures violates no rule; linear history not required, so nothing has to be rebased; creation and update
restrictions off.

**What it does not settle:** the nested parameters (required approvals, stale-review dismissal, thread resolution,
allowed merge methods, the three check names, `strict`); whether an organisation-level admin bypass applies, which the
repository settings screen does not show; and whether any organisation-level ruleset also targets this repository.

### What that means for the rewrite: more than one rule blocks it

A direct force-push of the rewritten `main` is blocked by **three rules at once**, and the earlier draft that said
lifting `non_fast_forward` was enough was wrong:

| rule | why it blocks a direct push of rewritten `main` |
| --- | --- |
| `non_fast_forward` | the update is not a fast-forward, so it is refused outright |
| `pull_request` | every change to `main` must arrive through a pull request; a direct push is not one |
| `required_status_checks` | the three shards must report on whatever reaches `main`, and a direct push reports nothing |

With an empty bypass list there is no listed account that can go around them. The verified route is therefore: the owner
temporarily disables those three rules (or the ruleset as a whole), **keeps `deletion` enabled** so a mistake cannot
delete a ref, pushes, then restores every toggle exactly as listed above and re-reads the same screen to confirm it. If
he disables the whole ruleset instead of three rules, the restore check is the same list, item by item.

- **Pull request refs cannot be pushed.** `refs/pull/N/head` and `refs/pull/N/merge` are maintained by GitHub and a push
  to them is rejected. After a rewrite they keep pointing at the old commits. Only GitHub Support can remove them, so
  they are the main reason the Support request in section 8 is needed and not optional.
- **Signatures.** Any rewritten commit loses its signature. 356 signed commits become unsigned; the second dry run's
  post-rewrite census reads 563 `N` and no `E`.
- **Merge commits and PR numbers.** Merged PRs stay merged; their merge commits are rewritten and their displayed commit
  ids change. Open PRs keep their numbers only if their head branches are force-pushed to the rewritten commits.

## 4. Before anything is rewritten

1. **Resolve open PRs where practical.** Merge or close each open PR on its merits first. GitHub's own removal page
   recommends it, and it is also the only way to keep the open-PR list short enough to force-push by hand. Nothing is
   merged only to shrink the list.
2. **Freeze.** A repository-wide development freeze, announced by the owner, covering every human and every agent. No
   push, no PR merge, no branch creation from the moment the backup is taken until the owner lifts it. Any branch pushed
   from an unrewritten clone brings the old commits back.
3. **Private offline backup.**
   - `git clone --mirror https://github.com/MuhammadSmart/hayati-app.git hayati-backup.git`, then
     `git -C hayati-backup.git bundle create hayati-backup-YYYY-MM-DD.bundle --all`.
   - Store it only on an encrypted volume the owner controls, not in the repository, not in cloud storage with link
     sharing, not in chat, not attached to an issue or PR. The bundle contains the restricted geometry, so it is itself a
     restricted file.
   - Record its byte size, its SHA-256, the output of `git for-each-ref --format='%(refname) %(objectname)'` as
     `refs-before.txt`, and the output of `git bundle verify`. The two text lists are not restricted and may be kept with
     the evidence.
   - **Prove the backup restores before the rewrite starts.** From the bundle alone, into an empty directory:
     `git clone --bare hayati-backup-YYYY-MM-DD.bundle restored.git`, then
     `git fetch hayati-backup-YYYY-MM-DD.bundle '+refs/*:refs/*'` to bring in the pull refs, then compare the ref count
     and the `main` tree against the live mirror. The dry-run rehearsal of this test is in section 6 and in the second
     dry-run evidence; the real backup repeats it, and the restore's own numbers are recorded next to the SHA-256.
4. **Retention and disposal.** Keep the backup only until the owner confirms the rewrite is verified and the recovery
   window has closed. The window is the owner's number to set; this document proposes 30 days. At the end, securely
   delete the mirror and the bundle, record the date, and keep the two text lists. If the backup must outlive the window,
   it is a restricted file with a named custodian.
5. **Work in an isolated fresh mirror**, not in a working clone: `git clone --mirror` into an empty directory on the same
   encrypted volume, with no remote configured after the clone, so a stray push is impossible.

## 5. The rewrite, in the mirror only

```sh
git clone --mirror https://github.com/MuhammadSmart/hayati-app.git hayati-rewrite.git
cd hayati-rewrite.git
git for-each-ref --format='%(refname) %(objectname)' | sort > refs-before.txt
git rev-list --count --all; git rev-parse main^{tree}
git filter-repo --force --invert-paths \
  --path quran/ayah-boxes.json \
  --path tests/fixtures/ayah-rects.json
```

Use the exact two paths and nothing else. `filter-repo` writes `commit-map` and `ref-map` under `filter-repo/` in the
mirror: those are the complete old-to-new mapping the owner asked for. Keep both with the evidence. The commit count may
fall if a commit existed only to add or delete one of the two files; in both dry runs it did not (575 before, 575 after,
because every commit that touched the paths carried other files too), and that is a measurement, not an expectation.

`filter-repo` removes `origin` when it finishes. The dry runs never add it back.

## 6. Verification the dry run must produce (worker's evidence)

Each line states the expected result. If any differs, stop.

```sh
git log --all --oneline -- quran/ayah-boxes.json                # no output
git log --all --oneline -- tests/fixtures/ayah-rects.json       # no output
git rev-list --objects --all | grep -E 'a811198|b01b863'        # no output
git cat-file -t a8111989f136e56ad39dfa25052edaaf87e2d101        # fatal: Not a valid object name
git cat-file -t b01b863a1bf7c1ca3bdf92e8e463ef2078194fd1        # fatal: Not a valid object name
git for-each-ref --format='%(refname)' | wc -l                  # equals refs-before.txt
git rev-parse main^{tree}                                        # equals the tree recorded before the rewrite
```

Required items beyond those commands:

- The old-to-new commit map and ref map, attached.
- **A per-ref expected-tree proof, for every ref, not a sample.** Before the rewrite, compute each ref's expected tree
  by reading its tree into a temporary index, removing the two paths, and writing the tree; after the rewrite, compare
  every ref's actual tree against that expectation. Both dry runs produced a match on every ref (112/112, then 114/114)
  and both are attached. This is the check that proves no file other than the two changed, on any ref, including the
  branches nobody remembers.
- For every rewritten ref, the old sha and the new sha, and the list of refs whose tree actually changed. The rest must
  be unchanged: in the second dry run 101 of 114 refs were byte-identical and 13 changed, exactly the 13 that carried the
  file at their tip.
- The current `main` tree preserved byte-for-byte: `git rev-parse <new main>^{tree}` must equal
  `git rev-parse <old main>^{tree}`, because `main` no longer contains either path. Any difference is a stop, not a
  correction, unless the owner approves one explicitly.
- A check that unreachable objects are really gone from the mirror after `git reflog expire --expire=now --all` and
  `git gc --prune=now`: `git cat-file --batch-all-objects --batch-check` lists neither blob, and `git fsck --unreachable`
  mentions neither. Checking reachability alone is not enough: the objects stay in the pack until they are pruned.
- A backup and restore rehearsal, as in section 4.3, on the same mirror.
- A list of the refs a force-push could not update (section 3: pull refs) and the open PRs affected.
- Dry-run push: `git push --dry-run --force --mirror <remote>` against a throwaway remote the owner provides, or a local
  bare repository standing in for it. Never against `origin`.
- Branch protections: a statement of which ruleset rules a push would hit, as in section 3, plus the owner's
  Appendix B inspection if it has happened by then.
- Review of the existing service worker cache cleanup: `sw.js` deletes every `hayati-shell-` cache except the current one
  at install and at activate, so an old shell cache holding the file is removed the next time a device loads the app. A
  cache named differently, or a device that never opens the app again, is not reached.
- Deployment check: the two live URLs answer 404 now (section 2); repeat after the rewrite push and after the Pages build.

**The second dry run is done and attached.** `docs/audit/quran-geometry-dry-run-2-2026-12-09.md` records it, run at
14:44 EET against `main` `e601aca`, on a fresh mirror with no remote configured after the clone: both paths gone from
every ref, both blobs absent from the object database after the prune, 114 refs preserved, 575 commits preserved, every
ref matching its expected tree, 13 refs changed, and `main`'s tree `dee7a4338e0564376d104aa8c6e9bd7b039e2351`
identical before and after. That is a dry run on a copy. Nothing was pushed anywhere.

## 7. Publishing, only after the owner's final approval

Not part of the dry run. The commands below are listed so the owner can approve them exactly.

1. The owner disables the three rules that block a direct push to `main` (`non_fast_forward`, `pull_request`,
   `required_status_checks`), or the ruleset as a whole, keeps `deletion` enabled, and restores every toggle afterwards,
   re-reading the same settings screen to confirm it (section 3).
2. `git remote add origin https://github.com/MuhammadSmart/hayati-app.git` in the rewrite mirror, then push the rewritten
   branches. A plain `git push --force --mirror` also attempts the pull refs and fails on them; push the heads explicitly,
   with `--force-with-lease` per ref, for the heads the execution script measured and listed, not for a list copied from
   this document.
3. Re-check the live URLs and the Pages build from the new `main`.
4. The owner lifts the freeze. Every contributor re-clones; no one merges an old branch.

## 8. Support and the copyright route, outside this repository

GitHub's page on removing sensitive data
(<https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository>,
read 2026-12-09) states in an important note that **GitHub Support will not remove non-sensitive data, and will help
remove sensitive data only where the risk cannot be mitigated by rotating credentials.** The ayah geometry is
copyrighted material, not a credential, so **the sensitive-data route does not cover it** and this procedure does not
promise that Support will purge it.

What that leaves, stated plainly:

- A support request is still worth making, but as a request with no guarantee: ask them to garbage-collect the
  repository network, to list forks and network members (the API reports 0 forks today), and to say whether they will
  clear cached views and the pull refs that keep the old objects reachable. They may decline the last part.
- The copyright route is a notice-and-takedown process a rights holder can start. It acts on the repository or the
  material, not on two files inside a history, and it can end with the repository disabled. That is the owner's decision
  and nobody else's, and it should not be started without asking Support first what it would do to the repository.
- Two operational facts from the same page belong here: it recommends merging or closing all open pull requests before a
  rewrite (section 4.1), and the `--sensitive-data-removal` mode of `git-filter-repo` (2.47 and later) also removes the
  internal refs that pull-request diff views depend on, so closed pull requests lose their diffs. This procedure does not
  use that mode, and if the owner ever chooses it, the loss of old PR diffs is part of the decision.

That is a request to a third party and the owner makes it. The Hayati worker prepares the draft text; the owner sends it.

## 9. What a rewrite cannot do

It cannot recall copies already taken. Existing clones keep their objects until they are re-cloned. GitHub may keep cached
views of old commits and pull refs until Support clears them. Forks keep their objects. Web archives and search engines
sit outside the repository. Pages and CDN edges can serve the file for a short time after the tip changes; the tip
already stopped serving it. An installed app keeps an old shell cache until it next loads (see section 6).

## 10. Recovery plan

Recovery means restoring the repository to its pre-rewrite state if the rewrite goes wrong. It must not casually republish
the restricted geometry.

- The backup lives only on the encrypted volume. Restoring is done from the mirror on that volume, never by pushing the
  backup to a public remote from a shared machine.
- If a restore is needed, restore only the refs that were damaged, to a private repository first, inspect them there,
  and decide with the owner whether any of them goes back to the public repository. A restore of the full mirror would
  republish the two blobs; that is a decision for the owner, not a default.
- If the rewrite is abandoned, the backup is destroyed under section 4.

## 11. What needs the owner's approval

1. The final reviewed procedure and dry-run evidence, as a whole.
2. Disabling the rules that block a direct push and pushing the rewritten heads, then restoring them exactly
   (section 3).
3. Deleting stale branches that exist only to hold the old objects.
4. The request to GitHub Support.
5. Contacting fork owners, if any exist by then.
6. The freeze, its start and its end.
7. The backup custodian, retention period and disposal.

## 12. Independent review

The dry run must be reviewed by someone who did not run it. The reviewer reads the two mapping files, re-runs section 6 on
the same mirror and reports differences. A self-review by the person who ran the dry run does not count, and the person
who wrote this procedure does not count for a dry run they did not run either: the two are different people in this
repository, and neither has reviewed the other's part.

The review is a reading task, not a build task. It needs no credential, no push and no access to the backup. The
instructions are in `docs/audit/quran-geometry-dry-run-2-2026-12-09.md`, section "What the independent reviewer does".

## Appendix A: the second dry run

`docs/audit/quran-geometry-dry-run-2-2026-12-09.md`. Run 2026-12-09 14:44 EET at `e601aca`. It supersedes the first dry
run as the current measurement and does not replace it as a record.

## Appendix B: the owner-side branch-protection inspection

**Done, 2026-12-09 15:01 EET, by the owner, in the repository settings UI.** The findings are in section 3 under "The
owner's own inspection": no classic rule, the ruleset active on `main`, an empty bypass list, the four blocking rules
confirmed on, signed commits and linear history confirmed off, and the nested panels not expanded. Screenshots are his
and are not committed.

What is still open from that screen, and it is one sitting when it matters:

1. Expand **Require a pull request before merging** and **Require status checks**, and read the parameters: required
   approvals, dismiss stale reviews, thread resolution, allowed merge methods, the three check names, `strict`. The
   ruleset API reply lists them; the screenshots do not.
2. Look for an organisation-level ruleset or bypass, if the repository sits in an organisation. The repository settings
   screen does not show one.
3. After any temporary change for the rewrite, read the same screen again and confirm each toggle against section 3.

No credential of his goes into chat, an issue, a PR or a file. Nothing about this appendix is a request for one.
