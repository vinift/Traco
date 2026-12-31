---
name: flashcards
description: Gera os flashcards do Traço a partir do material que o app mandou ao Google Drive (arquivo traco-flashcards.txt, pasta "Traço Notas › IA"; antes da v2.1 eram traco-flashcards-<data>.txt na pasta "Flashcards") ou que o usuário colou, e devolve um arquivo .json para importar no app em Flashcards → "Colar cartões". Use quando o usuário pedir "/flashcards", "faça os flashcards", "gere os cartões do arquivo do Drive" ou colar o material do app.
---

# Gerar flashcards para o Traço (sem gastar créditos da API)

O app Traço (v2.0+) monta o material em IA e flashcards → Pedidos → Flashcards. O usuário envia esse material ao Drive (botão "Enviar ao Drive": desde a v2.1 vai SEMPRE para o mesmo arquivo `Traço Notas › IA › traco-flashcards.txt`, reescrito) ou cola aqui. Você gera os cartões e devolve um `.json` que o app importa. Responda sempre em português (pt-BR).

Argumento opcional: o nome de um arquivo (`traco-flashcards-2026-12-11-14-05.txt`) ou `parte N`. Sem argumento, use o arquivo mais recente.

## 1. Achar o material
- **Colado na conversa:** use o texto colado e vá para o passo 2.
- **No Drive (padrão):** com o conector do Google Drive, procure arquivos com o nome `traco-flashcards` (`search_files` com `title contains 'traco-flashcards'`, ordenado por `modifiedTime desc`). Pegue o mais recente, ou o que o argumento pediu.
  - Baixe o arquivo INTEIRO com `download_file_content`. O `read_file_content` pode cortar o texto.
  - Só LEIA: não mova, renomeie, apague nem altere nada no Drive. As notas do usuário são reais.
- **Sem conector do Drive e nada colado:** peça ao usuário que, no app, toque em "Copiar" (ou "Compartilhar") e cole o texto aqui.

## 2. Gerar os cartões
O próprio arquivo começa com as regras, e elas valem: siga-as à risca. Resumo:
- Cada item vem como `<pagina k="p:…">` (anotação à mão lida pelo OCR, com erros de leitura) ou `<questao k="q:…">` (questão que ele errou ou em que teve dúvida, com o gabarito oficial).
- **Páginas:** até 6 cartões por página, só do que está escrito, priorizando definições, exceções, prazos, números, listas curtas e diferenças entre conceitos. Corrija erros óbvios do OCR pelo contexto e ignore o ilegível. Página sem conteúdo de estudo não gera cartão.
- **Página já feita antes (v2.5):** `trecho="novo"` = veio só o que ele escreveu depois da última vez; `<ja_existem>` (dentro da página) = cartões que ele já tem dela. NÃO repita nem reescreva esses; faça só do que falta (nada novo = nenhum cartão). O `<ja_existem>` não é material para cartões.
- **Questões:** 1 cartão (2 se a questão cobrar dois pontos diferentes) que ensine o ponto cobrado, mirando a pegadinha. Siga o GABARITO OFICIAL, mesmo que você discorde.
- **Cartão independente (v2.3.9):** quem lê só a frente tem que conseguir responder, sem o texto da prova nem a questão. Nada de "no texto", "o trecho", "o autor", "a linha 5", "o 2º parágrafo". Questão que depende de um texto (interpretação, sentido de palavra, referência de pronome, reescrita): faça o cartão da REGRA geral cobrada (crase, regência, concordância, pontuação, função do "que"/"se", conectivos…) com um exemplo curto escrito no próprio cartão. Pura interpretação daquele texto, sem regra geral: NÃO crie cartão (e diga no relatório final).
- **Revisão rápida (v2.6.5, pedido do usuário):** cada cartão se responde de cabeça em poucos segundos; verso de até ~20 palavras. NÃO crie cartão que peça cálculo, conta, montar lançamento/razonete, resolução passo a passo, desenho ou escrita longa, nem cartão vago/sem sentido (título solto, frase genérica, "o que diz a página"). Na dúvida, não crie: menos e melhores.
- **Questões só conceituais (v2.6.5):** só vira cartão a questão que cobra conceito, regra, exceção ou definição. Cálculo, lançamento contábil, interpretação de texto ou resolução escrita = nenhum cartão (conte quantas pulou no relatório final).
- **Português: pule a recapitulação (pedido de 30/12/2026):** na nota "Lingua Portuguesa", tudo que vem antes da marca "Fim da aula 00 - Nivelamento" (hoje, páginas 1 a 10 e o alto da 11) é só recapitulação e NÃO vira cartão, nem se ele escrever mais ali; cada assunto volta aprofundado depois, e é dessa parte que saem os cartões. Os cartões que já existem da recapitulação ficam (não apagar) e contam para não repetir. O material não traz o número da página: na dúvida, reconheça pelo tema (resumo rápido de tudo x aula de um assunto só).
- **Todo cartão:** um fato por cartão. Frente = pergunta direta e curta. Verso = até 2 frases (com o porquê, nas questões). Nada inventado de fora do material.
- Em `k`, copie EXATAMENTE o código do item de onde o cartão saiu. Sem ele, o app descarta o cartão.
- Material grande (várias partes ou centenas de itens): trabalhe por blocos, sem pular itens. Cartões de qualidade valem mais que muitos cartões.

## 3. Conferir e entregar
1. Grave no scratchpad o arquivo `traco-cartoes-<data-do-material>.json` neste formato exato:
   `{"traco_cards":1,"cards":[{"k":"q:…","f":"frente","b":"verso"}]}`
2. Confira com um script antes de entregar (salve o material em `material.txt` no mesmo lugar):
   ```bash
   python3 - <<'PY'
   import json,re,sys
   mat=open('material.txt',encoding='utf-8').read(); ks=set(re.findall(r'<(?:pagina|questao) k="([^"]+)"',mat))
   j=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'cartoes.json',encoding='utf-8'))
   bad=[c for c in j['cards'] if c.get('k') not in ks or not c.get('f','').strip() or not c.get('b','').strip()]
   used={c['k'] for c in j['cards']}
   print(len(j['cards']),'cartões ·',len(used),'de',len(ks),'itens usados ·',len(bad),'com problema')
   PY
   ```
   Troque os nomes dos arquivos pelos reais. Nenhum cartão pode ter problema. Itens sem cartão só são aceitáveis se forem ilegíveis ou sem conteúdo de estudo.
3. Entregue o `.json` com `SendUserFile` (`display: 'attach'`). Se o JSON tiver até ~15 mil letras, mostre também na resposta, num bloco ```json, para ele copiar direto.
4. No fim, diga em poucas linhas:
   - quantos cartões saíram, por matéria;
   - quais itens ficaram sem cartão e por quê;
   - como importar: no app, **IA e flashcards → Pedidos → "Colar resposta"** (lê o texto copiado; a caixa que abre sem texto copiado também aceita arquivo). Cartões repetidos e itens já importados são ignorados sozinhos.

## Não faça
- Não altere o repositório nem publique versão: este comando só gera cartões.
- Não grave o material nem os cartões no repositório (ele é PÚBLICO e o material tem as notas do usuário). Use só o scratchpad.
- Não use a API do Claude nem peça a chave: o objetivo é não gastar créditos.

**O que mais cai:** antes de escolher os cartões, veja `docs/prova.md` (itens das provas de Agente de 2018, 2021 e 2025 por aula). Mais cartões do que mais caiu; do que quase não caiu, só o essencial.
