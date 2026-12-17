#!/usr/bin/env bash
# Troca a versão do app nos 3 lugares (js/app.js, sw.js, ?v= do index.html), confere e roda node --check.
# Uso: .claude/scripts/versao.sh 2.24.1        (rode na raiz do repositório)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
nova="${1:?uso: versao.sh X.Y.Z}"
[[ "$nova" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "versão inválida: $nova"; exit 1; }
velha=$(sed -n "s/^ *version: '\([0-9.]*\)'.*/\1/p" js/app.js | head -1)
[ -n "$velha" ] || { echo "não achei version: em js/app.js"; exit 1; }
[ "$velha" != "$nova" ] || { echo "já está em $nova"; exit 1; }
v=${velha//./\\.}
sed -i "s/version: '$v'/version: '$nova'/" js/app.js
sed -i "s/traco-v$v'/traco-v$nova'/" sw.js
sed -i "s/?v=$v\"/?v=$nova\"/g; s/?v=$v'/?v=$nova'/g" index.html
resto=$( { grep -o "version: '$v'" js/app.js; grep -o "traco-v$v'" sw.js; grep -o "?v=$v[\"']" index.html; } | wc -l || true)
n=$(grep -o "?v=$nova" index.html | wc -l || true)
[ "$resto" = 0 ] || { echo "ERRO: ainda há $resto referências a $velha"; exit 1; }
for f in js/*.js sw.js; do node --check "$f" || { echo "ERRO de sintaxe em $f"; exit 1; }; done
echo "ok: $velha → $nova (index.html: $n ?v=, app.js, sw.js); node --check passou"
# Arquivo JS novo? Ele também precisa entrar no index.html e no FILES do sw.js (o script não faz isso).
