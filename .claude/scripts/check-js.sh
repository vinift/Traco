#!/usr/bin/env bash
# Gatilho do Claude Code (PostToolUse em Edit/Write): depois de editar um .js do app, roda node --check.
# Erro de sintaxe → sai com 2 e a mensagem volta para o Claude corrigir na hora.
f=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write((j.tool_input&&(j.tool_input.file_path||j.tool_input.path))||"")}catch(_){}})')
case "$f" in *.js|*.mjs) ;; *) exit 0 ;; esac
case "$f" in */vendor/*|*/node_modules/*) exit 0 ;; esac
[ -f "$f" ] || exit 0
out=$(node --check "$f" 2>&1) || { echo "node --check falhou em $f:" >&2; echo "$out" | head -15 >&2; exit 2; }
exit 0
