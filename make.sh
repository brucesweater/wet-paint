#!/bin/sh
# Stitches src/ into page.html (the page as published) and index.html (the same page, wrapped so a browser can open it directly).
set -e
cd "$(dirname "$0")"
LIB='<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
cat src/[1-9]*.js > .all.js
node --check .all.js
{ cat src/00-page.html; printf '%s\n<script>\n' "$LIB"; cat .all.js; printf '</script>\n'; } > page.html
{ printf '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n</head>\n<body>\n'; cat page.html; printf '</body>\n</html>\n'; } > index.html
rm -f .all.js
wc -c page.html
