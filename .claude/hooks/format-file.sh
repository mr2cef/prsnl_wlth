#!/usr/bin/env bash
# PostToolUse (Edit|Write): formats the edited file with Prettier.
# .prettierignore applies, so generated code and shadcn components stay untouched.
cd "$CLAUDE_PROJECT_DIR" || exit 0
file=$(jq -r '.tool_input.file_path // empty')
[ -n "$file" ] && [ -f "$file" ] || exit 0
npx --no-install prettier --write --ignore-unknown --log-level warn "$file" >/dev/null 2>&1
exit 0
