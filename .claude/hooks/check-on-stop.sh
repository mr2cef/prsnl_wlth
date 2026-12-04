#!/usr/bin/env bash
# Stop: if code files have uncommitted changes, run `npm run check`.
# On failure, exit 2 sends the output back to Claude, which keeps working until it passes.
cd "$CLAUDE_PROJECT_DIR" || exit 0
if ! git status --porcelain -- src prisma scripts '*.ts' '*.mjs' '*.json' | grep -q .; then
  exit 0
fi
if ! output=$(npm run -s check 2>&1); then
  {
    echo "npm run check fails. Fix it before finishing:"
    echo "$output" | tail -n 80
  } >&2
  exit 2
fi
exit 0
