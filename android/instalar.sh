#!/usr/bin/env bash
# Arma la app de Android en el teléfono, desde Termux, y abre el instalador.
#
#   bash android/instalar.sh               instala lo que falte, arma la app y la instala
#   bash android/instalar.sh --solo-armar  lo mismo, sin abrir el instalador
#
# La app queda en android/salida/. No necesita Java ni el SDK: lo que sí los necesita ya viene en android/compilado/.
set -euo pipefail

AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(dirname "$AQUI")"
APK="$AQUI/salida/Electricidad-Aplicada.apk"
LLAVE="${XDG_CONFIG_HOME:-$HOME/.config}/electricidad-aplicada/llave-android.pem"
ABRIR=1
for a in "$@"; do
  case "$a" in
    --solo-armar) ABRIR=0 ;;
    -h | --ayuda | --help) sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "No conozco la opción $a. Prueba con --ayuda" >&2; exit 1 ;;
  esac
done
paso() { printf '\n▸ %s\n' "$1"; }
morir() { printf '\n✗ %s\n' "$1" >&2; exit 1; }

paso "Herramientas"
FALTA=""
for c in ruby git curl tar; do command -v "$c" >/dev/null || FALTA="$FALTA $c"; done
if [ -n "$FALTA" ]; then
  command -v pkg >/dev/null || morir "Falta$FALTA. Este script instala solo en Termux."
  # shellcheck disable=SC2086
  pkg install -y $FALTA
fi
ruby --version

bash "$RAIZ/app/sitio.sh" "$AQUI/.cache" "$AQUI/.cache/sitio" "$AQUI/web/app.js"

paso "App"
ruby "$AQUI/armar.rb" "$AQUI/compilado" "$AQUI/.cache/sitio" "$LLAVE" "$APK"

if [ "$ABRIR" = 1 ]; then
  paso "Instalar"
  command -v termux-open >/dev/null || morir "La app está lista en $APK, pero solo Termux puede abrir el instalador."
  echo "Android te va a pedir permiso para instalar desde Termux: acéptalo y vuelve atrás."
  termux-open --content-type application/vnd.android.package-archive "$APK"
fi
printf '\n✓ Listo.\n'
