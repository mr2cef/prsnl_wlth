#!/usr/bin/env bash
# Renders the app icons from the two SVG sources. Needs rsvg-convert and ImageMagick.
# src/app/icon.svg: rounded tile (favicon, PWA "any"); public/icons/icon-maskable.svg:
# full-bleed square with the motif inside the safe zone (Android masks, iOS rounds itself).
set -euo pipefail
cd "$(dirname "$0")/.."

tile=src/app/icon.svg
full=public/icons/icon-maskable.svg
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

rsvg-convert -w 192 -h 192 "$tile" -o public/icons/icon-192.png
rsvg-convert -w 512 -h 512 "$tile" -o public/icons/icon-512.png
rsvg-convert -w 512 -h 512 "$full" -o public/icons/icon-maskable-512.png
rsvg-convert -w 180 -h 180 "$full" -o src/app/apple-icon.png
for size in 16 32 48; do
  rsvg-convert -w "$size" -h "$size" "$tile" -o "$tmp/$size.png"
done
magick "$tmp/16.png" "$tmp/32.png" "$tmp/48.png" src/app/favicon.ico
