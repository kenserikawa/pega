#!/usr/bin/env bash
# Captura una ruta de la web (servida en 127.0.0.1:$PUERTO, por defecto 8765, desde la raíz del repo)
# en un iframe de 390 × 844 a 2x, y guarda la consola de la página en <salida>.log.
# Va con «reducir movimiento»: los vuelos de cámara son instantáneos y la captura sale en su sitio.
# Uso: herramientas/foto.sh '/index.html#/3d' salida.png      (CHROME_EXTRA='--disable-3d-apis' para probar sin WebGL)
set -euo pipefail
ruta="$1"; salida="$2"; puerto="${PUERTO:-8765}"
perfil="${TMPDIR:-/tmp}/estrato-foto-perfil"
codificada=$(python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=""))' "$ruta")
# shellcheck disable=SC2086
google-chrome --headless=new --accept-lang=es --user-data-dir="$perfil" --use-angle=swiftshader --enable-unsafe-swiftshader \
 --hide-scrollbars --incognito --window-size=520,1000 --force-device-scale-factor=2 --virtual-time-budget=60000 \
 --enable-logging=stderr --force-prefers-reduced-motion ${CHROME_EXTRA:-} --screenshot="$salida" \
 "http://127.0.0.1:$puerto/source/herramientas/marco.html?p=$codificada" 2>&1 >/dev/null | { grep -a 'CONSOLE' || true; } > "$salida.log"
convert "$salida" -crop 780x1688+0+0 +repage "$salida"
echo "$salida ($(wc -l < "$salida.log") líneas de consola)"
