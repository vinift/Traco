---
name: revisao
description: Orientação de revisão do Traço. Lê no Google Drive o retrato do estudo que o app manda (Traço Notas › IA › traco-revisao.txt: erros, acertos por assunto, tempo, flashcards e notas) e responde com o JSON "traco_rev" que o usuário cola no app (Orientação da IA → "Colar orientação"). Use quando o usuário pedir "/revisao", "o que devo revisar", "me oriente na revisão" ou colar o material de revisão do app.
---

# Orientação de revisão para o Traço

> **Sem uso desde a v2.84.0:** a tela Orientação saiu do app e ele não recebe mais esta resposta. Se pedirem, responda na conversa.

O app Traço (v2.1+) monta um retrato do estudo e grava SEMPRE no mesmo arquivo: Google Drive → pasta "Traço Notas" → "IA" → `traco-revisao.txt` (reescrito a cada pedido). Responda em português (pt-BR).

1. **Achar o material:** com o conector do Google Drive, procure `title = 'traco-revisao.txt'` (o mais recente por `modifiedTime`). Baixe o arquivo INTEIRO com `download_file_content` (o `read_file_content` pode cortar). Só LEIA: não altere, mova nem apague nada no Drive. Sem conector e sem texto colado: peça ao usuário para tocar em "Copiar o material inteiro" no app e colar aqui.
2. **Analisar:** o começo do arquivo tem as instruções e o formato da resposta — siga à risca. Procure padrões (assuntos com mais erros, pegadinhas repetidas, matérias pouco estudadas, notas ligadas aos erros). Use só códigos `k` que aparecem no material (`q:<id>` das questões, `p:<nota>:<página>` das páginas). Siga o gabarito oficial.
3. **Conferir antes de responder** (salve o material e a resposta no scratchpad):
   ```bash
   python3 - <<'PY'
   import json,re
   mat=open('material.txt',encoding='utf-8').read(); ks=set(re.findall(r'k="([^"]+)"',mat))
   j=json.load(open('resposta.json',encoding='utf-8')); bad=[]
   for p in j.get('prioridades',[]):
       for a in p.get('acoes',[]):
           for k in (a.get('k') if isinstance(a.get('k'),list) else [a.get('k')] if a.get('k') else []):
               if k not in ks: bad.append(k)
   print(len(j.get('prioridades',[])),'prioridades ·',len(bad),'códigos inválidos',bad[:5])
   PY
   ```
   Nenhum código pode ser inválido.
4. **Responder:** mostre o bloco ```json completo (o usuário copia e cola no app em IA e flashcards → "Colar resposta"). Depois do bloco, no máximo 3 linhas com o diagnóstico em linguagem simples.

Não grave o material nem a resposta no repositório (é PÚBLICO e o material tem as notas do usuário). Não use a API do Claude nem peça chave.
