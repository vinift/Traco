# Guia de layout e detalhes de interface

Para a sessão que vai fazer o próximo projeto. Junta o que saiu de 8 posts do Instagram salvos pelo Vinicius e o que já foi testado em dois projetos dele: o **Traço** (app de notas em tablet, JS puro) e um **painel web** da faculdade.

## Como usar

- **É um cardápio, não uma lista de tarefas.** Escolha pelo que o projeto faz. Um projeto normal usa de 10 a 20 destes itens.
- Antes de aplicar em tela que já existe, veja o que ela já tem e mostre a ele a lista curta do que vale a pena.
- **Situação de cada item:** `usado` = já funcionou em projeto dele; `não usado` = veio do post e não foi testado; `recusado` = testado ou avaliado e deixado de fora, com o motivo.
- As dicas dos posts são opinião de quem os fez. Onde há fonte melhor, está escrito.

## 1. O gosto dele (vale para qualquer projeto)

Estas não vieram dos posts: são decisões repetidas dele. Comece por aqui.

- Pouca caixa e pouca cor de fundo. A tela inicial mostra só o essencial; o resto vai para uma aba "Mais" ou um menu.
- Pouco texto. Ele quer **identificar sem ler**: ícone, cor, barra ou número em vez de frase explicando.
- Detalhe abre no toque, não fica exposto.
- Um desenho, uma função: nunca o mesmo ícone, nem parecido, para coisas diferentes.
- Um gesto, um significado na mesma tela.
- Sem emoji na interface.
- Movimento curto, de 0,1 a 0,3 s, só com `transform` e `opacity`. Nada animado ao abrir o app.
- Quando algo "ficou pior", ele prefere voltar ao anterior com um ajuste a ganhar uma regra nova.
- Tela nova ou mudança grande passa antes por protótipo.

## 2. Os que mais rendem

Se for escolher poucos, comece por estes.

| Item | Por quê |
|---|---|
| Desfazer no lugar de "tem certeza?" | Tira um toque de toda exclusão |
| Cantos concêntricos | Conserta de uma vez a cara de "montado às pressas" |
| Números de largura fixa | Uma linha de CSS |
| Área de toque de 44 px | Menos erro de toque |
| Pílula que desliza nas abas | O detalhe que mais se nota |
| Menu que nasce do botão | Mostra de onde veio |
| Folha que fecha arrastando, animação interrompível | Faz parecer app de verdade |
| Resposta em menos de 400 ms | Muda a sensação mais do que qualquer animação |

## 3. Layout e forma

**Cantos concêntricos** `usado`. Raio de dentro = raio de fora − folga. Fonte: Apple, WWDC25, sessão 356. Três formas possíveis: raio fixo, pílula (metade da altura) e concêntrica. Não misture pílula por fora com retângulo suave por dentro: o botão da ponta sai da curva. Use poucas variáveis de raio no projeto todo.

```css
.barra{--r:14px;--folga:6px;padding:var(--folga);border-radius:var(--r)}
.barra>button{border-radius:calc(var(--r) - var(--folga))}
```

**Números de largura fixa** `usado`. `font-variant-numeric: tabular-nums` em preço, contador, cronômetro e tabela, para não tremerem.

**Título sem palavra sozinha na última linha** `usado`. `text-wrap: balance` em títulos; `text-wrap: pretty` em parágrafos.

**Área de toque maior que o ícone** `usado`. Alvo de 44 px mesmo com ícone de 20 px.

**Recorte da câmera e barra de gestos** `usado`. `viewport-fit=cover` e `env(safe-area-inset-*)` nas bordas.

**Cantos suaves contínuos** `não usado`. `corner-shape: squircle`; ganho pequeno, e nem todo navegador aceita. Deixe `border-radius` como base.

**Lei de Fitts** `usado`. Alvo grande e perto do dedo ou do cursor. A ação principal fica onde a mão já está.

**Lei de Hick** `usado`. Cada opção a mais atrasa a escolha. Corte o menu; o raro vai para "⋮" ou "Mais".

**Destacar um foco por vez** `não usado`. Se tudo chama atenção, nada chama. Escureça ou apague o resto.

## 4. Movimento

**Quanto mais se usa, menos se anima** `usado`. A ação de cem vezes por dia responde seca; a rara pode ter mais graça. Esta regra vence as outras desta seção.

**Curvas usadas nos exemplos**

```css
:root{--saida:cubic-bezier(.2,.8,.2,1);--mola:cubic-bezier(.3,1.35,.5,1)}
```

**Pílula que desliza nas abas** `usado`. A borda da frente chega primeiro e a de trás alcança. O contêiner precisa de `position: relative`.

```css
.abas{position:relative;display:flex}
.pilula{position:absolute;inset-block:5px;border-radius:99px;background:#f60}
.pilula.dir{transition:right .2s var(--saida),left .36s var(--saida)}
.pilula.esq{transition:left .2s var(--saida),right .36s var(--saida)}
```

```js
function aba(nav,i){
  const b=nav.querySelectorAll('button')[i],p=nav.querySelector('.pilula'),antes=+(nav.dataset.i??-1);
  p.className='pilula '+(antes<0||antes===i?'':i>antes?'dir':'esq');
  p.style.left=b.offsetLeft+'px';p.style.right=nav.clientWidth-b.offsetLeft-b.offsetWidth+'px';nav.dataset.i=i;
}
```

**Interruptor que estica** `usado`. A bolinha alonga enquanto desliza e volta a ser redonda.

```css
.chave i{display:block;width:52px;height:30px;border-radius:99px;background:#888;position:relative}
.chave i::after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:99px;background:#fff;transition:left .3s var(--mola),width .2s}
.chave:active i::after{width:31px}.chave input:checked+i::after{left:25px}.chave:active input:checked+i::after{left:18px}
```

**Menu que nasce do botão** `usado`. Escala a partir do ponto tocado, não do centro. No Traço, sair de 0,82 ficou melhor que de 0,96, que quase não se via.

```css
.menu{animation:nasce .18s var(--saida)}@keyframes nasce{from{transform:scale(.82);opacity:0}}
```

```js
function abreMenu(menu,botao){
  const b=botao.getBoundingClientRect(),m=menu.getBoundingClientRect();
  menu.style.transformOrigin=(b.left+b.width/2-m.left)+'px '+(b.top+b.height/2-m.top)+'px';
}
```

**Animação que se interrompe no meio** `usado`. Ao começar um gesto ou fechar cedo, leia a posição atual, cancele a animação e continue dali. Sem isso, a folha fechada durante a abertura some num quadro só. O código do arrastar, abaixo, já faz.

**Arrastar para fechar** `usado`. Fecha acima de 90 px ou de 0,35 px/ms. Há resistência ao puxar para o lado errado. Coloque numa alça, para não brigar com a rolagem.

```js
function arrastaFecha(folha,alca,fecha){
  let y0=null,t0=0;
  alca.style.touchAction='none';
  alca.addEventListener('pointerdown',e=>{y0=e.clientY;t0=e.timeStamp;alca.setPointerCapture(e.pointerId);
    const agora=getComputedStyle(folha).transform;folha.getAnimations().forEach(a=>a.cancel());folha.style.transition='none';folha.style.transform=agora==='none'?'':agora});
  alca.addEventListener('pointermove',e=>{if(y0===null)return;const d=e.clientY-y0;
    folha.style.transform='translateY('+(d<0?-Math.sqrt(-d):d)+'px)'});
  const fim=e=>{if(y0===null)return;const d=e.clientY-y0,v=d/Math.max(1,e.timeStamp-t0);y0=null;
    folha.style.transition='transform .3s cubic-bezier(.3,1.35,.5,1)';folha.style.transform='';
    if(e.type==='pointerup'&&(d>90||(d>20&&v>.35)))fecha()};
  alca.addEventListener('pointerup',fim);alca.addEventListener('pointercancel',fim);
}
```

**Resistência na borda** `usado`. Passar do fim estica e volta, em vez de travar. É o `Math.sqrt` do código acima.

**Trocar ícone com desfoque** `não usado`. Troca seca parece defeito; com escala e desfoque, parece transformação. Os dois ícones ficam no mesmo lugar e só um tem `.fora`. Evite desfocar área grande: pesa em celular.

```css
.troca{display:grid}.troca>*{grid-area:1/1;transition:opacity .2s,transform .2s,filter .2s}
.troca>.fora{opacity:0;transform:scale(.6);filter:blur(4px)}
```

**Revelar com máscara** `usado`. Um corte que abre é uma entrada mais firme que só aparecer. Bom em barra e número grande.

```css
.revela{animation:abre .6s var(--saida)}@keyframes abre{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}
```

**Transição entre telas** `usado`. `document.startViewTransition(() => trocaTela())`, com queda para a troca direta onde não existir. Curta: cerca de 0,1 s para sair e 0,2 s para entrar.

**Crescer o mesmo elemento** `usado`. O cartão tocado vira a tela, em vez de ser trocado por outra. O olho não perde o objeto.

**Busca que se desenrola** `não usado`. O ícone vira o campo e desliza para o lado.

**Botão que vira progresso** `não usado`. O próprio botão vira a barra e depois volta. Bom para envio e exportação.

**Pulsar ao confirmar** `usado`. Um pulso curto no item salvo, em vez de só escrever "salvo".

**Botão magnético** `não usado`. Inclina para o cursor, e o texto inclina mais. Só com mouse e só no botão principal de uma página de apresentação.

**Inclinar pela velocidade** `não usado`. O objeto arrastado balança conforme a rapidez.

**Coração que enche** `não usado`. Enche como líquido, balança e assenta. Só em curtir ou favoritar.

**Sempre:** respeite quem pediu menos movimento.

```css
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
```

## 5. Resposta e carregamento

**Menos de 400 ms** `usado`. É o limite de Doherty. Se demorar mais, mostre algo antes.

**Tela muda antes do servidor** `usado`. Aplique na hora, grave depois e desfaça se falhar, avisando.

**Mostra o guardado e atualiza por trás** `usado`. Abra com o último dado e troque quando chegar o novo. Diga de quando é.

**Esqueleto no lugar da rodinha** `usado`. Só onde há espera de rede. Use a mesma forma do conteúdo final. No Traço rendeu pouco, porque quase nada espera.

```css
.osso{color:transparent;background:linear-gradient(100deg,#8883 40%,#8886 50%,#8883 60%) 0/220% 100%;animation:brilho 1.2s linear infinite}
@keyframes brilho{from{background-position:110% 0}to{background-position:-110% 0}}
```

**O brilho revela o conteúdo** `não usado`. Em vez de trocar o esqueleto de uma vez, a própria faixa de brilho descobre o conteúdo.

**Imagem borrada enquanto carrega** `usado`. Miniatura esticada até a versão nítida.

**Preparar antes as telas mais abertas** `usado`. Vale para a próxima página provável, não para todas.

## 6. Ações e segurança

**Desfazer no lugar de perguntar** `usado`. O que dá para desfazer sai na hora, com "Desfazer" por uns 8 s. Pergunte só no que é definitivo.

**Segurar para confirmar** `usado`. Para exclusão que pede cuidado. No Traço são 650 ms; soltou antes, a barra volta e aparece "Segure para excluir". Ofereça outro caminho para quem usa teclado.

```css
.segurar{position:relative;overflow:hidden}
.segurar::before{content:"";position:absolute;inset:0;background:#d33a;transform:scaleX(0);transform-origin:left;transition:transform .2s var(--saida)}
.segurar.on::before{transform:scaleX(1);transition:transform .65s linear}
```

```js
function segurar(b,feito,aviso){
  let t=0;
  const solta=()=>{if(t){clearTimeout(t);t=0;b.classList.remove('on');aviso?.()}};
  b.addEventListener('pointerdown',()=>{b.classList.add('on');t=setTimeout(()=>{t=0;b.classList.remove('on');feito()},650)});
  ['pointerup','pointerleave','pointercancel'].forEach(e=>b.addEventListener(e,solta));
}
```

**Menu de comandos (Ctrl K)** `usado`. Uma busca que acha telas e ações. Vale em computador, com muitas telas.

**Mostrar o atalho no botão** `usado`. Só onde há teclado: esconda com `@media (hover: none)`.

**Chave contra envio duplo** `não usado`. Obrigatório em pagamento e pedido: o servidor ignora a segunda chamada com a mesma chave. Desativar o botão não basta.

**Código por SMS preenchido** `não usado`. `autocomplete="one-time-code"` e `inputmode="numeric"`.

**Triângulo do submenu** `não usado`. O submenu não fecha quando o mouse corta caminho na diagonal. Só com menu em cascata.

**Gesto de voltar com prévia (Android)** `recusado` no Traço: exigia manter duas telas desenhadas, com custo de memória. Em app nativo com telas leves, vale reavaliar.

## 7. Cores

Quatro paletas de um dos posts. Os códigos foram lidos dos quadros do vídeo, então são **aproximados**.

| Clima | Cores | Uso no exemplo |
|---|---|---|
| Pôr do sol | `#b02252` `#460036` `#c07d2e` `#ee3a0c` `#d11927` | Cartão de crédito: fundo vinho, produto vermelho, texto branco |
| Terra | `#001107` `#0a2b11` `#fcf8f5` `#7b5309` `#97775b` | Agro: fundo claro, texto verde quase preto |
| Menta | `#139884` `#32f1d1` `#2bccb4` `#f9eeee` `#d29677` | Portfólio: fundo claro, menta só na moldura e no botão |
| Brasa | `#ee821f` `#d22a02` `#5b0000` `#f8fcfd` `#000000` | Painel de dados: fundo preto, laranja só no que importa |

O que os quatro têm em comum, e é a parte que serve: **uma cor domina, uma apoia e uma forte aparece pouco**, só no botão ou no dado principal. O resto é neutro puxado para o tom da principal.

Confira o contraste do texto (4,5:1) e faça o tema escuro com a mesma ideia, não só invertendo.

## 8. Painel de dados

De um post com um painel pronto (o texto fala em azul e branco, mas o vídeo mostra verde-escuro, menta e pêssego).

- Barra lateral fina, escura, só com ícones, solta da borda e de cantos bem redondos.
- Um bloco escuro no topo e o resto em cartões claros sobre fundo em degradê suave.
- Cartões de tamanhos diferentes, conforme a importância.
- Coluna estreita à direita para calendário e avisos.
- Número grande com uma barra pequena embaixo. Em gráfico de barras, só a de hoje em cor forte.
- Ao entrar, os números contam e os cartões aparecem em sequência curta.

`não usado`, e com cuidado: contar números e aparecer em sequência cansam em tela aberta todo dia (ver "Quanto mais se usa, menos se anima"). Vidro com desfoque pesa em celular e atrapalha a leitura.

O post usa React com `framer-motion` e `lucide-react`. Nada disso é necessário: tudo neste guia roda em CSS e JS puros.

## 9. Fugir da cara de "feito por IA"

Um dos posts indica o `/unslop`, uma skill de terceiros que o post diz ter 26 mil estrelas. **Não foi conferida nem instalada.** Os sinais mais comuns para evitar:

- degradê roxo, brilho neon e vidro em tudo;
- fileira de cartões iguais com ícone, número e frase;
- emoji como ícone;
- texto que repete o que o número já diz;
- tudo centralizado e com o mesmo peso.

## 10. O que não trazer

- **Pacote "Source Code 2.0"** (81 componentes, um dos posts): é propaganda de produto. Serve de referência visual; não compre nem instale sem ele pedir.
- **"Dica 10"** de um dos posts: só chega por mensagem de quem comenta, então não está aqui.
- **As outras 9 skills** do carrossel: só um dos slides chegou.

## Pedido pronto para colar

> Leia o "Guia de layout e detalhes". Olhe o que este projeto já tem e me traga, em caixas de opções, os 8 a 12 itens que mais fazem diferença aqui, com o motivo de cada um. Siga a seção 1 sem perguntar. Não aplique nada antes de eu escolher.

## Fontes

- [20 detalhes que fazem o app parecer caro](https://www.instagram.com/reel/DfQczY4FE9Z/)
- [10 transições bem-acabadas](https://www.instagram.com/reel/Dg_YniKNg2k/)
- [10 dicas de UX e UI](https://www.instagram.com/reel/DgOXXIOtR2O/)
- [Paletas](https://www.instagram.com/reel/DfTc6X5qyPJ/)
- [Dashboard V22](https://www.instagram.com/reel/DfcQ2TrTbGV/)
- [Source Code 2.0](https://www.instagram.com/reel/DhcTisDzX9c/)
- Carrossel "10 skills para o Claude" (sem link)
- Um vídeo sobre raio dos cantos, conferido na sessão 356 da WWDC25
