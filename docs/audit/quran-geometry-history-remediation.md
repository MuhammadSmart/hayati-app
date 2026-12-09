# Removing the ayah coordinate map from history

Status: prepared, not executed. Every step that rewrites a published ref waits for the owner's explicit authorization.

## What has to go

Two files carry geometry that was never ours to publish:

| path | blob | where it lives now |
| --- | --- | --- |
| `quran/ayah-boxes.json` | `a8111989f136e56ad39dfa25052edaaf87e2d101`, 1,703,582 bytes | added in `fe497bb`, present in `main` and in 13 other branches |
| `tests/fixtures/ayah-rects.json` | `b01b863a1bf7c1ca3bdf92e8e463ef2078194fd1`, the measured rectangles for pages 1, 2, 233 and others | present in `main` and in the same 13 branches |

`main` carries 29 commits after `fe497bb`, so the map is reachable from every one of them. PR #49 removes both from the branch and from the tip, but a deletion commit never removes the bytes from history: `git log --all -- quran/ayah-boxes.json` still answers, and anyone who knows the hash can fetch the old blob.

## What a rewrite can and cannot do

It can make the blob unreachable from every branch and tag in this repository, and take it off the tip so the next deploy stops serving it.

It cannot recall copies already taken. Forks keep their own objects, existing clones keep theirs until they are re-cloned, GitHub may keep cached views of old commits, Pages and CDN edges can serve the file for a while after the tip changes, and an installed app keeps the file in its own shell cache until it next loads the app. Each has its own step below, and none of them is finished by rewriting alone.

## Order

1. #49 merges and deploys first. That stops new distribution and takes the file off the tip, so the live URL stops answering before any history work starts.
2. Confirm the live URL no longer serves the file.
3. Then the rewrite, which removes the bytes from the commits as well.

Running the rewrite before #49 also works, because the rewrite removes the file from the tip too, but #49's other code changes still have to land and the deploy still has to happen.

## Pre-flight

- Freeze pushes. Any branch pushed from an unrewritten clone brings the old commits back.
- Back up everything, offline: `git clone --mirror https://github.com/MuhammadSmart/hayati-app.git hayati-backup.git`, then `git -C hayati-backup.git bundle create hayati-backup-2026-12-09.bundle --all`.
- Record the current SHA of every branch and tag so the rewritten refs can be compared afterwards: `git -C hayati-backup.git for-each-ref --format='%(refname) %(objectname)' > refs-before.txt`.

## The rewrite

```sh
git clone --mirror https://github.com/MuhammadSmart/hayati-app.git hayati-rewrite.git
cd hayati-rewrite.git
git filter-repo --force --invert-paths \
  --path quran/ayah-boxes.json \
  --path tests/fixtures/ayah-rects.json
```

`filter-repo` rewrites every ref and tag in the mirror and drops the two paths from all of them. It refuses to run in a clone that still has a remote unless `--force` is given, and it removes `origin` when it finishes, so it has to be added back before pushing.

## Verify before publishing anything

```sh
git log --all --oneline -- quran/ayah-boxes.json           # no output
git log --all --oneline -- tests/fixtures/ayah-rects.json  # no output
git rev-list --objects --all | grep -E 'a811198|b01b863'   # no output
git cat-file -t a8111989f136e56ad39dfa25052edaaf87e2d101   # fatal: Not a valid object name
git rev-list --count --all                                  # unchanged from before the rewrite
git diff --stat <old-main-sha> refs/heads/main              # the two files, and nothing else
```

If any line disagrees with the comment beside it, stop. The rewrite is not what it should be, and the backup is the only copy.

## Publish the rewrite

```sh
git remote add origin https://github.com/MuhammadSmart/hayati-app.git
git push --force --mirror origin
```

That rewrites 14 branches at once. Every open pull request whose branch was rewritten keeps working, but its review history points at commits that no longer exist, so each one has to be re-read from its rewritten head before it merges.

## Copies outside the repository

- **Forks.** GitHub Support can list them; each fork keeps the old objects until its owner syncs or deletes it. Ask for the list, then either ask the owners or delete the forks, on the owner's decision.
- **Cached views.** Ask GitHub Support to purge cached views of the repository and to run their standard procedure for a leaked blob. That is a request to a third party, and the owner makes it.
- **Clones.** Every machine that cloned before the rewrite keeps the objects. Re-cloning is the only fix, and no remote action reaches them.
- **Pages.** After the rewrite, trigger a Pages build from the new `main` and check the URL again. Edge copies can answer for a while after the tip changes.
- **Installed apps.** The old shell cache (`hayati-shell-v88`) holds the file on the device. The next time the app loads with the new service worker, activation deletes every `hayati-shell-` cache except the current one, which removes it. Nothing server-side reaches a device that never opens the app again.
- **Archives and search engines.** Outside this repository. The owner decides whether to ask for removal.

## Rollback

Re-push the mirror from `hayati-backup.git`, which restores every ref and the file with it. The backup bundle stays until the owner says the remediation is finished.

## What needs the owner's authorization

1. The force-push of 14 branches.
2. Deleting stale branches that only exist to hold the old objects.
3. The request to GitHub Support, including the fork list and the cached-view purge.
4. Contacting fork owners, if any exist.
