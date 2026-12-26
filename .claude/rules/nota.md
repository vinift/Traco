---
paths:
  - "js/{editor,tables,align,linesnap,bucket,geom,render,navigation,natpage,tiles,native,toolbar,shapeedit,crop,fade,groups,colorpicker,split,beautify,ocr,spell,spellink,handmodel,lm,palmcal,bugreport,richtext,textbox}.js"
  - "android/**"
---
# Nota (escrita, formas, gestos): decisões dele e cuidados

- Zoom, memória, palma e rolagem foram ida-e-volta: antes de mudar, `achar.sh` pela função e leia o porquê no histórico.
- **Tela cheia** (v2.24.1): entra ao escrever com a caneta ou com toque duplo numa área vazia; sai só tocando no topo; sem botões e sem aviso.
- **Previsão do traço** (`S.inkPredict`) fica ligada.
- **Caixa de texto** (v2.42.0, pedido de 24/12/2026: "mudar o tamanho" e "a caixa sempre de acordo com a escrita"): canto = tamanho da letra, lado = largura, altura sempre a do texto; nunca caixa com sobra ou texto para fora. Com o dedo, 1º toque seleciona e 2º edita (para ajustar sem abrir o teclado). O botão T da seleção abre só a barra; o teclado só vem ao tocar no texto (v2.42.1).
- **Cores e títulos por disciplina** (v2.54.0, pedido de 26/12/2026): T1, T2 e degradê são do GRUPO da pasta (a nota só foge se ele mudar nela). Padrão dele: preto no texto, T1 na cor da capa (2,8), T2 numa cor que combina (2,3), degradê entre as duas, vermelho no fim. Posso sugerir cores fora do padrão dele, mas nunca com contraste ruim na folha (mínimo 4,5).
- **Degradê num lugar só** (v2.54.0): aba "Degradê" da janela de cor; não voltar com botão próprio na barra da seleção nem na do texto. A aba tem os mesmos cartões da Paleta (Grupo atual, Recentes, Sugestões) e os Recentes incluem degradês, em qualquer lugar que use o seletor (v2.57.0).
- **Tamanho da folha** (v2.59.0, pedido de 26/12/2026): padrão 3480 × 4000, muda por nota; a letra NUNCA muda de tamanho com a folha (mesmo zoom ao abrir, `Editor.homeZ`); cresce para a direita e para baixo em quadradinhos inteiros (`js/sheet.js`). Quem muda as notas que já existem é ele, pelo app. Não usar o nome Notewise nos modelos.
- **Mais de uma escrita por célula** (v2.58.0, pedido de 26/12/2026): cada uma com a sua guia, dividindo a altura; a linha cresce só se faltar espaço (`cells[k].ln`, `Editor.cellLines`, `cellNewLine`).
- **Barras da tabela com nome embaixo do ícone** (v2.58.0, "confuso de entender o que é o que"): poucos botões; linha, coluna e o resto em menus. Não voltar a encher de ícones.
- **Tabela se ajusta à palavra do app** (v2.57.1, relato de 26/12/2026): sugestão, apagadinha e corretor fazem a linha crescer como a caneta; passou do lado, a coluna alarga (`Editor.tableWord`).
- **Cor da tabela** (v2.57.0): vale para a tabela inteira, título junto.
- **Tabela** = formato `tv: 2` (v2.6).
- **Alinhamento:** o antigo (`snap1`/`setGuides`) saiu de vez (v2.4). Com a caneta e com o 2º dedo, mover é sempre livre (v0.25; confirmado em 23/12/2026: a caneta não alinha). Escrita à mão não gruda em formas, só no meio da página e na célula da tabela (v1.77).
- **Linhas retas** (v2.47.0, pedido de 25/12/2026): qualquer ângulo é permitido; os comuns (0/90, 45, 30/60) e as outras linhas (ponta, em cima, paralela, perpendicular) só têm preferência, como um alinhamento. Nunca voltar a travar em passos de 15° (`js/linesnap.js`).
- **Escrita nativa:** a camada de cima só pode sair depois que o Android confirma (`_mvHold`, `NatInk.ready`). O número dele (`applied`) sobrevive à recarga da página: por isso o `NatInk.resync`.
- **Corretor da escrita** (v2.45.0, escolhas de 25/12/2026): na dúvida NÃO marca (só erro claro); "Ignorar" vale para a nota inteira, não para sempre; nunca marca nome próprio (maiúscula no meio da frase) nem termo técnico/estrangeiro; confere ao mudar de linha ou depois de 3 s sem escrever; fórmula de lógica e conjuntos fica fora. Ele não escolheu tirar abreviações nem palavras curtas.
- **Barra de sugestões** solta, onde ele deixar, com tema e cores nas Configurações (v2.45.0; dentro da barra de espessuras "ficou ruim"). Não pode piscar: largura fixa, a caneta só apaga as palavras. Palavra visível na barra tem de aceitar o toque, sempre (v2.48.0, relato de 25/12/2026): tocar fora não desliga nada; se não vale mais, some.
- **Sugestões pelo sentido da frase** (v2.48.0, pedido de 25/12/2026: "errando um pouco e não concordando em gênero e número… tentar refazer usando um bom modelo"; ele autorizou ser nativo, com APK novo): quem ordena é o modelo (`js/lm.js`); não voltar a empilhar regras de frequência por cima. As regras antigas (`Spell.lmScore`) só valem sem o modelo.
- **Palavra apagadinha na folha** (v2.49.0, pedido de 25/12/2026; tinha saído na v2.22 porque errava): barra, folha ou as duas, ele escolhe. Quando corrige uma letra, mostra o final e o toque reescreve a palavra inteira; a próxima palavra só depois de completar (padrão). Ele quis os ajustes: certeza, mínimo de letras, sumir sozinha, quem toca e cor. Some na hora em que a caneta escreve; ponto final colado na última letra é ponto final (`js/ghost.js`).
- **Corretor e sugestões** são dois botões na barra lateral, numa cápsula que ocupa 1,5 botão. Janelinha de segurar só abre ao soltar (`UI.holdBtn`).
- **"Minha letra"** (v2.46.0, pedido de 25/12/2026): ele não quer apagar letra errada à mão; o app escolhe os modelos pelas notas dele (`js/handmodel.js`). Letra, espaço entre letras e entre palavras e grossura da escrita gerada seguem a escrita dele, medida.
- `Spell`: não criar método `words`; o estado da barra é `sbar` (`strip` é tirar acento). Mudou a decisão (`verdict`, `inkOf`, `fit`)? Meça de novo com escrita real antes de publicar.
- **Geometria em dois lugares:** mudou o traço/modelo na web (`geom.js` `penRadii`/`splinePts`/`buildRadiiPath`/`buildPolyPath`, `render.js` `drawTemplate`, `editor.js` `drawPageSep`) ou a estabilização (`addDrawPoint`/`mapPressure`/`penRadius`)? Mude também no Android (`page/InkLayer.kt`, `ink/StrokeFilter.kt`).
