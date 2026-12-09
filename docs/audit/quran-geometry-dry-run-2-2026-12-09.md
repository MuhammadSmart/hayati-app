# History remediation: the second dry run, at `e601aca`

Run 2026-12-09 at 14:44 EET (Africa/Cairo), on a fresh private mirror, by the Hayati worker. **Nothing was pushed to
GitHub. No remote ref was touched, no ruleset changed, nobody contacted.** This is the repeat dry run that section 6 of
the procedure (`docs/audit/quran-geometry-history-remediation.md`, revision 3) requires, run after the approved
documentation PRs #61, #62, #63 and #64 merged.

It supersedes the first dry run (`docs/audit/quran-geometry-dry-run-2026-12-09.md`, merged in #62) as the current
measurement. It does not replace it as a record: that file measured `main` at `21224ac` and stays exactly as it is.

## Setup

```sh
git clone --mirror https://github.com/MuhammadSmart/hayati-app.git hayati-rewrite-2.git
cd hayati-rewrite-2.git
git for-each-ref --format='%(refname) %(objectname)' | sort > refs-before.txt
git rev-list --count --all; git rev-parse main^{tree}
```

No remote was added back after the clone. `git-filter-repo` was run in that mirror only, with the two exact paths.

## Before

| what | value |
|---|---|
| `main` | `e601acabce85236c314a8449b9b5ed53cc3c92d2` |
| `main` tree | `dee7a4338e0564376d104aa8c6e9bd7b039e2351` |
| refs | 114 (58 branches, 56 pull refs, 0 tags) |
| pull refs by kind | 53 `.../head`, 3 `.../merge` |
| commits reachable | 575 (`git rev-list --count --all`) |
| refs with either blob in ancestry | 56 (25 branches + 31 pull) |
| refs with the file at the tip | 13 (6 branches + 7 pull) |
| signature census, head-reachable commits | 356 `E` (signed), 207 `N` (unsigned), of 563 |

## The rewrite

```sh
git filter-repo --force --invert-paths \
  --path quran/ayah-boxes.json \
  --path tests/fixtures/ayah-rects.json
```

## After

| check | expected | measured |
|---|---|---|
| `git log --all --oneline -- quran/ayah-boxes.json` | no output | no output |
| `git log --all --oneline -- tests/fixtures/ayah-rects.json` | no output | no output |
| `git rev-list --objects --all \| grep -E 'a811198\|b01b863'` | no output | no output |
| `git cat-file -t a8111989f136e56ad39dfa25052edaaf87e2d101` | fatal | `fatal: could not get object info` |
| refs | preserved | 114 |
| commits `--all` | 575 or fewer | 575 |
| `main` tree | identical | `dee7a4338e0564376d104aa8c6e9bd7b039e2351`, identical |
| objects named `a811198` / `b01b863` after `reflog expire` + `gc --prune=now` | 0 | 0 |
| `git fsck --unreachable` mentions of either blob | 0 | 0 |
| signature census after the rewrite | every signature gone | 575 `N`, no `E` |
| mapping files | present | `commit-map` 576 rows, `ref-map` 115 rows (one header row each) |

**Per-ref expected-tree proof.** Before the rewrite, each ref's tree was read into a temporary index, the two paths were
removed from that index, and the resulting tree was written and recorded. After the rewrite every ref's actual tree was
compared with that record:

- **114 refs compared, 114 matched, 0 mismatched.**
- 101 refs are byte-identical before and after, because they never carried either file at their tip.
- 13 refs changed, and they are exactly the refs that carried `quran/ayah-boxes.json` at the tip:
  `refs/heads/design/paper-mushaf-prototype`, `refs/heads/feat/info-value-audit`,
  `refs/heads/feat/learn-visual-prototype-39`, `refs/heads/fix/issue-29-nav-reselect`,
  `refs/heads/fix/leaf-native-menu`, `refs/heads/fix/tint-per-line-and-aya-wrap`,
  `refs/pull/27/head`, `refs/pull/30/head`, `refs/pull/31/head`, `refs/pull/32/head`,
  `refs/pull/34/head`, `refs/pull/35/head`, `refs/pull/46/head`.

That is the check the procedure's section 6 asks for and the one that answers the question the owner asked: did the
rewrite change anything other than the two paths. On this mirror it did not, on any ref.

## The backup and its restore rehearsal

Taken from a second fresh mirror of the same `main`, before any rewrite, so that the rehearsal is on real pre-rewrite
data:

| what | value |
|---|---|
| bundle | `hayati-backup-2026-12-09.bundle` |
| size | 142,406,678 bytes |
| SHA-256 | `965f58334c0391682bd47e6a825ba742bba2206bb3c4a26653bb284318b33fa2` |
| `git bundle verify` | "The bundle records a complete history." |
| `refs-before.txt` lines | 114 |
| restore: `git clone --bare <bundle> restored.git` | 58 refs (heads and tags only) |
| restore: `git fetch <bundle> '+refs/*:refs/*'` | **114 refs**, 575 commits |
| restored `main` tree | `dee7a4338e0564376d104aa8c6e9bd7b039e2351`, equal to the live tree |
| both restricted blobs present in the restored copy | yes (the backup is meant to contain them) |

The restore is proven for every ref kind that exists today. The bundle itself is a restricted file: on the real run it
lives only on the owner's encrypted volume, and its size and SHA-256 are recorded next to `refs-before.txt`.

## The push dry run

`git push --dry-run --force --mirror` from the rewritten mirror into a local bare repository standing in for the remote
(a throwaway `git init --bare` in the same directory): it reports every ref as a new reference and exits 0. It was never
pointed at `origin`.

What a real push would hit, from the ruleset as this token can read it: `non_fast_forward` on `main` refuses it until the
owner lifts that rule, `deletion` refuses any ref deletion, and the 56 pull refs cannot be pushed at all. Section 3 of the
procedure.

## What is still not done

- **Independent review.** Nobody but the worker has read this file, and nobody has re-run the checks on the same mirror.
  That is self-review and does not count. The procedure's section 12 and the section below say what the review is.
- **The owner-side branch-protection inspection** is done: he read the settings himself at 15:01 EET on 2026-12-09 and
the findings are in procedure section 3. The nested pull-request and status-check panels were not expanded in his
screenshots, so those parameters still rest on the ruleset API reply.
- The real backup, on the encrypted volume, with its own size and SHA-256. The rehearsal above is the rehearsal.
- Nothing else. The rewrite itself has not run and waits for the owner's approval of the reviewed procedure.

## What the independent reviewer does

No credential, no push, no access to the owner's backup is needed. One sitting:

1. Read `docs/audit/quran-geometry-history-remediation.md` revision 3 end to end, and this file.
2. Clone a fresh mirror of the repository, and record its ref count, `main` sha, `main` tree and commit count.
3. Re-run the "Before" section's measurements. Every one of them is a one-line command. The expected result is the same
   numbers or, if `main` has moved, numbers that differ only in the way a new merge would make them differ. If a number
   differs in any other way, say so: the census rule exists because these numbers move.
4. Run the rewrite in the reviewer's own mirror, and run every check in the "After" table. Report any difference from the
   measured column, including a different object id for any ref.
5. Read the two mapping files from the worker's run and confirm they are complete: one row per ref, and one row per
   commit reachable before the rewrite.
6. Read sections 3, 4, 7 and 8 of the procedure as a sceptic: is any step written in a way that would let an executor
   skip a check, and does any step promise something GitHub Support has not promised.
7. Write the findings as a comment on the pull request that carries this file, or in an issue, with what was re-run, what
   matched and what did not.

A review that reads the files without re-running section 6's commands is a proofread, not the review. Both are useful;
only the second one satisfies the rule.
