#!/usr/bin/env bash
# install.sh — install semble-cli for use as a CLI, a library, and/or a Claude Code plugin.
#
# Usage:
#   scripts/install.sh                 # deps only (run via: node bin/semble …  or npx)
#   scripts/install.sh --link          # + npm link → `semble` on PATH for any shell/agent
#   scripts/install.sh --plugin <dir>  # + register as a Claude Code plugin for project <dir>
#   scripts/install.sh --link --plugin <dir>
#
# It is idempotent and prints exactly what it does. The CLI talks to Semble directly (no Docker);
# supply credentials via env or ~/.config/semble/config.json (see .env.example / README).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

LINK=0; PLUGIN_DIR=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --link) LINK=1;;
    --plugin) PLUGIN_DIR="${2:?--plugin needs a target project directory}"; shift;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
  shift
done

echo "==> npm install (deps for CLI + library)"
npm install --no-audit --no-fund
chmod +x bin/semble

if [ "$LINK" = 1 ]; then
  echo "==> npm link (global \`semble\` on PATH)"
  npm link
fi

if [ -n "$PLUGIN_DIR" ]; then
  if ! command -v claude >/dev/null 2>&1; then
    echo "!! 'claude' CLI not found — skipping plugin registration." >&2
  else
    echo "==> registering Claude Code plugin marketplace from $ROOT"
    claude plugin marketplace add "$ROOT"
    echo "==> installing plugin 'semble@semble-oss'"
    claude plugin install semble@semble-oss
    echo "   (project-scope enablement is recorded in $PLUGIN_DIR/.claude/settings.json)"
  fi
fi

echo
echo "Done. Verify with:"
echo "  semble help            # if linked or plugin-enabled"
echo "  node \"$ROOT/bin/semble\" help   # always works"
