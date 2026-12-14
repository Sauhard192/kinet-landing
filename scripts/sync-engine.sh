#!/bin/sh
# Copies Kinet's render engine (no export/FFmpeg code, no tests) into src/engine,
# so the landing page runs the real templates and deploys without the Kinet repo.
# Usage: sh scripts/sync-engine.sh [path-to-kinet]   (default: ../Kinet)
set -e
KINET="${1:-$(dirname "$0")/../../Kinet}"
SRC="$KINET/src/engine"
DEST="$(dirname "$0")/../src/engine"
rm -rf "$DEST" && mkdir -p "$DEST/motion"
for f in renderEngine.js renderer.js layout3d.js threeRenderer.js model.js controls.js \
         transitions.js shadow.js crop.js gif.js logo.js templateDefaults.json; do
  cp "$SRC/$f" "$DEST/$f"
done
for f in "$SRC"/motion/*.js; do
  case "$f" in *.test.js) ;; *) cp "$f" "$DEST/motion/" ;; esac
done
PH="$(dirname "$0")/../public/assets/images/placeholders"
cp "$KINET"/public/assets/images/placeholders/*.webp "$PH/"
# The page draws these into small canvases, so 960px wide is plenty (about 30KB each).
if command -v cwebp >/dev/null; then
  for f in "$PH"/*.webp; do cwebp -quiet -resize 960 0 -q 80 "$f" -o "$f.tmp" && mv "$f.tmp" "$f"; done
else
  echo "cwebp not found: placeholders copied at full size (brew install webp to shrink them)"
fi
echo "Engine synced from $SRC"
