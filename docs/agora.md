# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **Pronto no branch, falta ele autorizar a publicação:** v2.47.0 (retas em qualquer ângulo com ímã, `js/linesnap.js`; forma sem piscar ao soltar um ponto, `NatInk.resync`). Só web, sem APK novo.
- **Em andamento (v2.48.0, pedido de 25/12):** (1) FEITO: palavra visível na barra sempre aceita o toque (`Spell.dim/relit/barCheck/since`). (2) Concordância: medido nas notas dele, a destacada errava a flexão em 50% com metade da palavra; com o Tucano-160m (Hugging Face `TucanoBR/Tucano-160m`, Apache-2.0) cai a ~15%. Ele autorizou ser NATIVO com APK novo. Falta: motor em C (`android/app/src/main/cpp`), ponte, `Spell` usar a nota do modelo, hospedar o arquivo do modelo (~100 MB) numa Release, e ele autorizar a publicação.
- **Publicado na `main`:** v2.46.0 (25/12/2026; APK continua o 1.0.51): "Minha letra" escolhida sozinha pelas notas (`js/handmodel.js`), pingo do i na tela, espaços e grossura da escrita gerada iguais aos dele. A limpeza de PDFs e imagens sem uso (v2.41.0) quem executa é ele. Se o app travar depois de parado, olhar `tar` no relatório.
- **Pastas repetidas do Drive:** ele tirou o Traço antigo do navegador em 25/12. Falta rodar "Arrumar o Drive" para sair com as 4 vazias. Se nascer pasta nova depois disso, a causa é outra.
- **Em andamento:** questões do TEC para a PF (skill `tec`; plano e listas no Drive dele, Traço Notas › IA). Ele imprime pela extensão do Chrome (o computador não roda o Claude Code) e sobe ao Drive; a nuvem confere, limpa e devolve na pasta da matéria. Contabilidade/escrituração feita em 23/12: 78 impressas, 39 repetidas, 23 prontas e 16 separadas para depois. O assunto se esgotou com esses filtros; a sobra vai para Português.
- **Pausado por ele (23/12):** achou trabalhoso pela extensão; retoma quando estiver no computador dele, com `claude --chrome` e `/tec`. Próximo: Português (conjunções e conectivos). Não cobrar.

## Aberto, sem pressa

- **"Sem pasta" e Drive:** a ferramenta está pronta no app; quem executa é ele (`.claude/rules/backup.md`).
- **Desenho nativo da nota:** etapas seguintes (aumentar `tileCap`, envio só do visível, gestos no nativo) em `docs/nativo.md`. Nada combinado.
- **Tarefa agendada do Sentry** (todo dia ~21h50): ver `docs/relatorios.md`.
- **Ideias não feitas:** moldura e cantos arredondados das imagens do Notewise (campos 7 e 9 → `e.frame`); "Melhorar escrita" na página inteira; alarme do cronômetro com o app fechado sem o app nativo (fora do alcance do PWA).
