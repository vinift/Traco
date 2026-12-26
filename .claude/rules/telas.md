---
paths:
  - "js/{today,shelf,library,report,studyreport,aihub,timer,pane,conf,quick,planui,revui,revday,notemenu,ui}.js"
  - "css/**"
---
# Telas: decisões dele (não desfazer sem perguntar)

Regras do visual (dez/2026): pouca caixa e pouca cor de fundo, ícone com nome nas ações, só ícones no topo, opções raras no ⋮, sem emoji, movimento curto (0,1–0,3 s) e nada animado ao abrir o app. Animação só com `transform`/`opacity`. Peças prontas: fim de `docs/arquitetura.md`.

- **Hoje** (v2.29, `today.js`): lista por matéria sem caixas, sem barra lateral, topo só com ícones, cronômetro GRANDE no lugar do título enquanto em uso. Frase do dia, "Esta semana", versões e sincronização saíram da vista (versão/APK/backup só com novidade ou erro; "Verificar atualização" no topo das Configurações).
- **Revisão, erros e cartões no Hoje seguem o plano** (v2.44.1, 24/12/2026): só aparecem nos dias em que estão no plano, ou quando ele troca o tempo de questões por revisão ou erros (acabaram as questões, ou ainda não viu a matéria: `StudyPlan.endPop`), e com esses minutos (lista, barra, "Faltam", cronômetro). Não estimar tempo por fora do plano.
- **Tempo convertido no Hoje** (v2.53.0, 25/12/2026): questões que viraram revisão, estudo ou erros aparecem como DESENHO (bloco com seta + ícone do destino + minutos + ✓; etiqueta "+22 min" na linha Revisar). A frase explicando embaixo do nome foi recusada: ele quer identificar sem ler. Feito mostra o nome da atividade com ✓, não "Feito"/"Acabaram".
- **Progresso da atividade** (v2.50.0, 25/12/2026): linha fina na pílula do cronômetro e barra com quanto falta no painel. No Hoje, revisão = botões Cartões, Erros e Reler (nas matérias com revisão própria, Cartões e Reler ficam na linha dela).
- **Pastas** (v2.38, `shelf.js`, "pastas abertas na mesa"): pastas principais abertas lado a lado, com pastas e notas dentro; tocar na aba entra, a seta volta; "Abertas por último" embaixo. A linha com PF, Direito e Outros em cima foi recusada no uso, e a lista que abre em si também (não voltar). Segurar seleciona; sem barra lateral. Capas dos cadernos: lápis = questões (cor da matéria), volta = erros (laranja).
- **Relatório** (v2.31, `report.js`): três partes, Ritmo, Acertos e Dias, com os nomes em cima; o resto no ⋮. No Ritmo (v2.51, pedido de 25/12/2026), tocar na barra abre o dia embaixo do gráfico, matéria por matéria nas cores delas (cheio = feito, claro = falta), também nos dias e semanas que ainda vêm, com animação; no gráfico em si só entra o que já foi feito (ele recusou o que falta em tom claro). Um gesto = um significado: arrastar a tela troca o período, arrastar no gráfico lê o dia, puxar as pontas da sessão muda o horário; aviso sai com "Depois". Sem botão de flashcards. Revisão de matéria além da meta dela vai para a Revisão geral e conta UMA vez (`c.vx`). Sessões (v2.28.1): blocos de `sessBlocks` (pedaços < 2 min no vizinho, mesmo tipo seguido junta), linha do tempo do dia, chips/−5/+5/"Juntar com a anterior", mais recente em cima.
- **IA e flashcards** (v2.33, `aihub.js`): três partes, Orientação, Cartões e Pedidos. Tela de estudar: a cor da matéria no cartão (faixa lateral, verso tingido, próximos cartões na cor deles) NÃO sai: é por ela que ele reconhece a matéria.
- **Estudar flashcards** (v2.40.8): o cartão acompanha o dedo por rolagem nativa (não voltar ao `pointermove`) e vira em 3D para mostrar a resposta, com a pergunta à vista no verso.
- **Progresso** (v2.40.7): tarefa rápida (cadernos de questões) = pílula fina (`Progress` com `mini: true`); janela completa só para o que pede atenção (Drive, restaurar, exportar) ou erro.
- **Cronômetro** (v2.34, `timer.js`): cresce da pílula tocada; não vira janela no meio nem lateral.
- **Folhas da nota** (`pane.js`): Páginas/Sumário/Busca à esquerda, menu e Exportar à direita. **Configurações** (`conf.js`) em duas colunas; tamanho da interface é escala contínua (70–120%), separada do tamanho das barras.
- **Plano de estudos** (v2.37, `planui.js`): sete dias lado a lado, segurar e arrastar muda ordem e dia; Ciclo separado. **Revisão** (`revui.js`): uma tela só para plano de revisão, ontem e hoje e erros.
