# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **`main` = v2.88.0** (31/12/2026), no ar. **Nada pela metade: comece pelo que ele pedir.** A v2.84.2 chegou ao tablet (ele confirmou em 31/12); dela em diante ele atualiza sozinho e ele já escolheu Direito na Faculdade. Relatórios atendidos até o de 31/12, 11h24. APK **1.0.56** instalado no tablet por mim em 31/12, com a conferência das imagens (`pgSprs`): lá, imagem de 4096 px certa em 7 de 7, 3 delas depois de tirada do Android de propósito. No tablet, "Copiar das notas" leu 59 das 91 notas em 6 s e achou o hífen dele (216 vezes em 6 notas).
- **Leitor de estudos** (app dele no notebook, outra sessão): lê as aulas, o plano e as pastas do Traço; ligação em `docs/leitor.md`.
- **Aulas do curso, em andamento** (31/12): ele baixa com o clique dele e o vigia do notebook incorpora pelo cabo (`docs/leitor.md`, Aula nova). Prontas: Português, Informática, Contabilidade (completas), Constitucional e Estatística (com a "Aula Extra", 482 páginas só de questões). Ele segue com Administrativo (Herbert), Penal, Processo Penal, Legislação e Direitos Humanos; RL parou na 10. As 6 matérias novas já têm pasta, fora do plano.
- **No branch, sem publicar:** v2.88.1 em preparo (`Shelf.num` = 'EX' para "Aula Extra"): sai junto com o acerto do leitor, para o tablet não recarregar no meio das importações.
- **Guiar o que pular** (pedido de 31/12): ele vai baixar todas as completas, e quer ajuda, dentro da aula, para saber o que pode pular e o que não pode (hoje compara simplificada × completa na outra sessão). Ainda sem desenho: propor quando os PDFs estiverem todos lá.
- **Depois que ele baixar TODOS os PDFs** (combinado em 31/12: "adicionar todos e aí você faz o leitor acertar"): rodar `~/traco-ponte/ler_aulas.py` em todas as aulas (conta questões e gabaritos) e acertar o `Estr.parse` de uma vez. Já se sabe: **Português 11** (Redação Oficial) tem 144 questões no meio da teoria, numeradas de 1 a 144, sem os títulos "Questões comentadas"/"Lista", e dá zero. Ideia: sem nenhum bloco, reler tratando a aula toda como comentada (só questão numerada em ordem e com "Gabarito:"). Conferir que ids das outras não mudam. Na 12, o assunto poderia vir dos subtítulos ("1 - ORTOGRAFIA").
- **Se ele relatar algo de versão recente:** `achar.sh -v X.Y.Z` traz as funções. Da v2.72.0 em diante, quase tudo foi testado só no navegador; sem reclamação = resolvido. As últimas:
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
