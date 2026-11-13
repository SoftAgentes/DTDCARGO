#!/usr/bin/env bash
# Da de baja el runner dtd-pc. Corre como el usuario runner y lee el token de BAJA por stdin; nunca lo imprime.
#   gh api -X POST repos/SoftAgentes/DTDCARGO/actions/runners/remove-token --jq .token |
#     wsl -d Ubuntu-24.04 -u runner -- bash /opt/dtd-runner/dar-de-baja.sh
# Antes, como root: cd /home/runner/actions-runner && ./svc.sh stop && ./svc.sh uninstall
set -euo pipefail
# PowerShell 5.1 manda por la tubería un BOM y CRLF: el token es alfanumérico, se queda solo eso.
T=$(head -n1 | LC_ALL=C tr -cd 'A-Za-z0-9')
[ -n "$T" ] || { echo "FALLÓ: no llegó token por stdin" >&2; exit 2; }
echo "token recibido: ${#T} caracteres"
cd "$HOME/actions-runner"
./config.sh remove --token "$T" 2>&1 | grep -vE '^\s*$|^\|' | tail -8
