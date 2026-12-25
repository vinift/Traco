# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **Publicado na `main`:** v2.44.1 (24/12/2026; APK continua o 1.0.51): revisão, erros e cartões no Hoje só pelo plano do dia ou por troca de questões; aviso nas questões de Português sem o texto; ferramenta de texto refeita (`js/textbox.js`, v2.42) e degradê em textos, molduras, formas e tabelas. A limpeza de PDFs e imagens sem uso (v2.41.0) quem executa é ele. Se o app travar depois de parado, olhar `tar` no relatório.
- **Pronta no branch `claude/nifty-fermat-ay7wbc`, esperando ele autorizar a publicação (perguntado em 25/12):** v2.45.0, sem APK: corretor que confere os traços (`js/spellink.js`), barra de sugestões solta com temas, dois botões, pastas repetidas do Drive. Testada com as notas dele e no navegador (números no `HISTORICO.md` do branch), não no tablet. Para publicar: `git push origin HEAD:main` a partir do branch.
- **Depois de publicar:** ele roda "Arrumar o Drive" para tirar as 4 pastas vazias. **Falta ele responder** se ainda tem o Traço antigo (instalado pelo navegador) em algum aparelho: é a suspeita, não confirmada, da origem das pastas repetidas.
- **Em andamento:** questões do TEC para a PF (skill `tec`; plano e listas no Drive dele, Traço Notas › IA). Ele imprime pela extensão do Chrome (o computador não roda o Claude Code) e sobe ao Drive; a nuvem confere, limpa e devolve na pasta da matéria. Contabilidade/escrituração feita em 23/12: 78 impressas, 39 repetidas, 23 prontas e 16 separadas para depois. O assunto se esgotou com esses filtros; a sobra vai para Português.
- **Pausado por ele (23/12):** achou trabalhoso pela extensão; retoma quando estiver no computador dele, com `claude --chrome` e `/tec`. Próximo: Português (conjunções e conectivos). Não cobrar.

## Aberto, sem pressa

- **"Sem pasta" e Drive:** a ferramenta está pronta no app; quem executa é ele (`.claude/rules/backup.md`).
- **Desenho nativo da nota:** etapas seguintes (aumentar `tileCap`, envio só do visível, gestos no nativo) em `docs/nativo.md`. Nada combinado.
- **Tarefa agendada do Sentry** (todo dia ~21h50): ver `docs/relatorios.md`.
- **Ideias não feitas:** moldura e cantos arredondados das imagens do Notewise (campos 7 e 9 → `e.frame`); "Melhorar escrita" na página inteira; alarme do cronômetro com o app fechado sem o app nativo (fora do alcance do PWA).
