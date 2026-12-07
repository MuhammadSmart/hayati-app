#!/usr/bin/env bash
# One repair round of the AI review loop (docs/ai-review-loop.md). .github/workflows/ai-review-loop.yml runs this from a copy
# in $RUNNER_TEMP, inside a checkout of the reviewed commit, in a job that can only read the repository.
# Claude gets file tools only: no shell, no network tools, no GitHub token. What it may not touch is denied to its tools
# here and checked again, independently of Claude, by tools/ai-loop/loop.js before anything is pushed.
set -uo pipefail
: "${CLAUDE_CODE_OAUTH_TOKEN:?the CLAUDE_CODE_OAUTH_TOKEN secret is not set}"
T="${RUNNER_TEMP:?RUNNER_TEMP is not set}"
# only the subscription token reaches Claude: no API key (it would take precedence), no GitHub or Actions tokens
unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL GITHUB_TOKEN GH_TOKEN ACTIONS_RUNTIME_TOKEN \
  ACTIONS_ID_TOKEN_REQUEST_TOKEN ACTIONS_ID_TOKEN_REQUEST_URL
mkdir -p "$HOME"
deny=(
  Bash WebFetch WebSearch NotebookEdit Agent Task Skill
  # the same paths as PROTECTED in loop.js (gitignore syntax: a name without a slash matches at any depth)
  "Edit(.github/**)" "Edit(.agents/**)" "Edit(.claude/**)" "Edit(**/.claude/**)" "Edit(.mcp.json)"
  "Edit(AGENTS.md)" "Edit(CLAUDE.md)" "Edit(CLAUDE.local.md)" "Edit(tools/ai-loop/**)" "Edit(tools/test-all.mjs)"
  "Edit(package.json)" "Edit(package-lock.json)" "Edit(.npmrc)" "Edit(.gitattributes)" "Edit(.gitignore)" "Edit(.gitmodules)"
  "Edit(.git/**)" "Edit(**/.git/**)" "Edit(.nojekyll)" "Edit(CNAME)"
  # nothing outside the checkout: the runner, its tools, this job's temp folder (task, rules, this script, Claude's home)
  "Edit(//opt/**)" "Edit(//usr/**)" "Edit(//etc/**)" "Edit(//home/runner/runners/**)" "Edit(//home/runner/work/_actions/**)"
  "Read(//proc/**)" "Read(//sys/**)" "Read(//dev/**)" "Read(//etc/**)" "Read(//run/**)" "Read(//var/**)" "Read(//root/**)"
  "Read(//home/runner/.*/**)" "Read(//home/runner/runners/**)" "Read(~/**)" "Read(/${T}/**)" "Read(.git/**)"
)
set +e
# 14 minutes, inside the step's 15-minute limit, so a slow round still ends with an exit code and a report
timeout 840 claude -p "$(cat "$T/task.md")" \
  --append-system-prompt-file "$T/ai-loop/rules.md" \
  --setting-sources user \
  --strict-mcp-config \
  --permission-mode dontAsk \
  --allowedTools Read Glob Grep Edit Write \
  --disallowedTools "${deny[@]}" \
  --max-turns "${MAX_TURNS:-30}" \
  --output-format json > "$T/claude.json"
code=$?
echo "claude exited with $code"
exit "$code"
