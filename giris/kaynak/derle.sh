#!/bin/bash
# giris.js'i bu klasördeki kaynaktan (cekirdek.js + sahne.js) yeniden üretir.
# Yalnızca kaynak değiştiğinde elle çalıştırılır (internet + npx gerekir):
#   ./giris/kaynak/derle.sh
# Three.js'in yalnızca kullanılan parçaları pakete girer; sürüm aşağıda sabittir.
set -e
VER=0.187.0
BURASI="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
( cd "$TMP" && npm pack "three@$VER" --silent >/dev/null && tar -xzf "three-$VER.tgz" )
( cd "$BURASI" && npx --yes esbuild@0.25 sahne.js --bundle --minify --format=iife --target=es2020 \
    --alias:three="$TMP/package/build/three.module.js" --legal-comments=none --log-level=warning \
    --banner:js="/* Acilis girisi (kaynak: giris/kaynak). Three.js r187 parcalari icerir: MIT License, Copyright (c) 2010-2026 three.js authors - giris/three-LICENSE.txt */" \
    --outfile="$BURASI/../giris.js" )
cp "$TMP/package/LICENSE" "$BURASI/../three-LICENSE.txt"
echo "✓ giris.js — $(wc -c < "$BURASI/../giris.js" | tr -d ' ') bayt"
