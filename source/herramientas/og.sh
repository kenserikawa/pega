#!/usr/bin/env bash
# Genera assets/og.png (1200 × 630), la imagen que sale al compartir el enlace, con las figuras del juego (og/og.ts) y Chrome sin ventana.
# Uso: source/herramientas/og.sh [puerto, 8791]
set -euo pipefail
cd "$(dirname "$0")/.."
puerto=${1:-8791}
tmp=$(mktemp -d "${TMPDIR:-/tmp}/og-XXXXXX")
npx esbuild herramientas/og/og.ts --bundle --format=esm --outfile=herramientas/og/.salida/og.js --log-level=warning
node herramientas/servir.mjs .. "$puerto" --sin-cache > /dev/null &
trap 'kill %1' EXIT
sleep 1
# Al doble de tamaño y reducida: bordes más limpios.
google-chrome --headless=new --user-data-dir="$tmp/perfil" --hide-scrollbars --window-size=1200,800 --force-device-scale-factor=2 \
 --enable-unsafe-swiftshader --virtual-time-budget=20000 --screenshot="$tmp/og.png" "http://127.0.0.1:$puerto/source/herramientas/og/og.html" 2>/dev/null
convert "$tmp/og.png" -crop 2400x1260+0+0 +repage -filter Lanczos -resize 1200x630 -strip -dither None -colors 256 PNG8:../assets/og.png
