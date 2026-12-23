#!/usr/bin/env bash
# Gatilho do fim da resposta (Stop): o usuário dá /clear a qualquer momento, então nada pode ficar só na conversa.
# Cobra UMA vez se houver mudança sem commit ou se o código mudou depois do último registro em docs/agora.md. Não faz nada sozinho.
in=$(cat); case "$in" in *'"stop_hook_active":true'*|*'"stop_hook_active": true'*) exit 0;; esac
cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null && git rev-parse --git-dir >/dev/null 2>&1 || exit 0
falta=""
[ -n "$(git status --porcelain -- js css android index.html sw.js docs .claude CLAUDE.md HISTORICO.md LEIA-ME.md 2>/dev/null | head -1)" ] && falta="há mudanças sem commit"
cod=$(git log -1 --format=%ct -- js css android/app/src index.html 2>/dev/null); reg=$(git log -1 --format=%ct -- docs/agora.md 2>/dev/null)
[ -n "$cod" ] && [ "${reg:-0}" -lt "$cod" ] && falta="${falta:+$falta e }docs/agora.md está mais velho que o último commit de código"
[ -z "$falta" ] && exit 0
echo "Registro pendente ($falta). Antes de terminar: commit no branch da sessão e docs/agora.md em dia (o que está pronto, o que falta, o que espera decisão dele). Se for de propósito, diga isso a ele em uma linha." >&2
exit 2
