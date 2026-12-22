---
name: ia
description: Atende os pedidos de IA do app Traço (aba IA → Ferramentas): corrigir a leitura da escrita, resumo de nota, simulado Certo/Errado, sumário automático, ajuste do plano de estudos, resumo da semana e foco do concurso pelo edital. Lê no Google Drive o arquivo fixo Traço Notas › IA › traco-pedido.txt e responde com o JSON "traco_ia" que o usuário cola no app ("Colar resposta da IA"). Use quando o usuário pedir "/ia" ou colar um pedido do app que começa com "INSTRUÇÕES PARA O CLAUDE — pedido do app Traço".
---

# Pedidos de IA do Traço

O app grava SEMPRE no mesmo arquivo: Google Drive → "Traço Notas" → "IA" → `traco-pedido.txt` (reescrito a cada pedido; só o último vale). Responda em português (pt-BR).

1. **Achar o pedido:** com o conector do Google Drive, procure `title = 'traco-pedido.txt'` (o mais recente). Baixe INTEIRO com `download_file_content`. Só LEIA (não altere nada no Drive). Sem conector e sem texto colado: peça ao usuário para tocar em "Copiar o pedido inteiro" no app e colar aqui.
2. **Fazer:** a primeira linha diz o tipo (`ocr`, `resumo`, `simulado`, `sumario`, `plano`, `semana`, `edital`) e o começo do arquivo traz as regras e o formato JSON — siga à risca. Só use códigos `k` que aparecem no material; em `k_nota` copie o `n:<id>` que o próprio pedido mostra. No `resumo` e no `sumario` o pedido pode ter VÁRIAS notas: responda com uma entrada por nota na lista `notas`. No `ocr`, NÃO resuma nem acrescente: só corrija. No `simulado`, metade certos e metade errados, gabarito "C" ou "E". No `edital` (v2.10.0), o texto do edital vem no fim do pedido: devolva `materias` com `nome`, `chaves` (MAIÚSCULAS sem acento, como aparecem nos nomes das matérias dos cadernos — ex.: TEC "Noções de Informática" → INFORMATICA), `peso` 0–3 pelo número de itens (0 = não cai) e `itens`; `assuntos_mais_cobrados`/`assuntos_fora` em MAIÚSCULAS sem acento, trechos curtos que casem com o assunto do TEC; `ano_min`/`ano_recente`. Não há códigos `k` nesse tipo.
   **Pedido grande (ex.: `ocr` com 100+ páginas):** trabalhe nota por nota, lendo trechos do `pedido.txt` com `sed -n` e gravando cada nota num script Python no scratchpad (`N` = id da nota, `P = {pageId: texto}`); no fim junte tudo no `resposta.json`. Assim, se o contexto acabar no meio, o que já foi feito fica salvo. No `ocr`, linhas muito embaralhadas podem ser reconstruídas pelo contexto da própria anotação (sem assunto novo); lixo da leitura ("bebbb") sai; avise no resumo.
3. **Conferir** (material em `pedido.txt`, resposta em `resposta.json`, no scratchpad):
   ```bash
   python3 - <<'PY'
   import json,re
   mat=open('pedido.txt',encoding='utf-8').read(); ks=set(re.findall(r'k="([^"]+)"',mat)); kn=set(re.findall(r'"(n:[^"]+)"',mat))
   j=json.load(open('resposta.json',encoding='utf-8')); bad=[]
   def walk(o):
       if isinstance(o,dict):
           for a,b in o.items():
               if a=='k' and isinstance(b,str) and b not in ks: bad.append(b)
               if a=='k_nota' and b not in kn: bad.append(b)
               walk(b)
       elif isinstance(o,list):
           for x in o: walk(x)
   walk(j); print('tipo',j.get('traco_ia'),'·',len(bad),'códigos inválidos',bad[:5])
   PY
   ```
   Nenhum código pode ser inválido.
4. **Responder:** o bloco ```json completo (o usuário cola no app: IA e flashcards → Pedidos → "Colar resposta"). Se passar de ~15 mil letras, entregue também como arquivo `.json` (SendUserFile) — o app aceita "Escolher arquivo…". Depois, no máximo 3 linhas de resumo.

Não grave o pedido nem a resposta no repositório (é PÚBLICO e tem as notas do usuário). Não use a API do Claude nem peça chave.
