---
name: testar
description: Kit para testar o app Traço no navegador (Playwright + Chromium do ambiente) com caneta, dedo, pinça e prints. Use ao conferir uma mudança no Traço antes de publicar, em vez de escrever o script de teste do zero.
---

# Testar o Traço no navegador

O kit (`kit.js`, nesta pasta) abre o app servido da raiz do repositório e simula caneta e dedo pelo CDP. Não é suíte de testes (o usuário não quer testes no repositório): os scripts de cada teste ficam no **scratchpad** e se perdem, só o kit fica.

## Como usar

1. Escreva o script no scratchpad (cwd no scratchpad: prints na raiz do repositório já foram parar num commit).
2. Use o kit pelo caminho absoluto:

```js
const K = require('/home/user/Traco/.claude/skills/testar/kit.js');
(async () => {
  const t = await K.open();                       // { tablet: true } = densidade 2,5; { cpu: 4 } = lento como o Pad 7
  await t.note('teste', { pages: 2 });             // nota nova, já aberta no editor
  await t.tool('pen');
  await t.pen([[500, 400], [600, 430]]);           // traço (2 pontos viram 12); espera 600 ms (palma) no fim
  // t.pen(pontos, { hold: 850, then: [[x, y]] }) = segura parada no fim (vira forma) e segue arrastando
  await t.tap(1150, 30);                           // toque de dedo
  await t.drag(400, 650, 400, 150);                // arrasto de dedo (opções: pre = segura ANTES de arrastar, steps, hold = segura no fim, beforeUp, after)
  await t.pinch(640, 400, 200, 400);               // pinça
  console.log(await t.ev(() => Editor.note.pages.length), t.errs);
  await t.shot(process.cwd() + '/a.png');
  await t.close();
})();
```

- O servidor (`python3 -m http.server 8765`) sobe sozinho se não estiver no ar.
- `t.ev(fn, arg)` = `page.evaluate`; `t.p`/`t.c` = página e sessão CDP para o que o kit não cobre.
- Sempre imprima `t.errs` (erros de página e do console) no fim.

## Cuidados (ver também docs/testes.md)

- Não comece toques na barra de baixo (`#hbar`, y > ~740 em 800) nem na lateral (x < ~130).
- Depois da caneta, > 500 ms antes do dedo (o kit já espera 600 ms).
- `Store.saveSettings` grava 300 ms depois: espere antes de recarregar.
- Os erros de rede para google.com/inputtools no fim do teste são a leitura da escrita (OCR) sem internet: ignore.
- Ao mudar `Editor.cam.z`, recentralize `cam.x`.
- Comparar com a versão publicada: `git worktree add <scratchpad>/old origin/main` e `K.open({ port: 8766, root: '<scratchpad>/old' })`; remova o worktree depois.
- Segurar e arrastar (plano, listas): `t.drag(x0, y0, x1, y1, { pre: 350 })`; `hold` segura só no fim e não levanta nada.
- Meça a tela com `getBoundingClientRect` dentro de `t.ev` (já vem na escala da interface) e teste em 70% e 120% (`Store.settings.uiScale`, `--ui`) nas telas iniciais, no claro e no escuro, em 1164×777 (o Pad 7).
- Dois toques seguidos no mesmo lugar viram toque duplo: espere ~420 ms. `UI.setTool('pen')` com a caneta já ativa abre o painel dela.
- Telas de estudo precisam de dados: crie pastas com `subject: true`, `StudyPlan.ensure()` com itens nos dias, `StudyTimer.log.sessions` (`{id, s, e, f, m: 1}`) e `log.qa` antes de abrir.
- Rode os scripts em paralelo, cada um numa porta (`K.open({ port })`), com menos de 1 minuto cada.
