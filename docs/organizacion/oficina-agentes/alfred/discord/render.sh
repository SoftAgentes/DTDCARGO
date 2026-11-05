#!/usr/bin/env bash
# Exporta los PNG de ALFRED desde los SVG con Chrome headless (Git Bash en Windows).
# Uso: bash docs/organizacion/oficina-agentes/alfred/discord/render.sh
set -euo pipefail
cd "$(dirname "$0")"
CH="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"
PROF="$(mktemp -d)"; command -v cygpath >/dev/null && PROF="$(cygpath -w "$PROF")"
DIR="$(pwd -W 2>/dev/null || pwd)"

shot() { # svg ancho alto salida
  "$CH" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --user-data-dir="$PROF" --window-size="$2,$3" --screenshot="$DIR/$4" "file:///$DIR/$1" 2>/dev/null
}

node generar.mjs
shot alfred-icono.svg          1024 1024 alfred-icono-1024.png
shot alfred-icono-brujula.svg  1024 1024 alfred-icono-brujula-1024.png
shot alfred-icono-sello.svg    1024 1024 alfred-icono-sello-1024.png
shot alfred-cartel.svg          680  240 alfred-cartel-680x240.png
"$CH" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --user-data-dir="$PROF" --window-size=1200,880 --screenshot="$DIR/alfred-vista-previa.png" \
  "file:///$DIR/vista-previa.html" 2>/dev/null
rm -rf "$PROF"
