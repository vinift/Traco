# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **20 detalhes do reel:** feitos na v2.72.0 os que ele escolheu; o resto e o porquê em `docs/reels.md`. Do carrossel das 10 skills, faltam os prints dele.
- **v2.76.2 publicada em 30/12** (só web), tablet atualizado e as 20 da aula 08 de RL separadas (222 → 202 + 20, nada perdido): Estudar de RL abre o caderno da 08 até acabar, depois ele se esconde sozinho (`S.estNote`, `Tec.estOf`/`estEnd`). Se relatar algo: `HomeTop.openFor`, `Tec.leave`.
- **v2.76.1 publicada em 30/12** (só web), instalada e conferida no tablet: voltar sem querer na escrita e tela presa. Se relatar algo: tempo → `Nav.NEAR`/`WROTE`; preso → `Editor.close`, `penDown`.
- **v2.76.0 publicada em 30/12** (só web), tablet atualizado e os 5 cadernos corrigidos daqui, conferidos antes × depois (RL 206 → 202, só saíram as 4 já feitas; escrita e respostas iguais). O Caderno de erros se atualiza quando ele abrir. A aula 08 entra quando ele tocar em "Questões desta aula › Fazer agora". Se relatar algo: aula na frente → `Tec.fst`/`build({first})`; questão cortada, sem figura ou gabarito → `Estr.parse`. Dito a ele: Informática tem 189 fora do foco no fim do caderno (tira em Montar).
- **v2.74.1 publicada em 30/12** (só web), não vista no tablet daqui: cronômetro verde antes da hora na sobra curta (`RevDay.curK`, chave do `StudyTimer.goalHit`).
- **v2.74.0 publicada em 30/12** (só web), não vista no tablet daqui: sobra curta de questões vira só flashcards (`RevDay.isQ`, `quick`, `endPop`).
- **v2.73.1 publicada em 30/12** (só web), não vista no tablet daqui: tamanho da sugestão depois de maiúscula ("Spy" + "ware"), `Spell.est`/`est1`/`fitL`. Relatório de 29/12, 21h05 atendido.
- **v2.73.0 publicada em 30/12** (só web), não vista no tablet daqui: Alinhar da tabela com três lados e escrita que acompanha a coluna. Se relatar algo: gesto → `UI.tableAlignCtl`, `holdBtn` (`pick`); lado → `Editor.tableAlignInk`; escrita ao mudar a largura → `Tables.follow`; coluna que "trava" → `Editor.inkStop`.
- **v2.72.0 publicada em 29/12** (com a v2.71.1; só web), não vista no tablet daqui. Se relatar algo: folha que fecha sem querer ou não fecha → limites no `up` do `Pane.swipe` (90 px ou 0,35 px/ms); aos saltos no dedo → também `Pane.swipe` (o cartão de estudo teve de virar rolagem nativa por isso); piscada ao redimensionar a tabela e ao recortar imagem → `Editor.holdPage`, `commitTablePreview` (se for DURANTE o arrasto, `skipPages`).
- **Publicadas em 27 e 28/12, não vistas no tablet daqui** (sem reclamação = resolvido). Se relatar algo, comece por:
  - Tabela: cores sugeridas → `Tables.inUse`/`hints`/`ideas`; modelos → `Tables.READY`, `spec`; errada, faltando ou borrada no Android → `NatInk.table`, `Tables.drawing`; item errado some ao apagar → `NatInk._n`; barra, painel, peças → `UI.tableChips`, `buildTablePanel`, `tablePartsPop`; cresce sem querer → `Editor.cellEnd`, `_ng`.
  - Botão de avançar: toque → `advanceWrite`, `lineDown`; colchete → `bracketOf`, `bracketChain`, cor → `brSty`/`topicUp`; tópico → `topicOf` (`gap`), `nextTopic`; linha → `nextLine`; joystick na tabela → `advCell`, `cellTo`, `cellMove` (`S.advCellX`); gesto e aparência → `AdvBtn.make` (`PULL`, `DIR`, `CELL`), `dress`, `.adv-*`; não vai ao fim da palavra → `inkAt`, `lastWordLeft`.
  - Sugestão: fora da linha ou do tamanho → `Spell.fitL`, `est`/`est1`; degradê → `Fades.ofWord`/`step`/`resume`.
- `main` = **v2.76.2** (30/12/2026). APK mais novo **1.0.55** (27/12): ele ainda não disse se instalou; a correção da escrita piscando só vale com ele. Relatórios atendidos até o de 29/12, 21h05.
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
