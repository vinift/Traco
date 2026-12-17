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
  await t.tap(1150, 30);                           // toque de dedo
  await t.drag(400, 650, 400, 150);                // arrasto de dedo (opções: steps, hold, beforeUp, after)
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
