# App nativo "Traço Nativo" e desenho nativo da nota

(Movido do CLAUDE.md em 17/12/2026, v2.24.0. Leia quando a tarefa mexer nesta parte; ao mudar regra/arquitetura daqui, atualize ESTE arquivo.)

## 3c. App nativo "Traço Nativo" (v1.0.0+; caminho "híbrido", porta aberta para reescrever tudo em nativo depois)

- **Onde está:** pasta `android/`, projeto Kotlin sem wrapper do Gradle. O CI usa Gradle 8.11.1, AGP 8.7.3, Kotlin 2.0.21, compileSdk/targetSdk 35 e minSdk 29.
- **Pacote e nome:** pacote `io.github.vinift.traco.nativo`, app "Traço Nativo". Fica instalado ao lado do TWA. Combinado com o usuário: quando estiver bom, ele substitui o TWA (desinstala o antigo e, se quiser, renomeia o app para "Traço").
- **Build:** no ambiente de nuvem **"Traco"** (libera `dl.google.com`) DÁ para compilar: o setup script dele instala Android SDK 35 (`/opt/android-sdk`), Gradle 8.11.1 (`/opt/gradle-8.11.1`), o `kotlin-language-server` (plugin KotlinSense) e o espelho do Maven Central do Google (`~/.gradle/init.d/mirror.gradle` — o `repo.maven.apache.org` responde 429 por excesso de pedidos). Compilar antes de publicar: `cd android && ANDROID_HOME=/opt/android-sdk /opt/gradle-8.11.1/bin/gradle --no-daemon assembleDebug` (~2 min na 1ª vez; só checar o Kotlin: `:app:compileDebugKotlin`). O `local.properties` e `app/build/` estão no `.gitignore`. **Verificador de Kotlin (KotlinSense, 17/12):** o `kotlin-language-server` 1.3.13 acha o erro real, mas junto vêm ~200 falsos ("Cannot access built-in declaration 'kotlin.Int'": não carrega a biblioteca padrão do Kotlin 2.0 do projeto). Para checar Kotlin, confie no `:app:compileDebugKotlin` (~21 s com cache). Em outros ambientes da nuvem (sem `dl.google.com`) não dá; no notebook da ponte dá (seção 2c-bis, v2.20).
  - `.github/workflows/nativo.yml` compila a cada push na `main` que toca em `android/**`, e também por `workflow_dispatch`.
  - Assina o APK e publica a Release `nativo-1.0.<run>` com o asset `traco-nativo.apk`. Link fixo: `releases/latest/download/traco-nativo.apk`.
  - `versionCode` = `run_number`.
  - Veja os erros de compilação pelas ferramentas `mcp__github__actions_*` (logs dos jobs).
- **Chave de assinatura:**
  - Segredo único do repositório: `TRACO_KEY_PASS`, criado pelo usuário. **Nunca peça a senha.**
  - Na 1ª execução o workflow gera o keystore e commita `android/keystore.enc` (AES-256 com pbkdf2, a partir dessa senha) direto na `main`. Por isso, faça `git fetch` + merge antes de publicar.
  - O SHA-1 aparece no resumo do job. Ele é necessário para o cliente OAuth Android.
- **Arquitetura:**
  - `MainActivity` = WebView carregando `https://vinift.github.io/Traco/`, com `InkView` por cima.
  - Tela cheia imersiva fixa.
  - Voltar → `web.goBack()`.
  - Seletor de arquivos.
  - Links de fora → navegador.
  - `requestUnbufferedDispatch` na caneta.
  - v1.46: `PageView` (desenho nativo da nota) atrás do WebView — ver seção 3d.
- **Ponte `window.TracoNative`** (`Bridge.kt`) ↔ `js/native.js` (`Native`, carregado logo depois do util.js; `Native.on` falso fora do app, e aí nada muda):
  - Respostas pedem `Native.ask(fn)` e voltam por `Native._cb(id, json)`. Avisos chegam por `Native._ev('timer'|'inbox', dado)`, que espera o app abrir.
- **Tinta nativa** (`ink/InkView.kt` + `ink/StrokeFilter.kt`):
  - Usa `CanvasFrontBufferedRenderer` (androidx.graphics-core) num `SurfaceView` transparente `setZOrderOnTop`, que não recebe toques.
  - A `MainActivity.dispatchTouchEvent` passa a caneta para `ink.onPen` antes do WebView. Os pontos ficam guardados desde o DOWN.
  - `Editor.startDraw` chama `Native.inkGo(ed, a)` só para caneta + `a.inc` (esferográfica/natural, sólida, sem alfa), sem degradê, régua ou reta. Ela manda cor, `w = a.width·z` (px CSS), pen, sens, stab, dpr e clip (página na tela) e devolve o id em `a.nat`. Com `a.nat`, o `drawLiveStroke` não desenha.
  - `endDraw` → `_natPend`. Em `draw()`, quando os blocos já mostram o traço (mesma regra do `_inkHide`), chama `Native.inkClear(ids)`.
  - `tryRecognize` (virou forma), `cancelAction`, `startGesture` e `close` ('all') limpam na hora.
  - Do lado nativo: front buffer durante o traço; no UP vai para `commit()` (camada "multi", redesenhada a partir da lista `done`); `inkClear` tira da lista e chama `renderMultiBufferedLayer`. Traço que não vai ser gravado (rabisco que apagou): `Native.inkDrop` antes, senão o começo dele pode ficar na camada guardada (v2.76.3).
  - **`StrokeFilter` é a MESMA conta do `addDrawPoint` + `mapPressure` + `penRadius`.** Se mudar a estabilização na web, mude lá também.
  - Configuração `S.nativeInk` (padrão ligada); no app nativo o `lowLatency` (cInk) é ignorado.
- **Bluetooth** (v2.99.0): `BtLink.kt`, servidor RFCOMM que só existe entre `btStart` e `btStop`; do lado web, `js/bt.js`.
- **Drive:**
  - `DriveAuth.kt` usa `Identity.getAuthorizationClient`, escopo `drive.file`, sem refresh token.
  - `Drive.native()`, `connect()` e `getToken()` renovam em silêncio (`Native.driveToken(false)`) e marcam `cfg.nativeAuth`.
  - Precisa de um cliente OAuth **Android** no MESMO projeto do Google Cloud do Client ID web, com o pacote + SHA-1. Mesmo projeto = enxerga os arquivos do backup.
- **Backup completo (v1.90.5):** além de notas/anexos/biblioteca/estudo, vão configuracoes.json (`Drive.configPack`: settings sem tokens, clips, views, trash) e rascunhos-erros.json (`inkPack`). Restauração: `configApply`/`inkApply`, lista de notas/pastas = biblioteca.json mais ANTIGA com heads; fora dela → Lixeira (v1.90.4). Meta nova de dados do usuário? Inclua no `configPack`.
- **Chamada da ponte é síncrona** (a tela espera): o que demora vai para outra thread e responde por `Native._cb` (ex.: `bakWriteA`, v2.40.5).
- **Cópia no tablet (v1.90):** `LocalBak.kt` (Documentos/Traço/Backup via MediaStore; seletor de pasta depois de reinstalar; `__native/bak/<nome>`) ↔ `js/localbak.js` (`LocalBak`, carregado logo depois do drive.js). Mesmos arquivos do Drive. Painel "Armazenamento" usa `diskStat`.
- **Arquivos:**
  - `navigator.share/canShare` e `downloadBlob` são trocados pelo `Native.polyfill`: base64 em pedaços de 768 KB → `fileBegin/fileChunk` → `shareFiles` (FileProvider `cache/out`) ou `saveFile` (MediaStore Downloads/Traço).
  - `navigator.wakeLock` → `keepScreen`.
- **Cronômetro:** `sysOn/askNotify/sysShow/sysClose` usam `Native.notify` (canais "timer" e "alarm"; botões → intent `timerAction` → `StudyTimer.onSysAction`). `armEnd` marca `Native.alarm` (AlarmManager exato, `USE_EXACT_ALARM`) → `AlarmReceiver` mostra a tag `traco-timer-end`.
- **PDF recebido:** `Inbox.kt` (filtros VIEW/SEND `application/pdf`; SEND também `image/*` desde a v2.55.1, com HEIC → JPEG no `toJpeg`) copia para `filesDir/inbox`. A web pega em `__native/inbox/<id>` (o `sw.js` ignora `/__native/`; o WebView responde em `shouldInterceptRequest`, inclusive o do service worker) → `PdfOpen.open(file)`.
- **Limites conhecidos:** a Fullscreen API não é usada (`Focus` com `!Native.on`). Os dados do TWA NÃO passam sozinhos para o app nativo; a passagem é pelo Drive.
- **Próximos passos combinados (caminho 2):** depois da tinta, página/zoom nativos (desenho dos blocos fora do WebView) para memória e nitidez. Para o caminho 3, o código nativo foi separado por partes (`ink/`, Drive, Notify, Inbox) e o `StrokeFilter` já é o modelo do traço reaproveitável.

### Modelo das sugestões (v2.48)

- `app/src/main/cpp/lm.c` (conta), `simd.h` (NEON no tablet, WebAssembly nos testes), `jni.c`, `Android.mk`; `ink/Lm.kt` baixa, abre, fecha (4 min parado ou falta de memória) e responde. Ponte: `lmState(id, modelo)`, `lmGet(id, modelo, url, sha, tamanho, soWifi)`, `lmAsk(id, json)`, `lmDrop(id)`, `lmReset()`; `info().lm`.
- Modelo: Tucano-160m (`TucanoBR/Tucano-160m`, Apache-2.0), convertido por `cpp/converter.py` (só numpy) para o arquivo TLM2. Fica numa Release própria, `modelo-tucano160-1`, criada pelo workflow `.github/workflows/modelo.yml` (a sessão do Claude não pode criar Releases pela API) com `--latest=false`: a `latest` tem de continuar sendo a do APK (o app olha ela). O workflow baixa o modelo numa versão fixa e confere o SHA de `js/lm.js`; a conversão sai idêntica em processadores diferentes (conferido com e sem AVX-512). Trocou o arquivo? Nome novo em `LM.ID`/`URL`, `SHA` e `SIZE` (`js/lm.js`).
- Bits por parte (`BITS` no conversor): `v_proj` e o MLP pedem 6; tudo em 4 estragava a frase (diferença KL 0,26).
- Queda dentro da conta: marca `lm-rodando` no disco; na 2ª vez na mesma versão o modelo desliga (Configurações liga de novo).
- O modelo lê até 400 fichas (~1.600 letras): passar disso anda o começo e refaz tudo a cada palavra (`CTX`, `js/place.js`).
- **Medir de novo** (mudou peso, contexto ou modelo): compilar `lm.c` com `zig cc -target wasm32-freestanding -mcpu=generic+simd128+relaxed_simd` (pacote `ziglang` do pip), carregar no node e responder no lugar do `Native.ask('lmAsk')`; casos = palavras das notas dele com a leitura guardada (`page.ocr`), cortadas em 55%, no fim e com uma letra trocada. Receita (v2.61.2): `python3 -m ziglang cc … -O3 -ffast-math -nostdlib -Wl,--no-entry -Wl,--export=lm_open -Wl,--export=lm_score -Wl,--export=lm_next -Wl,--export-memory lm.c`; no node, `memory.grow` e o `.tlm` no fim da memória ANTES do `lm_open`; no Playwright, `exposeFunction` e `LM.on`/`LM.ask` trocados. A letra dele: `Spell.harvestPage` + `pick` + `spaces` nas páginas da nota baixada. Hugging Face está liberado no ambiente "Traco" (`huggingface.co`, `us.aws.cdn.hf.co`).

## 3d. Desenho nativo da nota (v1.46.0+, projeto em etapas — LEIA antes de mexer em tiles.js ou no Android)

**Por quê:** relatórios de 28/11/2026 ("tudo pisca menos a nota": botões, barras, Configurações, canetas). O Android tinha memória de sobra (gfx 171 MB, 1,45 GB livres, nenhum aviso de memória baixa, nenhuma tela perdida — diagnóstico da v1.45.10). Conclusão: é o limite INTERNO de memória de desenho do WebView (Chromium). Os blocos da nota (~100 canvas de 1 MB) e a interface dividem esse limite, e quando ele aperta o navegador descarta o raster da interface. Não existe API para aumentar esse limite no WebView. O usuário escolheu tirar o desenho da nota de dentro do navegador ("ir direto para o desenho nativo", sem perder qualidade).

**Etapa 1 (v1.46.0) — composição nativa dos blocos (FEITA e em uso no tablet; medida pela ponte da seção 2c na v1.46.2–v1.46.5, correções até a v1.53.1 — ver `HISTORICO.md`):**
- A página continua DESENHANDO os blocos e as miniaturas (mesmo `renderTile`/`previewStep`/`paintOnTile`, mesma qualidade), mas em canvas fora do DOM e com `willReadFrequently` (memória comum, não da GPU do navegador).
- `js/natpage.js` (`NatPage`, carregado logo depois do tiles.js; também no `FILES` do sw.js):
  - Canal: o Android cria um `WebMessageChannel` em cada `onPageFinished` (`MainActivity.pgChannel`) e manda a porta com `postWebMessage('traco-pg')`. A página guarda em `NatPage.port`.
  - Pixels: `send(cv)` lê `getImageData` e manda um ArrayBuffer `[id, w, h, 0]` (int32 little-endian) + RGBA. O id fica em `cv._nid`. `cv._nd` marca "mudou, mande de novo" (posto pelo `paintOnTile`/`paintOnPreview`).
  - Apagar vai PELO MESMO CANAL, depois dos pixels (fila `_fq`, enviada no `scene()`): tipo 1 = lista de ids; tipo 2 = todos com id < N (o `clear()`). Pela ponte, o apagar chegava antes dos pixels novos e o pedaço piscava — achado no teste.
  - Ponte (`Bridge.kt`, síncrona): `pgPlace(id, L, x, y)` (posição do bloco em px CSS dentro do nível L, a mesma conta do `placeTile` do DOM), `pgPrev(pid, id)`, `pgFrames(json)` (`[[pid, x, y, w, h, cor]]`, unidades da página), `pgScene(json)` (`{sl, st, sw, sh, d, desk, tx, ty, z, lv: [[L, escala s/L, ordem]]}`, enviado só se mudou), `pgClear()`, `pgStat()`.
- Ganchos em `tiles.js`, todos marcados "v1.46":
  - `freeCanvas` → `NatPage.free`; `resetTiles` limpa de uma vez (`_bulk`) e grava `this._natMode`.
  - `renderTile`/`previewStep` usam `NatPage.ctxOpt()`.
  - `placeTile` devolve `NatPage.place` no modo nativo.
  - `syncFrames` → `NatPage.frames`; `attachPreview` → `NatPage.preview`.
  - `drawDom`: troca de modo → `resetTiles`; `.world` escondida; classe `natpage` no `<html>`; `natScene(s, lvl)` monta a cena (nível atual, reserva `_fbLvl` e afastado `_ovLvl`, com a ordem do zIndex do DOM).
- CSS (fim do app.css): `html.natpage:has(#editor:not(.hidden))`, body, `#editor` e `#stage` ficam transparentes. O WebView tem fundo transparente quando `pageOk`.
- Android: `page/PageView.kt` fica ATRÁS do WebView (ordem no `FrameLayout`: page, web, ink).
  - Pixels chegam numa `HandlerThread` ("traco-pg"). São pré-multiplicados (só onde alfa < 255) e viram `Bitmap`.
  - Desenho: fundo `desk` → sombras por bloco de páginas encostadas (`shades`, v1.92.1; no DOM `.pgsh`) → molduras (papel + miniatura; a miniatura anterior `prevLast` fica até a nova chegar) → níveis por ordem, com `scale(s/L)` e `drawBitmap` em `x·d, y·d`.
  - Tudo sob `lock`; erros no desenho e nos pixels são engolidos (não derrubam o app).
  - `pageOk` exige os recursos do WebView `CREATE_WEB_MESSAGE_CHANNEL`, `POST_WEB_MESSAGE`, `WEB_MESSAGE_ARRAY_BUFFER` e `WEB_MESSAGE_PORT_SET_MESSAGE_CALLBACK`, e vai em `info().page`.
- Interruptor `S.nativePage` (padrão ligado; Configurações, junto da "Tinta nativa"). Desligado, `drawDom` volta ao DOM sozinho (troca de modo → `resetTiles`). Fecha/solta nota → `NatPage.clear()` (embrulho de `Editor.close/detach` no natpage.js).
- Relatório de bug: `estado.memoria.paginaNativa` = `{bitmaps, blocos, miniaturas, mb, cena, enviados}`.
- Teste (scratchpad `natpg.js`, ver seção 7): Android simulado por `addInitScript` (TracoNative com pg*, `MessageChannel` posto por `postMessage('traco-pg')`) que REMONTA a imagem com as mesmas contas da PageView. Comparado pixel a pixel com o modo DOM (interface escondida): zoom 1 e 2,3 idênticos (máx. 18 = sombra, que o simulado não desenha); 0,6 e 5,1 com ≤ 1 px do aparelho de diferença (arredondamento; o DOM já tem a mesma diferença entre blocos e a camada de cima). Desempenho (CPU 4×, 6 pinças): 24 quadros > 50 ms contra 109 no DOM; envio de bloco ~10 ms com CPU 4× (~2,5 ms real).
- **Medido no tablet (v1.46.2–v1.46.5, `bench5.py`):** desenho nativo com menos quadros travados que o DOM (6,5% × 10,7% na v1.46.2); o que pesa é a composição no Android ("Slow issue draw commands", p50 12–14 ms), não o JS (~113 fps). Bitmaps de HARDWARE + `quickReject` (v1.46.2), parado sem redesenho (v1.46.4), sombra sem desfoque (v1.46.5), fila de envio fora do gesto (v1.46.6), `linger` contra quadrados escuros ao tirar o zoom (v1.46.11) e canal criado uma vez por documento (v1.53.1).

**v2.19.0 — PDF nativo (FEITO):** (v2.22.6: a imagem do PDF na `PageView` vale só para o MESMO arquivo/página da folha — `same(img, f)`; a folha do grupo troca de página no `Tec.gSwitch`; APK sem `info().pdfIdx` não usa o PDF nativo em caderno com grupos) o PDF das páginas é desenhado pelo Android (`page/PdfLayer.kt`, PdfRenderer) numa camada entre o papel e a miniatura; os blocos da página deixam a área do PDF transparente (`drawPageContent` com `natPdf`, `Editor.natPdfOn()`); a nota só usa se todos os PDFs dela já estão no Android (`NatPdf.ready`), senão manda em segundo plano. Interruptor `S.nativePdf`.

**v2.61.1 — folha grande:** a camada afastada do `InkLayer` cobre a folha inteira só se couber em `OV_WHOLE` (40) blocos, senão 1,7× a tela, e só com a folha parada há `IDLE_MS`; as figurinhas (`NatInk.sprites`) são refeitas só perto da tela, e imagem tem 3 escalas fixas (`sprScale`).
**v2.86.0 — conferência das figurinhas:** `pgSprs()` devolve `último número aplicado|ids que o Android tem`; `NatInk.verify` reenvia as que faltam. Só com `info.sprs` (APK novo).
**v2.70.0 — tabela como desenho:** a tabela não é mais figurinha: `NatInk.table` manda as peças de `Tables.drawing` como formas (só o fundo de tabela em degradê continua figurinha). Um item pode ocupar vários registros no Android (`NatInk._n`).

**v2.20.0 — Escrita nativa (FEITA, etapa 5):** `page/InkLayer.kt` desenha as páginas sem PDF (traços, marca-texto, formas, modelo, linha entre páginas) com a geometria portada de geom.js/render.js; texto, imagem, tabela, degradê e plugins vão como "figurinhas" (a página desenha só o item na escala do nível e manda os pixels; o Android cola na ordem dos itens). `NatInk` no natpage.js + ganchos no tiles.js; interruptor `S.nativeStrokes`. **Mudou a geometria do traço ou do modelo na web (geom.js `penRadii`/`splinePts`/`buildRadiiPath`/`buildPolyPath`, render.js `drawTemplate`, editor.js `drawPageSep`)? Mude também no InkLayer.kt**, senão o traço muda ao virar bloco nativo. Detalhes e números no HISTORICO (v2.20.0).

**Próximas etapas (combinado: ir aos poucos, sempre com o interruptor). Na v1.46.5 o plano foi revisto pelos números: a etapa 4 não ataca o gargalo (composição); a etapa 3 começou na v1.46.6. Nenhuma outra foi feita depois.**
2. Com a etapa 1 confirmada, aumentar `tileCap`/`previewCap` no modo nativo, porque os bitmaps não contam mais no limite do navegador. Mais nitidez ao tirar o zoom (o pedido original era "não perder qualidade").
3. Diminuir o custo do envio: mandar só blocos visíveis primeiro, trabalho em ocioso, talvez `OffscreenCanvas` num Worker.
4. Gestos/câmera no nativo (pinça e rolagem sem esperar o JS), avisando a página da câmera.
5. Desenho dos itens no nativo (portar `drawElement`: traço/`penRadii`/spline, marca-texto, formas, texto, imagem, PDF, modelos). Só então os blocos deixam de passar pela página. O `StrokeFilter` da tinta já é a base do traço.

**v2.33.0 — Pedidos ao Claude:** `clipSet(texto)` (devolve "" ou o erro), `clipGet(id)` → `{text}` (só com o app na frente; a web chama no toque em "Colar resposta") e `openClaude(texto)` (ACTION_SEND para `com.anthropic.claude`; se falhar, abre o app; sem o app, o site). `info().clip` = tem as três. No APK antigo a aba IA usa a área de transferência da web e `openExternal`.
