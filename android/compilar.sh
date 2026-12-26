#!/usr/bin/env bash
# Compila la parte Android con el SDK de Google y la deja en android/compilado, para que el teléfono no lo necesite.
# Lo corre GitHub (.github/workflows/android.yml). Uso: ANDROID_JAR=…/android.jar bash android/compilar.sh
# Necesita aapt2, javac y d8 en el PATH.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
rm -rf compilado && mkdir compilado

aapt2 compile --dir res -o "$T/res.zip"
aapt2 link -I "$ANDROID_JAR" --manifest AndroidManifest.xml --java "$T/gen" --output-to-dir -o compilado "$T/res.zip"
javac --release 11 -Xlint:-options -classpath "$ANDROID_JAR" -d "$T/clases" $(find src "$T/gen" -name '*.java')
d8 --release --min-api 26 --lib "$ANDROID_JAR" --output compilado $(find "$T/clases" -name '*.class')
find compilado -type f | sort
