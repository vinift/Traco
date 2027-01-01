---
name: tablet
description: Flashcards, orientação de revisão e ferramentas de IA do Traço feitos DIRETO no tablet (adb + depurador do WebView do Traço Nativo), sem API, sem Drive e sem copiar e colar. Use na sessão que roda no notebook do usuário (com adb) quando ele pedir flashcards, orientação, resumo, leitura das notas, "faça pelo tablet" ou disser que esqueceu um assunto e quer reforçar (seção 5b).
---

# IA pelo tablet (sessão do notebook)

Precisa do `adb`, que está no notebook do usuário. Dois jeitos: sessão que roda NO notebook (pasta `~/traco-ponte/Traco`) ou, da nuvem, ligar o notebook com `list_computer_folders` + `request_computer_folder` e rodar tudo lá com `_host` (usado em 30/12/2026). Lista vazia = o app do Claude no notebook está fechado: peça para abrir e liste de novo. `adb` "unauthorized" = falta tocar em Permitir na tela do tablet. Sem notebook, use os jeitos antigos (`/flashcards`, `/ia`, `/revisao`).

O que muda em relação aos jeitos antigos: o material sai do app pelo depurador (não do Drive), você gera o JSON, grava pelo próprio app (`AITools.route`, o mesmo do "Colar") e confere no tablet. Gasta o plano do Claude, não crédito da API.

## 0. Antes de tudo
- Regras de sempre (CLAUDE.md): notas do usuário são reais. Aqui você SÓ LÊ notas e só GRAVA cartões/orientação pelo `AITools.route`. Nada de editar, mover ou apagar notas. Nada de IP/porta no repositório.
- Rode `adb devices -l` ANTES de pedir o endereço: o tablet costuma já estar no cabo (USB). Só se não aparecer, peça ao usuário o endereço de conexão da "Depuração por Wi-Fi" (IP:porta; muda quando a depuração é religada).
- No notebook o `node` não está no PATH: `. ~/android-dev/env.sh` antes de `node --check`. O `git pull` pode travar minutos (github.com às vezes não responde de lá): use `timeout 60 git fetch origin main` e repita.
- O Traço Nativo (`io.github.vinift.traco.nativo`) precisa estar ABERTO no tablet (tela ligada).

## 1. Conectar e rodar JS no app
```bash
adb devices -l                # cabo já serve; Wi-Fi: adb connect <ip>:<porta> (com os dois, use ANDROID_SERIAL)
SK=~/traco-ponte/Traco/.claude/skills/tablet
echo "return { v: App.version, notas: Object.keys(Store.heads).length };" > $SP/v.js   # $SP = scratchpad
python3 $SK/cdp.py $SP/v.js                # confere que o app responde
```
Se o Traço não estiver aberto na tela do tablet, o `cdp.py` trava: peça para ele abrir. Permissões do notebook só ele muda, no próprio notebook; `adb` já está liberado, e o comando para liberar o `cdp.py` foi passado a ele em 30/12 (não se sabe se rodou).

`cdp.py` (nesta pasta, Python puro) faz o `adb forward`, acha a página do Traço, roda o arquivo `.js` como CORPO de função async (use `await` e `return`), espera o resultado e devolve `{"ok": …}` ou `{"err": …}`; com um 2º argumento grava em arquivo (para material grande). Escreva os `.js` e as saídas no scratchpad, nunca no repositório.

## 2. Flashcards
1. Material (o mesmo que o app manda ao chat, já com as instruções e os códigos `k`):
```js
await Cards.load(); const say = () => {}, reqs = [];
const q = await Cards.qItems(say); reqs.push(...q.reqs);                         // questões erradas/dúvida (omita se o usuário não quiser)
const ids = Object.keys(Store.heads).filter((id) => !Store.heads[id].tec && !Store.heads[id].hasPdf && RevPlan.real(subjectOfNote(id)) /* && subjectOfNote(id).name === 'Matéria' */);
const n = await Cards.notesItems(ids, say); reqs.push(...n.reqs);                // notas escritas (aulas em PDF ficam fora, pedido dele)
const D = Cards.D, S = (D.sent = D.sent || {}); for (const r of reqs) for (const x of r.items) if (x.full != null) S[x.key] = [x.full, x.sig]; await Cards.save(); // marca como enviado (igual ao chatExport)
return Cards.chatParts(reqs);                                                    // lista de textos (cada um ≤ 60 mil letras)
```
   - O filtro `RevPlan.real(subjectOfNote(id))` = só notas dentro de pastas-matéria (o mesmo do painel "Gerar cartões" do app). Sem ele entram as notas da faculdade e cópias antigas soltas na raiz (títulos repetidos de 15/11). Para incluir outra nota, pergunte.
   - Faça o material SEM marcar como enviado primeiro (troque a linha do `D.sent` por nada e devolva também `reqs.flatMap(r => r.items.map(x => [x.key, x.nt || x.mat, x.i, x.part, x.text.length]))` para ver o que veio). Marque como enviado no MESMO script que grava os cartões (passo 3).
   - Se `reqs` vier vazio: nada novo (tudo já virou cartão) ou a escrita ainda não foi lida pelo OCR — diga isso.
   - Nota com páginas que o usuário quer fora (ex.: "geralzão" no início): os itens `p:<nota>:<página>` dizem a página; pule as que ele excluir. **Português:** sempre fora as páginas até a marca "Fim da aula 00 - Nivelamento" (regra na skill `flashcards`).
   - Leitura falhada (OCR): olhe o desenho da página antes de escrever o cartão, `(await renderPageCanvas(n, n.pages[i], 1, { maxW: 1700 })).toDataURL('image/jpeg', 0.8)`; tabelas e recortes de imagem não saem no texto.
   - Compare com TODOS os cartões da matéria (`Cards.D.list`), não só os `<ja_existem>` da página: o mesmo ponto pode ter vindo de uma questão.
   - **Questões do Estratégia** (`q:e:…`): o recorte do PDF pode trazer pedaços de outras questões. Use a questão do cabeçalho (banca/ano logo abaixo do número da aula); na dúvida sobre qual é o item, pule. Até a v2.25.0 o gabarito de múltipla escolha "C"/"E" aparecia como CERTO/ERRADO (corrigido na v2.25.1: "letra C").
   - **Texto cortado:** até a v2.25.0 o enunciado ia só com o começo (3.500 letras) e as questões de texto longo perdiam o item. Para ver o fim: `const qi = RevPlan.qi(id); const L = await PdfFind.readPage(qi.ref); return L.filter((l) => l[1] + l[2] / 2 >= qi.r[0] && l[1] + l[2] / 2 <= qi.r[1]).map((l) => l[0]).join('\n').slice(-1500);`
   - Itens SEM cartão não ficam marcados: voltam no próximo material. Avise isso ao relatar os ignorados.
2. Gere os cartões seguindo `.claude/skills/flashcards/SKILL.md` (formato `{"traco_cards":1,"cards":[{k,f,b}]}`, regras de qualidade, conferir os `k` contra o material).
3. Grave e confira (no mesmo script: refaça `reqs` como no passo 1, marque o `D.sent`, depois):
```js
const antes = Cards.D.list.length; const msg = String(await AITools.route(TEXTO_JSON)); const novos = Cards.D.list.length - antes;
const nome = (k) => (Store.folders.find((f) => f.id === k) || {}).name || k;
return { msg, novos, por: Cards.D.list.slice(antes).reduce((m, c) => { const s = nome(c.sb || '~'); m[s] = (m[s] || 0) + 1; return m; }, {}) };
```
   Gere o `TEXTO_JSON` com Python (`json.dumps` do texto do arquivo de cartões) para não quebrar aspas. Relate quantos entraram por matéria e quantos itens ficaram sem cartão (e por quê).

## 3. Orientação de revisão (sem uso desde a v2.84.0: a tela saiu do app)
`return await Coach.build(() => {})` dá o texto do estudo (o mesmo do traco-revisao.txt; ~150 mil letras, grave em arquivo). Responda seguindo `.claude/skills/revisao/SKILL.md` (JSON `traco_rev`; o script de conferência de lá vale: nenhum `k` fora do material, nem os das questões que você leu no passo 2 mas que não estão neste material) e grave com `AITools.route(json)`; confira com `const c = await DB.get('meta', 'coach'); return [c.at, c.d.prioridades.length]` (a resposta fica em `c.d`).

## 3b. Conferir na tela
`adb exec-out screencap -p > $SP/tela.png` e leia a imagem. Flashcards: `AIHub.open('car')` (matérias com o total); depois `Nav.closeTop()` para voltar à tela em que o usuário estava. A orientação: `AIHub.open('ori')`.

## 4. Ferramentas da aba IA (ocr, resumo, simulado, sumario, plano, semana, edital)
`return await AITools.build(tipo, sel, () => {})` monta o pedido (veja em `js/aitools.js` o `sel` de cada tipo: `sel.notes` = ids das notas). Responda seguindo `.claude/skills/ia/SKILL.md` (`{"traco_ia": tipo, …}`) e grave com `AITools.route(json)`.

## 4b. Questões inéditas no caderno da matéria (feito em 30/12/2026, Constitucional)
Quando faltam questões do que ele já estudou, escreva no estilo CEBRASPE (Certo/Errado, metade de cada) SÓ do que está nas anotações dele, sem repetir as do caderno, e ponha direto no tablet:
- PDF no formato das aulas do Estratégia (o app mostra o comentário depois da resposta): blocos "Questões Comentadas", "Lista de Questões" e "Gabarito" (Helvetica-Bold 21); assunto em bold 15,6 pt (a altura lida tem de ficar entre 21 e 25; maior vira título e o assunto sai com o nome do PDF); cada questão `N. (INÉDITA / CLAUDE / 2026)` sozinha na linha, enunciado em 12 pt, `Comentários:`, texto e `Gabarito: Certo`. Topo da página a 70 pt; questão nunca dividida entre páginas; sem "Julgue o item…" (juntaria todas num grupo). A origem é sempre dita como inédita, nunca como prova real.
- Gravar: `Store.putBlob` → `S0 = {name, blobId, kind: 'estr', mat, at}` → `Estr.read(S0)` (confira quantidade, `cm` e `gab`) → com `Tec._mounting = true`, `Tec.remount(note, [...T.srcs, S0], {only, keep, skip: null, ex: null}, after)`; `keep` = {id: número} com as novas primeiro e as antigas depois na ordem de antes. No fim, `Tec.viewTop(id)`.
- Teste antes no navegador (skill `testar`, `Tec.qbook(f)` numa pasta de teste). Para tirar: ⋯ do caderno → Remover PDF adicionado.

## 5. Ler notas (para responder perguntas dele)
```js
const n = await Store.getNote(id); return n.pages.map((p, i) => `--- página ${i + 1}\n` + Cards.pageText(p)).join('\n');
```
`Cards.pageText` usa a leitura corrigida pela IA quando existe. Ache a nota por título: `Object.entries(Store.heads).filter(([, h]) => /termo/i.test(h.title))`. Escrita ainda não lida (sem `page.ocr`) não aparece: avise.

## 5b. Reforço de um assunto que ele esqueceu (01/01/2027, camadas do OSI; "funcionou bem")
Quando ele disser que não lembra de um tema. A leitura vem ANTES dos cartões: a 1ª tentativa foi só cartão e releitura do caderno, e ele respondeu que não lembrava quase nada. Ele pediu para mudar só o dia de hoje, nunca o plano. **Cartões do assunto não entram no mesmo dia** (ele, 01/01/2027: "eu acabei de ver tudo isso… se eu rever os cartões eu vou acertar, mas é bom deixar eles espalhados no futuro"): voltam em 1, 2 e 3 dias, e hoje ele faz os cartões normais. No dia, quem testa são as perguntas ao lado de cada trecho.
1. **Ver o dia:** o que já foi feito e quanto sobra de revisão (`RevDay.today()`, `StudyPlan.dayItems(Date.now())`); cartões do assunto; se ele está com algo aberto.
2. **Achar o trecho na aula** (PDF em `~/PDFs de aula do Traço`, no notebook): `trechos.py aula.pdf achar 'termo|termo'`, ler as páginas e escolher só a teoria. Começar pelo que conta uma história ou mostra o todo, depois as partes, e fechar com a comparação ou o resumo. Pular as questões do meio.
3. **Cortar:** `trechos.py aula.pdf linhas 22 23` (alturas) e `trechos.py aula.pdf ver previa.png 22:.485-.925,23:.08-.71 …`; olhar a prévia antes (figura cortada, sobra em branco).
4. **Montar:** copiar `reforco.js` para uma pasta temporária e preencher `C`: uns 7 trechos de 2 a 5 min, cada um com o essencial em 2 frases e 1 ou 2 perguntas; uns 10 cartões novos sobre a confusão que ele contou. Tudo conferido na aula, nada de memória. Guardar antes a cópia dos cartões em `~/traco-ponte/planos-antes/`.
5. **Rodar** com `ver: true`, conferir, depois `false`. Ele deixa a Releitura aberta no tablet; tirar um print para ver.
6. **Dizer a ele** em poucas linhas: por onde começar, o que saiu do dia para caber (foram os erros) e que some amanhã. Uma tabela curta do assunto ajuda.
7. **Depois de uns dias:** ver quais cartões do assunto ele errou e oferecer as questões do assunto no caderno.
O texto da aula fica só no tablet: o repositório é público. Tela: `Reread.extras` (v2.106.0).

## 6. No fim
`adb forward --remove tcp:9222`. Se alterou algo além de cartões/orientação, diga exatamente o quê.
