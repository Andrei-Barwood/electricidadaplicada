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

paso "p5.js y tipografías"
if command -v sha512sum >/dev/null; then huella() { sha512sum "$1" | cut -d' ' -f1; }; else huella() { shasum -a 512 "$1" | cut -d' ' -f1; }; fi
paquete() { # nombre, dirección, sha512
  local tgz="$CACHE/$1.tgz"
  if [ ! -f "$tgz" ] || [ "$(huella "$tgz")" != "$3" ]; then
    curl -fsSL --retry 3 "https://registry.npmjs.org/$2" -o "$tgz"
    [ "$(huella "$tgz")" = "$3" ] || { rm -f "$tgz"; morir "$1 llegó distinto de lo esperado. No lo uso."; }
  fi
  rm -rf "$CACHE/npm/$1" && mkdir -p "$CACHE/npm/$1"
  tar xzf "$tgz" -C "$CACHE/npm/$1" --strip-components 1
  echo "$1"
}
mkdir -p "$CACHE/npm"
paquete p5 p5/-/p5-1.11.1.tgz 256bcec008089ecb923a3cccc00b5a88df2030bce14758dcca8b32b4d79fb47d2f9d3932c1f23215f55815fb0b4ac87a07e0d8baa258bb549571f92ebeb622d5
paquete fraunces @fontsource-variable/fraunces/-/fraunces-5.3.2.tgz 386ca224e4da69ed967fa3cedba2c6b974c08194d5d7581bd2faacf85eb1a669393a452f9c202b9484ffff6c95efc5e0606beb8033d42730b81aaf6376ca3b0d
paquete ibm-plex-sans @fontsource/ibm-plex-sans/-/ibm-plex-sans-5.3.1.tgz 8683c6d1402912cdc8876f75ca54da7f49d1b17f1724e0bac62c4326b8f2c9c114b6c35a106eeee1dd984a58c1b717de32dc812582131995eadacb1ad49e2740

# ---------- Sitio ----------

paso "Sitio"
# El build reescribe archivos del repositorio, así que corre sobre una copia
COPIA="$(mktemp -d)"
trap 'rm -rf "$COPIA"' EXIT
tar cf - -C "$RAIZ" --exclude ./.git --exclude ./app --exclude ./dist --exclude ./node_modules --exclude ./planos . | tar xf - -C "$COPIA"
export BUNDLE_GEMFILE="$COPIA/cms/Gemfile" BUNDLE_PATH="$CACHE/gemas" BUNDLE_APP_CONFIG="$CACHE/bundle"
bundle install --quiet
ruby "$COPIA/cms/build_site.rb"
COMMIT="$(git -C "$RAIZ" rev-parse --short HEAD 2>/dev/null || echo local)"
[ -z "$(git -C "$RAIZ" status --porcelain 2>/dev/null)" ] || COMMIT="$COMMIT+cambios"
ruby "$APP/empaquetar.rb" "$COPIA/dist" "$CACHE/npm" "$COMMIT"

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
  I="$COPIA/icono.iconset"
  mkdir -p "$C/MacOS" "$C/Resources" "$I"
  cp "$APP/Info.plist" "$C/"
  cp "$SALIDA/$NOMBRE" "$C/MacOS/"
  for t in 16 32 128 256 512; do
    sips -s format png -z $t $t "$RAIZ/favicon.jpeg" --out "$I/icon_${t}x$t.png" >/dev/null
    sips -s format png -z $((t * 2)) $((t * 2)) "$RAIZ/favicon.jpeg" --out "$I/icon_${t}x$t@2x.png" >/dev/null
  done
  iconutil -c icns "$I" -o "$C/Resources/icono.icns"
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
