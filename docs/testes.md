# Testes no navegador (detalhes)

(Movido do CLAUDE.md em 17/12/2026, v2.24.0. Leia quando a tarefa mexer nesta parte; ao mudar regra/arquitetura daqui, atualize ESTE arquivo.)

## 7. Testes (scripts Playwright avulsos — nada disso vai para o repositório)

- **Rode tudo com o cwd no scratchpad** (prints salvos na raiz do repo já foram parar num commit). Chromium + Playwright já vêm instalados no ambiente (`require('playwright')`).
- Servidor: `python3 -m http.server 8765` na raiz do repo, **em segundo plano com timeout longo** (ele morre entre comandos ou por tempo limite; reinicie quando precisar). Para comparar com a versão publicada: `git worktree add <scratchpad>/old HEAD` e sirva na porta 8766 (remova o worktree depois).
- Abra com `?x=` + timestamp para evitar cache; crie notas via `newNote`/`newPage`/`Store.putNote` e abra com `App.openNote(id)`; chame `Editor.*`, `UI.*`, `StudyTimer.*`.
- **Toque:** contexto com `hasTouch: true` e CDP `Input.dispatchTouchEvent` com `radiusX/radiusY` (sem raio o gesto não anda). Não comece o toque em cima da barra de baixo (`#hbar`, ~y > 740 numa tela de 800) nem da barra lateral (x < ~130).
- **Caneta:** CDP `Input.dispatchMouseEvent` com `pointerType: 'pen'`, `buttons: 1`, `force`. Depois da caneta, espere > 500 ms antes de tocar com o dedo (proteção de palma).
- **Tablet simulado:** `deviceScaleFactor: 2.5`, viewport 1280×800, e `Emulation.setCPUThrottlingRate { rate: 4 }` para aproximar a lentidão do Pad 7.
- **Relógio:** `page.clock.install()` só **depois** do app carregar (antes disso o IndexedDB não abre); timers criados antes não seguem o relógio falso.
- **Configurações:** `Store.saveSettings` grava 300 ms depois — espere antes de recarregar.
- **Notificações:** o Chromium sem tela recusa notificações mesmo com permissão; simule `Notification.permission` e `ServiceWorkerRegistration.prototype.showNotification/getNotifications` via `addInitScript`.
- Medidas úteis já usadas: ponto do mundo sob os dedos durante a pinça (`Editor.toWorld`), memória de desenho (soma de `tile.cv.width*height*4` + miniaturas), nitidez de faixas da tela (variância de bordas com PIL), comparação de pixels entre pintura incremental e redesenho completo.
- Arquivos `.notewise` de exemplo **não** estão no repositório — peça ao usuário se precisar.
- Ao mudar `Editor.cam.z` num teste, recentralize `cam.x` (senão o ponto pode cair fora da folha e a caneta não escreve). `openSettings()` só termina ao fechar a janela: chame sem `await`.
