# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **v2.71.1 pronta no branch, ele quer juntar mais coisas antes de publicar** (só web): piscada ao redimensionar a tabela → `Editor.holdPage`, `commitTablePreview`; se continuar, ver se é DURANTE o arrasto (prévia, `skipPages`) e não ao soltar.
- v2.71.0 (só web, com a v2.70.2 junto) publicada em 28/12, não vista no tablet daqui: ideias de cor da tabela → `Tables.inUse`/`hints`/`ideas`; modelos → `Tables.READY`, `spec`; margem da guia no joystick → `S.advCellX`, `cellMove`.
- v2.70.1 (só web) publicada em 28/12, não vista no tablet daqui: colchete (botão e toque) com a cor e a espessura do atalho → `Editor.brSty`, `topicUp`; sugestão em degradê → `Fades.ofWord`/`step`/`resume`, `Spell.styleOf`.
- v2.70.0 (só web) publicada em 28/12, não vista no tablet daqui. Se relatar algo: célula errada no joystick → `Editor.cellTo`; lugar da tela → `cellMove` (`sy`, `guidePad`); não reconhece a tabela → `advCell`; gesto → `AdvBtn.make` (`o.cell`, `CELL`); tabela errada, faltando ou borrada no Android → `NatInk.table`, `Tables.drawing`; item errado some ao apagar → `NatInk._n`.
- v2.69.1 (só web) publicada em 28/12, não vista no tablet daqui: sugestão com metade do tamanho quando c, o, s, u, v… é lida maiúscula → `Spell.est`/`est1` (`c`, `ref`).
- v2.69.0 (só web) publicada em 28/12, não vista no tablet daqui: botão de avançar: esquerda = novo tópico, cima = linha de baixo, sugestão conta como escrita. Se relatar algo: tipo, coluna ou espaço do tópico → `Editor.topicOf` (`gap`), `nextTopic`; linha → `nextLine`; não vai ao fim da palavra → `inkAt`, `lastWordLeft`; direção trocada → `AdvBtn.make` (1,3×), `PULL`, `DIR`.
- v2.68.0, não vista no tablet daqui: colchete errado → `Editor.bracketOf`; criação → `bracketChain` (`at.e`, `at.dy`); tela → `advGo`, `camTo`; animação engasgando → sombra e `filter` do `.adv-btn`.
- v2.67.0, não vista no tablet daqui: toque do botão → `Editor.advanceWrite`, `lineDown` (desce cedo: `room < 4`); aparência → `AdvBtn.dress`/`conf`/`menu`.
- v2.66.1: sugestão fora da linha ou do tamanho → `Spell.fitL`/`est1`.
- v2.66.0 (tabelas), também não vista no tablet daqui. Se relatar algo: prontos → `Tables.READY`; cor → `Tables.color`/`setColor` (`g.tb`), `Editor.tableTint`; barra → `UI.tableChips`/`tableDots`; painel → `UI.buildTablePanel` (abas em `_tbTab`); peças → `UI.tablePartsPop`, `Tables.body`/`setHead`; "+" à esquerda → `Editor.tableLeft`, `tableHit`; cresce cedo, tarde ou sem querer → `Editor.cellEnd` (`m`, `med`), trava do desfazer → `_ng`.
- `main` = **v2.71.0** (28/12/2026). APK mais novo **1.0.55** (27/12): ele ainda não disse se instalou; a correção da escrita piscando só vale com ele. Relatórios atendidos até o de 28/12, 12h52.
- **Feito em 27/12, não visto no tablet daqui.** Se relatar algo, comece por:
  - Escrita piscando com zoom alto (v2.63.1, causa provável, não provada): no relatório, `memoria.paginaNativa.escrita` traz `bloco média/pior ms` e `falta N`; `InkLayer.kt` → `ovDiv`, `CAP`, `work`.
  - Travou: `long` e `tar` em `eventos`. Backup, PDF, Exportar e miniatura rodam no worker (`js/pack.js`, `js/pack-worker.js`; se `Pack.ok()` for falso, voltou ao caminho antigo); PDF ou miniatura errados → `Draw`. Dicionário → `Spell.load`/`slice`; leitura para a busca → `OCR.livePage`/`keepLite`.
  - Cantos das barras e janelas (v2.63.0): bloco v2.63.0 no fim do `css/app.css` (`--br`, `--bs`, `--rj`). Notificação do cronômetro só fora do app (v2.62.1): `StudyTimer.sysSync`.
  - Ainda na linha da tela, dito a ele: abrir nota grande lê todas as páginas de uma vez (`Store.getNote`). Nada combinado.
- **Rolagem com o 1.0.54:** os relatórios de 26/12 14h16 e 15h19 (outros assuntos) não têm quadro lento, mas o das 15h19, com zoom e volta, ainda tem `gfx` 494–745 MB. Se ele relatar de novo: comparar com o de 13h43; depois `OV_WHOLE`/`IDLE_MS`, `NatInk.sprites` e a ponte (`docs/ponte.md`).
- **Notas das matérias para a folha Extra** (4480 × 6300): quem muda é ele, em Folha e modelo ou em Mais da pasta; Contabilidade já foi.
- **Feito em 25 e 26/12, não visto no tablet daqui** (sem reclamação dele = resolvido). Se relatar algo, comece por:
  - v2.62.0: linha ligada ao tópico errado → `Spell.placeLine`/`brk`; célula ou bloco ao lado misturado → `segs`, `pieces`; barra não vista ou letra lida como barra → `barsOf`; o que o modelo leu → `Spell.sbar.ctx`; texto longo demais → `CTX`. Medir de novo: fim de `docs/testes.md`.
  - v2.61.2: tamanho da sugestão → `Spell.est`, `prof`, `refXh`; lançamento "D - Conta" → `ledT`, `ledCut`, `CONTAS`/`ledOn` (lm.js); quinas em letra do app ou número do atalho → `inkPts`/`roundPts`.
  - v2.61 juntar folhas: quebra ou espaço ruim → `Reflow.run` (`brk`, `gap`, `force`). v2.59 tamanho da folha/zoom ao abrir → `Sheet`, `Editor.homeZ`.
  - v2.60 formas ao segurar: curva ou canto errado → `straightPart`, `fitSmooth` (`tight`/`loose`), `S.curveFluid`; tamanho → `Editor.heldScale`.
  - v2.57–2.58 tabela: `Tables.repaint` (cor), `Editor.tableWord` (sugestão), `cellLines`/`cellNewLine` (escritas), `UI.namedBar` (barra); degradê → `Fades.picker`.
  - v2.48–2.56: `Groups` (cores/títulos), `Mesa.drag`, `Today.barUpd`, `js/imgpage.js`, `Inbox.kt`; estudo em `js/revday.js`, `Reread`, `StudyTimer.review`; sugestões em `docs/nativo.md`, `SURE`, `Spell.chance`. Detalhe: `achar.sh -v X.Y.Z`.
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
