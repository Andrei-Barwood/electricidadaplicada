#!/usr/bin/env bash
# Prepara el sitio para meterlo en una app. Lo usan app/instalar.sh (Mac) y android/instalar.sh; necesita Ruby con Bundler.
# Uso: bash app/sitio.sh <caché> [carpeta [app.js]]     (los dos últimos van directo a empaquetar.rb)
set -euo pipefail

APP="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(dirname "$APP")"
CACHE="$1"
shift
paso() { printf '\n▸ %s\n' "$1"; }
morir() { printf '\n✗ %s\n' "$1" >&2; exit 1; }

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

paso "Sitio"
# El build reescribe archivos del repositorio, así que corre sobre una copia
COPIA="$(mktemp -d)"
trap 'rm -rf "$COPIA"' EXIT
for x in "$RAIZ"/*; do
  case "$(basename "$x")" in android | app | dist | node_modules | planos) ;; *) cp -R "$x" "$COPIA/" ;; esac
done
# De las gemas del CMS, el build solo usa kramdown: con este Gemfile no hay que compilar puma
cp "$APP/Gemfile" "$APP/Gemfile.lock" "$COPIA/"
export BUNDLE_GEMFILE="$COPIA/Gemfile" BUNDLE_PATH="$CACHE/gemas" BUNDLE_APP_CONFIG="$CACHE/bundle"
bundle install --quiet
ruby "$COPIA/cms/build_site.rb"
COMMIT="$(git -C "$RAIZ" rev-parse --short HEAD 2>/dev/null || echo local)"
[ -z "$(git -C "$RAIZ" status --porcelain 2>/dev/null)" ] || COMMIT="$COMMIT+cambios"
EA_FECHA="$(git -C "$RAIZ" log -1 --format=%cs 2>/dev/null || true)"
export EA_FECHA
ruby "$APP/empaquetar.rb" "$COPIA/dist" "$CACHE/npm" "$COMMIT" "$@"
