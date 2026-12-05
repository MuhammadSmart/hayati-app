# Rollback guide (3.1)

## Roll the app back to 3.0
1. `git revert` the 3.1 commits (or `git revert <first>^..<last>`), keeping history. Do not force-push.
2. Bump `SHELL_CACHE` to a new number (hayati-shell-v22) and `APP_VERSION`, even though the code is older: a service
   worker only updates when sw.js changes, and the new number makes every device drop the 3.1 shell.
3. Run the 3.0 suites, commit, and push after the owner's OK.

What happens to data on a rollback:
- localStorage `hayati-v1` keeps everything. The 3.0 code ignores the `games` collection, which stays stored and comes
  back in backups, and it ignores the new `t` and `x` fields on library records. 3.0's ranking treats any record, `started` included, as
  already seen; its Library tabs do not list `started` items under "In progress" until they are opened again. Nothing is
  lost.
- 3.0 reads `content/packs/`, which 3.1 removed. A revert restores those files, so Explore works.
- The `hayati-content` cache and `hayati-content-lkg` key stay unused and harmless; clearing site data removes them.

## Roll back content only
See CONTENT_UPDATE_GUIDE.md, "Roll back a bad content release". A corrupt or mismatched package already falls back to the
last verified copy on each device without any action.

## Emergency: a broken shell reached devices
The page is network-first for index.html, scripts and styles, so pushing a fixed (or reverted) build reaches online devices
on their next load even before the new service worker activates.

## Verified
tests/e2e/content.js covers the content side: a tampered package falls back to the last good copy, a manifest with a failed
package never becomes last-known-good, and a too-new schema falls back. The full app revert path is not exercised by an
automated test (KNOWN_LIMITATIONS.md).
