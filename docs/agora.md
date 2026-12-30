# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **Comentário no TEC** (v2.77.2, 30/12): pronta no branch, falta ele autorizar a publicação. Se relatar algo: `TecUI.card` (peça `tec`), `openTec` no Android.
- **Itens do mesmo enunciado à vista** (v2.80.0, 30/12): no branch com as de baixo (v2.77.2 a v2.79.1), falta ele autorizar. Se relatar algo: `TecUI.gNext`, `goItem`, peça `nxi`.
- **Segurar para responder com dúvida** (v2.79.1, 30/12): no branch com as de baixo, falta ele autorizar. Tempos em `TecUI.HOLD0`/`HOLD`.
- **Como fiz antes sem responder; desfazer com o comentário aberto** (v2.79.0, 30/12): no branch com a v2.77.2 e a v2.78.0, falta ele autorizar. Se relatar algo: `TecUI.hasOld`, `Tec.histShift`.
- **Cor da matéria no caderno de erros** (v2.78.0, 30/12): pronta no branch junto com a v2.77.2, falta ele autorizar. Se relatar algo: `TecUI.mats`, peça `mb` no `card`.
- **Travada de 1,9 s** (relatório de 30/12, 14h20): analisado, app inteiro parado sem tarefa do JS; suspeita de memória, não provada (HISTORICO v2.78.0). Se repetir: comparar `pss`/`livre`, vão entre amostras `s` e rajada em `entradaAndroid`; depois, reduzir memória no nativo (`CAP`, figurinhas, `Lm`).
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
- `main` = **v2.77.1** (30/12/2026). APK mais novo **1.0.55** (27/12): ele ainda não disse se instalou; a correção da escrita piscando só vale com ele. Relatórios atendidos até o de 30/12, 10h38.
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
