#!/usr/bin/env bash
# Genera los PNG de la app (Android y iPhone) a partir de assets/icon.svg, con Chrome sin ventana.
# «Entero» lleva el fondo hasta el borde y el dibujo dentro del círculo seguro (el 80 % del centro),
# porque Android e iOS recortan el icono con su propia forma.
# Uso: source/herramientas/iconos.sh
set -euo pipefail
cd "$(dirname "$0")/../../assets"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/iconos-XXXXXX")
entero=$(sed -e 's/ rx="104"//' -e 's/<g id="dibujo">/<g id="dibujo" transform="translate(256 256) scale(.82) translate(-240 -256)">/' icon.svg)

png() { # <svg> <lado> <salida>
 printf '<!doctype html><style>*{margin:0}svg{display:block;width:%spx;height:%spx}</style>%s' "$2" "$2" "$1" > "$tmp/icono.html"
 # La ventana es mayor que el icono: Chrome no baja de unos 500 px de ancho.
 google-chrome --headless=new --user-data-dir="$tmp/perfil" --hide-scrollbars --window-size=800,800 \
  --default-background-color=00000000 --screenshot="$tmp/icono.png" "file://$tmp/icono.html" 2>/dev/null
 convert "$tmp/icono.png" -crop "$2x$2+0+0" +repage -strip "$3"
}
png "$(cat icon.svg)" 192 icon-192.png
png "$(cat icon.svg)" 512 icon-512.png
png "$entero" 512 icon-maskable-512.png
png "$entero" 180 apple-touch-icon.png
