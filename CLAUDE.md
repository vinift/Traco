# Traço Notas — contexto para o Claude Code

App de notas manuscritas estilo Notewise para o **Xiaomi Pad 7** (Focus Pen + dedo, densidade ~2,5, Android). **PWA** em JS puro (sem build) publicado no **GitHub Pages** a partir deste repositório (`vinift/Traco`, branch `main`), usado no tablet pelo app **"Traço Nativo"** (pasta `android/`, WebView + desenho nativo; APK pelo CI). O TWA antigo (PWABuilder) está sendo substituído. Backup e sincronização no **Google Drive** do usuário.

Este arquivo é o caderno de bordo: só o essencial. O detalhe de cada parte fica em `docs/` (índice na seção 4): **abra o arquivo da parte em que vai mexer, e só ele**. Ao terminar cada rodada: linha curta no fim do `HISTORICO.md` e, se mudou regra/arquitetura, atualize aqui ou no `docs/` daquela parte.

---

## 1. Começando numa sessão nova

1. `git fetch origin main && git log --oneline -5 origin/main`: veja a versão atual (também em `js/app.js` → `version`). Trabalhe a partir da `main` mais recente.
2. Se o ambiente exigir um branch de trabalho da sessão (`claude/...`), commite nele e, quando o usuário autorizar (só documentação não precisa), publique na `main` (`git push origin HEAD:main`). Se a `main` andou na frente: `git fetch` + merge antes de publicar (nunca force-push). Não crie pull requests.
3. Se o GitHub recusar o push: a conta da sessão precisa do GitHub conectado com acesso a `vinift/Traco` (claude.ai → Configurações → Conectores / app do Claude no GitHub).
4. `HISTORICO.md` (uma linha por versão): **NUNCA leia inteiro** (~390 KB). `grep -n` pela versão ou função antes de mexer numa parte. Várias decisões foram ida-e-volta (zoom, memória, palma, rolagem, caderno do TEC) e não se desfazem sem perguntar.
5. **Pendências** (só trabalho realmente aberto; ver regra "testes" na seção 2):
   - **Sentry** (projeto "traco", org `traco-xo`; `ErrSend` no util.js): leia os erros com o conector Sentry (`search_issues`) quando o usuário falar de e-mail de erro. TRACO-2/TRACO-3 (ruído: app fechado nos recentes, internet caída) filtrados na v2.26.2 e resolvidos. TRACO-4 (cópia local: nomes ~2…~5 ocupados) corrigido na v2.28.2 e resolvido. Desde 18/12 a tarefa agendada "Erros do Traço no Sentry" (todo dia ~21h50, nuvem) investiga issues novas, corrige num branch `claude/sentry-AAAA-MM-DD` sem publicar e avisa no celular; ela precisa do conector Sentry e do repositório `vinift/Traco` nas fontes da própria tarefa (claude.ai/code → rotinas); sem o repositório o push é recusado (aconteceu em 18/12 com a TRACO-4: a correção ficou só no comentário do Sentry).
   - **Visual novo (22/12/2026): completo na v2.37.0**, menos a tela Pastas: ele não gostou dela no uso (23/12) e pediu para refazer por protótipo; ele também descartou a linha com PF, Direito e Outros em cima ("no uso não ficou legal"; quer pastas de verdade). Quadro de protótipos zerado em 23/12, com A (pastas com as folhas à mostra), B (pastas abertas na mesa) e C (explorador de arquivos), esperando a escolha. Não mexer na tela no app antes disso. Entrou por partes: Hoje v2.29 (`today.js`), Pastas v2.30 (`shelf.js`), Relatório v2.31 (`report.js`), IA e flashcards v2.33 (`aihub.js`), cronômetro, telas da nota e Configurações v2.34 (`timer.js`, `pane.js`, `conf.js`), cadernos v2.35 (`tecui.js`), atalhos rápidos v2.36 (`quick.js`), Plano de estudos, Revisão, Calibrar a palma e janelas menores v2.37 (`planui.js`, `revui.js`). Tela nova ou mudança grande passa antes por protótipo, salvo se ele dispensar. Regras para todas: pouca caixa e pouca cor de fundo, ícone com nome nas ações, só ícones no topo, opções raras no ⋮, sem emoji, movimento curto (0,1–0,3 s) e nada animado ao abrir o app. As peças prontas estão no fim de `docs/arquitetura.md`.
   - **"Sem pasta" e Drive (v2.32.0, `js/tidy.js`):** a ferramenta está pronta; quem executa é ele, no app: 1º "Conferir repetidas" (Pastas → Sem pasta), 2º "Arrumar o Drive". v2.32.1: pasta que o Google recusa (403 `appNotAuthorizedToChild`) é pulada e listada para ele apagar à mão. Origem: 45 notas de duas importações antigas (14 e 15/11) com pastas que não existem mais, **que só existem no tablet**, e duas árvores no Drive (23/11 e 11/12) mais pastas vazias de 20/12. O conector do Drive não pode mover nem apagar nada ali, só o app.
   - **Desenho nativo da nota:** etapas seguintes (aumentar `tileCap`, envio só do visível, gestos no nativo) em `docs/nativo.md`. Nada combinado para agora.

## 2. Como trabalhar com o Vinicius

- **Responda sempre em português (pt-BR).** Ele é destro, estuda (informática, redes, concurso de Agente da PF) e usa o app todo dia no Pad 7.
- **Publicar:** registro só de documentação (CLAUDE.md, `docs/`, HISTORICO, skills) vai direto para a `main`, sem perguntar (23/12/2026). Mudança de fato no app: PERGUNTE antes de publicar na `main` (ele pode querer juntar mais coisas, e cada publicação gasta crédito). Salvar no branch da sessão sem publicar é ok. Não publique ajustes pequenos em versão nova enquanto houver mais no mesmo assunto: junte.
- **Vários pedidos seguidos:** faça todos e publique UMA vez no final.
- **APK:** se a publicação gera APK novo (mexeu em `android/**`), diga no relatório o número (`gh api repos/vinift/Traco/releases?per_page=1 --jq '.[0].tag_name'` depois do CI; no app aparece `TracoNativo/1.0.<run>`).
- **Testes (17/12/2026):** NÃO peça a ele para confirmar testes nem liste "falta o usuário testar" como pendência. Se ele não relatou problema depois de uma versão, está resolvido. Ele avisa quando algo dá errado.
- **Sugestões:** quando ele pedir melhorias, apresente em caixas de opções (AskUserQuestion, A/B/C + "outro", `multiSelect` quando couber), não só em texto. Decisão de produto/UX com mais de um caminho razoável: pergunte com opções (uma "(Recomendado)"). Ele às vezes responde com texto livre combinando opções.
- **Versões:** cada rodada = uma versão (patch para ajustes/correções, minor para recursos), registrada no `LEIA-ME.md` (para o usuário) e no `HISTORICO.md` (para o desenvolvedor).
- **Relatório final:** o que mudou (linguagem de usuário), como foi testado (com números), limitações honestas e onde ajustar. Sugestões no fim: curtas (ele recusa a maioria e prefere pedir).
- Quando algo "ficou pior", ele prefere **voltar ao comportamento anterior com um ajuste** a uma regra nova.
- Ele **não quer** suíte de testes no repositório (o kit `.claude/skills/testar` é apoio, não suíte; os scripts ficam no scratchpad).
- Use `vinift` em URLs de exemplo. **Repositório PÚBLICO:** nada de IP, porta, ids de aparelho/sessão ou dados do usuário em arquivos commitados.
- Nunca apague arquivos que só existem no repositório (ex.: `.well-known/assetlinks.json`). Exceção: lixo comprovadamente seu.
- **As notas do usuário são reais:** em testes no tablet, só numa pasta própria ("🧪 Testes do Claude"); nunca editar/mover/apagar notas dele nem mexer no backup do Drive sem ele pedir.
- **Vídeos e prints dele:** ficam na raiz do Drive ("Screenshot_…", "VID_…", "Screenrecorder-…"): `search_files` com `mimeType contains 'video/'` (ou `'image/'`) e `orderBy: 'modifiedTime desc'`; `download_file_content` salva o arquivo; `ffmpeg` em quadros (tile com o tempo escrito) e leia as imagens. Também podem vir anexados na conversa.

### Decisões dele que não se desfazem (sem perguntar)
- Identidade visual petróleo (v1.89; não voltar ao roxo). Ícones: um desenho = uma função.
- Alinhamento antigo (`snap1`/`setGuides`) saiu de vez (v2.4). Tabela = formato `tv: 2` (v2.6).
- Etiquetas dos itens de grupo no caderno ("7 8", `gboxEls`): ele GOSTA, não tirar.
- Flashcards: estudar SÓ pelo painel inicial (não espalhar botões).
- Previsão do traço (`S.inkPredict`) fica ligada.
- "Minha letra" (meta 'myHand') NUNCA pode se perder (vai no backup).
- Revisão e erros pelo TEMPO do plano (v2.28): cota diária = minutos do plano ÷ ritmo medido (flashcards: 65% do tempo de revisão, `S.fcPace`; erros: `Tec.errPace`); o que não cabe fica para os próximos dias. Revisão = flashcards + reler notas (questões saíram da revisão). Caderno de erros: errou volta em 3 dias, acertou com dúvida em 7, acertou sem dúvida SAI de vez (sem FSRS nas questões). Flashcards: FSRS (`FSRS` no util.js) com lembrança-alvo 85%, novo acertado ≥ 7 dias e volta espalhada (`Cards.spread`: faixa ×0,88–×1,25, dia mais vazio) para não repetir o dia de uma semana antes. Caderno do TEC montado se refaz ao sair só com as não respondidas (`Tec.leave`/`autoTrim`); caderno de erros pega a cota no 1º acesso do dia (`bank.day`).
- Revisão de ontem e hoje (v2.28.1) = temas para reler por matéria (sem lista de questões). Relatório: revisão de matéria além da meta dela vai para a Revisão geral e conta UMA vez (`c.vx`). Aba Sessões (v2.28.1): blocos de `sessBlocks` (pedaços < 2 min no vizinho, mesmo tipo seguido junta), linha do tempo do dia, edição com chips/−5/+5/"Juntar com a anterior"; mais recente em cima.
- Tela "Hoje" (v2.29): lista por matéria sem caixas, sem barra lateral, topo só com ícones, cronômetro GRANDE no lugar do título enquanto em uso; frase do dia, "Esta semana", versões e sincronização saíram da vista (versão/APK/backup só aparecem com novidade ou erro; "Verificar atualização" fica no topo das Configurações).
- Tela "Pastas" (v2.30; em revisão desde 23/12, ver Pendências; os nomes em cima NÃO valem mais): estante com os nomes das pastas principais em cima, tocáveis (ele recusou a lista que abre em si); segurar seleciona; sem barra lateral, sem cartão "Hoje…", sem lista. Ordem (v2.37.1): Abertas por último, pastas, soltas; capas de 128 px.
- Tela "Relatório" (v2.31): três partes, Ritmo, Acertos e Dias, com os nomes em cima; o resto no ⋮. Um gesto = um significado: arrastar a tela troca o período, arrastar no gráfico lê o dia, puxar as pontas da sessão muda o horário; aviso sai com "Depois". Sem botão de flashcards.
- Aba "IA e flashcards" (v2.33): três partes, Orientação, Cartões e Pedidos, com os nomes em cima. Tela de estudar: a cor da matéria no cartão (faixa lateral, verso tingido, próximos cartões na cor deles) NÃO sai: é por ela que ele reconhece a matéria.
- Cronômetro (v2.34): cresce da pílula tocada; não vira janela no meio nem lateral. Folhas da nota: Páginas/Sumário/Busca à esquerda, menu e Exportar à direita. Configurações em duas colunas. Tamanho da interface é escala contínua (70–120%), separada do tamanho das barras.
- Cadernos (v2.35): folha contínua com enunciado preso no alto enquanto escreve no rascunho (não a "uma por vez"); Termos e Refazer são botões na questão só com o ícone; rascunho, dividir e agrupar ficam; sem emoji.
- Plano de estudos (v2.37): sete dias lado a lado, segurar e arrastar muda ordem e dia; Ciclo separado. Revisão (v2.37): uma tela só para plano de revisão, ontem e hoje e erros.
- Animações (v2.37.2): todas têm de ser fluidas; só `transform`/`opacity` (regra em `docs/arquitetura.md`).
- Tela cheia (v2.24.1): entra ao escrever com a caneta ou com toque duplo numa área vazia; sai só tocando no topo; sem botões e sem aviso.

## 3. Lançar uma versão (checklist)

1. (Edições com Edit/Write em `.js` já passam por `node --check` sozinhas: gatilho em `.claude/settings.json`. Edição por script/sed não passa: rode o `versao.sh` ou `node --check`.)
   `.claude/scripts/versao.sh X.Y.Z`: troca a versão em `js/app.js`, `sw.js` e em todos os `?v=` do `index.html`, confere e roda `node --check` em tudo.
2. Arquivo JS novo → incluir no `index.html` (na ordem certa, ver `docs/arquitetura.md`) **e** na lista `FILES` do `sw.js` (o script não faz isso).
3. Teste no navegador com o kit (skill `testar`, `.claude/skills/testar/`).
4. `## Novidades da vX.Y.Z` no topo das novidades do `LEIA-ME.md`, escrita para o usuário.
5. Linha nova no FIM do `HISTORICO.md` (3–6 linhas: nomes de funções/variáveis, como foi testado).
6. Commit com a versão no título (ex.: `v0.24.2: trava de rolagem vertical`), push no branch da sessão; na `main` só depois de ele autorizar.
7. Confira se o "pages build and deployment" do commit rodou (`gh api "repos/vinift/Traco/actions/runs?per_page=2"`). Já aconteceu de não disparar: um commit novo na `main` resolve.
8. No tablet ele toca em "Verificar atualização" (só a parte web; mudança em `android/` precisa do APK novo do CI).

## 4. Índice: onde está cada coisa (abra SÓ o da parte em que vai mexer)

| Vai mexer em… | Leia |
|---|---|
| Qualquer arquivo JS: ordem de carga, globais, utilitários, o que cada `js/*.js` faz, peças do visual novo | `docs/arquitetura.md` |
| Zoom, rolagem, memória, caneta/escrita, tela dividida, dedo/gestos/palma, seleção, páginas, topo da nota, cronômetro | `docs/comportamentos.md` |
| Uma chave de `Store.settings` (o que existe, padrão, desde quando) | `docs/configuracoes.md` |
| App nativo (`android/`, ponte `TracoNative`, tinta/PDF/escrita nativa, `tiles.js`/`natpage.js`), compilar o APK | `docs/nativo.md` |
| Testar no tablet de verdade (adb pelo notebook ligado a esta sessão com Remote Control, sessão do notebook, outra conta) | `docs/ponte.md` |
| Flashcards/orientação/IA feitos direto no tablet (sessão do notebook) | skill `tablet` (`.claude/skills/tablet/SKILL.md`) |
| Relatório de problema enviado pelo app (4 dedos / "Relatar problema") | `docs/relatorios.md` |
| Detalhes de teste no navegador (além do kit) | `docs/testes.md` |
| APK antigo do PWABuilder (TWA), `assetlinks`, "Abrir com" | `docs/apk-pwabuilder.md` |
| Formato `.notewise` | `docs/notewise.md` |

Os `docs/` citam "seção 2c", "3c", "3d" etc. do CLAUDE.md antigo: 2b = `relatorios.md`, 2c/2c-bis/2d = `ponte.md`, 3b = `apk-pwabuilder.md`, 3c/3d = `nativo.md`, 4 = `arquitetura.md`, 5 = `comportamentos.md`, 6 = `configuracoes.md`, 7 = `testes.md`, 8 = `notewise.md`.

### Regras de código que já quebraram coisas (valem sempre)
- Scripts clássicos com globais: `const Editor`, `UI` etc. **não** estão em `window` (use `typeof Editor !== 'undefined'`). `Object.assign(Editor, {...})` **não copia getters**: use métodos.
- Comentários em linhas longas: `/* */`, nunca `//` (já engoliu código). Código denso: edite com substituições exatas e confira com `node --check`.
- Mudou a geometria do traço/modelo na web (`geom.js` `penRadii`/`splinePts`/`buildRadiiPath`/`buildPolyPath`, `render.js` `drawTemplate`, `editor.js` `drawPageSep`) ou a estabilização (`addDrawPoint`/`mapPressure`/`penRadius`)? Mude também no Android (`page/InkLayer.kt`, `ink/StrokeFilter.kt`).
- Tarefa demorada → `Progress.open` (não toast "i/t"). Instrução → `hint(chave, msg)` (1ª vez); `toast` só para erro/consequência invisível.
- Telas em página inteira (`.settings-page`) se empilham: não feche a atual ao abrir outra.
- `Spell`: não criar método `words`; o estado da barra é `sbar` (`strip` é tirar acento).
- Meta nova de dados do usuário → incluir no `Drive.configPack` (backup).

## 5. Histórico

`HISTORICO.md`, uma linha por versão (v0.18 até hoje): só por `grep -n`, nunca inteiro. A cada versão, uma linha curta no FIM.

### Ideias ainda não feitas
- Importar moldura/cantos arredondados das imagens do Notewise (campos 7 e 9) para `e.frame`.
- "Melhorar escrita" na página inteira de uma vez.
- Alarme do cronômetro com o app fechado sem o app nativo (fora do alcance do PWA).
