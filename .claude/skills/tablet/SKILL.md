---
name: tablet
description: Flashcards, orientação de revisão e ferramentas de IA do Traço feitos DIRETO no tablet (adb + depurador do WebView do Traço Nativo), sem API, sem Drive e sem copiar e colar. Use na sessão que roda no notebook do usuário (com adb) quando ele pedir flashcards, orientação, resumo, leitura das notas ou "faça pelo tablet".
---

# IA pelo tablet (sessão do notebook)

Esta skill só funciona numa sessão que roda NO notebook do usuário (Remote Control, pasta `~/traco-ponte/Traco`), porque precisa do `adb`. Numa sessão da nuvem, diga isso ao usuário e use os jeitos antigos (`/flashcards`, `/ia`, `/revisao`).

O que muda em relação aos jeitos antigos: o material sai do app pelo depurador (não do Drive), você gera o JSON, grava pelo próprio app (`AITools.route`, o mesmo do "Colar") e confere no tablet. Gasta o plano do Claude, não crédito da API.

## 0. Antes de tudo
- Regras de sempre (CLAUDE.md): notas do usuário são reais. Aqui você SÓ LÊ notas e só GRAVA cartões/orientação pelo `AITools.route`. Nada de editar, mover ou apagar notas. Nada de IP/porta no repositório.
- O usuário liga a "Depuração por Wi-Fi" no tablet e diz o endereço de conexão (IP:porta), ou usa o cabo. Se a porta mudou, peça de novo.
- O Traço Nativo (`io.github.vinift.traco.nativo`) precisa estar ABERTO no tablet (tela ligada).

## 1. Conectar
```bash
adb connect <ip>:<porta>      # Wi-Fi; com cabo e Wi-Fi juntos use ANDROID_SERIAL
adb devices -l
pid=$(adb shell pidof io.github.vinift.traco.nativo)
adb forward tcp:9222 localabstract:webview_devtools_remote_$pid
curl -s localhost:9222/json     # pegue o webSocketDebuggerUrl da página vinift.github.io/Traco
```
O cliente CDP em Python puro já existe em `~/traco-ponte/bench.py` (`bench3.connect()` devolve `c`, `c.ev(js)` avalia; leia o `LEIA-ME.txt` da pasta). Avaliação assíncrona: rode sem `await` e guarde o resultado numa variável global; consulte a cada 300 ms:
```js
window.__res = undefined; (async () => { try { window.__res = { ok: await (/* trabalho */) }; } catch (e) { window.__res = { err: String(e && e.stack || e) }; } })(); 'ok'
```
Depois `JSON.stringify(window.__res)` até vir algo. Textos grandes: busque em pedaços (`window.__res.ok.slice(i, i + 50000)`).

## 2. Flashcards
1. Material (o mesmo que o app manda ao chat, já com as instruções e os códigos `k`):
```js
await Cards.load(); const say = () => {}, reqs = [];
const q = await Cards.qItems(say); reqs.push(...q.reqs);                         // questões erradas/dúvida (omita se o usuário não quiser)
const ids = Object.keys(Store.heads).filter((id) => !Store.heads[id].tec && !Store.heads[id].hasPdf /* && subjectOfNote(id).name === 'Matéria' */);
const n = await Cards.notesItems(ids, say); reqs.push(...n.reqs);                // notas escritas (aulas em PDF ficam fora, pedido dele)
const D = Cards.D, S = (D.sent = D.sent || {}); for (const r of reqs) for (const x of r.items) if (x.full != null) S[x.key] = [x.full, x.sig]; await Cards.save(); // marca como enviado (igual ao chatExport)
return Cards.chatParts(reqs);                                                    // lista de textos (cada um ≤ 60 mil letras)
```
   Se `reqs` vier vazio: nada novo (tudo já virou cartão) ou a escrita ainda não foi lida pelo OCR — diga isso.
2. Gere os cartões seguindo `.claude/skills/flashcards/SKILL.md` (formato `{"traco_cards":1,"cards":[{k,f,b}]}`, regras de qualidade, conferir os `k` contra o material).
3. Grave e confira:
```js
const antes = Cards.D.list.length; const msg = await AITools.route(TEXTO_JSON); return { msg, novos: Cards.D.list.length - antes };
```
   Conte também por matéria: `Cards.D.list.slice(-novos).reduce((m, c) => (m[c.sb || '~'] = (m[c.sb || '~'] || 0) + 1, m), {})`. Relate ao usuário quantos entraram e quantos foram ignorados (repetidos/sem origem).

## 3. Orientação de revisão
`return await Coach.build(() => {})` dá o texto do estudo (o mesmo do traco-revisao.txt). Responda seguindo `.claude/skills/revisao/SKILL.md` (JSON `traco_rev`) e grave com `AITools.route(json)`; confira com `(await DB.get('meta', 'coach')).at`.

## 4. Ferramentas da aba IA (ocr, resumo, simulado, sumario, plano, semana, edital)
`return await AITools.build(tipo, sel, () => {})` monta o pedido (veja em `js/aitools.js` o `sel` de cada tipo: `sel.notes` = ids das notas). Responda seguindo `.claude/skills/ia/SKILL.md` (`{"traco_ia": tipo, …}`) e grave com `AITools.route(json)`.

## 5. Ler notas (para responder perguntas dele)
```js
const n = await Store.getNote(id); return n.pages.map((p, i) => `--- página ${i + 1}\n` + Cards.pageText(p)).join('\n');
```
`Cards.pageText` usa a leitura corrigida pela IA quando existe. Ache a nota por título: `Object.entries(Store.heads).filter(([, h]) => /termo/i.test(h.title))`. Escrita ainda não lida (sem `page.ocr`) não aparece: avise.

## 6. No fim
`adb forward --remove tcp:9222`. Se alterou algo além de cartões/orientação, diga exatamente o quê.
