# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **v2.61.1 pronta no branch, esperando ele autorizar; gera APK novo** (relatório de 26/12 13h43, "Rolagem travando bastante": `InkLayer.kt` `OV_WHOLE`/`IDLE_MS` e `NatInk.sprites` por área). Se ainda travar: medir pela ponte (`docs/ponte.md`).
- **v2.61.0 publicada em 26/12/2026** (juntar o conteúdo nas folhas, `js/reflow.js`; quem muda as notas é ele, no app). Quebra ou espaço errado → `Reflow.run` (`brk`, `gap`, `force`).
- **v2.60.2 publicada em 26/12/2026** (folha Extra 4480 × 6300 em `Sheet.P`).
- **v2.60.1 publicada em 26/12/2026** (tamanho da forma fechada pelo centro, `Editor.heldScale`), **depois da v2.60.0** (curvas fluidas ao segurar, `openShape`/`fitSpline` no geom.js; barra da tabela no tamanho das outras). Curva errada → `straightPart`, `tight`/`loose` em `fitSmooth`, `S.curveFluid`.
- **v2.59.0 publicada em 26/12/2026, com as v2.57.0, v2.57.1 e v2.58.0** (tamanho da folha, `js/sheet.js`, e ferramenta para as notas que já existem: quem executa é ele; linhas de escrita na célula, `Editor.cellLines`/`cellNewLine`; barras da tabela com nome, `UI.namedBar`; tabela cresce com a sugestão, `Editor.tableWord`; cor da tabela com título, `Tables.repaint`; aba Degradê em cartões, `Fades.picker`; degradês nos Recentes). `main` = **v2.61.0**. APK mais novo **1.0.53** (v2.55.1, compartilhar imagens); até 25/12 ele tinha o 1.0.52, que segue funcionando sem o compartilhar.
- **Feito em 25/12 e ainda não visto no tablet daqui** (sem reclamação dele = resolvido). Se ele relatar algo, comece por:
  - Sugestões pelo modelo (v2.48): lentas ou erradas → painel "última conta: N ms" e `docs/nativo.md`, "Modelo das sugestões".
  - Palavra apagadinha na folha (v2.49, `js/ghost.js`): erra demais ou aparece pouco → `SURE` e `Spell.chance` (medidos com frases públicas, não com a letra dele).
  - Divisão cartões/erros/releitura (v2.50, `js/revday.js`): uma parte grande demais → `W`, `MIN`, `LMAX` (escolha nossa).
  - Releitura (v2.52, `js/reread.js`): tema, trecho ou tempo errado → `Reread.title`, `Cards.locate`, `S.rrWpm`; demora para abrir → `Reread.gather`. Só foi testada com cadernos e cartões inventados.
  - Revisão contando em matéria errada (v2.52.1) → `StudyTimer.review`.
  - Hoje (v2.53): bloco com seta ou ✓ errado → `Today.convs`/`convAct`/`acts`; divisão refeita → `RevDay.make`/`keepRead`.
  - v2.54: cores/títulos errados → `Groups` (`js/groups.js`); arrastar na mesa travando ou solto no lugar errado → `Mesa.drag`; barras do Hoje → `Today.barUpd`/`barTx`.
  - v2.55: imagem como nota (`js/imgpage.js`) feia, lenta ou cortada → `MAXPX`, `LOSSLESS`, `cuts`. Compartilhar da galeria (v2.55.1, APK novo) → `Inbox.kt`, `Native.inbox`; HEIC → `Inbox.toJpeg`.
  - v2.56: Espelhar errado em algum item → `mirrorEl` (geom.js), `Editor.mirrorSel`.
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
