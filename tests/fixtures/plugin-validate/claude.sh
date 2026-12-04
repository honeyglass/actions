#!/bin/sh
# @file tests/fixtures/plugin-validate/claude.sh
# @brief A fake claude for CI's plugin-validate job, which runs the action claude/plugin-validate.
# @description
# It answers `claude plugin validate <root>/.claude-plugin/plugin.json --strict --json` with the
# warning validate writes about a types/claude-code.d.ts past its read limit, and exit 1 as
# --strict gives, and logs each target beside itself, so the job can check which roots the action
# passed. Any other argument list exits 3. The job puts it on PATH as claude, so it needs no
# Claude Code.
set -eu
[ "$#" -eq 5 ] && [ "$1 $2 $4 $5" = 'plugin validate --strict --json' ] || exit 3
target=$3
root=${target%/.claude-plugin/plugin.json}
[ "$root" != "$target" ] || exit 3
printf '%s\n' "$target" >> "$(dirname "$0")/claude.log"
warning="not type-checked: ${root##*/}: $root/types/claude-code.d.ts"
warning="$warning is over 1048576 bytes and was not read"
printf '{"manifest":{"file":"%s","errors":[],"warnings":[]},' "$target"
printf '"contents":[{"file":"%s/hooks/hooks.json","errors":[],' "$root"
printf '"warnings":[{"path":"modules../register.ts","message":"%s","code":null}]}]}\n' "$warning"
exit 1
