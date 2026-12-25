---
paths:
  - "js/{cards,coach,ai,aitools,aihub,tec,tecui,estr,revplan,revui,studyplan,planui,pfoco}.js"
---
# Estudo: decisões dele (não desfazer sem perguntar)

- **Flashcards:** estudar SÓ pelo painel inicial (não espalhar botões). FSRS (`FSRS` no util.js) com lembrança-alvo 85%; novo acertado ≥ 7 dias; volta espalhada (`Cards.spread`: faixa ×0,88–×1,25, dia mais vazio) para não repetir o dia de uma semana antes.
- **Revisão e erros pelo TEMPO do plano** (v2.28): cota diária = minutos do plano ÷ ritmo medido (flashcards: 65% do tempo de revisão, `S.fcPace`; erros: `Tec.errPace`); o que não cabe fica para os próximos dias. Revisão = flashcards + reler notas (questões saíram da revisão).
- **Caderno de erros:** errou volta em 3 dias, acertou com dúvida em 7, acertou sem dúvida SAI de vez (sem FSRS nas questões); pega a cota no 1º acesso do dia (`bank.day`). Caderno do TEC montado se refaz ao sair só com as não respondidas (`Tec.leave`/`autoTrim`).
- **Onde abre** (v2.40.6): caderno refeito ao sair → 1ª questão por fazer; nota olhada pelo flashcard/revisão/busca sem escrever → última página escrita.
- **Grupos de itens** (v2.48.1): ao abrir o caderno, cada grupo começa no 1º item por fazer, nunca no último visto (`Tec.gFirst`).
- **Repetidas** (v2.40): a mesma questão (TEC, aula ou dois cadernos) entra uma vez só; respondida ou feita à mão no PDF da aula não volta ao importar. Só vale o item inteiro igual (`Estr.twSame`), nunca "parecido". As da própria aula feitas à mão também saem, em todas as matérias (v2.40.2); só ficam as trazidas com "Trazer também as que já fiz".
- **Revisão de ontem e hoje** (v2.28.1): temas para reler por matéria, sem lista de questões.
- **Cadernos** (v2.35, `tecui.js`): folha contínua com enunciado preso no alto enquanto escreve no rascunho (não a "uma por vez"); Termos, Refazer e Fixar o enunciado (alfinete, v2.40.3) são botões na questão só com o ícone; o enunciado preso tem X para tirar; rascunho, dividir e agrupar ficam. Etiquetas dos itens de grupo ("7 8", `gboxEls`): ele GOSTA, não tirar; sempre menores e mais leves que o número da questão (v2.40.4).
