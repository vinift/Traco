# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Máximo de umas 25 linhas.

- **`main` = v2.101.1** (questões conforme a leitura: `Guia.part`/`wait`, `T.wt`, `qpag.json`; todas as matérias do plano mapeadas, as de fora quando entrarem: `docs/leitor.md`). Símbolo de ligação: `Vivo.mark` (Traço), `sinal` e `Vivo.n` (Leitor). O Leitor só conta com o cronômetro em Estudo (`Vivo.clock` → `le`; lá, `corre`) e se atualiza sozinho (não mandar fechar e abrir, salvo mudança no arquivo `leitor`). Recorte do Leitor no caderno: não chegou → `Vivo.on` e `recortes/` nos dados do Leitor; não coloca → `Recorte.put` (`js/recorte.js`). Não visto no tablet daqui. Cores e títulos ampliados para as 6 matérias novas da PF (`js/groups.js`): quem cria os grupos é ele, em ⋮ › Cores e títulos. Se relatar cor errada: `Groups.C`, `twos`, `styles`. **Nada pela metade: ele está usando e testando; comece pelo que ele pedir.** APK 1.0.57 (Bluetooth) instalado no tablet.
- **Em outra conta:** ligar o GitHub (`vinift/Traco`) e, para mexer no Leitor ou no tablet, o notebook pelo Remote Control (pasta `~/traco-ponte`; tablet no cabo, `docs/ponte.md`). O Leitor fica no notebook, `~/leitor-estudos` (`LEIA-ME.md`, histórico em git local), com cópia diária no Drive dele.

## O que foi montado em 31/12 (o sistema de estudo)
- **Como funciona:** o Traço (tablet) manda no dia; o Leitor (computador) mostra o que fazer agora e abre na página. Ele lê no Leitor e escreve o resumo no caderno; terminou a aula, as questões entram sozinhas; na revisão, primeiro os cartões do que mais cai. O porquê de cada escolha: `docs/leitor.md`; o que caiu nas provas: `docs/prova.md`.
- **Plano "Férias totais"** (1 a 10/01) no tablet, montado por plano pronto (`traco_ia: agenda`, `js/guia.js`); depois volta sozinho o de férias, e o Foco quando as férias acabarem. Cópia do anterior: `~/traco-ponte/tmp-claude/plano-antes-*.json`.
- **Férias, Foco e Recuperação refeitos em 01/01/2027** (ele autorizou: "pode tomar as decisões"), mesmo tempo por dia: critério em `docs/prova.md`; números e simulação só no notebook. Cópia do anterior: `~/traco-ponte/tmp-claude/plano-novo/antes-2027-01-01.json`. **Rever quando acabar a teoria de Contabilidade** (previsto para abril): o tempo dela vai para Estatística e Informática.
- **Se ele relatar algo, onde olhar:**
  - Leitor e tablet não se falam na hora → `js/vivo.js` (`Vivo.on`, `Leitura.g.v`) e `vivo.py` (porta 8796; os dois na mesma rede e abertos). Reserva: Drive, `js/leitura.js`.
  - Dia errado no Leitor → `Vivo.model` (Traço) e `prontos` (`app.js`). Páginas do dia erradas → `Guia.today`/`theory`, `S.pgh` (ritmo, `Guia.learn`), `S.ordA` (ordem).
  - Questões da aula não entraram → `Guia.auto`/`done`/`Q`; aula com mapa → `Guia.part`/`H` e `T.wt`. Questão sem gabarito ou comentário trocado → `Estr.parse` (conferir com os scripts de `~/traco-ponte/analise/`, `LEIA-ME.md` lá).
  - Cartão estranho na frente → `CAIU_PF` e `PFoco.cardW` (`js/pfoco.js`).
  - "Anote" ou "só marque" errado → Informática: `incidencia.py`; outras: `caiu.json`, feito de `~/traco-ponte/analise/caiu/mapa.txt` (assunto × provas). Tela: `faixa`, `tarjas` (`app.js`).
  - Marca-texto torto ou faltando letra → `alinha`, `encaixa` (`app.js`) e `palavras` (`leitor_dados.py`).
  - Voltar o Leitor atrás: `git log --oneline` em `~/leitor-estudos`.
- **A fazer quando chegar a hora:** nos planos novos RL só tem questões e revisão: a aula 09 (geometria, zero nas provas) ficou sem tempo de leitura, pôr no fim; Administrativo 00, 02, 05 e 06 contam questão como teoria (`Guia.theory`): corrigir antes de entrarem no plano; ao montar plano, conferir quantas questões sobram em cada caderno. Contagem e probabilidade (uns 9 dos 30 itens de RL) só estão nas aulas 06 e 07 de Estatística.
- **Leitor no notebook da empresa, para 11/01/2027:** teste de Bluetooth pronto (v2.99.0); falta ele rodar lá e mandar o resultado (passos na agenda dele, dia 11/01; dá para ensaiar antes no Mint). Não cobrar antes. Só então construir. Plano em `docs/leitor.md`, passo 4.
- **Drive do notebook caindo 1 h depois de ligar** (01/01): o relógio liga 3 h adiantado (`RTC in local TZ`); passado a ele `sudo timedatectl set-local-rtc 0`. Se repetir, conferir `timedatectl`.
- **Próximo do plano, só se ele pedir:** imagem do cronograma a partir do plano; "anote ou marque" em Administrativo e Direitos Humanos, quando entrarem no plano.

- **Vigia das aulas baixadas:** desligado, ele já baixou tudo (31/12); não religar sem ele pedir.

## Mais antigo, sem reclamação = resolvido (`achar.sh -v X.Y.Z` traz as funções)
- **Imagem em branco na nota** (v2.85.2): se voltar, `estado.imagens` no relatório (`'loading'` = o arquivo não abre; `enviada` > 0 e em branco = perdeu no Android, `InkLayer.sprite`).
- **Travadas de ~1,9 s** (30/12): suspeita de memória, não provada. Se repetir: `pss`/`livre` e vão entre amostras `s`; depois, reduzir no nativo (`CAP`, figurinhas, `Lm` fechar antes dos 4 min).
- **Aula 08 de RL pelas questões** (v2.76.2): Estudar de RL abre "Questões da aula 08" até acabar; caso único (`S.estNote`, `Tec.estOf`/`estEnd`).
- **Ponto depois de rabiscar para apagar** (v2.76.3): se voltar, `Native.inkDrop`, `InkView.clearUi` (no próximo APK, limpar também a camada guardada).
- **Escrita piscando** e **rolagem com zoom** (26 e 27/12): `memoria.paginaNativa.escrita` e `gfx` no relatório; `InkLayer.kt` → `ovDiv`, `CAP`, `OV_WHOLE`/`IDLE_MS`.

## Depende dele, não cobrar
- Folha Extra nas notas das matérias; 5 subgrupos do 3º período (⋮ › Cores e títulos); limpeza de PDFs sem uso; "Arrumar o Drive" (4 pastas vazias); revisão das semanas de Foco.
- **Questões do TEC** (skill `tec`): pausado por ele em 23/12, achou trabalhoso; próximo seria Português (conjunções e conectivos).
- Reel e carrossel: `docs/reels.md`.

## Aberto, sem pressa

- **"Sem pasta" e Drive:** a ferramenta está pronta no app; quem executa é ele (`.claude/rules/backup.md`).
- **Desenho nativo da nota:** etapas seguintes (aumentar `tileCap`, envio só do visível, gestos no nativo) em `docs/nativo.md`. Nada combinado.
- **Tarefa agendada do Sentry** (todo dia ~21h50): ver `docs/relatorios.md`.
- **Ideias não feitas:** moldura e cantos arredondados das imagens do Notewise (campos 7 e 9 → `e.frame`); "Melhorar escrita" na página inteira; alarme do cronômetro com o app fechado sem o app nativo (fora do alcance do PWA); caminho reserva de atualização (se o GitHub Pages parar, o app buscar a versão direto do repositório): oferecido em 30/12, ele preferiu só esperar.
