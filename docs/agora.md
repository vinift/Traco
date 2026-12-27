# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **v2.65.0 pronta no branch, esperando ele autorizar (só web):** PDF, exportar e miniatura desenhados no worker (`Draw` em `js/pack-worker.js`); dicionário em pedaços (`Spell.load`); leitura da busca só da página (`OCR.livePage`).
- `main` = **v2.64.0** (27/12/2026) e APK **1.0.55** (ele ainda precisa instalar). Relatórios de 27/12 atendidos: 19h15 escrita piscando (causa provável, `InkLayer.ovDiv`; se voltar com o APK novo, ver `bloco` e `falta` em `escrita`) e 19h17 cópia no tablet travando (montagem no worker, `js/pack-worker.js`).
- v2.63.0 (27/12/2026, só web): cantos concêntricos nas barras e janelas (bloco v2.63.0 no fim do `css/app.css`); a v2.62.1 junto (notificação do cronômetro só fora do app, `StudyTimer.sysSync`).  Relatórios de 26/12 atendidos até o das 15h31.
- **Rolagem com o 1.0.54:** os relatórios de 26/12 14h16 e 15h19 (outros assuntos) não têm quadro lento, mas o das 15h19, com zoom e volta, ainda tem `gfx` 494–745 MB. Se ele relatar de novo: comparar com o de 13h43; depois `OV_WHOLE`/`IDLE_MS`, `NatInk.sprites` e a ponte (`docs/ponte.md`).
- **Notas das matérias para a folha Extra** (4480 × 6300): quem muda é ele, em Folha e modelo ou em Mais da pasta; Contabilidade já foi.
- **Feito em 25 e 26/12, não visto no tablet daqui** (sem reclamação dele = resolvido). Se relatar algo, comece por:
  - v2.62.0: linha ligada ao tópico errado → `Spell.placeLine`/`brk`; célula ou bloco ao lado misturado → `segs`, `pieces`; barra não vista ou letra lida como barra → `barsOf`; o que o modelo leu → `Spell.sbar.ctx`; texto longo demais → `CTX`. Medir de novo: fim de `docs/testes.md`.
  - v2.61.2: tamanho da sugestão → `Spell.est`, `prof`, `refXh`; lançamento "D - Conta" → `ledT`, `ledCut`, `CONTAS`/`ledOn` (lm.js); quinas em letra do app ou número do atalho → `inkPts`/`roundPts`.
  - v2.61 juntar folhas: quebra ou espaço ruim → `Reflow.run` (`brk`, `gap`, `force`). v2.59 tamanho da folha/zoom ao abrir → `Sheet`, `Editor.homeZ`.
  - v2.60 formas ao segurar: curva ou canto errado → `straightPart`, `fitSmooth` (`tight`/`loose`), `S.curveFluid`; tamanho → `Editor.heldScale`.
  - v2.57–2.58 tabela: `Tables.repaint` (cor), `Editor.tableWord` (sugestão), `cellLines`/`cellNewLine` (escritas), `UI.namedBar` (barra); degradê → `Fades.picker`.
  - v2.54–2.56: `Groups` (cores/títulos), `Mesa.drag`, `Today.barUpd`; `js/imgpage.js` (`MAXPX`, `cuts`), `Inbox.kt` (compartilhar); `mirrorEl`.
  - v2.50–2.53 estudo: `js/revday.js` (`W`, `MIN`, `LMAX`), `Reread.title`/`gather`, `StudyTimer.review`, `Today.convs`/`acts`.
  - v2.48–2.49 sugestões: painel "última conta: N ms" e `docs/nativo.md`; apagadinha → `SURE`, `Spell.chance`.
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
