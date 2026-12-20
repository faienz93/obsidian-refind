#!/usr/bin/env bash
# Extracts app.js and app.css of the installed Obsidian into a cache outside the repo and prints
# the folder. Read them when the docs don't say how Obsidian behaves (icon CSS, setIcon, …).
set -euo pipefail

asar=$(ls "$HOME"/snap/obsidian/current/.config/obsidian/obsidian-*.asar 2>/dev/null | sort -V | tail -1)

if [[ -z "$asar" ]]; then
  echo "No Obsidian asar found under ~/snap/obsidian." >&2
  exit 1
fi

version=$(basename "$asar" .asar)
out="${XDG_CACHE_HOME:-$HOME/.cache}/refind-obsidian-source/$version"

if [[ ! -f "$out/app.js" ]]; then
  mkdir -p "$out"
  (cd "$out" && npx --yes @electron/asar extract-file "$asar" app.js && npx --yes @electron/asar extract-file "$asar" app.css)
fi

echo "$out"
