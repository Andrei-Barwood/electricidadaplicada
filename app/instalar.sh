#!/usr/bin/env bash
# Instala lo que falte, compila la app y deja el comando `electricidad-aplicada` en la terminal.
#
#   ./app/instalar.sh                  instala dependencias, compila e instala el comando
#   ./app/instalar.sh --solo-compilar  lo mismo, sin instalar el comando
#   ./app/instalar.sh --universal      binario para Apple Silicon e Intel a la vez
#
# Todo queda en app/salida/. Los paquetes van a app/.cache/, sin tocar los del sistema.
set -euo pipefail

APP="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(dirname "$APP")"
CACHE="$APP/.cache"
SALIDA="$APP/salida"
NOMBRE="electricidad-aplicada"
UNIVERSAL=0
INSTALAR=1
for a in "$@"; do
  case "$a" in
    --universal) UNIVERSAL=1 ;;
    --solo-compilar) INSTALAR=0 ;;
    -h | --ayuda | --help) sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "No conozco la opción $a. Prueba con --ayuda" >&2; exit 1 ;;
  esac
done

paso() { printf '\n▸ %s\n' "$1"; }
morir() { printf '\n✗ %s\n' "$1" >&2; exit 1; }
SISTEMA="$(uname -s)"
[ "$SISTEMA" = Darwin ] || [ "$SISTEMA" = Linux ] || morir "Solo funciona en macOS y Linux."

# ---------- Dependencias ----------

paso "Swift"
if [ "$SISTEMA" = Darwin ] && ! xcode-select -p >/dev/null 2>&1; then
  echo "Faltan las herramientas de Xcode. macOS abrirá una ventana: acepta, y sigo cuando terminen de instalarse."
  xcode-select --install >/dev/null 2>&1 || true
  for _ in $(seq 360); do xcode-select -p >/dev/null 2>&1 && break; sleep 10; done
  xcode-select -p >/dev/null 2>&1 || morir "Las herramientas no terminaron de instalarse. Vuelve a correr este script cuando estén."
fi
command -v swift >/dev/null || morir "Falta Swift 5.9 o superior. En Linux se instala desde https://www.swift.org/install"
swift --version 2>/dev/null | head -1
swift --version 2>/dev/null | grep -Eq 'version (5\.(9|[1-9][0-9])|[6-9]|[1-9][0-9])' ||
  morir "Se necesita Swift 5.9 o superior. En macOS, actualiza Xcode o sus herramientas desde Ajustes."

paso "Ruby y Bundler"
ruby_sirve() { command -v ruby >/dev/null && ruby -e 'exit(RUBY_VERSION.to_f >= 3.2)' && command -v bundle >/dev/null; }
if ! ruby_sirve; then
  [ "$SISTEMA" = Darwin ] || morir "Falta Ruby 3.2 o superior con Bundler. Instálalo con tu gestor de paquetes."
  BREW="$(command -v brew || ls /opt/homebrew/bin/brew /usr/local/bin/brew 2>/dev/null | head -1 || true)"
  if [ -z "$BREW" ]; then
    echo "El Ruby de macOS es muy antiguo y falta Homebrew. Lo instalo: te pedirá tu clave."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
    BREW="$(ls /opt/homebrew/bin/brew /usr/local/bin/brew 2>/dev/null | head -1 || true)"
    [ -n "$BREW" ] || morir "Homebrew no quedó instalado."
  fi
  "$BREW" list ruby >/dev/null 2>&1 || "$BREW" install ruby
  PATH="$("$BREW" --prefix ruby)/bin:$PATH"
  ruby_sirve || morir "El Ruby de Homebrew no quedó disponible. Prueba con: brew upgrade ruby"
fi
ruby --version

# ---------- Sitio ----------

bash "$APP/sitio.sh" "$CACHE"

# ---------- Binario ----------

paso "Binario"
cd "$APP"
rm -rf "$SALIDA" && mkdir -p "$SALIDA"
compilar() { swift build -c release "$@" >&2 && echo "$(swift build -c release "$@" --show-bin-path)/$NOMBRE"; }
if [ "$SISTEMA" = Linux ]; then
  HECHO="$(compilar --static-swift-stdlib)"
  cp "$HECHO" "$SALIDA/$NOMBRE"
elif [ "$UNIVERSAL" = 1 ]; then
  ARM="$(compilar --triple arm64-apple-macosx12.0 --scratch-path .build/arm64)"
  INTEL="$(compilar --triple x86_64-apple-macosx12.0 --scratch-path .build/x86_64)"
  lipo -create "$ARM" "$INTEL" -output "$SALIDA/$NOMBRE"
else
  HECHO="$(compilar)"
  cp "$HECHO" "$SALIDA/$NOMBRE"
fi

if [ "$SISTEMA" = Darwin ]; then
  strip -x "$SALIDA/$NOMBRE" 2>/dev/null
  codesign --force --sign - "$SALIDA/$NOMBRE"

  paso "Electricidad Aplicada.app"
  C="$SALIDA/Electricidad Aplicada.app/Contents"
  mkdir -p "$C/MacOS" "$C/Resources"
  cp "$APP/Info.plist" "$C/"
  cp "$SALIDA/$NOMBRE" "$C/MacOS/"
  # Ya vienen compilados: Assets.car trae el vidrio de macOS 26 e icono.icns es para los sistemas anteriores
  cp "$APP/icono/compilado/Assets.car" "$APP/icono/compilado/icono.icns" "$C/Resources/"
  codesign --force --sign - "$SALIDA/Electricidad Aplicada.app"
fi
"$SALIDA/$NOMBRE" --version

# ---------- Comando ----------

if [ "$INSTALAR" = 1 ]; then
  paso "Comando"
  DESTINO="$HOME/.local/bin"
  mkdir -p "$DESTINO"
  # Se reemplaza de una vez: macOS mata un binario firmado si se escribe encima
  cp "$SALIDA/$NOMBRE" "$DESTINO/.$NOMBRE.nuevo" && mv -f "$DESTINO/.$NOMBRE.nuevo" "$DESTINO/$NOMBRE"
  echo "Instalado en $DESTINO/$NOMBRE"
  case ":$PATH:" in
    *":$DESTINO:"*) ;;
    *) printf 'Para llamarlo por su nombre, agrega esta línea a tu ~/.zshrc y abre otra terminal:\n\n  export PATH="$HOME/.local/bin:$PATH"\n' ;;
  esac
fi
printf '\n✓ Listo. Está en %s\n' "$SALIDA"
