# History remediation: dry-run evidence, 2026-12-09

The dry run of the procedure in `docs/audit/quran-geometry-history-remediation.md` (revision 2), executed
2026-12-09T12:09Z in a fresh mirror on this machine. **No remote ref was touched.** No force-push, no deletion, no
request to anyone.

## Environment

- `git clone --mirror https://github.com/MuhammadSmart/hayati-app.git` into an empty directory; `git filter-repo`
  a40bce548d2c from pip. The mirror had no remote after the clone (`filter-repo` removes `origin` itself).
- Measured state before the rewrite: 112 refs (55 heads, 57 pull refs, 0 tags), 566 commits reachable, `main` at
  `21224ac` with tree `a0178e725ea96e99b849fc433896b77cdad724f0`.
- 54 of those refs carry at least one of the two blobs: 20 branches plus 34 pull refs. 13 tips still carry one of the
  files; the other 41 carry them in ancestry only.

## What was run

```sh
git filter-repo --force --invert-paths \
  --path quran/ayah-boxes.json \
  --path tests/fixtures/ayah-rects.json
```

## Results, every line of the procedure's section 6

| check | command | observed |
| --- | --- | --- |
| no path in any rewritten ref | `git log --all --oneline -- quran/ayah-boxes.json` | no output |
| no path in any rewritten ref | `git log --all --oneline -- tests/fixtures/ayah-rects.json` | no output |
| no reachable object | `git rev-list --objects --all` filtered on both prefixes | no output |
| blob gone from the object database | `git cat-file -t a8111989f136e56ad39dfa25052edaaf87e2d101` | `fatal: git cat-file: could not get object info` |
| blob gone | `git cat-file -t b01b863a1bf7c1ca3bdf92e8e463ef2078194fd1` | same |
| no object left after pruning | `git cat-file --batch-all-objects --batch-check` filtered on both prefixes | 0 |
| nothing unreachable | `git reflog expire --expire=now --all; git gc --prune=now; git fsck --unreachable` | 0 lines mentioning either blob |
| refs preserved | `git for-each-ref` | 112 before, 112 after |
| **main tree byte-identical** | `git rev-parse main^{tree}` | `a0178e725ea96e99b849fc433896b77cdad724f0` before and after |
| commit count | `git rev-list --count --all` | 566 before, 566 after. Not assumed: measured, and it would have been allowed to differ |

`git gc --prune=now --aggressive`, as the procedure lists it, did not finish inside the dry run's time budget on this
repo (136 MB, 566 commits); `--prune=now` without `--aggressive` did, and the object database afterwards contains no
object named `a811198...` or `b01b863...` at all.

## Per-ref proof: the tree differs only by the two paths

For every one of the 112 refs the expected tree was computed independently before the rewrite (read the ref's tree,
remove the two paths, write the tree) and compared with the rewritten ref's tree:

- 112 of 112 match the expectation, 0 mismatched.
- 99 refs are byte-identical before and after (they never carried the files at the tip).
- 13 tips changed, and only by removing those two paths: `design/paper-mushaf-prototype`,
  `feat/info-value-audit`, `feat/learn-visual-prototype-39`, `fix/issue-29-nav-reselect`, `fix/leaf-native-menu`,
  `fix/tint-per-line-and-aya-wrap`, and pull heads 27, 30, 31, 32, 34, 35, 46.

## Mapping

`dry-run-2026-12-09/commit-map` holds the complete old-to-new commit mapping (566 rows, plus a header) and
`dry-run-2026-12-09/ref-map` the per-ref mapping (112 rows). Both are the files `filter-repo` wrote, unedited. They
contain commit ids only: no file content.

## Push dry run

`git push --dry-run --force --mirror` against a local bare repository standing in for the remote: every ref would
update, including the 57 pull refs. That last part is the finding that matters: **GitHub refuses writes to
`refs/pull/*`**, so a mirror push cannot carry those 57 refs, and the objects they point at stay reachable on the
remote until GitHub Support clears them. The procedure's section 3 covers this; the dry run confirms the count.

## Branch protection

Ruleset `29006222` "Protection" is active on `main` with `deletion`, `non_fast_forward`, `pull_request` and
`required_status_checks`. A force-push of `main` is refused by `non_fast_forward`; the owner would have to disable that
rule for the duration of the push and re-enable it afterwards. The ruleset does not require signed commits, and 350 of
the 573 commits reachable today carry a signature (349 of 539 when revision 2 was written; the difference is commits
pushed since): a rewrite drops every one of those signatures.

## Deployed URLs and the service worker

- `https://muhammadsmart.github.io/hayati-app/quran/ayah-boxes.json` answers **404** today, and so does
  `tests/fixtures/ayah-rects.json`; `js/app.js` answers 200, so the site itself is up.
- `sw.js` deletes every `hayati-shell-` cache except the current one at install and at activate, so a device that opens
  the app again loses the old cached copy. A device that never opens the app keeps it, and nothing server-side reaches it.

## What the dry run does not establish

- Forks and clones: `forks_count` is 0 today, and existing clones keep their objects until re-cloned. No local check
  reaches them.
- GitHub's caches, the 57 pull refs and any web archive copy: outside the repository, Support's route.
- That the final push will behave: the stand-in is a local bare repository, not GitHub.

## Status

Prepared, reviewed only by the agent that ran it, and **not executed**. The procedure's own section 12 says the dry
run must be reviewed by someone who did not run it; that review has not happened. Every step that rewrites a published
ref waits for the owner's explicit approval.
