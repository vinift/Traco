# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **v2.85.2 pronta no branch `claude/sentry-2026-12-30`, falta ele autorizar** (Sentry: TRACO-2, TRACO-7 e TRACO-9; só web). Substitui os branches `claude/sentry-2026-12-24` a `-27`, que nunca foram publicados.
- **v2.77.2 a v2.81.0 (30/12): publicadas**, testadas só no navegador. Se relatar algo, comece por:
  - Questões: comentário no TEC → peça `tec`; cor da matéria → `TecUI.mats`; como fiz antes → `hasOld`; desfazer com comentário → `Tec.histShift`; segurar → `HOLD0`/`HOLD`; itens do enunciado → `gNext`, `goItem`.
  - Botão que reabre ou fica preto → `TapAgain`; atualização → `AutoUpd.free`/`go`, `App.applyUpdate`; nuvem → `Drive.cloud`; pinça no Reler → `Reread.pinch`; cronômetro verde → `StudyTimer.errHere`.
- **Cronômetro na disciplina** (v2.85.1, 31/12): publicada, testada só no navegador. Se relatar algo: `StudyTimer.fac`/`kd`/`segOf`. O tempo já gravado como Revisão geral quem troca é ele, em Relatório › Dias.
- **Gráficos novos iguais aos antigos** (v2.85.0, 31/12): publicada, testada só no navegador. Se relatar algo: dedo → `Report.scrub`; pedaços e cores → `split`/`pile`; semana → `toWeek`; anel → `kd`, `ring`; linha → `lineEl`; cartões → `AIHub.vCar` (`upd`), `flow`.
- **Aviso de repetidas ao adicionar questões** (v2.84.2, 30/12): publicada. Se relatar algo: `Tec.addMsg`, `rep` em `Tec.remount`.
- **Mensagens de erro e frases curtas** (v2.84.1, 30/12): publicada. Se relatar algo: `whyMsg` (util.js); o detalhe técnico está no registro de erros.
- **Relatório e cartões com desenhos** (v2.84.0, 30/12): publicada, testada só no navegador. Se relatar algo: `Report.weeks`/`ring`/`accOf`, desfazer → `mark`/`undo`, cartões por dia → `AIHub.flow`.
- **Gestos e busca** (v2.83.0, 30/12): publicada, testada só no navegador. Se relatar algo: `js/motion.js` (`Motion.swipe`, `Seek`), `closePop`.
- **Setores e disciplinas** (v2.82.0, 30/12): publicada, testada só no navegador. Se relatar algo: `js/disc.js` (`setup`, `sector`, `page`, `PdfOpen` com `dv`).
- **PdfCraft:** a pasta do notebook já traz qualquer PDF importado, de qualquer pasta (17 de Direito conferidos em 30/12); nada a fazer no app.
- **Barras e "para hoje" reais** (v2.81.1, 30/12): publicada. Se relatar algo: `Today.model` (`shut`, `real`), `barUpd`.
- **Travadas de ~1,9 s** (relatórios de 30/12, 14h20 e 16h52): app inteiro parado, sem tarefa do JS; suspeita de memória, não provada. Feito: modelo de sugestões não abre em caderno de questões (`LM.on`). Se repetir: `pss`/`livre` e vão entre amostras `s`; depois, reduzir no nativo (`CAP`, figurinhas, `Lm` fechar antes dos 4 min).
- **Duplicar tabela sobre o tópico** (v2.77.1, 30/12): publicada, testada só no navegador. Se relatar algo: `Editor.freeSpot`, `showSel`, `Tables.keepOut`.
- **Linha só de um lado da tabela** (v2.77.0, 30/12): publicada, testada só no navegador. Se relatar algo: `Tables.flank`, `insertSide`, `deleteSide`.
- **20 detalhes do reel:** feitos na v2.72.0 os que ele escolheu; o resto e o porquê em `docs/reels.md`. Do carrossel das 10 skills, faltam os prints dele.
- **Ponto depois de rabiscar para apagar** (v2.76.3, 30/12): publicada. Não vista no tablet. Se voltar: `Native.inkDrop`, `InkView.clearUi` (no próximo APK, fazer o `clearUi` limpar também a camada guardada quando mata `cur`/`ending`).
- **Aula 08 de RL pelas questões** (v2.76.2, 30/12, instalada e conferida no tablet): Estudar de RL abre "Questões da aula 08" (faltavam 20) até acabar, depois o caderno se esconde sozinho; Questões abre o normal (202). Caso único, sem tela (`S.estNote`, `Tec.estOf`/`estEnd`, `HomeTop.openFor`). Dito a ele: até acabar a 08, não montar o normal com "As que não fiz" (as dela apareceriam nos dois).
- **Voltar sem querer na escrita e tela presa** (v2.76.1, 30/12, conferida no tablet). Se relatar algo: tempo → `Nav.NEAR`/`WROTE`; preso → `Editor.close`, `penDown`.
- **Cadernos das aulas** (v2.76.0, 30/12, os 5 corrigidos e conferidos no tablet; o de erros se atualiza quando ele abrir). Se relatar algo: aula na frente → `Tec.fst`/`build({first})`; questão cortada, sem figura ou gabarito → `Estr.parse`. Dito a ele: Informática tem 189 fora do foco no fim do caderno (tira em Montar).
- **Publicadas em 29 e 30/12, não vistas no tablet daqui.** Se relatar algo, comece por:
  - Sobra curta de questões vira só flashcards; cronômetro verde antes da hora (v2.74.0/1) → `RevDay.isQ`, `quick`, `endPop`, `curK`, `StudyTimer.goalHit`. Tamanho da sugestão depois de maiúscula (v2.73.1) → `Spell.est`/`est1`/`fitL`.
  - Alinhar da tabela (v2.73.0): gesto → `UI.tableAlignCtl`, `holdBtn`; lado → `Editor.tableAlignInk`; escrita ao mudar a largura → `Tables.follow`; coluna que "trava" → `Editor.inkStop`.
  - Folha que fecha sem querer, não fecha ou anda aos saltos (v2.72.0) → `Pane.swipe` (90 px ou 0,35 px/ms); piscada ao redimensionar tabela ou recortar imagem → `Editor.holdPage`, `commitTablePreview` (DURANTE o arrasto, `skipPages`).
- **Publicadas em 27 e 28/12, não vistas no tablet daqui** (sem reclamação = resolvido). Se relatar algo, comece por:
  - Tabela: cores sugeridas → `Tables.inUse`/`hints`/`ideas`; modelos → `Tables.READY`, `spec`; errada, faltando ou borrada no Android → `NatInk.table`, `Tables.drawing`; item errado some ao apagar → `NatInk._n`; barra, painel, peças → `UI.tableChips`, `buildTablePanel`, `tablePartsPop`; cresce sem querer → `Editor.cellEnd`, `_ng`.
  - Botão de avançar: toque → `advanceWrite`, `lineDown`; colchete → `bracketOf`, `bracketChain`, cor → `brSty`/`topicUp`; tópico → `topicOf` (`gap`), `nextTopic`; linha → `nextLine`; joystick na tabela → `advCell`, `cellTo`, `cellMove` (`S.advCellX`); gesto e aparência → `AdvBtn.make` (`PULL`, `DIR`, `CELL`), `dress`, `.adv-*`; não vai ao fim da palavra → `inkAt`, `lastWordLeft`.
  - Sugestão: fora da linha ou do tamanho → `Spell.fitL`, `est`/`est1`; degradê → `Fades.ofWord`/`step`/`resume`.
- `main` = **v2.85.1** (31/12/2026). APK mais novo **1.0.55** (27/12): ele ainda não disse se instalou; a correção da escrita piscando só vale com ele. Relatórios atendidos até o de 30/12, 16h52.
- **Feito em 27/12, não visto no tablet daqui.** Se relatar algo, comece por:
  - Escrita piscando com zoom alto (v2.63.1, causa provável, não provada): no relatório, `memoria.paginaNativa.escrita` traz `bloco média/pior ms` e `falta N`; `InkLayer.kt` → `ovDiv`, `CAP`, `work`.
  - Travou: `long` e `tar` em `eventos`. Backup, PDF, Exportar e miniatura rodam no worker (`js/pack.js`, `js/pack-worker.js`; se `Pack.ok()` for falso, voltou ao caminho antigo); PDF ou miniatura errados → `Draw`. Dicionário → `Spell.load`/`slice`; leitura para a busca → `OCR.livePage`/`keepLite`.
  - Cantos das barras e janelas (v2.63.0): bloco v2.63.0 no fim do `css/app.css` (`--br`, `--bs`, `--rj`). Notificação do cronômetro só fora do app (v2.62.1): `StudyTimer.sysSync`.
  - Ainda na linha da tela, dito a ele: abrir nota grande lê todas as páginas de uma vez (`Store.getNote`). Nada combinado.
- **Rolagem com o 1.0.54:** os relatórios de 26/12 14h16 e 15h19 (outros assuntos) não têm quadro lento, mas o das 15h19, com zoom e volta, ainda tem `gfx` 494–745 MB. Se ele relatar de novo: comparar com o de 13h43; depois `OV_WHOLE`/`IDLE_MS`, `NatInk.sprites` e a ponte (`docs/ponte.md`).
- **Notas das matérias para a folha Extra** (4480 × 6300): quem muda é ele, em Folha e modelo ou em Mais da pasta; Contabilidade já foi.
- **Mais antigo (v2.48 a v2.62):** onde mexer em cada coisa, `achar.sh -v X.Y.Z` ou `achar.sh termo`.
- **3º período:** ele criou as 5 pastas em Direito. Os 5 subgrupos são criados por ELE em ⋮ › Cores e títulos › "Criar 5 subgrupos" (daqui não dá para gravar no tablet); lá mesmo ele tira os 6 grupos do 2º período.
- **Plano dele:** o ciclo 3 Foco + 1 Recuperação começa sozinho quando acabar o período de férias do app. Ele ficou de ajustar à mão a revisão das semanas de Foco (hoje só no fim de semana) e, se precisar, o fim das férias.
- **Lembretes:** a limpeza de PDFs e imagens sem uso (v2.41.0) quem executa é ele. Se o app travar depois de parado, olhar `tar` no relatório.
- **Pastas repetidas do Drive:** ele tirou o Traço antigo do navegador em 25/12. Falta rodar "Arrumar o Drive" para sair com as 4 vazias. Se nascer pasta nova depois disso, a causa é outra.
- **Em andamento:** questões do TEC para a PF (skill `tec`; plano e listas no Drive dele, Traço Notas › IA). Ele imprime pela extensão do Chrome (o computador não roda o Claude Code) e sobe ao Drive; a nuvem confere, limpa e devolve na pasta da matéria. Contabilidade/escrituração feita em 23/12: 78 impressas, 39 repetidas, 23 prontas e 16 separadas para depois. O assunto se esgotou com esses filtros; a sobra vai para Português.
- **Pausado por ele (23/12):** achou trabalhoso pela extensão; retoma quando estiver no computador dele, com `claude --chrome` e `/tec`. Próximo: Português (conjunções e conectivos). Não cobrar.

## Aberto, sem pressa

- **"Sem pasta" e Drive:** a ferramenta está pronta no app; quem executa é ele (`.claude/rules/backup.md`).
- **Desenho nativo da nota:** etapas seguintes (aumentar `tileCap`, envio só do visível, gestos no nativo) em `docs/nativo.md`. Nada combinado.
- **Tarefa agendada do Sentry** (todo dia ~21h50): ver `docs/relatorios.md`.
- **Ideias não feitas:** moldura e cantos arredondados das imagens do Notewise (campos 7 e 9 → `e.frame`); "Melhorar escrita" na página inteira; alarme do cronômetro com o app fechado sem o app nativo (fora do alcance do PWA).
