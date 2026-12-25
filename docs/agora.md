# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **Publicado na `main`:** v2.44.1 (24/12/2026; APK continua o 1.0.51): revisão, erros e cartões no Hoje só pelo plano do dia ou por troca de questões; aviso nas questões de Português sem o texto; ferramenta de texto refeita (`js/textbox.js`, v2.42) e degradê em textos, molduras, formas e tabelas. A limpeza de PDFs e imagens sem uso (v2.41.0) quem executa é ele. Se o app travar depois de parado, olhar `tar` no relatório.
- **Em andamento (25/12): corretor e sugestões da escrita** (`js/spell.js`; nada mudou no código ainda). Pedido dele, 7 itens: marcas falsas; i/j lidos errado; ç; "(" lido como l; voltar a **barra solta** de sugestões (v2.22.3, commit `afdc9ba`, sem o pisca corrigido na v2.23.2); tema e cores da barra nas Configurações; dois botões separados (corretor e sugestões) sem o toque de segurar vazar, ocupando pouco.
  - **Decisões dele (25/12):** na dúvida, não marcar; "Ignorar" vale para a nota inteira (não para sempre); nunca marcar nomes próprios (maiúscula no meio da frase) nem termos técnicos/estrangeiros; conferir ao mudar de linha ou pausar ~3 s. Palavra dos PDFs de aula conta como certa.
  - **Causas medidas** (leituras guardadas na nota de Contabilidade: 131 marcas em 1.636 palavras, quase todas falsas): (1) ele escreve acento, ç e pingo, a leitura é que perde → conferir nos traços se a marca existe antes de cobrar; (2) `Spell.seg` trata o ç como acento em cima e descarta toda palavra com ç (0 amostras em "Minha letra"); (3) o dicionário só tem a forma básica das palavras raras ("extrínseco" sim, "extrínsecas" não): gerar as formas do VERO (`dictionary-pt` no npm, 2,7 milhões) num filtro de Bloom; (4) parêntese colado vira "l" ("lobrigatórias"). Ideia: comparar a letra em dúvida com as amostras da "Minha letra".
  - **Falta:** linguagem de lógica (p → q, ~p ∨ q) também é marcada; ele vai mandar a nota de Raciocínio Lógico mais leve (o conector do Drive não baixa mais de 10 MB).
- **Em andamento:** questões do TEC para a PF (skill `tec`; plano e listas no Drive dele, Traço Notas › IA). Ele imprime pela extensão do Chrome (o computador não roda o Claude Code) e sobe ao Drive; a nuvem confere, limpa e devolve na pasta da matéria. Contabilidade/escrituração feita em 23/12: 78 impressas, 39 repetidas, 23 prontas e 16 separadas para depois. O assunto se esgotou com esses filtros; a sobra vai para Português.
- **Pausado por ele (23/12):** achou trabalhoso pela extensão; retoma quando estiver no computador dele, com `claude --chrome` e `/tec`. Próximo: Português (conjunções e conectivos). Não cobrar.

## Aberto, sem pressa

- **"Sem pasta" e Drive:** a ferramenta está pronta no app; quem executa é ele (`.claude/rules/backup.md`).
- **Desenho nativo da nota:** etapas seguintes (aumentar `tileCap`, envio só do visível, gestos no nativo) em `docs/nativo.md`. Nada combinado.
- **Tarefa agendada do Sentry** (todo dia ~21h50): ver `docs/relatorios.md`.
- **Ideias não feitas:** moldura e cantos arredondados das imagens do Notewise (campos 7 e 9 → `e.frame`); "Melhorar escrita" na página inteira; alarme do cronômetro com o app fechado sem o app nativo (fora do alcance do PWA).
