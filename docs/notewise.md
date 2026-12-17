# Formato do Notewise

(Movido do CLAUDE.md em 17/12/2026, v2.24.0. Leia quando a tarefa mexer nesta parte; ao mudar regra/arquitetura daqui, atualize ESTE arquivo.)

## 8. Formato do Notewise (descoberto por engenharia reversa)

`.notewise` = ZIP com `note`, `page/<id>`, `image/<id>`, `pdf/<id>`; `note` e `page` são protobuf em base64. Página 3480×4000 un. (300 dpi) → 1000 px de largura no Traço.
Elemento da página (campo 4): 3 = matriz, 4 = traço, 5 = marca-texto, 6 = forma, 7 = imagem, 8 = texto, 11 = tabela, 14 = comentário.
Imagem (campo 7): 1 = id, 2 = retângulo da imagem inteira {1:x1,2:y1,3:x2,4:y2}, **4 = recorte visível** (mesmo referencial), 7 = {1: cor, 2: largura} (provável moldura), 9 = int (0/8/25/30, provável raio do canto), 10 = opacidade, 6/8 = ints desconhecidos, 3 = bytes (raro, desconhecido).
Imagem no Traço: `{type:'image', x, y, w, h, blobId, rot?, crop?: {x,y,w,h}}` — `crop` em frações da imagem original; `x/y/w/h` é a caixa visível.
