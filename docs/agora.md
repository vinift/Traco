# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **Publicado na `main` (25/12/2026):** v2.47.0 (retas em qualquer ângulo) e v2.48.0 (sugestões pelo modelo de português, `js/lm.js` + `cpp/lm.c`; palavra visível na barra sempre aceita o toque). APK **1.0.52**, instalado por ele em 25/12; o arquivo do modelo (Release `modelo-tucano160-1`, feita pelo workflow `modelo.yml`) baixa sozinho no Wi-Fi. Não medido: o tempo de cada sugestão no tablet (o painel do modelo mostra "última conta: N ms"). Se ele achar lenta ou errada, medir antes de mexer (`docs/nativo.md`, "Modelo das sugestões").
- **Publicado na `main` (25/12/2026):** v2.48.1 (questões de aula de lógica sem o texto de apoio; relatório de 25/12 16h33; grupo abre no 1º item por fazer; tabela no rascunho e cor da tabela). Só parte web.
- **Publicado na `main` (25/12/2026):** v2.49.0, a palavra apagadinha na folha (`js/ghost.js`; barra, folha ou as duas; ajustes ao segurar o botão das sugestões). Só parte web. Se ele achar que erra demais ou aparece pouco: `SURE` e `Spell.chance` (medidos com frases públicas, não com a letra dele).
- **Publicado na `main` (25/12/2026):** v2.49.1, tamanho da sugestão em sigla e cor do atalho rápido. Só parte web.
- **Publicado na `main` (25/12/2026):** v2.50.0 (revisão dividida em cartões/erros/releitura com avisos, `js/revday.js`; progresso da atividade no cronômetro; ciclo que começa sozinho depois das férias) e v2.51.0 (o dia por matéria no Relatório › Ritmo, `Report.dayBox`, com as próximas semanas; no gráfico só o feito e a marca do plano). Só parte web. Os pesos da divisão (`RevDay.W`, `MIN`, `LMAX`) são escolha nossa: se ele achar um lado grande demais, mexer ali.
- **Publicado na `main` (25/12/2026):** v2.52.0, releitura por dia e em sequência a partir dos cartões esquecidos (`js/reread.js`). Só parte web. Testada só com cadernos e cartões inventados: se ele disser que o tema, o trecho marcado ou o tempo saiu errado, olhar `Reread.title`, `Cards.locate` e `S.rrWpm`; se demorar para abrir, `Reread.gather` (monta o índice dos cadernos na 1ª vez).
- **Pronto no branch, FALTA ELE AUTORIZAR (25/12/2026):** v2.52.1, revisão geral no cronômetro (`StudyTimer.review`) e cronômetro nas telas de revisão. Só parte web, não testada no tablet.
- **Lembretes:** a limpeza de PDFs e imagens sem uso (v2.41.0) quem executa é ele. Se o app travar depois de parado, olhar `tar` no relatório.
- **Pastas repetidas do Drive:** ele tirou o Traço antigo do navegador em 25/12. Falta rodar "Arrumar o Drive" para sair com as 4 vazias. Se nascer pasta nova depois disso, a causa é outra.
- **Em andamento:** questões do TEC para a PF (skill `tec`; plano e listas no Drive dele, Traço Notas › IA). Ele imprime pela extensão do Chrome (o computador não roda o Claude Code) e sobe ao Drive; a nuvem confere, limpa e devolve na pasta da matéria. Contabilidade/escrituração feita em 23/12: 78 impressas, 39 repetidas, 23 prontas e 16 separadas para depois. O assunto se esgotou com esses filtros; a sobra vai para Português.
- **Pausado por ele (23/12):** achou trabalhoso pela extensão; retoma quando estiver no computador dele, com `claude --chrome` e `/tec`. Próximo: Português (conjunções e conectivos). Não cobrar.

## Aberto, sem pressa

- **"Sem pasta" e Drive:** a ferramenta está pronta no app; quem executa é ele (`.claude/rules/backup.md`).
- **Desenho nativo da nota:** etapas seguintes (aumentar `tileCap`, envio só do visível, gestos no nativo) em `docs/nativo.md`. Nada combinado.
- **Tarefa agendada do Sentry** (todo dia ~21h50): ver `docs/relatorios.md`.
- **Ideias não feitas:** moldura e cantos arredondados das imagens do Notewise (campos 7 e 9 → `e.frame`); "Melhorar escrita" na página inteira; alarme do cronômetro com o app fechado sem o app nativo (fora do alcance do PWA).
