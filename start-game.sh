#!/usr/bin/env sh
set -eu
GAME_FILE="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)/index.html"

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$GAME_FILE"
elif command -v open >/dev/null 2>&1; then
  open "$GAME_FILE"
elif command -v python3 >/dev/null 2>&1; then
  python3 -m webbrowser "file://$GAME_FILE"
else
  printf 'Open this file in your browser: %s\n' "$GAME_FILE"
fi
