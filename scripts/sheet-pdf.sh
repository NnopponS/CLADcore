#!/usr/bin/env bash
# Prints the cheat sheet to content/files/CLAD-cheat-sheet-{th,en}.pdf with headless Edge, from the dev server. Run `npm run lock` after it.
set -e
cd "$(dirname "$0")/.."
node node_modules/vite/bin/vite.js --port 5199 --strictPort >/dev/null 2>&1 &
trap "kill $!" EXIT
sleep 6
for l in th en; do
  "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless --disable-gpu --no-pdf-header-footer \
    --virtual-time-budget=20000 --print-to-pdf="$(cygpath -w "$PWD/content/files/CLAD-cheat-sheet-$l.pdf")" "http://localhost:5199/#/sheet/$l" 2>/dev/null
done
