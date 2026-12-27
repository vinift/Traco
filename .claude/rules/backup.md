---
paths:
  - "js/{drive,tidy,localbak,store,bg-sync,pack,pack-worker}.js"
  - "sw.js"
---
# Backup e Drive: decisões dele e cuidados

- "Minha letra" (meta 'myHand') NUNCA pode se perder (vai no backup). Meta nova de dados do usuário → incluir no `Drive.configPack`.
- **"Sem pasta" e Drive** (v2.32.0, `tidy.js`): quem executa é ele, no app: 1º "Conferir repetidas" (Pastas → Sem pasta), 2º "Arrumar o Drive". Pasta que o Google recusa (403 `appNotAuthorizedToChild`) é pulada e listada para ele apagar à mão (v2.32.1). Origem: 45 notas de duas importações antigas (14 e 15/11) com pastas que não existem mais, **que só existem no tablet**, e duas árvores no Drive (23/11 e 11/12) mais pastas vazias de 20/12. O conector do Drive não pode mover nem apagar nada ali, só o app.
- **Pendência do Drive** (v2.40.9): só sai da lista (`ok` no `_sync`) se a marca é a mesma de quando o envio começou; nota restaurada da Lixeira volta a ser marcada (a pasta dela foi para a lixeira do Drive).
- **Anexos sem uso** (v2.41.0, `Leftover` no tidy.js): sempre com lista antes, quem apaga é ele. Apagar anexo só por `Store.dropBlob`. Dado novo que cite um anexo fora de notas/meta/configurações precisa entrar no `scan`.
- **Pasta repetida no Drive** (v2.45.0, relato de 25/12/2026): pasta só nasce por `Drive.folderFor(nome, pai, marca, chave)`; se a procura falhar, o envio para e tenta depois (nunca cria no escuro). O app aberto assina a pasta raiz (`Drive.mine`, properties `tracoDono`); em segundo plano só envia quem assinou. As vazias que sobraram saem em "Arrumar o Drive" (quem executa é ele).
- **Montagem fora da tela** (v2.64.0, 27/12/2026: ele não quer paliativo para o travamento): trabalho pesado de backup vai no worker (`js/pack-worker.js`), não na linha da tela com pausas. Desde a v2.65.0 também o PDF, o Exportar e as miniaturas.
