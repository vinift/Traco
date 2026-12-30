---
paths:
  - "js/{cards,coach,ai,aitools,aihub,tec,tecui,estr,revplan,revui,revday,reread,studyplan,planui,pfoco}.js"
---
# Estudo: decisões dele (não desfazer sem perguntar)

- **Flashcards:** estudar SÓ pelo painel inicial (não espalhar botões). FSRS (`FSRS` no util.js) com lembrança-alvo 85%; novo acertado ≥ 7 dias; volta espalhada (`Cards.spread`: faixa ×0,88–×1,25, dia mais vazio) para não repetir o dia de uma semana antes.
- **Revisão e erros pelo TEMPO do plano** (v2.28): cota diária = minutos ÷ ritmo medido (`S.fcPace`, `Tec.errPace`); o que não cabe fica para os próximos dias.
- **Cartões, erros e releitura** (v2.50.0, escolha de 25/12/2026, `js/revday.js`): Revisão + Erros do plano são UM tempo só, perto de 40/40/20, ajustado pelo pendente, nunca acima do total do dia. Avisa ao bater cada parte (quantidade ou tempo), sem parar o cronômetro. Reler é sempre a menor parte. Ele não quis botão para espalhar a revisão do Foco: ajusta à mão.
- **Sobra curta = só flashcards** (v2.74.0, pedido de 30/12/2026): questões ou estudo encerrados com menos de 15 min de sobra (`RevDay.SHORT`) que vão para a revisão geral viram só cartões, por cima da divisão do dia, sem mexer em erros e releitura (`RevDay.isQ`/`quick`).
- **Revisão e erros são gerais** (v2.52.1, relato de 25/12/2026): Reler, cartões e erros nunca herdam a matéria do cronômetro nem a da nota aberta; só contam numa matéria se o plano de hoje tem revisão dela. Use sempre `StudyTimer.review`, nunca `setQ('v')` solto.
- **Ciclo** (v2.50.0): 3 semanas de Foco e 1 de Recuperação; começa sozinho quando o período de férias acaba.
- **Caderno de erros:** errou volta em 3 dias, acertou com dúvida em 7, acertou sem dúvida SAI de vez (sem FSRS nas questões); pega a cota no 1º acesso do dia (`bank.day`). Caderno do TEC montado se refaz ao sair só com as não respondidas (`Tec.leave`/`autoTrim`).
- **Onde abre** (v2.40.6): caderno refeito ao sair → 1ª questão por fazer; nota olhada pelo flashcard/revisão/busca sem escrever → última página escrita.
- **Grupos de itens** (v2.48.1): ao abrir o caderno, cada grupo começa no 1º item por fazer, nunca no último visto (`Tec.gFirst`).
- **Repetidas** (v2.40): a mesma questão (TEC, aula ou dois cadernos) entra uma vez só; respondida ou feita à mão no PDF da aula não volta ao importar. Só vale o item inteiro igual (`Estr.twSame`), nunca "parecido". As da própria aula feitas à mão também saem, em todas as matérias (v2.40.2); só ficam as trazidas com "Trazer também as que já fiz".
- **Releitura** (v2.52.0, pedido de 25/12/2026, `js/reread.js`; no lugar de "Ontem e hoje"): separada por dia, com os temas de cada matéria no tempo de releitura daquele dia; primeiro os cartões que ele não lembrou, depois questões erradas, depois o escrito ontem e hoje. Lê na própria tela, em sequência, sem ele trocar de matéria nem calcular tempo; no fim do tempo avisa e espera.
- **Cadernos** (v2.35, `tecui.js`): folha contínua com enunciado preso no alto enquanto escreve no rascunho (não a "uma por vez"); Termos, Refazer e Fixar o enunciado (alfinete, v2.40.3) são botões na questão só com o ícone; o enunciado preso tem X para tirar; rascunho, dividir e agrupar ficam. Etiquetas dos itens de grupo ("7 8", `gboxEls`): ele GOSTA, não tirar; sempre menores e mais leves que o número da questão (v2.40.4).
- **Questões de uma aula** (v2.76.0, pedido de 30/12/2026): "Fazer agora" põe a aula na frente do caderno da matéria, sem caderno separado e sem esconder as outras; uso raro, então mora só no ⋮ da aula.
- **Estudar uma aula pelas questões** (v2.76.2, 30/12/2026): caso único da aula 08 de RL, a pedido; sem botão, opção nem tela. Outra vez, só se ele pedir: `separar-aula.js` na skill `tablet`. Exigência dele: no futuro elas são questões comuns ("Todas de novo" no caderno normal, caderno de erros); por isso a aula fica em `srcs` do caderno normal e nada vai para `tecDrop`.
- **Cor da matéria no caderno de erros** (v2.78.0, pedido de 30/12/2026: "para eu saber qual matéria que eu estou fazendo agora"): a cor da capa da pasta, em faixa na margem e no nome. O nome escrito e a faixa até o fim do rascunho foram ideia minha.
- **Comentário** (v2.77.2, 30/12/2026): ele olha mesmo quando acerta; toda questão respondida precisa de um caminho à vista para o comentário (aula = recorte; TEC = abre no TEC).
- **Como fiz antes** (v2.79.0, pedido de 30/12/2026): também antes de responder, pelo ícone ao lado das estrelas e pelo ⋮. A escrita antiga continua sem aparecer sozinha na questão (v1.31.2: sem spoiler); só abre quando ele toca.
- **Segurar = com dúvida** (v2.79.1, relato de 30/12/2026): o toque comum nunca pode mostrar o amarelo nem ficar sem resposta; se ele achar demorado ou rápido, mexer só em `TecUI.HOLD0`/`HOLD`.
- **Itens do mesmo enunciado** (v2.80.0, relato de 30/12/2026: pulava sem perceber): sempre dizer quantos são e quantos faltam, e oferecer "Próximo item" depois de responder; o botão foi ideia minha e não passa sozinho.
