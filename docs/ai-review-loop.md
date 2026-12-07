# AI review loop

An opt-in loop between an AI reviewer (ChatGPT) and Claude Code, using the pull request as the channel. The reviewer
submits a review. Claude addresses it in one automated round, pushes one commit to the pull request branch, and the full
E2E suite runs on that exact commit. The owner merges, deploys and decides; the loop never does.

**Status: off.** Nothing runs until the owner sets the repository variable `AI_LOOP_ENABLED` to `true`. No credentials
are stored in the repository. The owner creates the one secret it needs (below).

| File | What it is |
|---|---|
| `.github/workflows/ai-review-loop.yml` | The workflow: seven small jobs (gate, notify, repair, publish, verify, finish, ready) |
| `tools/ai-loop/loop.js` | Every decision as a plain function, plus the commands the jobs run. No dependencies |
| `tools/ai-loop/run-claude.sh` | Starts Claude Code with file tools only and the deny rules |
| `tools/ai-loop/rules.md` | The instructions Claude gets for a round (AGENTS.md rules, untrusted input, report format) |
| `tests/e2e/ai-loop.js` | 29 node tests: the gate, the path guard on real git repositories, the commands against a mocked API, the workflow's own rules |

## 1. How a round works

```
reviewer submits a review ──► gate ──► repair ──► publish ──► verify ──► finish
                               │       (Claude)   (push)      (e2e)      (one comment)
                               ├──► ready   (an approval: CI green on the head commit → label ai-ready)
                               └──► notify  (label removed → stop; 3 rounds used → cap; new commits → remove ai-ready)
```

1. **gate** (read-only). Runs only if `AI_LOOP_ENABLED` is `true`, the head branch is in this repository, and the pull
   request carries the `ai-loop` label. It reads the pull request, its commits and comments fresh from the API, then
   decides (`decide()` in loop.js). Every refusal is written to the run summary with its reason.
2. **repair** (read-only token). Checks out the reviewed commit and refuses to continue if that commit has `.claude/` or
   `.mcp.json`. It copies the loop's own files to the job's temp folder, installs a pinned Claude Code, builds the task
   from the review (fenced as untrusted data), and runs Claude: file tools only, no shell, no network tools, no GitHub
   token, at most 30 turns and 14 minutes. Afterwards it stages what Claude changed and checks it with the path guard.
   The patch (at most 90 KB) is handed to the next job as data.
3. **publish** (the only job that can write code). Runs on a fresh machine with a fresh checkout of the reviewed commit.
   It checks again that the pull request is open, still opted in, not stopped, from this repository, and still on the
   reviewed commit. It checks the patch for protected paths, links, modes, paths outside the repository and credentials
   before a single file is written, then applies it, checks it again, and commits it as `github-actions[bot]` with git
   hooks switched off. It checks the pull request once more and pushes without force to the pull request branch only.
   Then it starts the full `e2e` workflow for that branch.
4. **verify** waits for the `e2e` run whose commit is exactly the pushed commit (up to 5 minutes to start, 35 to finish).
5. **finish** posts one comment per round, whatever happened: the outcome, the pushed commit, the E2E result with a link,
   the run link, and Claude's own notes as quoted text. Any failure adds the label `ai-needs-owner`, which stops the
   loop until the owner removes it.
6. **ready**: a trusted approval on the head commit. Every check run on that commit must have passed, all three E2E parts
   included; if E2E never ran there, the job starts it and waits. Only then does it add the label `ai-ready` and say so.
   New commits remove `ai-ready`.

The commit message of a round carries trailers that bind it to the review:
`AI-Loop-Round: 2`, `AI-Loop-Review: <review id>`, `AI-Loop-Reviewed-SHA: <commit the review was written on>`.

## 2. Who the reviewer is (checked on PR #15)

The one review on PR #15, ChatGPT's communication test (review 6216727484 on `534fe0d`), was submitted as the
**owner's own account**, `MuhammadSmart` (type `User`), with state `COMMENTED`. (Read through the public REST API,
`/repos/MuhammadSmart/hayati-app/pulls/15/reviews`.) Two things follow:

- The reviewer's account cannot tell ChatGPT apart from the owner. So the loop needs a **review marker**, a short text
  that ChatGPT puts in every review, such as `[hayati-ai-review]`. If the trusted reviewer is the owner or the pull
  request's author and no marker is set, the gate refuses every review. The owner's own reviews never start a round.
- GitHub does not let the author of a pull request approve or request changes on it, so ChatGPT's reviews arrive as
  `COMMENTED`. That is why comment reviews may start a round (the default), and why an approval can also be a comment
  review carrying the **approve marker**, such as `[hayati-ai-approve]`.

A dry run of the gate against PR #15 and that review (read-only, anonymous API, no writes) decided "not opted in". With
the same facts and the label added, it refused with no marker set, refused when the marker was missing from the review,
and started round 1 only when the review carried the marker.

The marker is a convention, not a password. Anything that can submit reviews as the owner's account can start a round.
Nobody else can: other accounts are not in `AI_LOOP_REVIEWERS`.

## 3. Setup (the owner; nothing here was done for you)

1. **Claude token.** On your own computer, install Claude Code
   (`npm install -g @anthropic-ai/claude-code` or the native installer) and run `claude setup-token`. It signs in with
   your Claude subscription and prints a long-lived token. In GitHub, open Settings → Secrets and variables → Actions →
   New repository secret, name it `CLAUDE_CODE_OAUTH_TOKEN`, and paste the token there. Never paste it into a chat, an
   issue or a pull request. Leave out `ANTHROPIC_API_KEY`: it would take precedence, and the script unsets it anyway.
2. **Labels** (Issues → Labels → New label): `ai-loop` (opt-in), `ai-needs-owner` (the loop stopped for you),
   `ai-ready` (approved and green).
3. **Repository variables** (Settings → Secrets and variables → Actions → Variables):

   | Variable | Value | Meaning |
   |---|---|---|
   | `AI_LOOP_REVIEWERS` | `MuhammadSmart` | Comma-separated logins whose reviews count. Required |
   | `AI_LOOP_REVIEW_MARKER` | `[hayati-ai-review]` | Text every counted review must contain. Required when the reviewer is the owner or author |
   | `AI_LOOP_APPROVE_MARKER` | `[hayati-ai-approve]` | A comment review with this text (and the review marker) counts as an approval |
   | `AI_LOOP_REPAIR_STATES` | *(empty: `changes_requested,commented`)* | Review states that may start a round. `approved` never does |
   | `AI_LOOP_MAX_ROUNDS` | *(empty: 3)* | 1 to 3. It can lower the cap, never raise it |
   | `AI_LOOP_MAX_TURNS` | *(empty: 30)* | Claude's turn limit per round, 1 to 50 |
   | `AI_LOOP_REREVIEW_COMMENT` | *(empty)* | A comment posted after a green round, for a reviewer bot that answers mentions. Leave it empty for ChatGPT on your account: a comment by `github-actions[bot]` does not make ChatGPT act |
   | `AI_LOOP_ENABLED` | `true` | **Set this last.** Any other value, or none, is the kill switch |

4. **Tell ChatGPT the convention** (for example in the project instructions you give it):
   - Review the latest commit of the pull request and submit **one** review ("Start a review", then "Submit review").
     Its body must contain `[hayati-ai-review]`. Single comments outside a review carry no marker, so they are ignored.
   - Only concrete, actionable points about this pull request; one point per inline comment or bullet.
   - When nothing is left to fix, submit a comment review containing both `[hayati-ai-review]` and `[hayati-ai-approve]`.
   - After each round, review again **on the new commit** (the loop ignores reviews of older commits).
5. **Recommended: a ruleset for `main`.** The loop already refuses to push to the default branch, and nothing in it merges.
   A ruleset is a second wall that does not depend on this code: Settings → Rules → Rulesets → New branch ruleset, target
   the default branch, turn on "Restrict updates" or "Require a pull request before merging", and allow yourself (the
   Repository admin role) to bypass it. Without a bypass entry, `github-actions[bot]` cannot update `main`.
6. Actions settings can stay as they are. The workflow sets its own permissions per job (`permissions: {}` at the top).
   It does not need "Allow GitHub Actions to create and approve pull requests".

## 4. Security model

The loop's rule: **no single job has both Claude and write access.** Claude runs where it can only read; the job that
writes never runs Claude and treats Claude's patch as untrusted data.

| Requirement | How it is met | Tested by |
|---|---|---|
| Only opted-in pull requests | The `ai-loop` label is checked three times: the job's `if` (event payload), the gate (fresh from the API), and publish (right before and after the commit) | gate tests, publish command test |
| Only trusted reviewers and authorised events | Only `pull_request_review: submitted` starts a round; comments never do. Reviewer in `AI_LOOP_REVIEWERS`; the marker is required for the owner/author; state in `AI_LOOP_REPAIR_STATES`. Markers in comments count only when `github-actions[bot]` wrote them | gate tests, "bot-only markers" |
| No fork pull requests | Head repository must be this repository: the job's `if`, the gate, and publish | gate tests, publish command test |
| Bound to the exact head commit | The review's `commit_id` must be the head. Repair checks out that SHA and checks it, and the task is fetched again for that SHA. Publish checks out that SHA and checks that the head is unchanged before and after committing; the push is a fast-forward or fails. The trailer `AI-Loop-Reviewed-SHA` records the reviewed commit. Verify waits only for the E2E run on the new commit, and ready only for checks on the approved commit | stale tests, publish command test |
| Stale and duplicate events ignored | Stale: the SHA check above. Duplicate: a review id already in a round trailer or in a round comment by the workflow. Re-running a run, or GitHub sending the event twice, starts nothing | duplicate tests |
| At most three rounds per pull request | Rounds = distinct review ids in trailers and round comments. A 4th trusted review gives one "cap" comment and the `ai-needs-owner` label | cap tests |
| One active run per pull request | `concurrency: ai-review-loop-<PR>`. Pull request events that are not about the loop get a group of their own, so they cannot cancel a waiting round | workflow test |
| Time and turn limits | Every job has `timeout-minutes` (5/5/25/10/45/5/45). The Claude step has 15 minutes, plus `timeout 840` inside it. `--max-turns` defaults to 30 (at most 50) | workflow test, Claude's-run test |
| Stops when the label is removed | That event cancels the run in progress (`cancel-in-progress` only for it) and posts a "stopped" comment. Publish re-checks the label just before and just after committing | workflow test, publish command test |
| Automation, permissions, branch protection and secrets stay untouched | Claude has no token, no shell and no network tools; it cannot call the API. Its file tools are denied the protected paths (`.github/`, `.agents/`, `.claude/`, `.mcp.json`, `AGENTS.md`, `CLAUDE.md`, `tools/ai-loop/`, `tools/test-all.mjs`, `package*.json`, `.npmrc`, `.git*`, `.nojekyll`, `CNAME`). The same list is enforced without Claude in both jobs, on both sides of renames, plus links, submodules, executables, mode changes and paths outside the repository. No job has the `administration` permission, and secrets cannot be written with `GITHUB_TOKEN` | guard tests, git tests, mutation check |
| Never pushes to main, merges or deploys | Publish refuses the default branch and any `refs/...` name, and pushes `HEAD:refs/heads/<pull request branch>` without force. The code has no merge, Pages, deployment or release call (a test checks the source). Pages deploys only from `main`, which only the owner merges into | publish command test, "never merges" test |
| PR text and repository content are untrusted | The review is fenced in the task, and the review cannot close the fence. rules.md says to act only on code-review points. No `${{ }}` is ever inside a script; values reach scripts through `env`. Commands are argument arrays, never shell strings. Comments neutralise @mentions, HTML comments and code fences and redact token shapes. The repository's agent configuration is refused or ignored (`.claude/`, `.mcp.json`, `--setting-sources user`, `--strict-mcp-config`). The loop's own code is copied before Claude starts | untrusted-text tests, workflow test |
| Claude's commit runs the full E2E | Pushes made with `GITHUB_TOKEN` start no workflows (GitHub's documented rule), so publish dispatches `e2e.yml` for the branch. Verify then requires a run on exactly the new commit, or reports "did not start" and stops the loop | trial step 4 (it can only be seen on GitHub) |
| Green CI on the latest commit before "ready" | The approval must be on the head commit. Every check run on it must have passed, three E2E parts included. The head is checked again before labelling, and new commits remove `ai-ready` | readiness test |
| Kill switch and clear failures | Section 6. Every round ends in one comment; any failure adds `ai-needs-owner` | finish command test |
| Off until verified | No `AI_LOOP_ENABLED` → no job starts. No secret is in the repository. The trial (section 7) checks identity and authentication first | workflow test |

**Mutation check.** A script undid one safeguard at a time and ran the suite; all 35 undone safeguards were caught.
They covered the fork, stale, cap, trust, label, marker, duplicate and bot-marker checks; protected and outside paths;
rename sources from patch headers; hooks; the credential scan; mention neutralising; the head and label re-checks; the
default-branch refusal; the three E2E parts; stopping on red CI; links; the task fence; and fourteen workflow and run-script
rules.

**What it does not protect against** (and what does):
- **A harmful change inside the allowed files.** A trusted review, or text in the repository, could talk Claude into
  changing app code in a harmful way. Claude cannot run anything or reach the network during the round, but the change
  would be pushed to the pull request branch, in public. The full E2E run and the owner's own review before merging are
  the defence. Nothing reaches `main` or Pages without the owner.
- **Claude's tool permissions are enforced by Claude Code, not by the operating system.** That is why the repair job
  holds no write token, why its later steps run the copy of the loop made before Claude started, and why the publish job
  re-checks everything on another machine.
- **The marker is not authentication** (section 2).
- **A pull request that changes the workflow runs its own version.** GitHub runs a review event's workflow from the pull
  request's merge commit. GitHub documents that `GITHUB_SHA` is the merge commit; that the workflow file is read from it
  too is an inference, which trial step 3 confirms. Repairs can never change these files, so this only matters for
  changes the owner makes.
- **Bot commits are unsigned.** If a ruleset ever requires signed commits on all branches, the push fails and the round
  reports it.

Pinned versions: `actions/checkout` v7.0.1 (`3d3c42e…`), `actions/setup-node` v7.2.0 (`8fccf15…`), Claude Code 2.1.337.
Updating them is a manual edit to the workflow, a file the loop itself can never change.

## 5. Estimated usage

- **When idle: nothing.** No schedule, no polling. Events on pull requests without the label skip every job, and a
  skipped job uses no runner.
- **GitHub Actions per round** (the job limits are hard caps; the other numbers are estimates until the trial measures
  them):
  - gate under 1 min;
  - repair: about 1 min of setup, plus Claude at most 14 min;
  - publish under 1 min;
  - verify waits for E2E, about 3 to 5 min;
  - finish under 1 min.
- **The E2E run itself** (measured on run 47762707402): three parts of 2.2, 2.7 and 2.3 min, 2.8 min from start to
  finish, about 7 runner-minutes.
- **Cost of Actions:** standard GitHub-hosted runners are free for public repositories under GitHub's billing rules.
- **Claude per round:** one non-interactive session, at most 30 turns (`AI_LOOP_MAX_TURNS`) and 14 minutes; at most 3 per
  pull request.
  - With the subscription token, this counts against the same plan limits as interactive use; there is no per-token bill.
  - Each round comment shows the turns, the time and the CLI's own cost figure, so the trial gives real numbers instead
    of guesses.
  - If the plan's limit is reached, the CLI fails, the round ends as "error" and the loop stops for the owner.

## 6. Failure handling and kill switches

| What you see | What it means | What to do |
|---|---|---|
| Failed `gate` run, no comment | An API error before any decision; nothing changed | Re-run the run (duplicates are ignored) |
| Gate summary "none: …" | Not opted in, an untrusted reviewer, no marker, a stale or duplicate review, stopped for the owner… | Read the reason; nothing to undo |
| ✅ round comment | Pushed, and E2E on that commit passed | Ask the reviewer to review the new commit |
| ℹ️ "Claude changed nothing" | Claude found nothing actionable; its notes say why | Read the notes |
| ⛔ "Refused before pushing" | The change touched a protected path, a link, a mode, a path outside the repository or a credential; nothing pushed | Look at the listed paths; remove `ai-needs-owner` to continue |
| ❌ "Claude did not finish cleanly" | An error, the turn or time limit, the plan's limit, or a patch over 90 KB; nothing pushed | Read the run log; remove `ai-needs-owner` to continue |
| ❌ "the push was refused or failed" | The head moved, a label changed or the re-check refused; nothing pushed | Read the publish log |
| ❌ "Full E2E … failed / did not start" | Pushed, but CI is red or never ran; the loop stops | Fix by hand or remove `ai-needs-owner` |
| ⏸️ "all 3 automated rounds are used" | The cap; no more rounds on this pull request | Continue by hand |
| ⏹️ "AI review loop stopped" | Someone removed `ai-loop`; a run in progress was cancelled | Add the label again to resume |

If the label is removed after publish pushed but before finish, the commit stays on the branch without a round comment.
Its trailer still counts it as a round.

**Kill switches,** from the narrowest to the widest:
1. Remove the `ai-loop` label: this pull request stops, and a run in progress is cancelled.
2. Add `ai-needs-owner`: this pull request takes no more rounds until you remove it.
3. Set `AI_LOOP_ENABLED` to anything but `true`: no job starts on any pull request.
4. Actions → ai-review-loop → "…" → Disable workflow.
5. Delete the `CLAUDE_CODE_OAUTH_TOKEN` secret: Claude can no longer run, and rounds fail and stop.

## 7. End-to-end trial (before any real pull request)

A small trial pull request, `trial/ai-loop-sandbox`, is stacked on this branch. It adds only
`docs/ai-loop/TRIAL.md`, a page with a few deliberate small mistakes. It never needs merging.

1. **Setup:** section 3, steps 1 to 4. Set `AI_LOOP_ENABLED=true` last. Only pull requests with the label are affected.
2. **Open the trial pull request** with base `infra/ai-review-loop` (the link is in the infra pull request) and add the
   `ai-loop` label.
3. **Identity and the workflow version.** Ask ChatGPT to review it under the convention. In Actions → ai-review-loop, a
   run must appear for the review, and the gate summary must say "repair: round 1 of 3".
   - If no run appears at all, GitHub did not take the workflow from the trial's merge commit. Fallback: the owner merges
     the infra pull request first (the workflow stays off without the variable, and the label is still needed), then
     points the trial pull request at `main`.
   - If the summary names another reviewer login, put that login in `AI_LOOP_REVIEWERS`.
4. **The round.** Check four things:
   - **(a) authentication:** the repair log shows Claude ran ("claude exited with 0");
   - **(b) the commit:** a commit by `github-actions[bot]` on the trial branch with `AI-Loop-Review` (the review id) and
     `AI-Loop-Reviewed-SHA` (the reviewed commit);
   - **(c) E2E on that commit:** in Actions → e2e, a `workflow_dispatch` run for that exact commit, and on the commit,
     the checks "e2e (part 1/2/3 of 3)";
   - **(d) the report:** a ✅ round comment with the E2E link and Claude's done/not-done notes.
5. **Negative checks** (each should start no round; read the gate summary):
   - a review without the marker;
   - re-run the round's workflow run (it should say "duplicate");
   - your own review without the marker;
   - remove the label during a second round (the run is cancelled and a ⏹️ comment appears), then add it back.
6. **Readiness.** Ask ChatGPT for an approval (both markers) on the head commit. The `ready` job adds `ai-ready` only
   after every check on that commit is green. Then push any small commit yourself: `ai-ready` is removed.
7. **The cap** (optional): after three rounds, one more marked review gives the ⏸️ comment and `ai-needs-owner`.
8. **Measure.** From each round comment and run, note Claude's turns, time and cost figure, and the run times. Add them
   to the trial pull request.
9. **Close the trial pull request without merging** and delete its branch. Only then use the label on real pull
   requests, one at a time.

## 8. Known limits

- Every round needs a submitted review. ChatGPT does not watch the pull request by itself; you ask it to review.
- Claude cannot run the tests during a round. CI on the pushed commit is the check, and a red result stops the loop.
- `content-validation.yml` runs on pushes, so it does not run on the loop's own commits. The full E2E run includes
  `content:validate`.
- GitHub does not run pull request workflows while a pull request has merge conflicts; resolve them first.
- The loop runs on GitHub's Linux runners only. Your computer can be off or asleep.
