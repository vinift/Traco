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

## Testar com o histórico de estudo dele (Hoje, Relatório, revisão, cronômetro)

- Dá para baixar do Drive (só leitura, nunca commitar): `estudo.json` (sessões, plano, respostas: `StudyTimer.log`) e `biblioteca.json` (pastas e cabeçalhos). O `configuracoes.json`, onde ficam os flashcards, passa de 10 MB e o conector não baixa: crie cartões de teste (`Cards.D.list`).
- No kit: abra, **espere ~900 ms** (o app ainda carrega os cartões e sobrescreve os seus), ponha `Store.folders`, `StudyTimer.log`, zere o dia de hoje (`sessions`, `qa`, `rv`, `rr`) e faça `StudyReport._srt = null` quando mexer em `sessions` à mão.
- Fazer o tempo passar: `StudyTimer.boundary(agora)` e empurrar uma sessão pronta em `log.sessions` (cartões levam `v: 1, c: 1`). `log.rvFrom` tem de ser antigo, senão a revisão conta toda como cartões.
- O Relatório e a tela de revisão têm cópias vizinhas no DOM: use `Report.E.ritmo`, não `querySelector`.
- Sugestões sem o tablet: `docs/nativo.md`, "Medir de novo". Sem as notas dele, servem frases públicas de prova (conjuntos `eduagarcia/oab_exams` e `eduagarcia/enem_challenge`, no Hugging Face).

## Testar com cópias das notas dele (layout, folhas, formas, tabela)

- No Drive (só leitura, nunca commitar): `title contains '.traco' and mimeType = 'application/gzip'`; até 10 MB o conector baixa. `gzip -dc` → JSON da nota inteira; no kit: `Store.putNote(JSON.parse(...))` e `App.openNote(id)`. As imagens não vêm: aparecem cinza (para medir peso, ponha uma de mentira com `DB.put('blobs', blob, id)`).
- **Mexeu em folha ou em `Reflow`:** confira em 5 ou 6 notas: mesmos itens antes e depois, `dy` múltiplo da grade, nada passando da folha, e a volta (`Reflow.note(id, 0, 0, { undo: true })`) idêntica.
- **Mexeu no reconhecimento de formas:** `geom.js` roda no node (`vm`, com `clamp`, `Path2D` e `document` de mentira). Compare a versão antiga (`git show`) com a nova nos traços longos das notas: `polyErr(resampleInk(P, z, 90), pathSamples(forma))`; v2.60.0: mediana 1,0 px, 90% 1,6, máximo 4,0 com z = 3.

## Android simulado no navegador (custo da escrita nativa, sem tablet)

- Antes de abrir a nota: `devicePixelRatio` = 2.75, `window.TracoNative` = `Proxy` que responde a tudo (`pgInkReady: () => true`, `pgStat: () => '{}'`), `Native.info = { pgInk: 1, page2: 1 }` e `NatPage.port = { postMessage(b) {…} }` contando as mensagens (tipo no byte 12: 10 página inteira, 11 acréscimo, 20 figurinha). Confira `Editor.natInkOn()`.
- Meça com `cpu: 4`, pinças e arrastos do kit, tempos entre quadros e `longtask`. O `InkLayer.kt` em si não roda aqui: só compila (`cd android && /opt/gradle-8.11.1/bin/gradle -q compileReleaseKotlin`) e o resto é conta.
- No kit, `t.pen(P, { hold: 850, then: [[x, y]…] })` segura a caneta (vira forma) e continua arrastando.

## Medir as sugestões com a letra dele (receita da v2.62.0)

- **Casos:** cópias das notas (acima; Português, Informática e Raciocínio Lógico passam de 10 MB e não baixam). Páginas de teste separadas das que formam o vocabulário (`Spell.setLM`), senão o acerto sai inflado. As leituras de `page.ocr` juntam colunas de tabela: o gabarito das tabelas foi transcrito olhando `renderPageCanvas`.
- **Rápido (só ordem das palavras):** no navegador, `LM.ask` trocado por um que guarda `{c, s}` do `rankCands` e devolve null; depois só o modelo, no node (wasm, `docs/nativo.md`), com cada formato de contexto. ~0,2 s por caso, 4 processos; compare em pares (melhoram × pioram), porque diferença de 1 ponto é ruído.
- **Ponta a ponta:** tire da página os traços à direita e abaixo da palavra e parte dos dela, ponha `Spell._lastId` no último e chame `Spell.complete(pid, id)`; o resultado está em `Spell.sbar.C` e o texto que o modelo leu em `Spell.sbar.ctx`. Leitor de verdade: `page.route` em `inputtools.google.com`, repassado por `curl` com as respostas guardadas em disco. Versão antiga num `git worktree`, noutra porta.
- **Cuidados:** deixe só as páginas usadas na nota (30 MB de JSON demoram a abrir); `Spell.checkWords` com todos os traços da página compara as marcas do corretor.

## Medir travamentos e cantos (receitas de 27/12/2026)

- **Nota do tamanho da dele:** 37 páginas × ~1.650 traços de 14 a 30 pontos, com passos de ~1 unidade. Números ao acaso em 40 pontos soltos por traço deixam a conta 10× mais pesada que a real.
- **O que trava:** `cpu: 4`, `PerformanceObserver` de `longtask` e tempos entre quadros; para saber quem é, `Profiler.start/stop` pelo CDP (`t.c`), somando o tempo por função na pilha. Medir em separado: 1º traço, 2º traço, fechar, abrir. O limite de CPU **não** vale para o worker: compare os engasgos, não o tempo total.
- **Antes × depois:** `git worktree` da `main` noutra porta (`K.open({ port, root })`), os dois ao mesmo tempo.
- **Backup sem Android nem Drive:** `Native.on = true`, `TracoNative` com `fileBegin`/`fileChunk`, `Native.ask` respondendo `diskStat`, `bakListA` e `bakWriteA`; no `Drive`, troque `upsert`, `mine`, `ensureDataFolder` e `ensureNoteDir` e chame `_sync(true)`. Confira o conteúdo dos arquivos contra o caminho antigo (`noteFileBlob`, `Drive.configPack`).
- **Desenho no worker × tela:** `Pack.img(id, i, { scale })` contra `renderPageCanvas`, pixel a pixel, com página de cada tipo (canetas, formas, texto, imagem, tabela, PDF, folha de caderno).
- **Service worker em `localhost`:** o app não registra; registre `sw.js` à mão antes de testar sem internet (`navigator.serviceWorker.ready` espera para sempre).
- **Cantos:** para cada elemento pintado, ache o pai arredondado e compare o raio com raio do pai − folga, só onde o canto de dentro cai na curva do de fora. Acenda os botões sem fundo por CSS para medi-los também.
