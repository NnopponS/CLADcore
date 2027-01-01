#!/usr/bin/env bash
# Prints the cheat sheet to content/files/CLAD-cheat-sheet-{th,en}.pdf with headless Edge, from the dev server,
# then shrinks its pictures (Edge stores them uncompressed). Needs Python with PyMuPDF. Run `npm run lock` after it.
set -e
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
node node_modules/vite/bin/vite.js --port 5199 --strictPort >/dev/null 2>&1 &
trap 'kill %1; rm -rf "$tmp"' EXIT
until curl -s -o /dev/null http://localhost:5199/; do sleep 0.3; done
one() {
  "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless --disable-gpu --no-pdf-header-footer --user-data-dir="$(cygpath -w "$tmp/$1")" \
    --virtual-time-budget=20000 --print-to-pdf="$(cygpath -w "$tmp/$1.pdf")" "http://localhost:5199/#/sheet/$1/print" 2>/dev/null
  python -c '
import sys, pymupdf
d = pymupdf.open(sys.argv[1])
d.rewrite_images(dpi_threshold=230, dpi_target=200, quality=82)
d.save(sys.argv[2], garbage=4, deflate=True, use_objstms=1)' "$(cygpath -w "$tmp/$1.pdf")" "content/files/CLAD-cheat-sheet-$1.pdf"
}
one th & th=$!
one en & en=$!
wait $th && wait $en
