# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **`main` = v2.96.1** (31/12/2026), no ar. **Nada pela metade: comece pelo que ele pedir.** A v2.84.2 chegou ao tablet (ele confirmou em 31/12); dela em diante ele atualiza sozinho e ele já escolheu Direito na Faculdade. Relatórios atendidos até o de 31/12, 11h24. APK **1.0.56** instalado no tablet por mim em 31/12, com a conferência das imagens (`pgSprs`): lá, imagem de 4096 px certa em 7 de 7, 3 delas depois de tirada do Android de propósito. No tablet, "Copiar das notas" leu 59 das 91 notas em 6 s e achou o hífen dele (216 vezes em 6 notas).
- **Leitor de estudos** (app dele no notebook, outra sessão): lê as aulas, o plano e as pastas do Traço; ligação em `docs/leitor.md`.
- **Curso da PF todo no Traço** (31/12): 164 aulas, 11 matérias; o vigia do notebook está desligado (como religar: `docs/leitor.md`). Contabilidade 18 é só vídeo (o PDF vazio foi para a Lixeira).
- **Plano combinado, em 4 passos:** `docs/leitor.md` (Leitor na internet e guia do que ler). Feitos o 1 e o 2 (v2.90.0); o 3 também, nos dois apps (v2.93.0). No Leitor, início novo com uma coisa só (31/12; versão de antes em `tmp-claude/leitor-antes-inicio`) e faixa "anote" ou "só marque" em Informática (31/12; versão de antes em `tmp-claude/leitor-antes-faixa`). O Raio-X do curso veio vazio (só vídeo). Lidas as provas oficiais de 2018, 2021 e 2025 (`docs/prova.md`). Ordem das aulas pelo que caiu: feita nos dois (v2.94.0, no tablet e no Leitor; Leitor de antes em `tmp-claude/leitor-antes-ordem`). Prioridade dos cartões: feita e conferida no tablet (v2.95.0, `PFoco.cardW`). Próximo do plano: o passo 4 (Leitor na internet), quando ele pedir. Lembrar: contagem e probabilidade (uns 9 dos 30 itens de RL) só são ensinadas nas aulas 06 e 07 de Estatística. Depois, o 4 (Leitor na internet), quando ele pedir. No Traço, feito (v2.91.0). Plano pronto já no tablet, com o ritmo por matéria (31/12; cópia do plano de antes em `~/traco-ponte/tmp-claude/plano-antes-*.json`). `Guia.theory` conferido nas 167 aulas (`teoria.mjs`): certo nas 5 matérias do plano e em Estatística; em Administrativo 00, 02, 05 e 06 (sem título de questões) conta questão como teoria: corrigir antes de elas entrarem no plano. **Falta:** ao acabar a teoria de RL, trocar por Estatística no plano. Ao montar plano, conferir antes quantas questões sobram em cada caderno.
- **Leitura das questões, como conferir de novo:** no notebook, `~/traco-ponte/analise/` (`LEIA-ME.md` lá): linhas de todos os PDFs já extraídas; `ler.mjs` conta, `auditar.mjs` compara comentário × tabela, `trocadas.mjs` acha comentário de outra questão (tem de dar 0 com número diferente), `iguais.mjs` prova que os cadernos montados não mudam. Mudou o `Estr.parse` → rodar todos. Falta tirar dali o mapa assunto → páginas de teoria → questões, para o guia.
- **Se ele relatar algo de versão recente:** `achar.sh -v X.Y.Z` traz as funções. Da v2.72.0 em diante, quase tudo foi testado só no navegador; sem reclamação = resolvido. As últimas:
  - v2.96.0 ligação direta com o Leitor → `Vivo` (`go`, `model`, `take`), `Leitura.g.v`; Leitor: `vivo.py`, `prontos` (versão de antes em `tmp-claude/leitor-antes-vivo`).
  - v2.93.0 trecho de hoje nos dois → `Leitura.g`/`joinDay`, `Guia.today`; Leitor: `trecho`/`meta` (versão de antes em `~/traco-ponte/tmp-claude/leitor-antes-guia`).
  - v2.92.0 no tablet e conferida em 31/12; a pedido dele, entraram também Informática 00 e 01 (107 novas), Português 00 (3) e RL 00 (3), nada sumiu dos cadernos (cópia em `~/traco-ponte/tmp-claude/cadernos-antes-*`).
  - v2.92.0 questões da aula lida sozinhas → `Guia.auto`/`due`/`done`.
  - v2.91.0 o que ler e plano pronto → `Guia`.
  - v2.90.0 questões de todas as aulas → `Estr.parse` (`solta`, `said`, `far`/`best`, `tabOf`).
  - v2.89.0 onde parou → `js/leitura.js`.
  - v2.88.0 aula só de questões → `Estr.onlyQ`/`left`, `Shelf.subject`.
  - v2.87.1 simplificada × completa → `Estr.simp`/`fullOf`, `Shelf.subject`.
  - v2.87.0 pasta da matéria → `Shelf.subject`/`parts`/`num`/`alike`.
  - v2.86.0 atalhos → `QuickUI.scan`/`S.qkDef`, `Editor.qkMerge`; imagens conferidas no Android → `NatInk.verify`.
  - v2.85.2 imagem em branco na nota → `NatInk.sprTrim`/`sprFail`. Se voltar: `estado.imagens` no relatório (`arquivo: 'loading'` = o arquivo não abre ou não está no aparelho; `enviada` > 0 e em branco = perdeu no Android, `InkLayer.sprite`, APK).
  - v2.85.1 cronômetro na disciplina → `StudyTimer.fac`/`kd`/`segOf` (o tempo já gravado como Revisão geral quem troca é ele, em Relatório › Dias).
  - v2.85.0 gráficos → `Report.scrub`, `split`/`pile`, `toWeek`, `ring`, `lineEl`; Cartões → `AIHub.vCar` (`upd`), `flow`.
  - v2.84.x aviso de repetidas → `Tec.addMsg`; mensagens de erro → `whyMsg`; desfazer em Dias → `Report.mark`/`undo`.
  - v2.83.0 gestos e busca → `js/motion.js`. v2.82.0 setores e disciplinas → `js/disc.js`. v2.81.x → `Today.model`, `TapAgain`, `AutoUpd`.
- **Travadas de ~1,9 s** (relatórios de 30/12, 14h20 e 16h52): app inteiro parado, sem tarefa do JS; suspeita de memória, não provada. Feito: modelo de sugestões não abre em caderno de questões (`LM.on`). Se repetir: `pss`/`livre` e vão entre amostras `s`; depois, reduzir no nativo (`CAP`, figurinhas, `Lm` fechar antes dos 4 min).
- **Aula 08 de RL pelas questões** (v2.76.2, 30/12, instalada e conferida no tablet): Estudar de RL abre "Questões da aula 08" (faltavam 20) até acabar, depois o caderno se esconde sozinho; Questões abre o normal (202). Caso único, sem tela (`S.estNote`, `Tec.estOf`/`estEnd`, `HomeTop.openFor`). Dito a ele: até acabar a 08, não montar o normal com "As que não fiz" (as dela apareceriam nos dois).
- **Cadernos das aulas** (v2.76.0, 30/12, os 5 corrigidos e conferidos no tablet; o de erros se atualiza quando ele abrir). Se relatar algo: aula na frente → `Tec.fst`/`build({first})`; questão cortada, sem figura ou gabarito → `Estr.parse`. Dito a ele: Informática tem 189 fora do foco no fim do caderno (tira em Montar).
- **Ponto depois de rabiscar para apagar** (v2.76.3, 30/12): publicada. Não vista no tablet. Se voltar: `Native.inkDrop`, `InkView.clearUi` (no próximo APK, fazer o `clearUi` limpar também a camada guardada quando mata `cur`/`ending`).
- **Escrita piscando e travadas antigas** (27/12): no relatório, `memoria.paginaNativa.escrita` traz `bloco média/pior ms` e `falta N` (`InkLayer.kt` → `ovDiv`, `CAP`, `work`); travou → `long` e `tar` em `eventos`. Dito a ele: abrir nota grande lê todas as páginas de uma vez (`Store.getNote`). Nada combinado.
- **Rolagem com o 1.0.54:** os relatórios de 26/12 14h16 e 15h19 (outros assuntos) não têm quadro lento, mas o das 15h19, com zoom e volta, ainda tem `gfx` 494–745 MB. Se ele relatar de novo: comparar com o de 13h43; depois `OV_WHOLE`/`IDLE_MS`, `NatInk.sprites` e a ponte (`docs/ponte.md`).
- **20 detalhes do reel:** feitos na v2.72.0 os que ele escolheu; o resto e o porquê em `docs/reels.md`. Do carrossel das 10 skills, faltam os prints dele.
- **PdfCraft:** a pasta do notebook já traz qualquer PDF importado, de qualquer pasta (17 de Direito conferidos em 30/12); nada a fazer no app.
- **Notas das matérias para a folha Extra** (4480 × 6300): quem muda é ele, em Folha e modelo ou em Mais da pasta; Contabilidade já foi.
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
- **Ideias não feitas:** moldura e cantos arredondados das imagens do Notewise (campos 7 e 9 → `e.frame`); "Melhorar escrita" na página inteira; alarme do cronômetro com o app fechado sem o app nativo (fora do alcance do PWA); caminho reserva de atualização (se o GitHub Pages parar, o app buscar a versão direto do repositório): oferecido em 30/12, ele preferiu só esperar.
