# Removing the ayah coordinate map from history

Status: revised procedure, not executed. Revision 2, 2026-12-09, against `origin/main` `21224ac`.

The owner approved the principle of removing the restricted Quran geometry from Git history (decision D-10 in
`docs/mobile/OWNER_DECISIONS.md`). That is not authorization to force-push, delete a branch or rewrite any remote ref.
Every remote step below waits for the owner's explicit approval of the final, reviewed procedure, with the dry-run
evidence in front of him.

Split of work: this document is the procedure. The dry run on a fresh private mirror, its mapping files and its
verification output belong to the Hayati worker. The Mobile documentation author wrote this revision and has not run the
dry run. Nothing in section 6 is evidence until the worker has attached it.

## 1. What has to go

Two paths, one blob each. A search of every ref for any other path carrying either blob, or any other blob over 1.6 MB
that is geometry, found none (`git rev-list --objects --all`, 2026-12-09).

| path | blob | added in | removed in |
|---|---|---|---|
| `quran/ayah-boxes.json` | `a8111989f136e56ad39dfa25052edaaf87e2d101`, 1,703,582 bytes | `fe497bb` | PR #49 |
| `tests/fixtures/ayah-rects.json` | `b01b863a1bf7c1ca3bdf92e8e463ef2078194fd1` | `9992c56` | PR #49 |

Not to be removed, and checked so the filter does not take them: `tests/fixtures/ayah-rects-synthetic.json` (hand-written,
no derived coordinates) and `tests/e2e/ayah-boxes.js` (a test that asserts the map is gone; it names the path but holds no
geometry). Both names match a loose pattern, so the filter must use exact paths, never a glob.

Also to check in the dry run, not assumed: screenshots under `docs/` that might show the geometry drawn on a page. None
is known; the dry run must look.

## 2. Recalculated exposure, measured 2026-12-09 on a fresh fetch

| Measure | Value | How |
|---|---|---|
| Tip of `main` | `21224ac`, no geometry in the tree | `git cat-file -e origin/main:quran/ayah-boxes.json` fails |
| Branches on `origin` | 54 heads, 0 tags | `git ls-remote origin` |
| Heads whose history contains `fe497bb` | 20 | `git branch -r --contains fe497bb` |
| Of those, heads that still hold the file in their tip | 8 | `design/paper-mushaf-prototype`, `docs/games-scope-37`, `docs/learn-curriculum-map-39`, `feat/info-value-audit`, `feat/learn-visual-prototype-39`, `fix/issue-29-nav-reselect`, `fix/leaf-native-menu`, `fix/tint-per-line-and-aya-wrap` |
| Of those, heads that carry it only in history | 12 | `main`, `docs/handover-2026-12-09`, `docs/history-remediation-39b`, `feat/evening-muhasabah-40`, `feat/games-hanoi-37`, `feat/games-kenken-37`, `feat/games-nonogram-37`, `feat/games-nonogram-37-v2`, `feat/games-tutorials-37`, `feat/knowledge-first-discovery-38`, `feat/remove-ayah-geometry-39b`, `mobile/phase-0-architecture-readiness` |
| `refs/pull/*` refs | 54 pull refs on the remote (48 `head` refs); of 43 PR heads fetched into the review clone, 18 contain `fe497bb` | `git ls-remote origin 'refs/pull/*'` |
| Commits reachable from `origin` | 539 | `git rev-list --remotes=origin` |
| Descendants of `fe497bb` (every one changes hash in a rewrite) | 109 | `git rev-list --ancestry-path ^fe497bb^ --remotes=origin` |
| Signed commits | 349 of 539 carry an SSH signature, 190 are unsigned | `git log --format=%G?` (signature validity not checked: no allowed-signers file) |
| Live URLs | `/quran/ayah-boxes.json` and `/tests/fixtures/ayah-rects.json` answer 404 | `curl`, 2026-12-09 14:00 EET |
| Deployed worker | `hayati-shell-v98` | live `sw.js` |
| Forks | `forks_count` 0 at the time of the check | GitHub API |
| Repository visibility | public | GitHub API |

The earlier text said 14 branches and 29 commits after `fe497bb`. Both numbers are stale: use the table.

## 3. Constraints that change the procedure

- **A ruleset blocks it.** The active ruleset "Protection" (id 29006222, enforcement active, target the default branch)
  contains `deletion`, `non_fast_forward`, `pull_request` and `required_status_checks`. A force-push to `main` is refused
  by `non_fast_forward`. The owner would have to disable that rule for the push and re-enable it after. That is an
  owner action; the worker and any agent must not change the ruleset. The ruleset lists no bypass actors in the API reply.
- **Pull request refs cannot be pushed.** `refs/pull/N/head` and `refs/pull/N/merge` are maintained by GitHub and a push to
  them is rejected. After a rewrite they keep pointing at the old commits. Only GitHub Support can remove them, so they are
  the main reason the Support request in section 7 is needed and not optional.
- **Signatures.** Any rewritten commit loses its signature. The 109 rewritten commits that were signed become unsigned.
  Whether the owner requires signed commits on `main` is a decision, not an assumption; the ruleset above does not require it.
- **Merge commits and PR numbers.** Merged PRs stay merged; their merge commits are rewritten and their displayed commit
  ids change. Open PRs (#50, #47, #45, #26, #24, #16 at the time of writing) keep their numbers only if their head
  branches are force-pushed to the rewritten commits.

## 4. Before anything is rewritten

1. **Resolve open PRs where practical.** Merge or close each open PR on its merits first, so the rewrite has fewer refs
   to carry. Nothing is merged only to shrink the list.
2. **Freeze.** A repository-wide development freeze, announced by the owner, covering every human and every agent. No
   push, no PR merge, no branch creation from the moment the backup is taken until the owner lifts it. Any branch pushed
   from an unrewritten clone brings the old commits back.
3. **Private offline backup.**
   - `git clone --mirror https://github.com/MuhammadSmart/hayati-app.git hayati-backup.git`, then
     `git -C hayati-backup.git bundle create hayati-backup-YYYY-MM-DD.bundle --all`.
   - Store it only on an encrypted volume the owner controls, not in the repository, not in cloud storage with link
     sharing, not in chat, not attached to an issue or PR. The bundle contains the restricted geometry, so it is itself a
     restricted file.
   - Record its SHA-256 and the output of `git for-each-ref --format='%(refname) %(objectname)'` as `refs-before.txt`.
     Those two lists are not restricted and may be kept with the evidence.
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
git filter-repo --force --invert-paths \
  --path quran/ayah-boxes.json \
  --path tests/fixtures/ayah-rects.json
```

Use the exact two paths and nothing else. `filter-repo` writes `commit-map` and `ref-map` under
`filter-repo/` in the mirror: those are the complete old-to-new mapping the owner asked for. Keep both with the
evidence. Do not assume the commit count is unchanged: a commit that existed only to add or delete one of the two files
becomes empty and is dropped, so the count may fall by up to the 3 commits that touch the paths (the add and delete
commits on the two paths are counted from `git log --all --format=%h -- <paths>`).

`filter-repo` removes `origin` when it finishes. The dry run never adds it back.

## 6. Verification the dry run must produce (worker's evidence)

Each line states the expected result. If any differs, stop.

```sh
git log --all --oneline -- quran/ayah-boxes.json                # no output
git log --all --oneline -- tests/fixtures/ayah-rects.json       # no output
git rev-list --objects --all | grep -E 'a811198|b01b863'        # no output
git cat-file -t a8111989f136e56ad39dfa25052edaaf87e2d101        # fatal: Not a valid object name
git cat-file -t b01b863a1bf7c1ca3bdf92e8e463ef2078194fd1        # fatal: Not a valid object name
git for-each-ref --format='%(refname)' | wc -l                  # equals refs-before.txt minus any pull refs
git diff --stat --no-renames <old main>^{tree} <new main>^{tree}  # empty: the main tree is byte-identical
```

Required items beyond those commands:

- The old-to-new commit map and ref map, attached.
- For every rewritten ref, the old sha and the new sha, and a proof that its tree differs from the old tree only by the two
  paths (`git diff --stat` per ref, saved).
- The current `main` tree preserved byte-for-byte: `git rev-parse <new main>^{tree}` must equal
  `git rev-parse <old main>^{tree}`, because `main` no longer contains either path. Any difference is a stop, not a
  correction, unless the owner approves one explicitly.
- A check that unreachable objects are really gone from the mirror after `git reflog expire --expire=now --all` and
  `git gc --prune=now --aggressive`, and that `git fsck --unreachable` lists neither blob.
- A list of the refs a force-push could not update (section 3: pull refs) and the open PRs affected.
- Dry-run push: `git push --dry-run --force --mirror <remote>` against a throwaway remote the owner provides, or a local
  bare repository standing in for it. Never against `origin`.
- Branch protections: a statement of which ruleset rules a push would hit, as in section 3.
- Review of the existing service worker cache cleanup: `sw.js` deletes every `hayati-shell-` cache except the current one
  at install (line 30) and at activate (line 56), so an old shell cache holding the file is removed the next time a device
  loads the app. A cache named differently, or a device that never opens the app again, is not reached.
- Deployment check: the two live URLs answer 404 now (section 2); repeat after the rewrite push and after the Pages build.

## 7. Publishing, only after the owner's final approval

Not part of the dry run. The commands below are listed so the owner can approve them exactly.

1. The owner disables the `non_fast_forward` rule of ruleset 29006222 for the duration, and re-enables it afterward.
2. `git remote add origin https://github.com/MuhammadSmart/hayati-app.git` in the rewrite mirror, then push the rewritten
   branches. A plain `git push --force --mirror` also attempts the pull refs and fails on them; push the heads explicitly,
   with `--force-with-lease` per ref, for the 20 heads in section 2 and any head the dry run lists.
3. Re-check the live URLs and the Pages build from the new `main`.
4. The owner lifts the freeze. Every contributor re-clones; no one merges an old branch.

## 8. Support route, outside this repository

GitHub's own guidance for sensitive data is the starting point:
<https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository>
(not re-read for this revision; read it again before the request). Because the content is restricted by its rights holder
rather than being a credential, the owner should ask GitHub Support whether the copyright-takedown or the
sensitive-data-removal path fits, and ask them, in the same request, to:

- remove cached views and the pull-request refs that still point at old commits;
- list any forks and network members that hold the objects (the API reported 0 forks at the time of the check);
- run garbage collection on the repository network.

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
2. Disabling the `non_fast_forward` rule and pushing 20 rewritten heads.
3. Deleting stale branches that exist only to hold the old objects.
4. The request to GitHub Support.
5. Contacting fork owners, if any exist by then.
6. The freeze, its start and its end.
7. The backup custodian, retention period and disposal.

## 12. Independent review

The dry run must be reviewed by someone who did not run it. The reviewer reads the two mapping files, re-runs section 6 on
the same mirror and reports differences. A self-review by the person who ran the dry run does not count.
