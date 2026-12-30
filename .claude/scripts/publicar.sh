#!/usr/bin/env bash
# Publica o que está commitado (HEAD → main) e espera o site sair, num comando só. No fim da rodada, sem perguntar (CLAUDE.md, 2.3).
# Uso: .claude/scripts/publicar.sh          publica
#      .claude/scripts/publicar.sh --ver    só diz o que iria (não envia nada)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
v=$(sed -n "s/^ *version: '\([0-9.]*\)'.*/\1/p" js/app.js | head -1)
[ -z "$(git status --porcelain)" ] || { echo "PARE: há mudança sem commit"; git status --short; exit 1; }
git fetch -q origin main
git merge-base --is-ancestor origin/main HEAD || { echo "PARE: a main andou. Rode: git merge --no-edit origin/main, confira e tente de novo"; exit 1; }
n=$(git rev-list --count origin/main..HEAD)
[ "$n" != 0 ] || { echo "nada a publicar: a main já está em v$v"; exit 0; }
echo "v$v, $n commit(s):"; git log --format='  %h %s' origin/main..HEAD
if git diff --quiet origin/main HEAD -- android; then apk=""; else apk=" (mexeu em android/: sai APK novo pelo CI)"; fi
[ "${1:-}" != "--ver" ] || { echo "só conferindo, nada enviado$apk"; exit 0; }
git push -q origin HEAD:main
sha=$(git rev-parse HEAD); st=""
for _ in $(seq 1 24); do
  st=$(gh api "repos/vinift/Traco/actions/runs?head_sha=$sha&per_page=10" --jq '[.workflow_runs[] | select(.name | test("pages"; "i"))][0] | "\(.status) \(.conclusion)"' 2>/dev/null || true)
  case "$st" in "completed success") echo "publicada: v$v no ar$apk"; exit 0;; "completed "*) echo "ATENÇÃO: enviado, mas o site falhou ($st)"; exit 1;; esac
  sleep 10
done
case "$st" in queued*|"in_progress"*) echo "enviado; na fila do GitHub há mais de 4 min (sai sozinho, não reenvie)$apk"; exit 0;; esac
echo "enviado; o site ainda não confirmou em 4 min (${st:-sem execução}). Se não disparou, um commit novo na main resolve$apk"; exit 1
