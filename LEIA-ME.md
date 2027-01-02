# Traço Notas: guia de instalação

O Traço é um web app instalável (PWA). Ele roda no Chrome do Xiaomi Pad 7, ganha um ícone na tela inicial, abre em tela cheia e funciona sem internet. As notas ficam salvas no tablet e, se você ligar o backup, uma cópia vai automaticamente para o seu Google Drive.

São três etapas, feitas uma vez só:

1. Publicar os arquivos num endereço https (grátis, pelo GitHub Pages)
2. Criar a chave de acesso ao Google Drive (Google Cloud)
3. Instalar no tablet e conectar o Drive

---

## 1. Publicar no GitHub Pages (≈10 min, pelo computador)

1. Crie uma conta em https://github.com (se ainda não tiver).
2. Clique em **New repository**, dê o nome `traco`, marque **Public** e clique em **Create repository**.
3. Na página do repositório, clique em **uploading an existing file**. Descompacte o `traco-notas.zip` e **arraste o conteúdo da pasta** (index.html, sw.js, manifest.webmanifest e as pastas css, js, vendor e icons) para a página. Clique em **Commit changes**.
4. Vá em **Settings → Pages**. Em *Branch*, escolha `main` e a pasta `/ (root)` e clique em **Save**.
5. Depois de 1–2 minutos, o app estará em `https://SEU-USUARIO.github.io/traco/`.

> O repositório público contém só o código do app. Suas notas e sua chave do Google **não** ficam nele: elas ficam guardadas apenas no tablet.

## 2. Criar a chave do Google Drive (≈10 min)

1. Acesse https://console.cloud.google.com e crie um projeto chamado **Traço**.
2. Em **APIs e serviços → Biblioteca**, procure **Google Drive API** e clique em **Ativar**.
3. Abra **Google Auth Platform** (ou "Tela de permissão OAuth", dependendo da versão do console):
   - **Branding:** nome do app "Traço Notas" e seu e-mail.
   - **Público-alvo (Audience):** tipo **Externo**. Depois clique em **Publicar app** para deixar o status como **Em produção**. Se o app ficar "Em teste", o Google desconecta o backup a cada 7 dias.
   - **Acesso a dados (Data access):** adicione o escopo `.../auth/drive.file`. Ele só dá acesso aos arquivos criados pelo próprio app, nunca ao resto do seu Drive.
4. Em **Clientes (Credenciais) → Criar cliente OAuth**:
   - Tipo: **Aplicativo da Web**
   - **Origens JavaScript autorizadas:** `https://SEU-USUARIO.github.io`
   - **URIs de redirecionamento autorizados:** `https://SEU-USUARIO.github.io/traco/` (com a barra no final)
5. Copie o **ID do cliente** e a **Chave secreta do cliente**.

## 3. Instalar no Xiaomi Pad 7

1. No tablet, abra `https://SEU-USUARIO.github.io/traco/` no **Chrome**.
2. Toque no menu **⋮ → Instalar app** (ou "Adicionar à tela inicial").
3. Abra o Traço pelo ícone, toque em **Configurações** (ícone de controles, no canto superior direito) e cole o **Client ID** e o **Client Secret**.
4. Toque em **Salvar e conectar**, entre na sua conta Google e autorize.
5. Pronto: o indicador ficará verde, com **"Salvo no Drive"**. Os backups vão para a pasta **Traço Notas** no seu Drive.

O Client Secret é opcional, mas recomendado. Sem ele, o Google pede para reconectar a cada hora. Com ele, a conexão fica permanente.

---

## Como usar

| Ação | Como |
|---|---|
| Mover a barra de cores | Segure a alça de três pontinhos no topo da segunda barra e arraste para cima ou para baixo. Toque duas vezes na alça para voltar à posição original |
| Biblioteca | Tudo o que você copia (formas, imagens, tabelas, escrita) fica guardado no botão de biblioteca da barra lateral. Toque para colar; segure para fixar no topo ou remover |
| Modelo Notewise | Notas novas já nascem com a folha 3480 × 4000 e a grade clara do Notewise. Em "Modelo de página" você encontra os modelos do Notewise (Grade, Linha, Ponto, Em branco) e as 6 cores de papel |
| Tela inicial | Pastas coloridas com subpastas. O **+** roxo cria nota, pasta ou importa. Use ↑ Nome para ordenar, o ícone de lista para trocar a visualização e ✓ para selecionar vários itens e mover ou excluir |
| Tabela | Ferramenta de tabela: arraste na página (ou toque) para criar. Selecione-a com o laço: as faixas roxas em cima e à esquerda selecionam colunas e linhas (arraste para pegar várias); toque numa célula e arraste para selecionar células. A barra de células tem cor de fundo, agrupar (mesclar), inserir linha/coluna, igualar tamanhos e excluir |
| Aumentar só uma linha ou coluna | Com a tabela selecionada, arraste a linha divisória. A escrita das células seguintes acompanha. Ao mover ou redimensionar a tabela, a escrita de dentro vai junto |
| Ajustes automáticos | Ao mover ou redimensionar objetos aparece uma linha-guia rosa: gruda nas margens, no centro e na grade da página, em outros objetos, a cada 15° ao girar e em 1:1 ou na proporção original. Cada ajuste liga e desliga em Configurações → Ajustes automáticos |
| Barras mais finas | Configurações → Aparência e barras: Normal, Compacta ou Bem compacta. Vale para todas as barras: topo (nome e botões da nota), ferramentas, cores, espessuras, seleção, texto e rolagem |
| Continuar de onde parou | Cada nota reabre na última página em que você estava |
| Formas padrão | Retângulos, elipses e triângulos quase perfeitos viram quadrado, círculo e triângulo equilátero |
| Drive | Toque no indicador de backup para abrir a pasta da nota no Google Drive |
| Escrever | Caneta (Focus Pen). Com o botão de mão ligado, o dedo também escreve |
| Rolar / zoom | 1 dedo arrasta; pinça com 2 dedos dá zoom |
| Desfazer / refazer | Botões no topo da barra lateral, toque com 2 dedos / 3 dedos, ou um botão da caneta (Configurações → Botões da caneta). Também vale para mudanças no modelo da página |
| Espessura e cor | Na segunda barra, espessuras (com o número) e cores ficam lado a lado. Tocar numa espessura muda só a espessura; numa cor, só a cor. **Arraste** para cima ou para baixo para reordenar. **+** salva a atual; segure um item parado para mostrar o × e remover |
| Grupos de predefinições | Botão com o nome do grupo no topo da segunda barra: troque de grupo, crie um grupo por matéria ou defina o padrão da pasta. Na biblioteca: menu da pasta → Grupo de predefinições |
| Tipo de linha | Ícone de curva na segunda barra (caneta e formas): sólida, pontilhada, traço longo/curto, ponto e traço, mistos |
| Linhas retas | Segure a caneta parada no fim do traço, ou ligue "Sempre fazer linhas retas" no painel da caneta. A reta aceita qualquer ângulo, com preferência por 0°, 30°, 45°, 60° e 90°, e se ajusta às linhas vizinhas (ponta, paralela, perpendicular). O marca-texto tem as mesmas opções no painel dele |
| Ajustes da ferramenta | Toque de novo na ferramenta ativa (ou no ícone de ajustes): espessura com − / + de 0,5, pressão, estabilização e mais |
| Rabiscar para apagar | Com a caneta, rabisque em vai-e-volta sobre o que quer apagar: tudo dentro da área some |
| Selecionar | Laço: contorne os itens ou toque em um. Arraste para mover, bolinha do canto para redimensionar e alça de cima para girar, com a caneta ou com o dedo |
| Tipos de caneta | Botão de onda na segunda barra (ou painel da caneta): Esferográfica (padrão, sem pressão), Natural, Caneta-tinteiro, Caligrafia (com ângulo da pena ajustável), Pincel e Marcador fino |
| Laço retangular e print | Na segunda barra do laço: laço livre, retangular ou câmera (print). O print recorta a área como imagem, vai para a Biblioteca (cole em qualquer nota) e pode ser baixado em PNG |
| Bloquear objetos | Selecione e toque no cadeado: o item não move, não é apagado e o laço comum o ignora. Para mexer de novo, ligue o cadeado da segunda barra do laço ("Selecionar objetos bloqueados") e toque em Desbloquear |
| Mover sem ajustes | Enquanto arrasta um objeto, encoste outro dedo na tela: a linha-guia some e o movimento fica livre |
| Barra de espessuras | As espessuras, o tipo de caneta e o tipo de linha ficam numa barra horizontal embaixo; as cores continuam na barra vertical. Arraste a barra de baixo pela alça (⋮) para qualquer lugar; toque duas vezes na alça para ela voltar |
| Selecionar com o dedo | Com qualquer ferramenta, toque com o dedo numa forma, texto, post-it, imagem ou tabela: ela fica selecionada e a caneta continua escrevendo. Toque fora com o dedo para tirar a seleção |
| Editar texto | Toque duas vezes no texto (dedo ou caneta) ou use o botão de texto da barra de seleção |
| Formatação | Ao editar um texto aparece uma barra: fonte, negrito, itálico, sublinhado, tachado, cor, realce, alinhamento, listas (•, ☐ e 1.), tamanho e "alinhar às linhas do modelo". A formatação vale para o trecho selecionado |
| Lista de tarefas | Toque numa caixinha ☐ (dedo ou caneta) para marcar ☑ |
| Alinhar às linhas | Com essa opção, cada linha do texto fica sobre a pauta, a grade ou os pontos da página, e ao mover a caixa ela gruda nas linhas. Pode virar o padrão no painel da ferramenta de texto |
| Conta-gotas | Selecione um traço, forma ou texto e toque no conta-gotas da barra de seleção: a cor, a espessura, o tipo de caneta e a fonte vão para a ferramenta |
| Fontes | Sistema, Inter, Lora, Merriweather, Roboto Mono, Caveat, Patrick Hand, Dancing Script, Great Vibes, Bebas Neue e Playfair Display. Com internet, o app baixa as fontes uma vez e depois elas funcionam offline |
| Estabilização | Painel da caneta ou Configurações → Escrita: quanto maior, mais firme fica a letra |
| Laço que pega pedaços | Basta o laço passar por um pedaço de uma forma, texto, post-it ou marca-texto para selecioná-lo inteiro. A escrita da caneta continua precisando ficar (quase toda) dentro. Tabelas e imagens são selecionadas quando o laço pega a borda delas, então dá para selecionar a escrita dentro de uma tabela sem levar a tabela junto |
| Espessuras | De 0,1 a 20 (marca-texto de 1 a 60), com − / + de 0,1 no painel da ferramenta |
| Editar barras | O lápis no fim da barra de cores e da barra de espessuras liga o modo de edição: toque no × para remover e no ✓ para concluir |
| Seletor de cores | O + da barra de cores abre abas Paleta, Espectro e Roda, com código hex, conta-gotas (toque na página para copiar uma cor), opacidade, cores recentes e paletas prontas (com o botão "+ barra" para adicionar todas) |
| Excluir pasta | Pergunta se você quer excluir tudo (notas e subpastas de dentro) ou só a pasta (o conteúdo vai para a pasta de cima) |
| Post-it | Ferramenta de nota adesiva: toque na página, escreva e mude a cor na segunda barra |
| Nova página puxando | No fim da última página, continue arrastando para cima com o dedo (ou rolando o mouse): aparece "Puxe para adicionar uma página". Quando mudar para "Solte…", solte e a página nova é criada com o mesmo modelo |
| Rolar rápido | Barra na direita da nota: arraste para ir direto a qualquer página (o número da página aparece ao lado) ou, logo depois de rolar, toque no trilho para pular. A barra é precisa, sem inércia |
| Inércia | Ao rolar com o dedo e soltar rápido, a nota continua deslizando e desacelera. Um toque para na hora |
| Zoom rápido | Toque duplo com o dedo numa área vazia: alterna entre "ajustar à largura" e o zoom anterior (ou 2×). No indicador de zoom: ajustar à largura, página inteira e de 50% a 800% |
| Lixeira | Notas e pastas excluídas vão para a Lixeira (menu lateral da tela inicial) e podem ser restauradas por 30 dias; depois são apagadas de vez. "Esvaziar lixeira" apaga tudo na hora |
| Páginas | Botão de grade no canto superior esquerdo: abrir, selecionar várias, duplicar, excluir, marcar, e segurar e arrastar para reordenar |
| Marcadores | Botão de marcador no canto superior direito marca a página atual; na caixa de páginas, filtre por "Marcadores" |
| Modo leitura | Botão de olho: a caneta só rola a página, sem riscar |
| Busca | Lupa na nota busca nos textos digitados e post-its; a busca da biblioteca também procura dentro das notas |
| Texto | Toque numa área vazia para escrever. Canto da caixa = tamanho da letra; lado = largura. Com o dedo, o 1º toque num texto seleciona e o 2º abre para editar |
| Carimbo de data | Ferramenta 📅: toque na página. No painel de ajustes você muda o texto, ex.: `Aula dia {dd}/{mm}` |
| Baixa latência | Configurações → Escrita. Deixa a tinta mais rápida; se notar algo estranho, desligue |

## Desempenho em notas grandes (v0.9.4)

A página é desenhada em blocos de 512 px que ficam guardados na memória. Ao rolar, o app só copia os blocos prontos em vez de redesenhar todos os traços, e por isso fica fluido mesmo em notas com muito material. No zoom, os blocos do nível anterior são esticados por um instante e, cerca de 0,2 s depois de soltar os dedos, são redesenhados na resolução exata. A qualidade final é idêntica à de antes (conferido pixel a pixel). Ao editar, só o trecho alterado é redesenhado.

## PDF em alta qualidade

O PDF de cada nota (no Drive e em Exportar) sai em 300 dpi. Páginas que vieram de um PDF mantêm o PDF original (texto nítido e selecionável) com as suas anotações por cima. Os prints do laço também saem em alta resolução (até 4096 px no lado maior).

## Organização no Google Drive

```
Traço Notas/
  Direito Civil/                    ← cada pasta do app
    Aula 1 — Contratos/             ← cada nota tem a própria pasta
      Aula 1 — Contratos.pdf        ← para ler no Drive ou no celular
      Aula 1 — Contratos.traco      ← arquivo editável (usado pelo app)
  _arquivos do app (não mexer)/     ← imagens, PDFs importados e índice
```

## Leitura da escrita à mão (OCR)

- **Busca:** alguns segundos depois de você parar de escrever, o app lê a escrita da página (precisa de internet). A lupa da nota e a busca da biblioteca passam a achar palavras escritas à mão (marcadas com ✍).
- **Converter ou copiar:** selecione a escrita com o laço e toque no botão de reconhecer texto. Você pode corrigir o texto antes de copiar ou de transformá-lo em caixa de texto.
- **Endireitar:** com a escrita selecionada, o botão de alinhar deixa cada linha reta na horizontal.
- **Notas antigas:** em Configurações → Leitura da escrita à mão → "Ler todas as notas agora".
- **Privacidade:** os traços são enviados ao serviço de reconhecimento de escrita do Google (gratuito, não oficial).

## Importar do Notewise

1. No Notewise, exporte uma nota (arquivo `.notewise`) ou várias notas e pastas de uma vez (arquivo `.zip`).
2. No Traço, toque em **Importar → Notas do Notewise** e escolha o arquivo.
3. Tudo vira item editável no Traço: PDFs anotados (com o PDF original de fundo), traços, marca-texto, formas (retângulo, elipse, triângulo, linha, seta e arco, com tipo de linha e preenchimento), imagens, caixas de texto, tabelas (com larguras, alturas e células mescladas), comentários (viram post-its) e itens bloqueados. As pastas do ZIP viram pastas no Traço.

### Modelos do Notewise

A importação reproduz a grade de cada página do Notewise: o tamanho do quadradinho vem da densidade (6 = maior, 7 = médio, 8 = menor) e a grade fica centralizada na folha, como no Notewise. Páginas redimensionadas no Notewise são ajustadas pela própria escrita: o app mede onde a base das letras está e encaixa a grade nela.

Para trocar à mão, use **Modelo de página → Grade · densidade 6** ou **Grade · densidade 7**. Também dá para usar **Importar de um PDF…** com o PDF de uma página vazia (vale para páginas do mesmo tamanho do PDF).

Dica: arquivos grandes (centenas de MB) podem levar um ou dois minutos. Se o Google Drive estiver ligado, os PDFs também vão para o backup, então a primeira sincronização demora mais.

## Ferramentas próprias (plugins)

Em **Configurações → Ferramentas próprias**, você cria ferramentas em JavaScript que aparecem na barra do editor. Dois exemplos já vêm instalados: **Carimbo de data** e **Ponteiro laser**. O botão **Como criar (API)** mostra tudo o que um plugin pode fazer: adicionar traços, formas e textos, desenhar prévias e guardar dados.

## Atualizar o app

Para mudar o código, substitua os arquivos no repositório do GitHub. O tablet baixa a nova versão na próxima vez que o app for aberto com internet. Suas notas não são afetadas.

Para não esperar, toque em **Verificar atualização** (ao lado do número da versão, embaixo da barra lateral da tela inicial): o app confere o GitHub, salva a nota aberta e reinicia já na versão nova.

## Novidades da v2.106.1

- **Cópia no tablet não para no meio:** se uma parte do app não carregasse na hora da cópia, as listas de pastas, o histórico de estudo e as configurações ficavam de fora. Agora a cópia segue por outro caminho e termina.
- **PDF do backup sem queda falsa:** fechar o app nos recentes enquanto ele gerava o PDF de uma nota podia contar como travamento, e o PDF dela passava a sair com qualidade menor (ou parava de ser gerado). Agora o app confere com o Android se houve queda de verdade, e as notas afetadas voltam à qualidade normal.
- **Avisos de erro mais precisos:** quando o Android fecha o app, o registro diz se ele estava na tela ou em segundo plano. Reconectar a conta do Google não gera mais aviso de erro.

## Novidades da v2.106.0

- **Leitura só de hoje.** A releitura aceita trechos de uma aula para reforçar um ponto fraco: só a teoria, sem as questões do meio, com o essencial ao lado e perguntas para responder sem olhar. Peça ao Claude dizendo o assunto. No dia seguinte some sozinha.

## Novidades da v2.105.0

- **Mudar o arranjo de um recorte.** Se a imagem tem partes separadas por espaço em branco, aparece um botão novo na barra da seleção (três quadradinhos com uma seta). Cada toque muda: o que estava lado a lado fica em cima e embaixo (ou o contrário) → peças soltas, para arrastar uma a uma → de volta como no PDF.
- Vale para qualquer imagem da nota, também as que já estavam lá, e não perde qualidade. O que está ligado por seta, linha ou moldura continua uma peça só.

## Novidades da v2.104.4

- **Dá para fechar a barrinha "Linhas entre tópicos":** no ✕, tocando na folha ou começando a escrever. O ajuste fica. Rolar a folha não fecha, para você conferir antes.

## Novidades da v2.104.3

- **A palavra da sugestão não pisca mais ao ser tocada.** Ela passa direto de apagadinha para escrita, sem sumir no meio. Vale na folha e na barra, para completar, trocar e próxima palavra.

## Novidades da v2.104.2

- **Mover ou arrumar tópicos não mexe mais nas imagens ao lado.** Vai só o tópico. Imagem, esquema e tabela ao lado ficam onde estão. Imagem colocada embaixo do texto, na coluna do tópico, continua sendo parte dele.

## Novidades da v2.104.1

- **Mover tópicos vale para todo tipo de marca:** hífen, bolinha, número, letra, romano, seta e caixinha, até misturados. Agora também para número, letra e bolinha feitos à mão, se tiverem um colchete embaixo.
- Números, letras e romanos do atalho continuam em ordem (1, 2, 3); o que troca de lugar é o conteúdo. Os feitos à mão vão junto com o tópico.

## Novidades da v2.104.0

- **Mudar um tópico de lugar.** Segure o dedo no hífen (ou na bolinha, no número…): o tópico inteiro é pego, com colchetes e itens. Arraste e uma linha mostra onde ele vai entrar. Ao soltar, ele encaixa na grade e na coluna, e os outros abrem e fecham o espaço. Vale também para outra folha.
- **O espaço entre os tópicos é o seu:** o app copia o que você mais usa naquela parte da nota (1 linha, 2 linhas…).
- **Arrumar tópicos:** botão novo nas opções do laço e na barra de um tópico selecionado. Põe os tópicos da folha na grade, na mesma coluna e com o mesmo espaço. Na hora dá para trocar entre 0, 1, 2 ou 3 linhas, ou desfazer.
- **Seleção mais limpa:** as setinhas saíram da folha. No lugar, o botão de mover da barra: puxe, e a seleção anda de quadradinho em quadradinho.
- **Uma alça só para mudar o tamanho,** no canto de baixo, sem deformar. Um toque no botão de mover mostra as setinhas e as alças de esticar.

## Novidades da v2.103.4

- **Sem pontinho também no colchete e no tópico.** Tocar com a caneta num colchete ou num atalho (tópico, hífen, número, letra, romano, seta) cria o colchete novo sem mostrar o ponto antes. Vale também se a caneta escorregar um pouco em cima do desenho.
- O mesmo na caixinha ☐ de texto, no post-it recolhido, na palavra com ondinha e nos botões das questões do TEC.

## Novidades da v2.103.3

- **Tocar na sugestão com a caneta não deixa mais pontinho.** Ao encostar na palavra apagadinha, a tinta espera: levantou, entra a palavra; andou, é escrita normal.
- O toque também vale quando a caneta escorrega um pouco, no topo das letras altas, logo depois de a palavra sumir sozinha e na barra logo depois de escrever.
- Colado embaixo da última letra continua sendo ponto final ou vírgula.

## Novidades da v2.103.2

- **Meu padrão dos atalhos leva tudo.** Além do tamanho, da cor e da grossura do sinal, agora entram o colchete e a escrita que vem depois, com cor e grossura. O app olha nas suas notas o que você mais usa junto de cada atalho. Vale em "Copiar das notas" e em "Guardar este como meu padrão".
- O padrão que você já tinha guardado se completa sozinho, uma vez.

## Novidades da v2.103.1

- **Pingo do i e do j no lugar.** Nas palavras que o app escreve com a sua letra, o pingo sai sempre redondo, na altura em que você costuma pôr. Antes alguns saíam como risquinho torto, ou com dois pingos.
- **Minha letra mostra a letra de verdade.** As letras aparecem maiores e com a mesma caneta da folha: o que você vê ali é o que o app escreve.

## Novidades da v2.103.0

- **Tabela: dividir a célula em duas.** Toque na célula e em **Dividir**: só ela vira duas colunas (nome e valor), sem mexer no resto da tabela. Escolhendo várias células da mesma coluna, divide todas de uma vez. Se o nome e o valor já estiverem escritos, a divisão entra no espaço entre eles.

## Novidades da v2.102.0

- **Contabilidade: aula completa à frente.** Na 07, na 11 e na 13 o plano manda ler a completa; só a 12 fica na simplificada, porque quase não caiu. O botão ao lado da aula abre a outra versão. As questões continuam vindo sempre da completa.
- **Questões conforme a leitura em todas as matérias.** Entraram Administrativo, Penal, Processo Penal, Direitos Humanos e Legislação: agora são 106 aulas e 6.301 questões.
- **Páginas do dia certas** em Administrativo e em algumas aulas de Legislação, Penal e Processo Penal, que contavam questão como teoria.

## Novidades da v2.101.2

- **Questões das aulas com o texto inteiro.** Quando o caso tinha vários parágrafos ("Paulo recebeu a seguinte mensagem…"), só o último ia para a questão certa; o resto ficava colado na de cima.
- **Figura e tabela na questão certa.** "A figura a seguir" vinha sem a figura, que aparecia na questão seguinte. Acertou 57 questões em 5 matérias.
- Ao abrir, cada caderno se atualiza uma vez. As respostas e a escrita ficam.

## Novidades da v2.101.1

- **Questões conforme a leitura em todas as matérias do plano.** Antes só 6 aulas tinham isso; agora são 62 (3.960 questões, lidas uma a uma). Conforme você lê no Leitor, entram no caderno as questões do que já foi lido. Aula curta continua esperando o fim.
- **Leitor:** em Português, a teoria que vem depois de uma questão comentada voltou a contar como teoria (a aula 11 contava 22 páginas, são 101).

## Novidades da v2.101.0

- **Questões conforme a leitura:** cada questão entra no caderno quando você passa da página da aula que ela cobra, sem esperar a aula inteira. As que cobram o que falta ler saem da frente e voltam sozinhas.
- **A página de cada questão foi definida lendo a questão**, não por palavra-chave. Já vale em Informática 10 e 11, Constitucional 02, Contabilidade 05, Português 04 e Estatística 00. Nas outras aulas, as questões entram quando a aula termina, como antes.
- Questão respondida, com escrita sua ou que você trouxer à mão nunca sai.

## Novidades da v2.100.2

- **Copiar das notas, rápido:** a busca começa quando você abre os atalhos e fica guardada no tablet. Só relê as notas que mudaram e pula as folhas de PDF.
- **Copiar sem trazer a cor da outra nota:** a cor do atalho vira a do Título 1 ou do Título 2 da nota em que você está. Na janela dá para trocar: Título 1, Título 2, A de agora ou A copiada.
- **Meu padrão acompanha o título:** guarda "a cor do Título 1", e não o amarelo ou o azul da matéria de onde veio. Os que você já tinha foram convertidos.

## Novidades da v2.100.1

- **Símbolo de ligação quase na hora:** fechou um dos dois ou apagou a tela do tablet, apaga em até 1 segundo; rede que some sem aviso, uns 4 segundos (antes, até 25). Também religa mais rápido.

## Novidades da v2.100.0

- **Símbolo de ligação com o Leitor:** um computador no topo da tela inicial e das notas. Aceso = ligado agora; apagado e riscado = caiu. Tocar nele explica. No Leitor, o mesmo com um tablet, na barra lateral e no topo da aula.

## Novidades da v2.99.1

- **Porcentagem de acerto no cronômetro:** no tempo de questões, aparece ao lado do tempo; tocando nele, quantas certas e erradas hoje na matéria.
- O card de acertei e errei saiu da tela, porque os cadernos já registram sozinhos. Se fizer questões fora do Traço, dá para ligar em Configurações, "Botões de acertei e errei".

## Novidades da v2.99.0

- **Teste de Bluetooth com um computador** (Configurações, Avançado; precisa do APK novo): mede se dá para usar o Leitor num computador sem instalar nada nele e com o tablet sem internet. No computador, abra vinift.github.io/Traco/teste-bluetooth.html no Chrome ou no Edge.

## Novidades da v2.98.1

- **O Leitor segue o cronômetro:** pausou no tablet, o Leitor para de contar na hora: nem página lida, nem "onde parou". Só conta com o cronômetro em Estudo.

## Novidades da v2.98.0

- **Recorte da aula direto no caderno:** no Leitor, toque em "Recortar para o caderno" (ou na tecla R) e arraste uma caixa em volta do exemplo. Ele aparece como miniatura no alto da nota aberta no tablet: toque nela e depois na folha, ou arraste até o lugar. Sem print e sem abrir o PDF no tablet.
- Dá para juntar vários. Se o tablet não estiver ligado, o recorte espera e chega quando ligar.

## Novidades da v2.97.0

- **Muito mais cores para as matérias** (Cores e títulos): 60 combinações, em vez de 12, com filtro por cor. A que outra matéria já usa aparece com o nome dela, no fim da lista.
- **Título 1 e Título 2:** uma fileira de cores prontas embaixo de cada um; as do Título 2 combinam com o Título 1 escolhido.
- **Degradê:** até 12 estilos (tom sobre tom, três cores, arco-íris e outros), além de Editar e Inverter. O estilo continua o mesmo se você mudar as cores.
- **Leitor de estudos:** o tablet não esquece mais o endereço do computador depois de salvar a leitura.

## Novidades da v2.96.1

- A ligação com o Leitor volta em poucos segundos quando você abre ou reabre o Leitor.

## Novidades da v2.96.0

- **Traço e Leitor ligados direto:** com os dois abertos na mesma rede da casa, tudo chega na hora, sem passar pela internet: o que você trocou, encerrou, adiou ou desfez no Hoje, o tempo do cronômetro, a página em que está e a aula concluída. Fora de casa, continua pelo Drive, como antes.
- O Leitor agora mostra o seu dia exatamente como o Hoje: se você trocou questões por flashcards, é isso que aparece lá.

## Novidades da v2.95.1

- Se a ordem das aulas muda no meio do dia, as páginas de hoje se acertam nos dois apps.

## Novidades da v2.95.0

- **Cartões do que mais cai primeiro:** quando não cabe tudo no tempo do dia, passam na frente os cartões dos assuntos que mais caíram nas provas de Agente de 2018, 2021 e 2025. O que cai pouco não some: volta quando estiver mais esquecido. Vale também para os cartões novos.
- Os próximos cartões que o Claude gerar também dão mais espaço ao que mais cai.

## Novidades da v2.94.0

- **Ordem das aulas pelo que cai:** em Informática, Português, Raciocínio Lógico e Constitucional, o "o que ler" segue o que mais caiu nas provas de Agente de 2018, 2021 e 2025. Nada foi cortado: o que quase não cai ficou para o fim. Estatística e Contabilidade seguem o passo a passo do curso, porque uma aula é base da outra.

## Novidades da v2.93.1

- **Ritmo de verdade:** as páginas do dia agora contam o tempo de ler e de escrever o resumo no caderno. O app mede sozinho, por matéria, com as páginas lidas no Leitor e o tempo de Estudo no cronômetro.

## Novidades da v2.93.0

- **O mesmo trecho no Traço e no Leitor:** as páginas de hoje são combinadas entre o tablet e o computador. Vale a de quem você abrir primeiro no dia, e ela não muda enquanto você lê. No Leitor, aparece no início e no topo da aula, com uma linha fina onde a leitura de hoje termina.
- O Hoje se atualiza sozinho quando chega a leitura feita no computador.

## Novidades da v2.92.0

- **Questões da aula lida entram sozinhas:** quando você termina uma aula, as questões dela vão para o caderno da matéria. Vale marcar "Leitura concluída" no Leitor, ter lido quase todas as páginas de teoria, ou tocar em ⋮ › "Terminei a aula" no Hoje. Aula que você ainda não leu não entra, e as que você já respondeu não voltam.
- Tocar em Questões logo depois de ler já traz as novas antes de abrir. Para desligar: Configurações › Questões e concurso.

## Novidades da v2.91.0

- **O que ler hoje:** no Hoje, embaixo do nome da matéria, aparece a aula em que você está e a página onde parou, no tablet ou no computador. Tocar abre a aula nesse lugar. Com um plano pronto, aparecem as páginas do dia, sem contar as de questões.
- **Plano pronto:** um plano montado pelo Claude entra por IA › Colar resposta (texto ou arquivo). Você vê a semana antes, toca em "Usar", e dá para desfazer. Ele vale só nas datas dele; depois volta o seu plano de antes.
- **Dia de descanso:** dia livre no plano agora aparece com esse nome, e não como "Nada planejado".

## Novidades da v2.90.0

- **Questões de todas as aulas do curso:** o app agora lê também as aulas de Direito Administrativo, Direito Penal, Direitos Humanos, a de Redação Oficial (Português 11) e algumas de Legislação, que vinham vazias ou incompletas. São 9.428 questões diferentes (antes, 7.511), só 2 sem gabarito no app.
- **Gabaritos e comentários corrigidos** na Constitucional 07, nas aulas 17 e Extra de Estatística e em algumas de Direitos Humanos, Administrativo, Legislação e Informática. Os cadernos que você já montou não mudam.

## Novidades da v2.89.0

- **Onde parei, no Traço e no Leitor de estudos:** a pasta da matéria mostra em cada aula "parou na 27 de 82" ou "lida". Se a última leitura foi no computador, a aula abre no Traço naquela página, com o seu recado. E o contrário também vale. Precisa de internet para trocar.
- **Aula extra do curso** (sem número) vai para o fim da lista de aulas, ou para "Só de questões".

## Novidades da v2.88.0

- **Aula só de questões:** a que tem "(só questões)" no nome sai da lista de Aulas e fica embaixo, em "Só de questões". Ela diz quantas aulas ainda faltam entrar no caderno e, quando não falta nenhuma, mostra o botão "Trazer".
- Na lista de trazer questões, ela aparece por último, com o aviso de deixar para o final.

## Novidades da v2.87.1

- **Aulas simplificadas:** a aula com "simplificada" no nome é só para ler. Se a completa do mesmo número também estiver na pasta, as duas ficam numa linha só: tocar abre a simplificada, e o botão "Completa" abre a outra.
- **Questões:** vêm sempre da completa, mesmo quando você pede pela simplificada. A simplificada não aparece na lista de trazer questões. O que já está nos seus cadernos não muda.

## Novidades da v2.87.0

- **Pasta da matéria separada:** o caderno (a nota com o nome da matéria) e as Questões ficam à esquerda. À direita, as Aulas em ordem de número, os Outros materiais e as Notas avulsas. Nada mudou de pasta, é só o jeito de mostrar.
- **O que conta como aula:** PDF com o número no começo do nome, como "05 Contabilidade" ou "Aula 05". Para um PDF virar aula, basta renomear. O segurar para selecionar, mover e renomear continua igual.

## Novidades da v2.86.0

- **Atalhos: copiar das notas.** O botão agora procura em todas as suas notas, não só na aberta, e mostra primeiro o que você mais usa. A cor do título de outra disciplina vira a desta.
- **Atalhos: meu padrão.** Guarde o hífen, o tópico, o número ou outro do seu jeito e volte a ele quando quiser, em qualquer nota. Dá para usar em todas as disciplinas de uma vez, com Desfazer, e disciplina nova já começa com ele. O colchete vai junto.
- **Atalhos: a prévia só mostra.** Arrastar nela não muda mais o tamanho nem a altura. Os ajustes ficam nas faixas e nos botões − e +.
- **Imagens da nota (precisa do APK novo):** o app confere se cada imagem chegou à tela e manda de novo a que faltar.

## Novidades da v2.85.2

- **Imagem que sumia da nota:** se você saía da folha enquanto a imagem ainda estava sendo preparada, ela podia voltar em branco e só reaparecia ao reabrir a nota. A imagem nunca foi apagada, só não era desenhada. Com pouca memória livre, o app agora tenta de novo em vez de deixar em branco.
- **Relatório de problema:** passa a dizer o estado de cada imagem na tela.

## Novidades da v2.85.1

- **Cronômetro na faculdade:** com a nota ou a página de uma disciplina aberta, o tempo é dela. Antes ele ficava preso em "Revisão geral" e contava na revisão do plano. Ao sair da nota, volta o que estava antes.
- **Escolher a disciplina:** no cronômetro, toque no nome da matéria: as disciplinas ativas agora estão na lista.
- **Consertar tempo antigo:** em Relatório, Dias, toque na sessão e troque a matéria. Se ela foi feita numa nota da faculdade, a disciplina aparece como opção.

## Novidades da v2.85.0

- **Últimas 8 semanas:** corra o dedo pelas barras e a semana ao lado muda junto, sem trocar de página. As barras têm as cores das matérias.
- **Anel do tempo:** toque num pedaço (Estudo, Questões ou Revisão) para ver só ele nas barras, nas semanas e nas matérias. Com uma matéria escolhida, o anel mostra só ela. Tocar de novo ou voltar solta.
- **Acertos:** a linha e as "Questões por semana" andam juntas com o dedo, e cada barra mostra certas, na dúvida e erradas.
- **Cartões:** as barras dos dias têm as cores das matérias, com a contagem de cada uma embaixo. Toque numa cor, ali ou nos pontinhos, para ver só aquela matéria.

## Novidades da v2.84.2

- **Adicionar questões ao caderno:** o aviso conta só as da aula ou do PDF que você acabou de adicionar. Antes ele somava todas as questões que você já respondeu na vida, e o número só crescia. Exemplo: "23 questões novas. 6 repetidas ficaram de fora. O caderno tem 30."

## Novidades da v2.84.1

- **Mensagens de erro:** dizem o que houve e o que fazer (sem internet, tablet sem espaço, PDF com senha ou com defeito, Drive desconectado), sem texto técnico.
- **Frases mais curtas:** as informações emendadas com pontinhos viraram frases simples, e saíram detalhes que não ajudavam.
- **Títulos dos painéis antigos:** sem letras maiúsculas, iguais aos do resto do app.

## Novidades da v2.84.0

- **Ritmo:** no lugar de "Merece atenção", as últimas 8 semanas em barras (toque numa para abrir aquela semana) e uma rosca com estudo, questões e revisão.
- **Acertos:** no lugar de "Assuntos", uma barra por matéria e as questões por semana. Toque numa matéria para ver a tela toda só dela.
- **Dias:** mexeu numa sessão, aparece "Desfazer" na barra dela, e ele continua lá se você só notar depois.
- **Cartões:** cada dia mostra só o que cabe no seu tempo de revisão, e o atraso das férias é dividido pelos dias seguintes. Entrou um quadro com quantos cartões você já viu. Saíram "Estão travando" e "dependem do texto".
- **Saíram:** Orientação, a aba Sumário da folha de páginas, o botão de sumário da seleção, e os pedidos de orientação, sumário e leitura da letra. As páginas marcadas agora ficam em Páginas › Marcadas.

## Novidades da v2.83.0

- **Arrastar para fechar em mais lugares:** Alternar rapidamente (para a esquerda), o cartão do cronômetro (para cima, volta à pílula), as janelas de pergunta (puxar o título para baixo, igual a cancelar) e os avisos (para baixo; o da revisão, para cima). Soltou antes, volta ao lugar.
- **Busca da tela inicial:** a lupa desliza e vira o campo, e a tela já mostra suas buscas recentes e as notas abertas por último. O x limpa e depois fecha.
- **Janelinhas:** todas saem com movimento curto, não só os menus, e o Alternar rapidamente entra e sai deslizando.

## Novidades da v2.82.0

- **Pastas em setores:** em cima há Concurso, Faculdade e Outros, e aparece um de cada vez. "Abertas por último" mostra só as do setor.
- **Disciplina, um tipo novo de pasta:** com o capelo, fora do plano, da meta, da revisão e dos flashcards. Na primeira vez, toque em Faculdade e escolha a pasta (Direito): as de dentro viram disciplinas e o 2º Período fica guardado no fim. Dá para desfazer.
- **Por dentro da disciplina:** o caderno de um lado e, do outro, Leituras, Slides do professor e Programa, cada um com "Adicionar". PDF que estava solto tem "Guardar em…".
- **Ao receber ou importar um PDF:** escolha Leitura, Slides, Programa ou Solto com um toque. O app já sugere um.
- **Fim do período:** ⋮ › "Guardar o 3º período…" leva todas as ativas juntas. Uma disciplina sozinha também pode ser guardada (segurar, Mais).
- **Relatório:** o tempo com o cronômetro nas disciplinas aparece em "Faculdade", à parte da meta.

## Novidades da v2.81.1

- **"Dia cumprido" de verdade:** atividade com ✓ não deixa mais segundos sobrando. Antes, várias sobras pequenas somadas viravam "1 min para hoje".
- **Barras com o tempo que você fez:** mostram o feito real, a mais ou a menos ("✓ 46/40 min", "✓ 74/75 min"). O que passou da meta aumenta a barra, e dois risquinhos marcam onde a meta estava. O ✓ diz que acabou.
- **Estudo de ontem:** com atividade adiada de ontem, o mesmo tempo não aparece mais duas vezes na linha da matéria.

## Novidades da v2.81.0

- **Atualiza sozinho:** com internet, o app confere a cada minuto (e ao abrir, ao voltar para ele e quando a internet volta) e já carrega a versão nova, na tela inicial ou dentro da nota. Ele espera uma pausa de 3 segundos sem caneta nem toque, salva e volta na mesma página. Com cartões, Reler, Configurações ou outra janela aberta, espera você fechar. A lista do desfazer recomeça depois de atualizar.
- **Botão no ⋮ da nota:** "Verificar atualização", que vira "Atualizar agora" quando há versão nova.
- **Nuvem do Drive na tela inicial:** com ✓ está tudo salvo, com relógio está esperando, com a seta subindo e o anel está enviando.
- **Botões da barra de cima abrem e fecham:** o segundo toque agora fecha em vez de abrir de novo.
- **Botão que ficava preto:** fechar a folha arrastando não deixa mais o ⋮ marcado.
- **Reler com pinça:** amplia até 6 vezes, com a letra nítida. Um dedo arrasta; toque duplo amplia e volta.
- **Cronômetro no Reler:** ao passar dos erros para o Reler, ele troca para releitura na hora. Antes continuava verde e contando como erros.
- **Cadernos de questões mais leves:** o modelo de sugestões de palavras não abre neles, o que libera uns 200 MB. As sugestões ali usam a ordem simples.

## Novidades da v2.80.0

- **Questões com vários itens ficaram à vista:** os números dos itens agora ficam juntos numa barrinha, com o aviso ao lado ("3 itens neste enunciado", "Faltam 2 de 3 itens", "3 itens feitos").
- **Próximo item:** depois de responder, se ainda faltar item do mesmo enunciado, aparece o botão "Próximo item, faltam 2" na linha do resultado. Ele leva direto ao item que falta.

## Novidades da v2.79.1

- **Responder com um toque, sem o amarelo:** o toque comum em Certo, Errado ou na letra não mostra mais o amarelo. Ele só começa se você segurar de propósito, e responder com dúvida agora pede 0,75 s. Soltou antes de encher? Responde normal, sem dúvida. Antes, um toque de dedo um pouco mais demorado podia não responder nada.

## Novidades da v2.79.0

- **Como fiz antes, sem precisar responder:** no caderno de erros, as questões com escrita guardada têm o ícone antes das estrelas, e "Como fiz antes" também está no ⋮. Depois de responder, o botão continua na linha do resultado.
- **Desfazer e refazer com o comentário aberto:** a escrita volta sempre para o lugar dela no rascunho, nunca em cima do comentário. Se você desfizer a resposta, o comentário fecha junto.

## Novidades da v2.78.0

- **Cor da matéria no caderno de erros:** cada questão tem o nome da matéria em cima do assunto e uma faixa ao lado, na cor da capa da pasta daquela matéria. A faixa segue até o fim do rascunho. Se duas matérias tiverem cores parecidas, uma delas aparece com outra cor no caderno, sem mudar a capa.

## Novidades da v2.77.2

- **Comentário das questões do TEC:** depois de responder, acertando ou errando, as questões que vieram do TEC mostram o botão "Comentário no TEC", que abre a questão no TEC. O PDF impresso do TEC não traz o comentário. As questões das aulas continuam com o comentário do professor embaixo da questão. Vale no caderno de erros e nos cadernos das matérias.

## Novidades da v2.77.1

- **Duplicar tabela não cai mais em cima do que está escrito:** a cópia vai para um lugar livre da folha (logo abaixo, ao lado ou o primeiro espaço vazio) e a tela anda até ela, se precisar.
- **A tabela não "sequestra" mais o tópico:** o que já estava na folha não vira da tabela quando ela é duplicada, colada ou ganha linhas e colunas por cima. Só anda com ela o que foi escrito nela.

## Novidades da v2.77.0

- **Linha só de um lado da tabela:** num balanço com Ativo e Passivo lado a lado, toque na célula, depois em Linha, e escolha "Só deste lado: acima", "abaixo" ou "excluir". O outro lado não anda. Primeiro são usadas as linhas vazias daquele lado; quando acabam, a tabela ganha uma linha antes da última, para o total dos dois lados continuar junto. O app reconhece os lados pelas células juntadas (como "Ativo" e "Passivo") ou quando a tabela tem só duas colunas.

## Novidades da v2.76.3

- **Ponto que ficava depois de rabiscar para apagar:** quando você rabiscava logo depois de escrever, o comecinho do rabisco podia continuar na tela, sem existir na nota (por isso rabiscar de novo não tirava). Não fica mais. O mesmo valia para o traço que vira forma ao segurar a caneta.

## Novidades da v2.76.2

- **Aula 08 de Raciocínio Lógico pelas questões:** até acabarem, o Estudar da matéria abre um caderno só com as questões dela, contando como estudo. Questões continua abrindo o caderno normal. No fim, o caderno da 08 sai da vista sozinho e o Estudar volta para a sua nota. Não há botão nem opção: foi feito para este caso.

## Novidades da v2.76.1

- **Voltar sem querer enquanto escreve:** com a caneta na tela ou logo depois de levantar (1,5 s), o voltar do Android é ignorado. Se você escreveu nos últimos 20 s, o primeiro voltar só avisa e o segundo fecha a nota. Só lendo, funciona como antes. A seta ← da nota fecha sempre.
- **Tela presa depois de voltar no meio de um traço:** o risco não fica mais solto na tela e o dedo continua funcionando. O traço que você estava fazendo é salvo.

## Novidades da v2.76.0

- **Fazer só as questões de uma aula:** abra a aula, toque em ⋮ › **Questões desta aula** › **Fazer agora**. Elas entram no caderno da matéria na frente das outras, na ordem da aula, e o caderno já abre na primeira. Pode sair e voltar: seguem na frente até acabar, e aí o app avisa. As outras questões continuam depois, sem mudar. "Só misturar" faz como antes.
- Para tirar a aula da frente: ⋮ › Questões do caderno › Montar › desligue "Aula na frente".
- **Trazer uma aula (ou PDF do TEC) não ressuscita mais questões antigas:** só entra o que é daquela aula. Antes voltavam também as que você tinha tirado do caderno.
- **Questões das aulas mais completas:** tabelas, figuras e tirinhas que ficavam de fora agora aparecem; a frase a julgar não vai mais parar na questão seguinte; gabaritos e comentários que faltavam foram achados. Os cadernos que já têm questões de aula se atualizam sozinhos uma vez ao abrir, com suas respostas e escrita, e tiram as que você já tinha feito à mão na parte comentada do PDF.

## Novidades da v2.75.0
- **PDF de aula marcado no computador aparece no Traço.** Passe marca-texto, faça um traço ou deixe um recado no PDF pelo computador e salve: o app busca a mudança no Drive e mostra na nota. O que você escreveu por cima no tablet não muda.
- Se a nota estiver aberta, o Traço avisa e atualiza quando você fechar. O texto dos recados aparece ao lado do ícone.
- O PDF precisa continuar com as mesmas páginas. Se alguém acrescentar ou tirar páginas, a nota fica com o PDF de antes e o app avisa.

## Novidades da v2.74.1

- **Cronômetro verde antes da hora:** com a sobra curta só de flashcards, ele ficava verde sem a meta cumprida, nos primeiros segundos dos cartões e fora da tela deles. Agora só fica verde quando os cartões acabam.

## Novidades da v2.74.0

- **Sobra curta vira só flashcards:** quando as questões acabam e faltam menos de 15 minutos, a opção de revisão geral passa a ser **Só flashcards**. Os minutos vão todos para os cartões, sem dividir com erros e releitura, e o app já abre a escolha da matéria. Com 15 minutos ou mais, continua como antes.

## Novidades da v2.73.1

- **Sugestão do tamanho certo depois de maiúscula:** em palavras como "Spy…", a continuação sugerida saía da altura do S. Agora sai do tamanho das letras minúsculas.

## Novidades da v2.73.0

- **Alinhar à esquerda, no centro ou à direita nas tabelas:** um toque em **Alinhar** usa o último lado escolhido, e o ícone mostra qual é. Para trocar, segure o botão, arraste até o lado e solte.
- **A célula guarda o lado.** Escrita arrastada para ela gruda nesse lado, e linha ou coluna nova entre iguais já nasce assim. O que você escreve com a caneta não se mexe sozinho.
- **A escrita acompanha a coluna:** ao mudar a largura, o que está no centro continua no centro, e o que está à direita continua à direita. Vale também para o que você já tinha centralizado antes.
- **A coluna para na largura da escrita** quando você estreita, para nada ficar para fora. Se quiser menor mesmo assim, continue puxando.

## Novidades da v2.72.0

- **Arrastar para fechar:** a folha de Páginas, Sumário e Busca, o menu da nota, o Exportar e o painel do caderno de questões fecham quando você empurra a folha de volta para a borda. Se soltar antes, ela volta para o lugar. Tocar fora, no x e no Voltar continuam funcionando.
- **Sem sumir de repente:** fechar uma dessas folhas enquanto ela ainda está abrindo faz com que ela volte de onde estava.
- **Configurações com entrada e saída:** a tela abre e fecha com um movimento curto.
- **Excluir sem pergunta, com Desfazer:** excluir uma sessão do relatório ou um cartão acontece na hora, e aparece o Desfazer por 5 segundos. Na lista de sessões, a faixa de Desfazer no alto continua por 2 minutos. O que é definitivo, como esvaziar a Lixeira, ainda pergunta.

## Novidades da v2.71.1

- **Tabela sem piscar ao redimensionar:** ao soltar a alça da tabela, de uma linha ou de uma coluna, aparecia por um instante o tamanho antigo. Não aparece mais. O mesmo vale para o recorte de imagem.

## Novidades da v2.71.0

- **Ideias de cor para a tabela:** com a ferramenta Tabela aberta, a barra das cores mostra quatro cores que combinam com as que você está usando na nota, sem repetir nenhuma delas. Elas também aparecem em "Sugestões" na janela de cor, inclusive para mudar uma tabela pronta.
- **As ideias mudam sozinhas:** quando você usa uma delas, aparecem outras. As cores são sempre boas de ler na folha branca e diferentes do vermelho de marcar.
- **Modelos de tabela novos:** seis montagens que você já usa nas suas notas (Itens, Dois lados, Três lados, Critérios, Valores e Balanço) e três da pesquisa (Regra e exceção, Datas e Cornell). Saíram as grades 2 × 4, 3 × 4, 3 × 6 e 4 × 5: para uma grade simples, use Montar.
- **Sombra dos nomes na barra:** não aparece mais cortada num retângulo atrás das letras.

## Novidades da v2.70.2

- **Mais margem na tabela:** ao mudar de célula pelo botão de avançar, a guia começa mais para a direita da tela. Para ajustar, segure o botão › Margem na tabela.

## Novidades da v2.70.1

- **Colchete com o estilo do atalho:** tocando com a caneta num colchete ou puxando o botão de avançar para baixo, o colchete novo vem com a cor e a espessura escolhidas para o colchete daquele atalho, e não mais com a cor em que a caneta estava. Só usa a cor da caneta se for essa a escolha no atalho.
- **Caneta pronta:** ao puxar o botão, a caneta já passa para essa cor e essa espessura, para você escrever o item em seguida. No toque, isso segue o ajuste "a caneta acompanha" do atalho.
- **Sugestão em degradê:** escrevendo com degradê, a palavra completada ou corrigida pelo app também sai em degradê. Ela continua de onde a sua letra parou, e a sua escrita seguinte continua de onde ela parou. A palavra apagadinha já aparece nas cores certas.

## Novidades da v2.70.0

- **Joystick de células na tabela:** quando você está escrevendo numa tabela, puxar o botão de avançar leva à célula daquele lado: esquerda, direita, cima ou baixo. Pode puxar várias vezes seguidas para andar pela tabela sem escrever.
- **Sempre no ponto da guia:** a guia da célula para sempre na mesma altura da tela, com o começo dela pronto para escrever. Se a célula já tem escrita, a tela para depois da última letra. A guia de destino fica acesa.
- **Na beirada da tabela:** o botão não anda e avisa ("Última coluna"). Tocar no botão volta para a última palavra que você escreveu.
- Fora da tabela, os gestos continuam iguais: colchete, novo tópico e linha de baixo.
- **Linhas da tabela nítidas:** as bordas não ficam mais borradas com zoom alto, não piscam ao aumentar nem distorcem ao tirar o zoom. As tabelas também passam a gastar bem menos memória no tablet.

## Novidades da v2.69.1

- **Sugestão do tamanho certo:** palavras que começam com c, o, s, u, v, x ou z às vezes recebiam uma sugestão com metade do tamanho da sua letra (como em "co" + "mo"). O app lia a primeira letra como maiúscula. Agora ele confere pelo tamanho da sua escrita.

## Novidades da v2.69.0

- **O botão de avançar enxerga as sugestões:** a palavra completada ou corrigida pelo app conta como sua escrita, e a tela vai até o fim dela. Antes, quando a sugestão trocava uma letra ou um acento, o botão perdia a referência.
- **Puxar para a esquerda, novo tópico:** o app põe o próximo atalho igual ao que você estava usando (hífen, bolinha, seta, letra, número ou romano, já na contagem), na mesma coluna e com o espaço que você costuma deixar naquela folha. A tela vai até ele.
- **Puxar para cima, linha de baixo:** desce uma linha só, no mesmo item, sem desenhar nada. Puxe de novo para descer mais uma.
- **Etiqueta no gesto:** ao puxar, o botão mostra o nome do que vai fazer antes de você soltar.

## Novidades da v2.68.0

- **Próximo colchete pelo botão de avançar:** puxe o botão para baixo e solte. O app desenha o próximo colchete, igual ao do toque da caneta, e leva a tela até ele, pronto para escrever. Num tópico (hífen, bolinha, número ou letra, do atalho ou à mão), nasce o primeiro colchete dele. Se o item tem mais de uma linha, o colchete desce o que falta.
- **Já existe um colchete ali?** O botão só leva até ele. Desfazer tira o colchete criado. Na tabela, puxar para baixo leva à guia ou à célula de baixo.
- **Três pontinhos para mudar de lugar:** agora o botão só muda de lugar puxando pelos pontinhos em cima.
- **Animação:** o botão acompanha o dedo, a seta vira um colchete e ele muda de cor quando pode soltar. Voltou para cima antes de soltar, nada acontece. A folha também sai e chega com mais suavidade.

## Novidades da v2.67.0

- **Botão de avançar põe a letra no lugar:** cada toque leva a última letra sempre ao mesmo ponto da tela, para a direita ou um pouco de volta. Tocar de novo não pula mais para longe.
- **Fim da linha:** o botão só desce para a linha de baixo se a última letra já estiver no lugar e não couber outra palavra. Tocar de novo sem escrever volta para onde você estava. Dá para desligar.
- **Formato e tamanho do botão:** segure o botão para escolher Das barras, Redondo, Alto ou Largo, o tamanho, a opacidade, onde a letra para e o zoom mínimo. Ele usa o mesmo vidro e os mesmos cantos das barras e acompanha o tamanho delas. Também em Configurações › Tela e zoom › Mais ajustes › Ajustes do botão de avançar.

## Novidades da v2.66.1

- **Sugestão na altura certa:** quando as letras se encostavam e havia g, q, j ou p na palavra (como em "Progra"), a palavra apagadinha descia meia letra e saía menor. Agora ela fica na mesma linha e no tamanho da sua escrita.
- **Botão de avançar sem o tranco:** a folha às vezes andava um pouco para trás antes de ir para a direita. Não anda mais.
- **Avançar no fim da linha:** quando não cabe outra palavra até a borda da folha, o botão leva ao começo da linha de baixo. Na célula da tabela, leva à guia de baixo, se houver.
- **Avançar nunca volta:** se a última palavra já está no lugar, cada toque anda mais um trecho para a direita. Onde ela para continua o mesmo das Configurações.

## Novidades da v2.66.0

- **Tabelas prontas na barra:** ao tocar em Tabela, a barra mostra os modelos em miniatura: 2 × 4, 3 × 4, 3 × 6, 4 × 5, com título em cima, Conceito e Comparar, e depois os que você salvou. Toque no modelo e depois na folha, ou arraste para escolher o tamanho.
- **Cor da tabela pelo grupo:** cada grupo lembra a última cor usada nas tabelas dele e começa no Título 1. As cores do grupo (T1, T2, degradê e as outras) ficam na barra da esquerda. Se você mudar o Título 1 ou o 2 do grupo, as próximas tabelas acompanham.
- **Seus modelos na cor do grupo:** o modelo salvo sai na cor do grupo da nota. Célula comum pintada à mão continua com a cor dela.
- **Painel da Tabela mais curto:** três abas no lugar da lista comprida. **Modelo** tem os modelos, a quantidade de linhas e colunas (segure o + para ir rápido) e as peças em miniatura; **Aparência** tem as cores e a borda; **Escrita** tem a guia e o crescimento.
- **Peças depois da tabela pronta:** com a tabela selecionada, o botão Peças liga e desliga linha de título, linha e coluna de cabeçalho, rodapé e coluna única, e muda a quantidade de linhas e colunas.
- **"+" à esquerda e em cima:** agora dá para criar uma coluna antes da primeira e uma linha acima da primeira. A bolinha de mover ficou um pouco mais afastada do canto.
- **A tabela cresce no fim da guia:** ao chegar perto do fim da célula escrevendo, a coluna alarga. Se a tabela já encostou na borda da folha, abre outra guia embaixo. Desfazer volta só o tamanho, a escrita fica, e aquela célula para de crescer sozinha. Para desligar: painel da Tabela › Escrita › Cresce com a escrita.
- **Moldura tracejada:** acompanha a tabela enquanto você puxa uma linha ou coluna.
- **Barra da tabela mais enxuta:** Cor, Peças, Escritas, Alinhar, Copiar, Duplicar, Mais e Excluir. Recortar, Salvar como modelo e "Borda, fundo e guia" ficam em Mais.
- **Correção:** apagar a primeira coluna de uma tabela com título tirava o destaque do título e podia apagar a escrita dele.
- **Perto da beirada:** tocar no canto da folha não deixa mais a tabela sair para fora.

## Novidades da v2.65.0

- **PDF sem travar a tela:** o PDF automático do Drive e o "Exportar" (PDF e imagens) são desenhados fora da linha da tela. Dá para continuar lendo e escrevendo enquanto ele é feito, e o resultado é o mesmo.
- **Primeiro traço sem engasgo:** o dicionário do corretor fica pronto aos poucos assim que a nota abre. Antes ele era montado de uma vez no primeiro traço.
- **Fechar e voltar para as pastas mais leve:** a miniatura da nota e a leitura da escrita para a busca não seguram mais a tela.

## Novidades da v2.64.0 (com app novo)

- **Cópia no tablet e envio ao Drive sem travar a tela:** ler, compactar e preparar os arquivos passou para outra linha de trabalho do aparelho, separada da que desenha a tela. A cópia pode rodar com você rolando e dando zoom. Os arquivos continuam iguais.

## Novidades da v2.63.1 (com app novo)

- **Escrita piscando com zoom alto:** ao arrastar a folha bem de perto, a escrita que entra na tela aparece logo, um pouco menos nítida, e fica nítida em seguida. Precisa do app novo (APK).

## Novidades da v2.63.0

- **Barras da nota com cantos suaves:** as barras laterais, de baixo, do topo, de texto, de seleção, de sugestões e da tela dividida acompanham o canto dos botões, com a mesma folga em volta. Antes eram pílulas com botões quadradinhos dentro. O botão de pausar continua redondo.
- **Janelas com o mesmo canto:** menus, cores, painel da ferramenta, alternar notas e cronômetro usam o mesmo arredondamento das outras janelas (eram quatro diferentes), e acompanham o tamanho da interface.
- **Menus mais justos:** o item tocado acompanha o canto do menu.
- **Detalhes:** "Usar" e "Montar" ficaram como os outros botões, e o X de fechar perdeu o círculo de fundo.

## Novidades da v2.62.1

- **Sem aviso em cima da pílula:** com o Traço na tela, a notificação do cronômetro não aparece mais, porque a pílula já mostra o tempo. Ela volta quando você sai do app ou apaga a tela, com Pausar e Continuar. O alarme de fim continua igual.

## Novidades da v2.62.0

- **Sugestões que entendem a sua organização:** o app agora sabe onde você está escrevendo. Depois do colchete, ele lê o tópico de cima e os itens que você já escreveu; nos tópicos, segue os anteriores. Com isso acerta mais a palavra e a forma dela, principalmente a primeira da linha.
- **Barras:** em "caixa/banco" as duas palavras são separadas, e a segunda é sugerida combinando com a primeira, inclusive os opostos ("móveis / imóveis", "consumíveis / inconsumíveis"). "p/", "c/" e "s/" são lidos como para, com e sem.
- **Tabelas:** cada célula é lida sozinha, sem misturar com a coluna do lado, e a sugestão olha o título, o cabeçalho e o que já está na coluna.
- **Blocos lado a lado:** uma anotação ao lado não entra mais na frase da linha.

## Novidades da v2.61.2

- **Sugestão do tamanho certo:** ela saía pequena depois de "é" e grande depois de maiúscula ("Di", "Adi", "O") ou número. Agora o app mede cada letra pela proporção que ela tem na sua escrita.
- **Lançamentos contábeis:** em "D - Adi…" e "C - Cai…" o D, o C e o traço não se misturam mais com a palavra. Depois deles, os nomes de contas têm preferência (Adiantamento, Caixa, Duplicatas, Fornecedores…).
- **Letras redondas de verdade:** as palavras completadas ou corrigidas pelo app não ficam mais com quinas quando o zoom está grande, e os números e letras do atalho rápido também não. Vale também para o que já está escrito nas suas notas.

## Novidades da v2.61.1 (com app novo)

- **Rolagem mais leve em folhas grandes:** o app não prepara mais a folha inteira enquanto você rola; cuida só do que está na tela e em volta.
- **Zoom mais leve com imagens e tabelas:** ao parar o zoom, só as que estão perto da tela são refeitas.
- Precisa das duas partes: **Verificar atualização** e o **app novo** (APK).

## Novidades da v2.61.0

- **Juntar o conteúdo nas folhas:** ao passar uma nota para uma folha maior, o que estava nas folhas de baixo sobe para encher a folha. Nenhuma seção é partida, título não fica sozinho no fim e cada linha continua na mesma linha da grade.
- **Separação mantida:** os espaços dentro da folha não mudam; na emenda entra o espaço que a nota já usa entre as seções. Os riscos que separam as aulas vão até a borda nova.
- **Acompanham junto:** sumário, marcadores, busca, lugar em que você parou e cartões.
- **Onde:** em ⋮ › Folha e modelo (uma nota) e em Configurações › Folha das notas que já existem, ou no Mais da pasta (várias).
- **Voltar às folhas de antes:** nas mesmas telas, a qualquer hora, com o que você escreveu depois.

## Novidades da v2.60.2

- **Folha Extra (4480 × 6300):** novo tamanho pronto, com espaço ao lado do texto para esquemas e tabelas. Tem a proporção da A4 e enche a folha impressa.

## Novidades da v2.60.1

- **Mudar o tamanho da forma sem soltar a caneta:** círculo, elipse, retângulo, losango e triângulo agora crescem e diminuem a partir do centro. Afaste a caneta do centro para aumentar e aproxime para diminuir. Antes a forma encolhia para o ponto onde você tinha começado.

## Novidades da v2.60.0

- **Curvas fluidas ao segurar a caneta:** S, onda, espiral, chave e setas curvas viram uma curva só, lisa. Antes viravam várias retas com cantos arredondados.
- **O que é reto continua reto:** cotovelo, L, degrau e colchete seguem com lados retos e cantos no arredondamento que você desenhou. Arco de círculo continua arco perfeito.
- **Curvas lisas com zoom:** arcos e cantos grandes não aparecem mais em pedacinhos, inclusive nas formas que você já tinha.
- **Ajustar depois:** em Editar pontos, a curva tem poucos pontos, e ela passa por todos. Toque duplo na linha cria um ponto; num ponto, tira.
- **Fluidez das curvas:** novo ajuste em Configurações › Formas e alinhamento, de 0 (segue de perto o que você desenhou) a 10 (mais lisa).

## Novidades da v2.59.1

- **Barra da tabela menor:** acompanha o tamanho das outras barras (Configurações › Tela e zoom › Tamanho das barras da nota).

## Novidades da v2.59.0

- **Tamanho da folha:** Padrão (3480 × 4000), Alta, Larga, Grande, Deitada ou a sua medida, de quadradinho em quadradinho. Na nota nova, em ⋮ › Folha e modelo (nota toda ou só a página) e em Configurações › Folha das notas novas.
- **A letra não muda de tamanho:** a nota abre sempre no mesmo zoom, com qualquer folha. A folha maior só tem mais espaço.
- **Notas que já existem:** em Configurações › Folha das notas que já existem, ou no menu Mais da pasta, você muda uma pasta ou tudo, com Desfazer. O que está escrito fica no lugar, e diminuir nunca corta escrita.
- **Igualar o tamanho da letra:** para notas que vieram de uma folha de outra largura e ficaram com a letra maior ou menor que as outras.
- **PDF:** Alta e Grande têm a proporção da A4 e enchem a folha impressa.
- Os "Modelos do Notewise" agora são **Modelos prontos**, e o primeiro é a grade padrão.

## Novidades da v2.58.0

- **Duas ou mais escritas na mesma célula da tabela:** botão **Escritas** (1 a 4 linhas), para as células escolhidas ou para a tabela toda. A altura é dividida em partes iguais, cada uma com a sua guia; se faltar espaço, a linha da tabela cresce só o que falta. O que já estava escrito sobe para a primeira guia.
- **Escrevendo direto:** em célula alta, comece embaixo do que já está escrito e a segunda guia aparece sozinha, na altura em que você escreveu.
- **Alinhar** trata cada escrita separadamente, e mudar a altura da linha leva cada escrita com a guia dela.
- **Barras da tabela com nomes:** cada botão tem o nome embaixo. Inserir, duplicar e excluir ficaram dentro de **Linha** e **Coluna**; o que se usa pouco foi para **Mais**.

## Novidades da v2.57.1

- **A tabela se ajusta às sugestões:** a palavra que você toca (na barra ou apagadinha na folha) ou a correção do corretor faz a linha crescer, como quando você escreve. Se a palavra passar do lado, a coluna alarga.
- A escrita da célula vizinha não é mais empurrada para abrir lugar: ela anda junto com a coluna dela.

## Novidades da v2.57.0

- **Cor da tabela muda a tabela inteira:** a linha de título, o rodapé e a coluna de destaque agora acompanham, também com degradê. O que era claro continua claro, no tom da cor nova.
- **Aba Degradê em cartões**, como na Paleta: Grupo atual, Recentes, Sugestões e Outros grupos. Em cima ficam Sem degradê, Novo e Editar.
- **Recentes guarda também os degradês** que você usou, na Paleta, no Espectro e na Roda.
- **Vale para o seletor inteiro:** formas, traços, tabelas, textos, molduras e o "+" de cores da caneta, das formas e do texto. Onde não cabe degradê (pasta, post-it, preenchimento), ele não aparece.

## Novidades da v2.56.0

- **Espelhar na barra de seleção:** vira a forma de um lado para o outro ou de cima para baixo, sem sair do lugar. A janelinha fica aberta em cima da barra para você virar dos dois jeitos em seguida.
- Vale para formas, setas, colchetes, traços da caneta, marca-texto e imagens, e para vários itens juntos. Texto, post-it e tabela só mudam de lugar, para continuarem legíveis.
- O botão só aparece quando espelhar muda alguma coisa: um retângulo reto, por exemplo, ficaria igual.

## Novidades da v2.55.1

- **Compartilhar imagem para o Traço** (precisa do APK novo): na galeria ou numa captura, Compartilhar › Traço. Você escolhe a pasta, ou uma nota que já existe para pôr no fim.
- **Várias juntas** abrem numa janela só: uma nota com todas ou uma nota para cada.
- **Foto HEIC** enviada pelo Compartilhar também abre: o app converte para JPG.

## Novidades da v2.55.0

- **Imagem como nota, igual aos PDFs:** em Pastas › Novo › "Importar imagem". A imagem vira a página, e você escreve, dá zoom, exporta e faz backup como num PDF. Aceita JPG, PNG, WebP e outros.
- **Várias de uma vez:** o app pergunta se quer juntar numa nota só, uma página para cada, ou fazer uma nota para cada.
- **Print comprido:** é dividido em páginas, sem cortar linha de texto no meio.
- **Dentro de uma nota:** em Páginas › ⋮ › "Inserir imagem como página", para colocar no fim. "Inserir imagem" na barra continua como antes, solta na folha.
- Foto HEIC não abre: salve ou envie como JPG.

## Novidades da v2.54.1

- **Barras do Hoje:** o que está com ✓ conta inteiro. Antes a barra podia mostrar 74/75 min com o dia cumprido.

## Novidades da v2.54.0

- **Cores e títulos:** cada disciplina agora guarda as suas cores, o Título 1, o Título 2 e o degradê num lugar só. Defina uma vez e todas as notas dela já abrem prontas, com T1 e T2 entrando no sumário. Abre pelo botão do grupo na nota, pelo ⋮ das Pastas ou pelas Configurações.
- **Pastas novas com um toque:** a tela mostra as pastas que ainda não têm cores, sugere uma combinação diferente para cada uma e cria os subgrupos de uma vez. A capa da pasta fica na cor do Título 1.
- **12 combinações que dão para ler:** todas medidas na folha branca, inclusive o meio do degradê. Dá para trocar qualquer cor e espessura; se ficar clara demais, a tela avisa e escurece.
- **Trocou a capa da pasta?** Os títulos e o degradê acompanham. Os títulos já escritos continuam no sumário.
- **Grupos antigos:** a tela marca os do período passado para você tirar de uma vez. As notas não mudam, só a barra de cores delas passa a ser a do grupo de cima. Tudo tem Desfazer.
- **Menu dos grupos consertado:** com muitos grupos ele passava da tela e os botões de baixo não apareciam. Agora a lista rola e os botões ficam sempre à vista. Vale para todos os menus compridos.
- **Pastas na sua ordem:** ⋮ › "Arrumar a mesa à mão". Arraste as pastas grandes para o lugar e a coluna que quiser, escolha 1, 2 ou 3 colunas e qual é a mais larga. As de dentro também mudam de ordem. Ordenar por nome ou data continua lá e não apaga a sua arrumação.
- **Hoje:** o tempo aparece dentro das barras coloridas, como "10/40 min".
- **Degradê num lugar só:** nas formas, traços, tabelas e textos ele virou uma aba da janela de cor. O botão separado saiu.

## Novidades da v2.53.0

- **Hoje: dá para ver o que virou revisão.** Quando as questões acabam e você manda o resto para outra coisa, aparece ao lado delas um bloco com uma setinha, o ícone do destino (revisão, estudo ou erros) e os minutos. Ele vai enchendo enquanto você faz e fica verde com ✓ quando conclui. Tocar nele leva ao que falta; concluído, abre o "Desfazer".
- Na linha Revisar, uma etiqueta na cor da matéria mostra quanto veio dela ("+22 min").
- **O que está feito diz o que é:** "Estudo ✓", "Questões ✓", "Erros ✓", em vez de só "Feito" ou "Acabaram".
- Correções: a releitura dada por feita não volta mais quando você transforma ou desfaz as questões; revisão já concluída não reabre se você voltar às questões; o "faltam" do cronômetro muda na hora depois do Desfazer.
- **Feito na hora:** bateu a meta, o Hoje já marca ✓, mesmo com o cronômetro andando ou pausado naquela tarefa (antes esperava zerar). Enquanto ainda conta, o bloco fica com fundo azulado. O "Faltam" do dia também anda sozinho, a cada minuto.
- **Ícone próprio para Reler** (óculos); o relógio com seta fica só para Revisão. "Como fiz antes", nos cadernos, também ganhou desenho próprio.

## Novidades da v2.52.1

- **Reler, cartões e erros contam como revisão geral**, e não mais como revisão da matéria que estava no cronômetro. Só contam na matéria quando o plano do dia tem revisão dela. Ao voltar para Estudo, a matéria de antes volta.
- **Cronômetro no topo das telas de revisão** (Por dia e Por matéria). Tocar em ▶ ali já começa como revisão.

## Novidades da v2.52.0

- **Releitura guiada pelos cartões que você não lembrou.** Cada cartão sabe de que página do caderno saiu, então o app leva você direto a ela, com o trecho marcado. Depois vêm as páginas dos temas que você errou nas questões e, se sobrar tempo, o que você escreveu ontem e hoje.
- **Separada por dia:** no lugar de "Ontem e hoje", a tela mostra Hoje, Amanhã e os próximos dias, com os temas de cada matéria que cabem no tempo de releitura de cada um. O app estima o tempo de cada tema pelo tamanho do texto e aprende o seu ritmo de leitura.
- **Leitura em sequência:** toque em "Começar a releitura" e vá lendo. Aparece a pergunta que você errou (toque nela para ver a resposta), a página do caderno e o tempo. "Li, próximo" já traz o tema seguinte, de outra matéria se for o caso. No fim do tempo ele avisa e espera.
- "Abrir na nota" para escrever, "Outro dia" para adiar um tema. Acabou antes do tempo? Entram mais temas, se houver.
- O cronômetro liga sozinho ao começar, já na matéria do tema. "Por matéria" continua como antes.

## Novidades da v2.51.0

- **Relatório › Ritmo: toque na barra de um dia e veja as matérias dele.** Embaixo do gráfico abre o dia, com uma barra na cor de cada matéria, dividida em estudo, questões e revisão, e o tempo de cada um. Cheio é o que já foi feito; claro é o que falta. Correr o dedo pelas barras passa de um dia para o outro.
- Vale também para os dias que ainda vêm: toque em um e veja o que o plano pede. O gráfico continua só com o tempo já feito e a marca do plano.
- **Botão Amanhã** ao lado do dia de hoje. No domingo ele abre a segunda-feira seguinte.
- **Próximas semanas:** a seta agora também vai para a frente, até 8 semanas, e mostra o plano de cada uma (Férias, Foco, Recuperação).
- Tocar em uma matéria do dia destaca ela na semana toda.

## Novidades da v2.50.0

- **Revisão dividida em três: Cartões, Erros e Reler.** O tempo de revisão e de erros do plano vira um só e o app divide: perto de 40% cartões, 40% erros e 20% releitura, ajustando pelo que está pendente. Nunca passa do total do dia. Em matéria com revisão própria, os botões Cartões e Reler aparecem na linha dela.
- **Avisa quando você bate cada parte** ("Cartões de hoje feitos: 42 em 14 min"), com um toque curto, vibração e o botão para ir à próxima. Não para o cronômetro. Vale pela quantidade ou pelo tempo, o que vier primeiro.
- **Quanto falta da atividade atual:** uma linha fina na pílula do cronômetro e, ao tocar nela, a barra com o feito, quanto falta e a que horas termina. Na revisão, as três partes, e tocar em uma leva até ela. No Hoje, o tempo que falta fica ao lado do relógio.
- **Mais erros por dia:** o app supunha no mínimo 1 min e meio por questão; agora usa o seu ritmo de verdade.
- **O ciclo começa sozinho quando as férias acabam**, na 1ª semana. Antes, sem uma data de início, o app ficaria sem plano.
- Trocar de tipo com o cronômetro andando (de revisão para erros) grava certo na hora. Antes, até 1 minuto ia para o tipo anterior.
- Acabou de reler antes do tempo? ⋮ da linha Revisar › "Dar a releitura por feita".

## Novidades da v2.49.1

- **Sigla no tamanho certo:** em palavra toda em maiúsculas (NBTC), o final sugerido saía quase duas vezes maior. Agora sai na mesma altura das letras que você escreveu, na folha e na barra. A próxima palavra depois de uma sigla também.
- **Cor do atalho:** com um atalho rápido (letra, número, tópico) antes da palavra, a sugestão saía na cor dele. O atalho não conta mais como parte da palavra, e a cor é a da sua escrita.

## Novidades da v2.49.0

- **Completar a palavra direto na folha.** Ao parar a caneta no meio de uma palavra, o final aparece bem claro, na sua letra, logo depois do que você escreveu. Toque em cima, com a caneta ou o dedo, e ele fica. Continuou escrevendo, some na hora.
- **Na barra, na folha ou nas duas:** segure o botão das sugestões para escolher (também em Configurações › Leitura da escrita).
- Quando a sugestão corrige uma letra, o toque reescreve a palavra inteira certa. Depois de completar, a próxima palavra pode aparecer também, e dá para ir tocando em sequência.
- **Só aparece com certeza:** o app calcula a chance de cada palavra. Com menos da metade da palavra escrita, no nível Média ela aparece 7 em cada 10 vezes e acerta 86%; na Alta, 5 em cada 10 e acerta 95%. Palavra já pronta quase nunca ganha um final a mais.
- **Ajustes:** opacidade, cor, certeza, espera, quantas letras escrever antes, quantas têm de faltar, sumir sozinha depois de alguns segundos, próxima palavra e quem toca (caneta, dedo ou os dois).
- Um ponto final colado na última letra continua sendo ponto final.

## Novidades da v2.48.1

- **Questão de aula sem o texto:** algumas questões de Raciocínio Lógico vinham sem o texto de apoio (como a dos 11 passageiros, PF/2018), e o texto aparecia sozinho como se fosse outra questão. Agora ele vem junto. O caderno se arruma sozinho uma vez, ao abrir; respostas e escrita continuam.
- **Questões com vários itens abrem no primeiro por fazer.** Antes, abriam no último item que tinha ficado na tela.
- **Tabela no rascunho:** mover a tabela não arrasta mais os botões da questão. Os que já saíram do lugar voltam ao abrir o caderno.
- **Cor da tabela** pelo botão de cor da barra de seleção: muda as linhas e o tom do título (se ele não tiver cor própria).
- A barra de seleção não fica mais escondida atrás do enunciado preso.

## Novidades da v2.48.0

- **As sugestões concordam com a frase.** Quem escolhe agora é um modelo de linguagem treinado só em português, que lê o título da nota, as linhas de cima e o que você já escreveu na linha. "As normas const…" destaca *constitucionais*, não *constitucional*. Medido em palavras das suas notas, com metade da palavra escrita: a destacada acerta 82% (antes 38%) e a certa está entre as três em 95% (antes 70%).
- **Conhece os termos das suas matérias:** escrituração, devedoras, credora, inescusável, vinculante não apareciam porque o app só procurava entre as 60 mil palavras mais comuns. Agora são 140 mil.
- **Próxima palavra** e a ordem das correções da ondinha usam o mesmo modelo.
- **Palavra que você vê na barra sempre aceita o toque.** Antes, tocar fora (ou deixar um pontinho com a caneta) desligava as sugestões, mas elas continuavam na tela.
- Roda no próprio tablet, sem internet. **Precisa do APK novo**; depois o app baixa o modelo sozinho no Wi-Fi (116 MB, uma vez). Até lá, as sugestões seguem como antes. Para ver o andamento: segure o botão das sugestões, ou Configurações › Leitura da escrita › Modelo de português.

## Novidades da v2.47.0

- **Linhas retas em qualquer ângulo.** Antes a reta sempre pulava para o múltiplo de 15° mais próximo. Agora ela segue a caneta e só é puxada de leve perto dos ângulos comuns (0°, 90° e 45° com mais força; 30° e 60° com menos). Continuou girando, ela solta.
- **A reta se ajusta às linhas já feitas:** gruda na ponta de outra linha, para em cima dela, fica paralela ou perpendicular e começa ou termina junto com a de cima. A linha usada como referência acende e um tracejado mostra o alinhamento.
- Vale para a reta de segurar a caneta, "Sempre fazer linhas retas", linha e seta da ferramenta de formas e a ponta de uma linha pronta. O marca-texto segue só os ângulos.
- **A forma não pisca mais ao soltar um ponto ou uma aresta.** Acontecia depois de "Verificar atualização": por um instante ela aparecia em pedaços, uma parte nova e outra antiga.

## Novidades da v2.46.0

- **"Minha letra" se escolhe sozinha.** O app passa pelas suas notas, separa as palavras em letras e fica com os exemplares mais bem feitos de cada uma, do jeito que você mais escreve. Letra mal separada, torta ou sem pingo não entra. Refaz sozinho toda semana, com o app parado.
- **Não precisa mais apagar letras.** Não gostou de uma? Toque nela e entra outra no lugar. A que saiu não volta.
- **O pingo do i e do j aparece.** Ele estava guardado, mas a tela não desenhava pingo feito com um toque só.
- **Sugestões com o seu espaçamento:** a distância entre as letras e entre as palavras é a medida nas suas notas. Antes as letras saíam mais separadas do que você escreve.
- **Palavra gerada com uma grossura só,** igual à da escrita em volta. Antes algumas letras saíam mais grossas que as vizinhas.

## Novidades da v2.45.0

- **O corretor confere os seus traços antes de marcar.** Quase toda ondinha falsa vinha da leitura, que perdia o acento, o ç ou o pingo que você escreveu. Agora o app procura esses sinais na folha e compara as letras em dúvida com a sua "Minha letra". Na dúvida, não marca.
- **Confere na hora certa:** quando você muda de linha ou fica 3 segundos sem escrever, com a palavra já completa.
- **Fórmulas de lógica e de conjuntos** (p → q, n(A∪B), ∀x) não são mais tratadas como palavras.
- **Parênteses, i e j sem pingo e cedilha** são reconhecidos do jeito que você escreve. A "Minha letra" passa a aprender o ç, e a escrita gerada nunca sai sem o pingo.
- **Dicionário maior:** plurais, femininos e conjugações das palavras menos comuns, termos técnicos, latim e as palavras dos seus PDFs. Nomes próprios no meio da frase não são marcados.
- **Ignorar vale para a nota inteira.** As listas ficam em Configurações, Leitura da escrita, Palavras aceitas.
- **Barra de sugestões solta de novo:** arraste para onde quiser. Ela não muda de tamanho, some quase toda quando não há sugestão e a caneta escreve através dela. Em Configurações, Leitura da escrita, Barra de sugestões: fundo, cor de destaque, opacidade e tamanho.
- **Dois botões na barra lateral,** um para o corretor e outro para as sugestões, no espaço de um e meio. Segurar abre os ajustes só quando você solta, sem tocar no que está em volta.
- **Pastas repetidas no Drive:** fechadas as situações que criavam pasta igual ao lado da que já existe. As vazias que sobraram saem em Configurações, Backup e dados, Arrumar o Drive.

## Novidades da v2.44.1

- **Revisão e erros seguem o plano de estudos:** na tela Hoje, Erros, Revisão e Cartões só aparecem nos dias em que estão no plano, com os minutos dele na lista, na barra, no "Faltam" e no cronômetro. A estimativa da v2.44.0, que somava revisão em dia sem revisão, saiu.
- **Erros mostra a quantidade e o tempo.** Os cartões fazem parte do tempo de revisão e somem quando ele acaba.

## Novidades da v2.43.1

- **Aviso nas questões sem o texto:** em Português, quando a aula traz só o enunciado de uma questão que fala "do texto", o cartão mostra "O texto não veio no PDF da aula" ao lado dos botões. Os cadernos que têm questões de Português das aulas se atualizam sozinhos uma vez, ao abrir.

## Novidades da v2.43.0

- **Degradê nos textos:** selecione o texto e toque no botão novo "Degradê" da barrinha. Ele também está na barra de baixo, enquanto você edita o texto.
- **Degradê nas molduras:** na janela da moldura, para textos e imagens. Formas e tabelas usam o botão "Degradê".
- **Seis prontos, e os seus:** a lista junta os prontos com os que você já criou na caneta. O "+" cria outro, e tocar no que está em uso abre as cores dele.
- **Direção:** para o lado, diagonal ou para baixo. Nas formas fechadas há também "Contorno", com as cores correndo pela linha.
- **Já nascer em degradê:** com um degradê escolhido na lista de cores, textos e formas novos saem com ele.

## Novidades da v2.42.1

- **Botão T sem teclado:** com o texto selecionado, o T da barrinha abre só a barra de formatação. Dá para trocar fonte, tamanho, cor e estilo do texto inteiro sem o teclado aparecer; para digitar, toque no texto.
- **Trocar a fonte não tira mais o negrito:** acontecia ao mudar a fonte do texto inteiro.

## Novidades da v2.42.0

Ferramenta de texto refeita.

- **Mudar o tamanho puxando:** o canto aumenta e diminui a letra (o número aparece enquanto você puxa) e o lado define a largura em que o texto quebra. Vale com a caixa selecionada e também enquanto você digita.
- **A caixa acompanha a escrita:** não sobra espaço vazio nem fica texto para fora. As caixas que você já tinha também passam a abraçar o texto.
- **Tamanho sem abrir o teclado:** com o texto selecionado, a barrinha mostra "− 22 +".
- **Barra nova embaixo:** fica parada em cima do teclado, com botões maiores. Tem estilos prontos (Título, Subtítulo, Texto e Legenda), que você pode mudar, apagar ou criar, além de fonte, tamanho, cor, realce, alinhamento, entrelinha, listas e mais opções.
- **Mover enquanto digita:** pelo botãozinho em cima da caixa ou pela própria moldura. Dá para levar para outra página.
- **Atalhos no começo da linha:** "- " vira tópico, "[] " vira tarefa, "# " vira Título e "## " vira Subtítulo.
- **Caneta:** arraste com a ferramenta de texto para criar a caixa já na largura que quer.
- **Outros acertos:** o texto novo nasce com o último estilo usado, colar traz só o texto, segurar para selecionar funciona logo no primeiro toque, e o cursor não fica mais atrás do teclado. O botão Voltar conclui o texto em vez de fechar a nota.
- **Mover e redimensionar mais leve em páginas cheias:** vale para qualquer seleção, não só texto.

## Novidades da v2.41.1

- **Rabiscar para apagar falha menos:** além do formato do rabisco, o app agora vê se ele passa várias vezes por cima da mesma letra. Rabiscos curtos (3 idas e voltas), inclinados ou irregulares passam a valer, e parar a caneta no fim não o transforma mais em forma.
- **"Verificar atualização" não erra mais com internet lenta:** se a resposta demorava mais de 2 segundos, o app comparava com a cópia guardada nele mesmo e dizia que já estava na versão mais recente.

## Novidades da v2.41.0

- **Limpeza de PDFs e imagens sem uso:** em Configurações, Backup e dados, "PDFs e imagens sem uso". O app confere todas as notas, a Lixeira e os itens copiados e mostra a lista do que sobrou, com figura, tamanho e data. Você marca o que sai; nada é apagado antes disso. No Drive vai para a lixeira, com 30 dias para recuperar.
- **Cadernos refeitos não deixam mais lixo no Drive:** o PDF antigo de cada caderno ia ficando lá para sempre; agora vai para a lixeira do Drive. Os que já se acumularam aparecem na mesma tela, em "Só no Drive".

## Novidades da v2.40.9

Revisão geral do app: falhas corrigidas, abertura mais rápida e limpeza de código sem uso.

**Suas notas mais seguras**
- Se o Android fechar o banco de dados do app no meio do uso, ele se reconecta sozinho e grava. Antes, o que você escrevia depois disso se perdia sem aviso. Se mesmo assim não conseguir gravar, o app avisa e continua tentando.
- Backup no Drive: editar uma nota enquanto ela está subindo não deixa mais a última edição de fora, e nota restaurada da Lixeira junto com a pasta volta a ser enviada.

**Estudo**
- Importar flashcards não gasta mais a cota do dia (antes o app podia dizer que não havia nada para hoje).
- Marcar dúvida ou trocar a resposta de uma questão aparece na revisão na hora.
- O atalho "Orientação" do cronômetro, no modo Revisão, voltou a abrir.

**Abertura**
- O app abre sem esperar a internet responder por cada arquivo, e duas atualizações seguidas não misturam mais arquivos de versões diferentes.

**Notas**
- Trocar a cor do post-it na barra não gera mais erro, e o alinhamento automático ignora as marcas dos cadernos de questões, como deveria.

## Novidades da v2.40.8

- **Flashcards: arrastar ficou fluido.** O cartão agora anda junto do dedo do mesmo jeito que o Relatório: quem move é o próprio navegador, então ele não dá mais travadas quando o tablet está ocupado. Os gestos são os mesmos (direita lembrei, esquerda não lembrei, para cima pula, para baixo volta).
- **O cartão vira para mostrar a resposta**, com a frente e o verso de verdade.
- A etiqueta "Pular" aparece embaixo do cartão (em cima ela saía da tela), e encostar um segundo dedo desiste do arrasto.

## Novidades da v2.40.7

- **Progresso dos cadernos de questões virou uma pílula fina** embaixo do título, com uma barrinha. Mostra o resultado e some sozinha, sem atrapalhar o toque. A janela grande continua para o que pede atenção (Drive, restauração, exportar) e quando algo dá errado.

## Novidades da v2.40.6

- **Questões da aula incompletas agora vêm inteiras.** Quando a lista do fim da aula traz a questão sem o final, o app usa a versão comentada, que tem tudo. Os cadernos com aula se atualizam uma vez, ao abrir, com as mesmas questões e respostas.
- **O caderno refeito ao sair abre na primeira questão por fazer.**
- **Olhar uma nota pelo flashcard não muda mais o lugar dela.** Na próxima vez ela abre na última página escrita. Vale também para revisão, orientação da IA e resultado da busca. Se você escrever algo nessa visita, ela volta onde você escreveu.
- **Relatório de problema no caderno de questões** leva sozinho o número da questão e de qual página do PDF ela veio.

## Novidades da v2.40.5

- **O app não trava mais quando você volta depois de um tempo parado.** Era a cópia automática no tablet gravando a nota grande de uma vez, com a tela esperando. Com o app nativo novo ela grava em segundo plano; no antigo, as notas grandes esperam você fechar a nota ou sair do app.
- O relatório de problema agora diz qual tarefa estava rodando em segundo plano.

## Novidades da v2.40.4

- **Precisa instalar o app nativo novo:** a escrita dos botões ("Aa", Dúvida, Rascunho) não fica mais grossa e borrada por um instante depois do zoom. O mesmo vale para a sua escrita em cima de PDF.
- **Questões em grupo:** as etiquetas dos itens ficaram menores e mais leves que o número da questão.
- **Correção:** um risco seu em cima de Certo ou Errado não é coberto pelo botão.

## Novidades da v2.40.3

- **Fixar o enunciado virou um botão.** Com o rascunho aberto, o alfinete aparece ao lado de "Aa", Dúvida e Rascunho. Aceso, o enunciado fica preso no alto quando você desce. Saiu dos três pontinhos.
- **X no enunciado fixado**, no canto de cima, para tirar na hora. O aviso que aparece tem "Desfazer".
- **Escrita dos botões das questões** (Certo, Errado, Dúvida, Rascunho…) não pula mais dentro do botão ao dar zoom.

## Novidades da v2.40.2

- **Questões da aula que você já fez à mão saem dos cadernos de todas as matérias**, uma vez, ao abrir cada caderno. Se você trouxer de propósito, com "Trazer também as que já fiz", elas ficam.
- **Caderninho junto da aula:** se as questões da aula aparecem de novo em outras páginas da mesma nota, com espaço para resolver, o que você escreveu ali também conta como feito.

## Novidades da v2.40.1

- **Raciocínio Lógico:** as questões da própria aula que você já fez à mão no PDF também saem do caderno, uma vez, ao abrir. Nas outras matérias elas continuam.

## Novidades da v2.40.0

- **Questões repetidas saem dos cadernos.** Na primeira vez que você abrir cada caderno de questões, o app confere e tira as repetidas, e avisa quantas saíram. Respostas, escrita e estatísticas ficam.
- **A mesma questão na aula e no TEC agora é reconhecida**, mesmo quando a aula traz só a frase final ou usa outros símbolos. Se você já respondeu uma, ou já a fez à mão no PDF da aula, a do TEC não aparece de novo.
- **Corrigido: adicionar um PDF do TEC trazia de volta questões já respondidas.** Agora só entram as que você ainda não fez.

## Novidades da v2.39.0

- **Alinhamento mais forte e sem "gruda e solta".** As formas grudam de mais longe e continuam presas com o tremido do dedo. Ao soltar, a peça alcança o dedo aos poucos, sem pulo, e basta voltar um pouco para ela grudar de novo.
- **Arrastar para o lado agora também acerta a altura.** Antes, uma peça vizinha um pouco acima ou abaixo nunca era alcançada. Passando rápido, a altura não muda; indo devagar ou parando perto, encaixa.
- **Redimensionar no lugar exato.** "Mesma altura", "mesma largura" e as bordas agora ficam certas; antes sobrava a espessura do contorno.
- Para mover livre, continua valendo o segundo dedo na tela ou a caneta.
- **Balde de tinta:** rabiscar uma escrita em cima da área pintada apaga só a escrita. O mesmo vale para formas preenchidas. Para tirar a tinta, selecione e toque em Excluir.
- **Balde de tinta:** na barra da seleção ficou só o botão de cor, que também muda a opacidade.

## Novidades da v2.38.2

- **Relatório de problema não se perde mais.** O que você escreve na janela fica guardado enquanto digita. Tocar fora ou voltar guarda o relatório; só "Descartar" apaga.
- **Envio ao Drive com nova tentativa.** Se o app fechar ou a internet cair antes de o relatório subir, ele vai sozinho ao abrir o app ou no fim do próximo backup (vale para os últimos 7 dias).
- **Toque com 4 dedos na folha toda.** Agora abre o relatório também com o bloqueio do lado da mão ligado, e não desfaz mais o último traço quando os dedos caem no meio da tela.

## Novidades da v2.38.1

- **Relatório, arrastar entre semanas e meses:** a página agora rola com o mesmo mecanismo da rolagem para cima e para baixo. Antes ela dependia de avisos do toque que chegavam poucas vezes por segundo, e por isso andava aos saltos no arrasto lento. A semana de antes e a de depois já ficam prontas ao lado.
- **Pasta "Testes do Claude" invisível:** ela continua existindo para o Claude testar o app no tablet, mas não aparece mais nas Pastas, na busca, em "Abertas por último", no Hoje, ao mover notas nem na Lixeira.

## Novidades da v2.38.0

- **Tela Pastas nova: as pastas abertas na mesa.** Saiu a linha de nomes no alto. Agora PF, Direito, Outros e as demais aparecem abertas, com as pastas e notas soltas de cada uma à mostra. Toque numa matéria para ir direto a ela, ou na aba da pasta para ver só ela; a seta volta um nível.
- **Quantas notas tem:** embaixo de cada pasta aparece a contagem ("1 pasta, 9 notas"). Quando a pasta tem notas demais para a mesa, ficam as mexidas por último e um "Ver todas".
- **Sem pasta** virou mais uma pasta da mesa; "Conferir repetidas" fica dentro dela.
- **Abertas por último** ficou numa fila embaixo, que rola de lado.
- **Cadernos com desenho próprio:** lápis nos de questões, na cor da matéria, e seta de refazer no caderno de erros, em laranja. Vale também no Hoje. Se quiser um emoji, escolha de novo em Capa.
- A aba Pastas abre sempre na mesa, e não mais na última pasta usada.

## Novidades da v2.37.2

- **Animações do app inteiro revistas.** Trocar de aba, entrar numa pasta, abrir e fechar o cronômetro, iniciar uma matéria no Hoje, arrastar flashcards, abrir o painel da caneta e a folha de páginas ficaram mais leves. Relatório e IA agora entram deslizando como as outras abas; antes apareciam de repente.
- **Relatório:** arrastar devagar acompanha o dedo sem pular.
- **Folha de páginas:** o X não fica mais cortado. Para escolher páginas, segure uma delas ou toque em "Selecionar"; depois é só tocar nas outras. Embaixo aparecem Duplicar, Mover, Marcar, Exportar e Apagar, e no alto "Todas" e o X para sair. O "null" sumiu.

## Novidades da v2.37.1
- **Barra de ferramentas:** o destaque desliza até a ferramenta e fica; antes ele apagava e reacendia na chegada, parecendo um clique.
- **Relatório:** ao arrastar, a semana (ou o mês) vizinha já aparece ao lado e acompanha o dedo. Um arrasto curto e rápido também troca; se você desistir no meio, a página volta. As setas e os nomes Ritmo, Acertos e Dias usam o mesmo movimento, e a aba de IA também.
- **Pastas:** "Abertas por último" foi para o alto. Embaixo ficam as pastas e, logo depois, as notas soltas. Capas e pastas um pouco menores (cabem 8 por fileira em vez de 7), sem mexer no tamanho do resto do app.

## Novidades da v2.37.0

- **Plano de estudos com segurar e arrastar.** Os sete dias ficam lado a lado. Segure uma matéria e arraste para mudar a ordem ou o dia. Durante o arrasto aparecem embaixo "Repetir em todos os dias" e "Apagar": solte em cima.
- **Toque numa matéria do plano** para mudar o tipo, a matéria e o tempo num cartão só. Toda mudança tem "Desfazer".
- **Ciclo numa parte separada** (nome em cima): a ordem das semanas também se arrasta, e as próximas 8 semanas e os períodos ficam à vista.
- **Uma tela de revisão no lugar de três.** "Plano de revisão", "Revisão de ontem e hoje" e "Revisão e erros" viraram uma só: matérias em cima, temas à esquerda e, à direita, as páginas para reler e o que você errou.
- **Arraste um tema para a direita** para marcar "Já reli". **Toque numa questão** para ver o recorte dela ali mesmo, sem abrir o caderno.
- **Calibrar a palma** com o visual novo, o andamento de cada parte e o resultado mudando na hora no papel. Correção: com a interface em outro tamanho, o risco saía fora do lugar da caneta nessa tela.
- **Janelas, menus e avisos** com letra maior, menos bordas e uma saída suave. As listas do ⋮ do Relatório, a edição de sessão, "Refazer erros", "Anotar o erro" e o simulado também mudaram.
- **Os emojis da interface viraram ícones**, os mesmos em todo o app. Os que você escolhe para pastas e capas continuam.
- Saíram: a página "Revisão e erros" do ⋮ do Relatório (agora é "Temas para reler") e a pílula "‹ Plano de revisão" dentro da nota. Voltar da nota já leva à revisão.

## Novidades da v2.36.0

- **Atalhos rápidos com o visual novo.** O botão da caneta abre a telinha com os sete sinais em cima (hífen, tópico, romano, número, letra, seta e caixa) e uma prévia grande com a cor e a grossura de verdade, também da escrita que vem depois.
- **Ajuste direto na prévia.** Arraste para os lados para mudar o tamanho e para cima ou para baixo para mudar a altura. No Colchete, o mesmo gesto estica e muda a ponta.
- **Três partes: Tamanho, Estilo e Colchete.** O sinal (ponto, parêntese, hífen) e a letra dos romanos agora ficam em Estilo.
- **Tamanhos guardados.** Toque para usar; toque de novo no que está em uso para renomear, mover ou apagar.
- **Arraste a telinha pelo título** para o outro lado da tela, se ela estiver cobrindo onde você quer escrever. Ela lembra o lado.
- **"Voltar ao padrão"** vale para a parte aberta e tem "Desfazer". **"Copiar desta nota"** é o antigo "Recuperar padrão".
- O "voltar" do tablet fecha a telinha sem sair da nota.
- Correção: logo depois de escrever, o primeiro toque do dedo no cartão do enunciado preso não era aceito.

## Novidades da v2.35.0

- **Caderno de questões novo.** Folha contínua, sem caixas nem emojis: assunto e prova no alto, Certo e Errado grandes, e à direita Termos (só o ícone), Dúvida e Rascunho. Depois de responder, o resultado aparece embaixo com o gabarito, quando a questão volta, o Comentário da aula e o Refazer (só o ícone, com "Desfazer").
- **Enunciado preso no alto.** Com o rascunho aberto, quando o enunciado sai da tela ele fica num cartão no alto, com Certo e Errado juntos. Puxe a barrinha para mostrar mais, toque na seta para ver inteiro ou no alfinete para soltar.
- **O rascunho cresce sozinho** quando a escrita chega perto do fim.
- **Dividir com uma alça**: nas questões de mesmo enunciado, a linha já aparece e você arrasta para o lugar. Os itens viraram abas, com certo, errado ou dúvida em cada uma.
- **Segure Certo ou Errado** para responder com dúvida de uma vez. Os motivos da dúvida ficam embaixo da questão, sem janela.
- **Pílula "2 de 60"** embaixo, à direita: setas para andar e uma barra com as certas, erradas e com dúvida. Toque nela para abrir Questões (com filtros), Resumo (acertos por assunto) e Montar.
- **Montar** junta num lugar só o que estava espalhado: quais questões, ordem, juntar enunciados iguais e trazer mais questões.
- **Caderno de erros** no mesmo desenho, com quantas faltam para hoje, o tempo no seu ritmo e as matérias no alto.
- Os cadernos que você já tem se refazem uma vez ao abrir, com respostas, dúvidas e escrita no lugar.

## Novidades da v2.34.0

- **Cronômetro que cresce da pílula.** Toque no tempo (na nota ou no Hoje) e o cartão abre dali mesmo: matéria em cima, tempo grande, iniciar e pausar, o que você está fazendo (Estudo, Questões, Erros, Revisão), quanto falta para a meta do dia e os três modos. No temporizador, arraste o próprio tempo para os lados. "Zerar" tem "Desfazer". Toque fora e ele volta para a pílula.
- **Páginas, Sumário e Busca numa folha só**, na lateral esquerda, com a nota aparecendo ao lado. Segure uma página para escolher várias e mover, duplicar, exportar ou apagar, sempre com "Desfazer". Na busca, o trecho achado não fica escondido embaixo da folha.
- **Menu da nota novo**, com o zoom em cima (arraste a barra) e as opções raras embaixo. Excluir agora é segurando.
- **Exportar** na mesma folha, sem o "null" que aparecia embaixo da qualidade.
- **Configurações em duas colunas**: as partes à esquerda com um resumo de como estão, as opções à direita, prévia do traço, busca que leva à opção e "voltar ao padrão" só no que você mudou.
- **Tamanho da interface** (Configurações, Tela e zoom): aumenta ou diminui ícones, letras e espaços das telas iniciais, das janelas e dos menus, de 70% a 120%. Vem em 90%, um pouco menor do que era. As barras da nota continuam com o tamanho delas.
- **Barras da nota**: o realce desliza de uma ferramenta para a outra, e ao trocar a grossura ou a cor aparece por um instante como o traço vai ficar.

## Novidades da v2.33.0
- **A aba "IA e flashcards" foi refeita**, com três partes e os nomes grandes em cima: **Orientação**, **Cartões** e **Pedidos**.
- **Orientação:** as prioridades viram passos de marcar. Tocar no passo abre a nota na página certa, as questões ou os cartões da matéria; tocar no círculo marca como feito. Ao lado ficam os próximos dias e o que você estudou desde a resposta.
- **Cartões:** mostra quanto você está lembrando (a meta é 85%), quantos cartões voltam em cada dia e o que cabe no seu tempo de revisão. **Estão travando** traz os cartões que você mais erra, para reescrever ou suspender. Tocar numa matéria abre a lista dela, com busca e filtros.
- **Pedidos:** um botão só. "Enviar e abrir o Claude" junta o material, manda ao Drive, copia o comando e abre o Claude; depois ele vira "Colar resposta", que lê o que você copiou. Enquanto a resposta não chega, as outras partes avisam.
- **Tela de estudar flashcards nova:** a pergunta continua à vista quando a resposta aparece, os botões "Não lembrei" e "Lembrei" dizem quando o cartão volta e só aparecem depois da resposta, e uma barra mostra acertos e erros. A **cor da matéria** ficou na faixa lateral, no verso e nos próximos cartões. Os gestos são os mesmos (lados respondem, para cima pula, para baixo volta). No fim, a lista dos que escaparam.
- "Cartões" no Hoje agora começa o estudo direto. O **estudo livre** e a busca em todos os cartões ficam no ⋮ da parte Cartões.
- **Corrigido:** o "Mais 10 cartões" deixava de fora todo cartão que você já tinha errado alguma vez, e às vezes dizia que não havia mais.
- Abrir o Claude com o comando já escrito e colar com um toque pedem o **APK novo**. Sem ele, o app abre o site do Claude e a caixa de colar.

## Novidades da v2.32.1

- **"Arrumar o Drive" não para mais no meio.** Quando o Google não deixa o app mexer numa pasta antiga, ele pula essa pasta, termina o resto e mostra no fim quais só você pode apagar, com o botão "Abrir no Drive". A pasta antiga ganha "(antiga, pode apagar)" no nome, para não ser confundida com a que está em uso.

## Novidades da v2.32.0
- **Conferir repetidas (Pastas → Sem pasta):** compara cada nota fora das pastas com a de mesmo nome que está nas suas pastas e mostra a lista antes de mexer. O que não tem nada a mais vai para a Lixeira (30 dias, com "Desfazer"); o que não existe em nenhuma pasta é guardado na matéria certa.
- **Escrita que só existe na cópia:** essas notas ficam onde estão até você decidir. "Ver o que é" mostra a página com o trecho marcado, e o botão ao lado troca o destino: Lixeira, uma pasta ou deixar aqui.
- **Arrumar o Drive (Configurações → Backup e dados), refeito:** deixa as pastas do Drive iguais às do app. Junta as repetidas numa só, leva cada nota para a matéria certa e tira pastas vazias e cópias antigas, também com a lista antes. O que sai vai para a lixeira do Drive (30 dias). Sobras de notas que não existem mais só saem se você marcar.
- **Backup mais seguro:** o app não cria mais outra pasta "PF" ao lado da que já existe depois de reinstalar ou restaurar, e uma nota cujo arquivo foi parar na lixeira do Drive é enviada de novo.

## Novidades da v2.31.0
- **Relatório novo, em três partes:** **Ritmo**, **Acertos** e **Dias**, com os nomes grandes em cima, como nas Pastas. Saíram as oito abas.
- **Ritmo:** quanto você estudou de quanto o plano pede, se está acima ou abaixo (o dia de hoje só conta contra quando acaba) e quanto falta por dia para fechar a semana. Arraste o dedo pelas barras para ler cada dia; toque numa matéria para destacá-la nelas.
- **Merece atenção:** até três avisos com o botão que resolve: refazer os erros do assunto que mais tira ponto, estudar a matéria que ficou para trás, reler a nota do assunto que você acerta na dúvida. "Depois" guarda o aviso até amanhã.
- **Refazer só um assunto:** o caderno de erros abre com as questões erradas ou com dúvida daquele assunto. "Atualizar" traz de volta as do dia.
- **Acertos:** as últimas 8 semanas e todos os assuntos por matéria; em laranja, os que mais tiram ponto na prova. Toque num assunto para refazer, ver as questões ou ler a nota na página certa.
- **Dias:** o mês num calendário, o dia escolhido ao lado e o horário em que você acerta mais. Toque numa sessão e puxe as pontas dela para corrigir o horário (de 5 em 5 minutos), ou use a barra de baixo para trocar a matéria ou excluir, com "Desfazer".
- **Gestos:** arraste a tela de lado para trocar a semana ou o mês; toque no período para ver mês, ano ou outro mês.
- **No ⋮:** plano ou metas, orientação da IA, revisão e erros, notas mais estudadas, questões por período, horários, lista de sessões (selecionar várias, juntar pausas) e dia de pausa.

## Novidades da v2.30.0
- **Tela Pastas nova, a "estante":** as pastas principais (PF, Direito, Outros…) aparecem como nomes grandes em cima; é só tocar para trocar. Embaixo ficam as pastas grandes, "Abertas por último" e as notas soltas daquela pasta. A lista lateral saiu.
- **Trocar de matéria com um toque:** dentro de uma matéria, as outras aparecem numa fileira logo abaixo dos nomes. Tocar no nome da pasta principal volta à estante.
- **Segurar para selecionar:** segure uma nota, uma pasta ou um nome de cima e aparece uma barra embaixo com Mover, Renomear, Capa ou Cor, Ao lado, Mais e Excluir. Toque em outras para somar.
- **Excluir com "Desfazer":** o aviso fica alguns segundos na tela (o que foi excluído continua 30 dias na Lixeira).
- **Botões em cima:** Novo (nota, pasta, matéria, PDF…), Questões (dentro de uma matéria: do TEC ou das aulas) e ⋮ (ordenar, selecionar, com marcadores, lixeira).
- **Volta onde você estava:** a aba reabre na última pasta usada e na mesma altura da rolagem.
- **Ordem dos nomes:** as pastas que têm matérias vêm primeiro. Para mudar: segure o nome → Mais → "Colocar em primeiro".
- Notas fora de qualquer pasta aparecem no nome "Sem pasta". As capas dos cadernos usam desenhos do app no lugar dos emojis (se você escolheu um emoji em "Capa", ele continua). Saiu só o botão de alternar grade/lista.

## Novidades da v2.29.0
- **Tela inicial nova, a "Hoje":** uma linha por matéria com os botões Estudar, Questões e Revisar, quanto falta no título ("3 horas para hoje") e uma barra com a cor de cada matéria. A próxima tarefa fica destacada; o que terminou vira "Feito" ✓.
- **Cronômetro grande:** com o cronômetro em uso, ele toma o lugar do título, com um botão grande de pausar. O botão da matéria em andamento abre a nota de novo. Nas outras telas (Pastas, Relatório, IA) o tempo e o pausar ficam no topo.
- **Opções raras no ⋮:** adiar (a matéria toda ou só uma parte), acabaram as questões, encerrar por hoje e desfazer. Ao adiar aparece "Desfazer" por alguns segundos.
- **Topo só com ícones:** Hoje, Pastas, Relatório, IA e flashcards; à direita, cronômetro, busca e configurações. A lista lateral de pastas, as recentes, os marcadores e a lixeira ficaram dentro de Pastas.
- **Embaixo:** continuar de onde parei, as 3 pastas usadas por último e Nova nota.
- **Menos coisa na tela:** versão, APK e backup só aparecem quando há novidade ou erro. "Verificar atualização" está no topo das Configurações. O painel do cronômetro abre só com os controles (o resto fica em "Dia e metas"), e o temporizador ganhou "+5 min".

## Novidades da v2.28.4
- **Voltar nos flashcards:** tocar em ↶ logo depois de responder (enquanto o cartão ainda saía da tela) não trazia o cartão de volta, e o voltar seguinte pulava um, mostrando cartões já feitos. Agora o voltar sempre traz o cartão anterior, na ordem.

## Novidades da v2.28.3
- **Sem rastro ao mover a seleção:** ao soltar uma seleção, a escrita aparecia por um instante no lugar antigo (um "fantasma") até o tablet redesenhar a página. Agora a tela espera o tablet terminar antes de trocar a imagem.

## Novidades da v2.28.2
- **Cópia no tablet voltou a funcionar para o estudo:** o arquivo do relatório de estudo (estudo.json) não era mais copiado para a pasta Traço/Backup, porque todos os nomes que o app tentava já estavam ocupados por sobras de instalações antigas. Agora ele usa outro nome livre, e a restauração continua achando o mais novo.

## Novidades da v2.28.1
- **Sessões do relatório mais limpas:** sessões seguidas do mesmo tipo e matéria viram um bloco só ("Caderno de erros · 4 partes"), e pedacinhos de menos de 2 min entram no bloco vizinho. Cada linha tem a matéria e a duração em cima e o horário e os detalhes embaixo. No topo de cada dia há uma linha do tempo colorida por matéria: tocar num pedaço abre a sessão.
- **Ajustar sessão mais rápido:** matéria e tipo em botões, início e fim com −5 / +5 min, a duração na hora (com aviso se o fim ficar antes do início) e "Juntar com a anterior" (mesma matéria e tipo da sessão de antes).
- **"Revisão de ontem e hoje" sem lista de questões:** a tela que abre pela Revisão do plano agora mostra, para cada matéria, até 3 temas em que você mais errou, com as páginas do seu caderno para reler e o botão "✓ Reli" (que passa para o próximo tema). As questões erradas aparecem só como contagem: elas ficam no tempo de erros.
- **Revisão contada duas vezes no relatório:** revisão feita com uma matéria escolhida, mas sem revisão dela no plano, vai para a Revisão geral, e o painel "Matérias no período" também a somava na linha da matéria. O total ficava maior que o real e as linhas pareciam cumpridas. Agora ela aparece como "🔄 19m → revisão geral" e conta uma vez só.
- **"1 erro para hoje" com o tempo cumprido:** se o tempo de erros do dia já estava cumprido, sobravam alguns segundos e o painel ainda mostrava 1 erro. Corrigido.

## Novidades da v2.28.0
- **Revisão e erros do tamanho do seu tempo:** o app não mostra mais centenas de itens para o dia. Ele mede quanto tempo você leva por flashcard e por questão refeita e mostra só o que cabe nos minutos de revisão e de erros do seu plano (por exemplo: "🔁 6 erros para hoje"). O que não coube fica para os próximos dias, começando pelo mais antigo ou mais esquecido.
- **Revisão = flashcards + reler:** as questões saíram da revisão. No tempo de revisão ficam os flashcards (cerca de 2/3 do tempo) e o resto é para reler as notas dos temas em que você mais erra. Quando a cota de flashcards acaba, aparece "Cota de hoje feita", com o botão **Mais 10** se você quiser continuar.
- **Caderno de erros sem repetição:** errou, a questão volta em 3 dias. Acertou com dúvida, volta em 7. Acertou sem dúvida, **sai de vez**. As questões que você já tinha acertado depois do erro saíram da fila. A lista "Refazer erros" e o caderno agora são a mesma coisa.
- **Cadernos se refazem ao sair:** ao sair de um caderno de questões do TEC, ele se remonta sozinho só com as questões que você ainda não respondeu, na mesma ordem e com o que você escreveu nelas (as respondidas continuam no relatório e, se errou, no caderno de erros). Leva alguns segundos, com uma janelinha no canto. O caderno de erros, na primeira vez que você o abre num dia novo, já vem com a cota do dia.
- **Flashcards mais espaçados:** acertou um cartão novo de primeira, ele volta em cerca de 7 dias, e os intervalos seguintes crescem mais que antes. Os cartões feitos juntos voltam espalhados em dias diferentes, para nenhum dia repetir o de uma semana antes.

## Novidades da v2.27.0
- **Seletores que deslizam:** nas opções lado a lado (como Dia / Semana, Normal / Compacta), o destaque escorrega até a opção tocada em vez de pular.
- **Menus saem do botão:** menus e janelinhas abrem crescendo a partir do botão que você tocou.
- **Segurar para excluir:** "Excluir nota", "Excluir página" (menu da página e páginas selecionadas) e "Excluir" na lista de notas agora pedem para **segurar** o botão até ele se encher, no lugar da caixa "Tem certeza?". Um toque rápido só mostra "Segure para excluir". A nota continua indo para a Lixeira (30 dias) e a página volta com Desfazer. O que apaga de vez (esvaziar lixeira, excluir de vez) continua com a confirmação.
- **Interruptores elásticos:** a bolinha dos interruptores estica um pouco ao trocar de lado.

## Novidades da v2.26.2
- **Menos alarmes falsos de erro:** fechar o app arrastando-o para fora dos apps recentes e a internet cair no meio do backup do Drive não contam mais como erro do app (os dois continuam anotados no Diagnóstico).

## Novidades da v2.26.1
- **Trocar a cor de uma área pintada:** selecione a área com o laço e toque em "Mudar cor" na barra da seleção; escolha nas suas paletas. Antes, essa troca não mudava a cor da tinta.
- Saiu a troca de cor por toque da v2.26.0. A lata de tinta voltou a mostrar só as cores dela.

## Novidades da v2.25.3
- **Lata de tinta sem o fio branco:** ao pintar em volta de um círculo, aparecia uma linha branca fina ligando o círculo à borda. Agora a forma de dentro fica sem tinta sem nenhuma emenda. As áreas já pintadas na v2.25.2 continuam com o fio: desfaça ou apague essa tinta e pinte de novo.

## Novidades da v2.25.2
- **Lata de tinta com formas dentro:** tocar entre o retângulo e um círculo desenhado dentro dele agora pinta só a parte de fora do círculo, e o miolo fica sem tinta. Antes, o círculo inteiro era pintado junto. A escrita dentro da área continua coberta como antes. Para pintar o círculo, toque dentro dele.

## Novidades da v2.25.1
- **Flashcards e orientação mais certos nas questões do Estratégia:** nas questões de múltipla escolha, o gabarito "C" ou "E" ia para a IA como "Certo"/"Errado". Agora vai como "letra C"/"letra E".
- **Questões com texto longo:** o material para a IA agora inclui o fim do enunciado (onde fica o item a julgar). Antes, nas questões de Português com texto grande, o item às vezes ficava de fora e a questão não virava cartão.

## Novidades da v2.25.0
- **Revisão mais inteligente (FSRS, o mesmo algoritmo do Anki):** flashcards e questões erradas agora voltam quando a chance de você esquecer começa a subir, e não em prazos fixos. O que você lembra bem fica cada vez mais espaçado (menos revisões); o que você erra volta mais vezes até firmar.
  - **Flashcards:** os cartões que você já tem continuam de onde estavam. Novo acertado continua voltando em 3 dias, e "Não lembrei" continua voltando em minutos.
  - **Questões erradas:** nunca voltam antes de 3 dias. Uma questão errada que depois você acerta volta em 3, 3, 9 e 24 dias e então fica "fixada". Com dúvida, os prazos ficam um pouco menores. As ★★★ da PF são cobradas com mais rigor (voltam mais vezes) e as fora do foco saem no primeiro acerto, como antes.

## Novidades da v2.24.1
- **Toque duplo entra na tela cheia:** dois toques rápidos com o dedo numa área vazia da folha também entram na tela cheia (para sair, continua o toque no topo).
- Saiu o aviso que aparecia ao entrar na tela cheia.

## Novidades da v2.24.0
- **Tela cheia ao escrever:** basta começar a escrever com a caneta que a nota entra em tela cheia, e ela fica assim enquanto você escreve (as barras não voltam mais sozinhas depois de alguns segundos). Para as barras voltarem, toque com o dedo no topo, onde elas ficam.
- Saíram o botão de tela cheia, o botão de sair no canto e o toque duplo numa área vazia. A nota sempre abre com as barras à mostra.
- Em Configurações, a opção virou "Tela cheia ao escrever com a caneta" (desligada, a caneta não esconde nada); o tempo para as barras voltarem saiu.

## Novidades da v2.23.2
- **Sugestões ao escrever sem piscar:** ao encostar a caneta, as sugestões não somem mais; ficam no lugar, bem apagadinhas, até chegarem as novas. Se as palavras sugeridas forem as mesmas, nada se mexe; quando mudam, a troca é suave.

## Novidades da v2.23.1
- **Fim da nota mais curto:** a última página para no meio da tela (antes subia bem mais, até a altura do botão do dedo).
- **Puxar para adicionar página, como no Notewise:** basta puxar cerca de metade do que era antes; a folha acompanha o dedo e o círculo com "+" embaixo dela vai se completando até ficar cheio (aí é só soltar). Funciona também quando você arrasta e chega no fim no meio do mesmo movimento (antes só contava se a nota já estava parada no fim). O texto "Puxe/Solte para adicionar" saiu: fica só o círculo.
- **Reabrir a nota ao voltar ao app:** se você saía do Traço logo depois de ele reabrir a nota, na volta seguinte ele achava que a nota tinha derrubado o app e não a reabria (e mandava um erro à toa). Corrigido.
- **Menos e-mails falsos de erro:** o Android encerrar uma parte do app em segundo plano ("isolated not needed") não conta mais como erro.

## Novidades da v2.23.0

- **Erros enviados automaticamente:** quando algo dá errado no app (um erro na página ou uma queda do app nativo), o aviso vai sozinho para o desenvolvedor pelo Sentry. Você não precisa mais copiar o Diagnóstico para relatar. Vai só a mensagem do erro, a versão e o aparelho, nada das suas notas. Sem internet, o aviso espera e vai depois. Para desligar: Configurações → Avançado → Diagnóstico.

## Novidades da v2.22.7

- **Escrita em cima do enunciado (PDF) sem sombreado:** nas questões, o traço escrito sobre o PDF ficava com um "sombreado" borrado em volta, parecia mais grosso e mudava ao levantar a caneta. Era a miniatura da página (em baixa resolução) aparecendo por baixo da escrita. Agora o traço fica igual ao de uma folha comum. Precisa do APK novo (Traço Nativo).

## Novidades da v2.22.6
- **Correção — itens de um grupo de questões:** no app nativo, ao tocar em outro item do grupo (1, 2, 3, 4), o enunciado e o "item X de N" continuavam os do item 1. Só as marcas e o rascunho mudavam. Agora o PDF do item certo aparece. A correção completa vem no APK novo; até instalá-lo, os cadernos com grupos usam o PDF desenhado pela página, como antes da v2.19.
- **Botão Ab✓ da barra:** um toque liga ou desliga o corretor e as sugestões juntos. Se algum dos dois estiver ligado, o toque desliga os dois.

## Novidades da v2.22.5
- **Botão do corretor (Ab✓) na barra de ferramentas:** o toque agora liga e desliga as sugestões na barra de espessuras, e não mais o corretor. Aceso = sugestões ligadas. O corretor (ondinha vermelha) continua no menu de segurar o botão.

## Novidades da v2.22.4
- **Sugestões dentro da barra de espessuras:** a faixa solta (que piscava) saiu. As 3 sugestões agora ficam na parte esquerda da barra de baixo da caneta, à esquerda dos 3 pontinhos, com o mesmo visual dos botões de espessura. A melhor aparece marcada como a espessura escolhida.
- Cada lugar tem largura fixa, então a barra não muda de tamanho quando as palavras mudam. Sem sugestão, os lugares ficam vazios.
- Para tirar essa parte, desligue "Sugestões ao escrever" (segure o botão do corretor, ou Configurações). A barra volta a ficar como antes.

## Novidades da v2.22.3
- **Faixa de sugestões fixa e móvel:** ela não segue mais a palavra. Fica sempre no mesmo lugar (no começo, embaixo no meio). Para mudar o lugar, arraste a própria faixa com o dedo ou a caneta, e ela fica onde você soltar.
- Quando não há sugestão, a faixa não some: fica quase invisível no lugar, só para dar para arrastar. Ela acende de novo do mesmo jeito de antes (ao parar a caneta numa palavra).
- **Botão de avançar a escrita só com zoom alto:** aparece a partir de 500% de zoom. Dá para mudar em Configurações → Aparência e barras ("O botão de avançar só aparece com zoom a partir de").

## Novidades da v2.22.2

- **Faixa de sugestões no zoom afastado:** a faixa agora acompanha o tamanho da escrita na tela. Com o zoom afastado ela fica menor e não cobre mais as linhas vizinhas (antes ficava enorme perto da letra miúda).
- **Escrita gerada mais parecida com a sua:** a palavra completada, trocada ou sugerida agora tem a mesma largura da sua escrita naquela linha. As letras e os espaços encolhem juntos, então com letras estreitas e coladas como as suas ela não sai mais larga e espaçada (antes saía cerca de 30% mais larga).
- **Fechar com o dedo:** um toque rápido com o dedo fora da faixa fecha as sugestões. Rolar, arrastar a tela e fazer pinça continuam sem fechar.

## Novidades da v2.22.1

- **Faixa de sugestões:** a opção mais provável (no meio) ficou bem visível, em azul-petróleo com letra branca.
- **A faixa não some mais quando você mexe a tela com o dedo:** rolar ou arrastar a folha mantém a faixa acompanhando a palavra, para você ainda conseguir escolher. Ela só some quando a caneta encosta em outro lugar da folha (ou quando você escolhe uma opção).

## Novidades da v2.22.0 — sugestões ao escrever no estilo do teclado

- **Faixa de sugestões:** a palavra fantasma clara saiu. Agora, ao parar a caneta, aparece uma faixa discreta e meio transparente logo acima da palavra, com até **3 opções**, como no teclado do Google. A mais provável fica no meio, em destaque. Toque com a caneta ou com o dedo para escrever na sua letra. Se continuar escrevendo, a faixa some.
- **Corrige e completa ao mesmo tempo:** "sufest" já sugere **sugestão**, e "correcq" sugere **correção**. Quando a opção só continua o que você escreveu, o resto é escrito na sua letra e sua escrita fica. Quando ela corrige letras, a palavra inteira é trocada pela versão na sua letra. Desfazer volta como estava.
- **Próxima palavra:** depois de uma palavra inteira, a faixa sugere a seguinte pelo que você costuma escrever nas notas e nos PDFs (ex.: "princípio" → **da**, "administração pública" → **direta**/**indireta**). As que você escolhe passam a aparecer mais.
- **Sem travas de "certeza":** antes a sugestão só aparecia quando o app tinha certeza (e quase nunca aparecia). Agora as opções são ordenadas pela chance: o que o reconhecedor leu, a frequência da palavra, o seu vocabulário e a palavra anterior.
- O tempo para a faixa aparecer continua em Configurações ("As sugestões aparecem depois de parar a caneta por"). O ajuste de transparência da palavra fantasma saiu.

## Novidades da v2.21.2

- **Sua letra com o seu espaçamento:** a sugestão do Completar palavra e a palavra trocada pelo corretor agora usam o mesmo espaço entre letras da palavra que você está escrevendo (antes usavam um espaço médio fixo: a sugestão saía mais espaçada e a correção às vezes encavalava letras).
- **Letras mais típicas:** amostras com largura estranha (letra mal separada) ficam de fora, e as mais recentes aparecem mais.
- **Não copia letra apagada:** a "Minha letra" só aprende uma palavra depois de 20 s, se ela continuar na folha sem mudança (apagou, desfez, moveu ou corrigiu → não aprende). Amostras que vieram de traços já apagados são tiradas sozinhas, inclusive as antigas (uma conferência única em segundo plano). A escrita gerada pelo próprio app também não ensina.

## Novidades da v2.21.1 (precisa do APK novo do Traço Nativo)

- **Questões em branco ao rolar o caderno:** no caderno de questões em rolo, as questões que entravam na tela apareciam em branco (só com as pílulas Termos/PF/Rascunho) e o texto só surgia quando a rolagem parava. Agora o PDF das questões é desenhado também durante a rolagem, as questões logo acima e abaixo já ficam prontas antes de aparecer, e as que acabaram de sair da tela ficam guardadas (voltar não fica em branco).

- **Corretor mais atento:** a v2.21 deixava passar quase todo erro. Agora volta a marcar palavras compridas com até 2 letras trocadas (ex.: "adminstração", "contabilidae", "govenador") e só desiste quando a própria leitura da escrita parece ter errado.
- **Completar palavra estilo teclado:** sugere bem mais vezes (o palpite mais provável pelo começo da palavra, pelas suas notas e pela palavra anterior). Se você ignora muito, ele fica mais exigente; se aceita, sugere mais. Não sugere quando só falta uma letra.
- **Tempo da sugestão a partir de 0,1 s** (antes o mínimo era 0,5 s): segure o botão Ab✓ → "Completar palavra aparece depois de…".

## Novidades da v2.21.0 (precisa do APK novo do Traço Nativo)

- **Leitura da escrita no próprio tablet:** o corretor e o completar passam a ler a sua letra com o modelo de português do Google instalado no aparelho (baixado uma vez, ~20 MB, só no Wi-Fi). Funciona sem internet e lê melhor a palavra que você acabou de escrever. Enquanto o modelo não baixa, continua lendo pela internet como antes. Dá para desligar no menu do corretor (segurar o botão Ab✓).
- **Completar só quando tem certeza:** não completa mais palavra que já está inteira, nem quando as leituras da sua letra discordam. As sugestões vêm das palavras que você usa nas suas notas e da palavra anterior, e o app fica mais exigente sozinho se você ignorar muitas sugestões.
- **Corretor mais esperto:** marca só quando a correção é clara (acento faltando, uma letra trocada ou palavra com o mesmo som, como "excessão" → exceção e "xuva" → chuva). Não marca quando o erro parece ser da leitura e não seu.

## Novidades da v2.20.0 (precisa do APK novo do Traço Nativo)

- **Escrita nativa:** o Android passou a desenhar as páginas das notas (traços, marca-texto, formas, modelo da folha) numa parte separada do app, sem ocupar a página. Textos, imagens, tabelas e cores em degradê continuam desenhados pelo app e são "colados" pelo Android no lugar certo. Resultado medido no tablet com a nota mais pesada (Informática, 50 páginas, 4 milhões de pontos): pinça sem nenhum quadro travado (antes 6–12%), rolagem sem pausas (antes até 300 ms), abrir ~15% mais rápido e a mesma memória. A aparência é a mesma (comparado pixel a pixel). Notas com PDF continuam como antes. Desliga em Configurações → "Escrita nativa".

## Novidades da v2.19.1 (não precisa de APK novo)

- **Pinça e rolagem mais lisas no Traço Nativo:** as barras em vidro ficaram sem o desfoque (continuam transparentes). O desfoque era refeito a cada quadro em cima da nota: sem ele, os quadros travados na pinça caíram de 17–25% para 4–6% (medido na nota mais pesada).

## Novidades da v2.19.0 (precisa do APK novo do Traço Nativo)
- **PDF nativo, mais rápido para abrir e para ler:** no Traço Nativo, quem desenha o PDF das notas e dos cadernos passa a ser o próprio Android, com o mesmo motor de PDF do Chrome (PDFium). Ele desenha só a parte que aparece na tela, na resolução da tela, sem travar o app. Antes era um leitor em JavaScript dentro do app que desenhava a página inteira em alta resolução, e era isso que fazia a abertura demorar.
- **Primeira vez de cada PDF:** o app copia o PDF para o Android em segundo plano, logo depois de abrir a nota (as últimas notas que você abriu já são copiadas sozinhas alguns segundos depois de abrir o app). A partir da abertura seguinte, a nota já usa o PDF nativo. Cadernos de questões novos ou remontados já saem prontos.
- Dá para desligar em Configurações → "PDF nativo", junto do "Desenho nativo da nota".

## Novidades da v2.18.6
- **📄 nota do flashcard vai direto ao trecho:** ao tocar em "📄 nota" num cartão, o app procura na página as linhas da sua escrita (e as caixas de texto) que combinam com a pergunta e a resposta, leva a tela até elas e marca em amarelo. A marca fica até você tocar com a caneta. Antes só ia para o topo da página. Se não achar, continua indo para o topo.

## Novidades da v2.18.5
- **Abrir nota ou caderno sem pedaços:** ao tocar numa nota, a tela inicial continua na frente, com uma barrinha correndo no topo, até a primeira tela da nota estar toda desenhada, incluindo o PDF. Aí troca de uma vez. Antes aparecia uma tela preta, depois a folha vazia e o texto surgindo aos pedaços. Se demorar mais de 2,5 s, a nota abre assim mesmo.

## Novidades da v2.18.4
- **🔎 Termos acha o trecho quando ele quebra de linha:** se o termo citado no item começa no fim de uma linha do texto e termina na seguinte (por exemplo, "Com / efeito" ou "ao agir de / forma autônoma"), agora ele é marcado nas duas linhas. Vale também para palavra quebrada com hífen.
- **🔎 Termos só marca os termos do item:** citações entre aspas que fazem parte do próprio texto (por exemplo, "torpor vegetativo, instinto e inteligência") não entram mais. Vale também para os cadernos que você já montou.

## Novidades da v2.18.3
- **Linha pontilhada de dividir não é mais selecionável:** nos cadernos de questões, a linha "┄ Dividir" dos itens do grupo e os avisos dela ("↑ vai para todos os itens…", "↓ só deste item") não são mais pegos ao tocar com o dedo, ao segurar o dedo ou com a caneta. Continuam só mudando pela pílula "┄ Dividir / Tirar linha".

## Novidades da v2.18.2
- **Barra de progresso dos cadernos:** ao reorganizar, adicionar questões, trazer questões das aulas ou montar o caderno de erros, a barra mostra o andamento da tarefa inteira, sem voltar ao 0% a cada etapa. Ler os PDFs vai até a metade, montar as questões até 85%, e abrir o caderno pronto completa. Embaixo da barra continua aparecendo o que está sendo feito agora (por exemplo, "Montando a questão 30 de 120").

## Novidades da v2.18.1
- **Lata de tinta mais nítida:** com zoom alto, a borda do preenchimento ficava serrilhada e com uma fresta branca junto às linhas. Agora o app refaz o contorno com bem mais detalhe em volta da área, e o preenchimento entra um pouco embaixo das linhas.

## Novidades da v2.18.0
- **Lata de tinta:** ferramenta nova na barra da esquerda, logo abaixo do marca-texto. Toque com a caneta dentro de uma área fechada por linhas ou formas (por exemplo, a interseção de dois círculos) e ela é preenchida com uma cor transparente, atrás das linhas e da escrita. As cores são as do marca-texto do grupo; a opacidade se ajusta no painel da ferramenta (ícone de ajustes). Frestas bem pequenas nas linhas fecham sozinhas; se a área estiver aberta, o app avisa. Desfazer funciona normalmente, e o preenchimento pode ser selecionado com o laço para mudar de cor ou apagar.
- **Ícones sem repetição:** o lápis de "editar" das cores e espessuras (que era igual ao da caneta) virou um ícone próprio. Também ganharam ícones próprios no menu da nota: Renomear, Rascunho ao lado, Rascunho embaixo, Gerenciar sumário, Adicionar/Remover PDF, Trazer/Enviar questões, Remover questões por assunto, Reorganizar questões, Caderno do TEC e Relatar problema. Na seleção, mudaram Duplicar, Preenchimento, Adicionar ao sumário, Tirar a cor e Restaurar.

## Novidades da v2.17.1
- **"Acabaram" com item adiado:** quando uma matéria tinha um pedaço adiado de ontem, o item de hoje ficava sem o botão "Acabaram" e não dava para encerrar. Agora o botão aparece, e marcar "Acabaram" hoje também encerra o que veio adiado.

## Novidades da v2.17.0
- **Flashcards num lugar só:** para estudar, use o 🃏 do painel inicial (no item de revisão do plano e em "flashcards para hoje"). Saíram os botões de flashcards do relatório (aba Revisão), do "Ontem e hoje", do "O que revisar", do cronômetro e da Orientação da IA. A aba IA ficou só com **Gerar cartões** e **Todos os cartões**.
- **Menos repetição:** quando os cartões do dia acabam e a revisão continua, o app não puxa mais os que você viu hoje ou ontem. Ele adianta primeiro os que estão há mais tempo sem ver.
- O cartão que você errou e depois lembrou volta em **2 dias** (antes voltava no dia seguinte: quase metade da revisão de hoje eram os errados de ontem).
- No estudo livre, os cartões que você acabou de ver vão para o fim da próxima vez.

## Novidades da v2.16.2
- **Sem congelar quando aparece a ondinha:** a busca de sugestões do corretor roda uma vez só e em pedacinhos, sem travar a escrita. Medido com o processador 4× mais lento, a pior travada caiu de 1,7 s para 0,35 s.
- **Formas alinham nos ajustes finos:** nos primeiros 14 px de arrasto, a forma gruda quando fica a até 3 px do topo, do centro ou da base de outra forma. Em qualquer outra posição o ajuste fino continua livre.
- **Escrita na mesma linha:** ao mover uma forma com escrita dentro, a escrita também alinha com a linha de base da escrita vizinha. Esse ímã é mais fraco: as bordas e o centro das formas têm preferência.

## Novidades da v2.16.1
- **Corretor mais certeiro:**
  - Antes de marcar, relê a palavra **sozinha**: não marca mais uma palavra certa por causa de outra lida errada na mesma linha (o "bopoldo" em cima do "da").
  - Pingos e acentos soltos voltam para a linha.
  - Quando o último traço é pequeno (um pingo, o corte do "z"), as letras altas não ficam mais de fora da linha.
- **Completar palavra:** não sugere quando a leitura perdeu letras (o "Ativo" virando "Ativ" + "os") nem só para pôr no plural uma palavra que já está inteira.
- **Alinhamento das caixas de texto:** usa o contorno das letras, do topo da letra mais alta até a linha de base, e não a caixa inteira com o espaço da linha. A palavra assenta direitinho numa linha (ex.: o título do razonete).

## Novidades da v2.16.0
- **Completar palavra mais esperto:**
  - Usa as palavras das **suas notas** (texto lido da sua escrita, títulos, caixas de texto e PDFs das aulas) antes do dicionário geral. Exemplo: "patri" → patrimônio, não patriota.
  - Olha a **palavra anterior**. Exemplo: "ativo" + "circu" → circulante.
  - **Aprende com você:** a sugestão que você aceita sobe; a que você ignora, desce.
  - A lista das suas palavras é montada em segundo plano uma vez por dia, uns 20 s depois de abrir o app.
- **Corretor:**
  - Lê a palavra na ordem da esquerda para a direita (o "Passivo" com o "P" feito depois não vira mais "assivop").
  - Ignora parênteses (o "(" não vira "l").
  - Não marca duas palavras certas que a leitura juntou.
  - Também foi corrigido um defeito que às vezes deixava o Completar palavra sem nenhuma sugestão.
- **Alinhamento com linhas finas:** uma linha fina alinha só pelo **centro**, com preferência. As bordas de cima e de baixo dela deixaram de servir de referência.

## Novidades da v2.15.7
- **Faixas brancas e falhas no traço enquanto escreve (precisa do APK novo):** havia duas causas, e as duas foram corrigidas, sem desligar a previsão.
  - A previsão trocava o pedacinho adiantado apagando e redesenhando, e às vezes a tela mostrava o instante apagado. Agora a troca é feita de uma vez só.
  - Quando a página terminava de mostrar uma letra anterior, a letra que você estava escrevendo perdia o pedaço já feito até você levantar a caneta. Não perde mais.

## Novidades da v2.15.6
- **Faixas brancas e falhas nas letras ao escrever (precisa do APK novo):** a previsão do traço, ao apagar o pedacinho adiantado, às vezes abria um buraco na letra que você tinha acabado de escrever. Agora ela redesenha também esse traço.
- **Completar palavra mais calmo:** a sugestão só aparece depois de parar a caneta por 1 segundo no meio da palavra (antes, logo depois de cada traço). Para ajustar de 0,5 a 3 s: Configurações → "Completar palavra aparece depois de parar a caneta por".

## Novidades da v2.15.5
- **App fechando sozinho (precisa do APK novo):** a previsão do traço podia derrubar o app. A previsão e a tinta ao vivo agora engolem qualquer erro em vez de fechar o app.
- **Motivo da queda fica registrado:** se o app fechar de novo, na próxima abertura o motivo aparece nos erros do Diagnóstico e dos relatórios de problema (queda do código, falta de memória, travamento).
- **Completar palavra mais discreto:** o fim da palavra sugerido aparece mais claro (16%). Para ajustar: Configurações → "Quão visível fica a sugestão".
- **Complemento no tamanho certo:** ele usa o tamanho da palavra que você está escrevendo, não o da linha toda. Também dá preferência às letras que você escreveu com espessura parecida com a da caneta atual.

## Novidades da v2.15.4
- **Linha branca fina cortando a escrita (precisa do APK novo):** com zoom alto, aparecia às vezes uma linha horizontal atravessando o traço, sempre na mesma altura da tela. Era a emenda entre dois pedaços (blocos) da página desenhada pelo app. Agora as bordas dos blocos se encaixam no pixel da tela e não deixam fresta.
- **Previsão do traço ligada de novo** por padrão (as linhas não eram dela). Para desligar: Configurações → "Previsão do traço".

## Novidades da v2.15.3
- **Falhas e linhas horizontais enquanto escreve:** vinham da **previsão do traço** da v2.15.0. Ela agora vem **desligada**; o traço volta a ser desenhado como antes. Quem quiser testar liga em Configurações → "Previsão do traço" (experimental).

## Novidades da v2.15.2
- **Corretor pega palavra sem acento:** "nao", "voce", "tambem" passavam como certas porque apareciam digitadas assim nos títulos ou nas caixas de texto das suas notas. Agora, se a palavra é só a forma sem acento de uma palavra comum, ela ganha a ondinha, e a versão com acento vem como 1ª sugestão (nao → não).
- **Minha letra no backup:** as letras aprendidas vão no backup do Drive e na cópia do tablet (configuracoes.json). Ao restaurar, elas se JUNTAM às que já estiverem no tablet (antes só entravam com o app vazio). As palavras que você adicionou ao dicionário também voltam.

## Novidades da v2.15.1
- **Corretor consertado:** quando as palavras ficavam perto ou eram emendadas, o app juntava várias numa só e o corretor desistia sem marcar nada. Agora ele lê a linha inteira, vê quantas palavras o Google achou e divide a escrita nos maiores espaços.
- O corretor não depende mais da "Leitura automática para a busca" estar ligada.
- **Para ver o que ele está lendo:** segure o botão Ab✓. Embaixo aparecem as últimas leituras (ex.: leu "hoje voce estudou" → marcou: voce) ou o motivo de não ter marcado (sem internet, leitura falhou, dicionário baixando).

## Novidades da v2.15.0
- **Corretor da escrita:** quando você termina uma palavra escrita à mão, o app lê a palavra e, se ela não existe no dicionário, coloca uma **ondinha vermelha** embaixo. Aparece só na tela, não sai no PDF. Toque na palavra com o dedo (ou na ondinha com a caneta) para ver as sugestões:
  - **Trocar:** escreve a palavra certa na sua letra e empurra o resto da linha, se precisar.
  - **Ignorar.**
  - **Adicionar ao dicionário.**
  - O botão novo na barra da esquerda (**Ab✓**, entre o bloqueio do lado da mão e a mãozinha) liga e desliga o corretor. Segurando o botão aparecem as outras opções.
- **Completar palavra:** enquanto você escreve, o fim da palavra mais provável aparece em **cinza claro** logo depois. Toque nele com a caneta e ele é escrito na sua letra. Se continuar escrevendo, a sugestão some. Liga e desliga segurando o botão Ab✓ ou em Configurações.
- **Minha letra:** o app aprende as suas letras sozinho, com as palavras que ele leu com certeza. Letra que ainda não aprendeu sai numa letra simples de reserva. Para conferir e apagar amostras erradas: segure o botão Ab✓ → "Minha letra". As letras aprendidas vão no backup.
- Corretor e completar precisam de internet, porque a leitura é feita pelo Google, a mesma da busca. Na 1ª vez o app baixa o dicionário (~1,6 MB).
- **Previsão do traço (Traço Nativo):** a tinta vai alguns milissegundos à frente da caneta e parece mais colada na ponta. Usa a biblioteca oficial do Android. Precisa instalar o APK novo. Para desligar: Configurações → Tinta nativa → "Previsão do traço".

## Novidades da v2.14.0
- **"Acabaram" também no que foi adiado:** o item "adiado de ontem" no Hoje no plano ganhou o botão **Acabaram** (questões) / **Encerrar** (estudo e revisão). O dia de origem conta como cumprido e o item fica no tempo que você fez a mais hoje. Tocar de novo desfaz.
- **Transformar em revisão geral:** ao tocar em "Acabaram" (no item normal ou no adiado), a janelinha tem a opção nova **🔄 Revisão geral**: o tempo que faltava vira um item de revisão geral no plano de hoje, com as questões para refazer e os flashcards (o cronômetro já entra em revisão).

## Novidades da v2.13.0

- **Menos repetição no caderno de erros:** questão errada volta em **3 dias** (não mais no dia seguinte), depois 7 e 15, e sai. As ★★★ PF têm mais uma volta, aos 25 dias. Acertar antes da data agora conta (se for em outro dia que o erro), e acertar com dúvida só volta uma etapa em vez de recomeçar.
- **Flashcards:**
  - Botão **🗑 apagar** na tela de estudo, com o cartão se desintegrando. O ↶ desfaz.
  - **Pular (⤼ ou arrastar para cima)** agora significa "ainda não vi essa matéria": o cartão some por **7 dias**. Antes voltava em 10 minutos.
  - No **tempo de revisão** do plano, se não houver cartão vencido, o app não puxa mais os "próximos" (que repetiam sempre os mesmos).

## Novidades da v2.12.3

- **Cópia no tablet com erro "Failed to build unique file" (configuracoes.json e estudo.json):** na pasta Documentos/Traço/Backup havia arquivos com esses nomes que o app não consegue substituir (sobra de outra instalação). Agora ele grava `configuracoes~2.json` e `estudo~2.json` ao lado e continua usando esses, sem erro a cada cópia. Restaurar da cópia do tablet pega sempre o mais novo. Os arquivos antigos podem ficar lá ou ser apagados pelo gerenciador de arquivos.

## Novidades da v2.12.2

- **Causa do "Erro ao iniciar" (Plugins/Store is not defined):** enquanto o GitHub publica uma versão nova, o servidor responde "não encontrado" por alguns minutos para os arquivos novos, e o app aceitava essa resposta no lugar do arquivo. Agora, se o servidor responder erro, o app usa a cópia que já tem guardada no tablet e só troca quando o arquivo novo chegar de verdade. Na primeira falha ele só recarrega; o botão "Buscar os arquivos de novo" continua para o caso raro.

## Novidades da v2.12.1

- **App que não abria com "Erro ao iniciar: Plugins is not defined":** aconteceu porque o app atualizou bem no meio da publicação do site e recebeu um arquivo incompleto. Agora, se faltar um arquivo ao abrir, o app apaga a cópia offline dos arquivos do programa e busca tudo de novo sozinho, uma vez. Se ainda assim falhar, aparece o erro com o botão **"Buscar os arquivos de novo"**. As notas, os PDFs recentes e as fontes não são apagados.

## Novidades da v2.12.0

- **Recuperar padrão em todos os atalhos:** hífen, bolinha, seta, caixa, número e letra ganharam o mesmo botão do romano. Fica na telinha do atalho → aba Tamanho → **"Recuperar padrão"**. O app lê os atalhos daquele tipo na nota aberta, mostra os padrões encontrados com uma prévia (o mais usado primeiro) e o escolhido volta a ser o ajuste: tamanho ou comprimento, altura no quadrado, ponta da seta, sinal do número/letra (ponto, hífen, parêntese) com tamanho e distância, posição, cor, cor do sinal e espessura. O romano também aparece nessa aba.

## Novidades da v2.11.0

- **Recuperar o padrão dos números romanos:** na telinha do atalho → Romano → aba Sinal, botão **"Recuperar padrão"**. O app lê os números romanos do atalho na nota aberta e mostra os padrões que encontrou, o mais usado primeiro, com uma prévia de cada um. O escolhido volta a ser o ajuste do atalho: estilo (serifa única, serifado, sem serifa), tamanho, altura no quadrado, espaço entre letras, sinal (ponto, hífen, parêntese), tamanho e distância do sinal, posição, cor do número, cor do sinal e espessura.

## Novidades da v2.10.2

- **Fim das linhas cortado no caderno de questões:** nos cadernos que misturam questões do TEC com as aulas do Estratégia, a largura do cartão saía da 1ª questão. Com "Mais importantes primeiro", uma questão da aula ia para a frente e as do TEC perdiam o fim das linhas à direita. Agora a largura é a maior entre as origens. Os cadernos com aula são remontados uma vez sozinhos ao abrir (respostas, escrita e ordem ficam).

## Novidades da v2.10.1

- **Reorganizar com caixas de marcar:** "Mais importantes primeiro" e "Tirar as fora do foco" agora são caixas no topo do Reorganizar e valem JUNTO com a opção escolhida embaixo ("Só as que não fiz", "As que não fiz + as que errei" ou "Todas"). As caixas ficam lembradas para a próxima vez, e os números de cada opção já descontam as fora do foco quando a caixa está marcada.

## Novidades da v2.10.0

- **Foco do concurso (Agente da PF):** cada questão dos cadernos ganha uma pílula de prioridade — **★★★ / ★★☆ / ★☆☆ PF** ou **Fora do foco** (cinza). A nota soma o peso da matéria na prova da PF (Informática, Contabilidade e Estatística no topo; Raciocínio Lógico e Português no meio; jurídicas embaixo), banca Cebraspe, questão da PF (ou de outra carreira policial), ano recente e formato Certo/Errado. Toque na pílula para ver os motivos.
  - **Fora do foco** = matéria que não cai, questão antiga (antes de 2015, menos as da PF) ou múltipla escolha de outra banca. Nada é apagado.
  - **Reorganizar → "Mais importantes primeiro (Prioridade PF)"**: mesmas questões, ★★★ no começo e as fora do foco no fim. **"Tirar as fora do foco"**: saem do caderno mantendo as respostas e a escrita das que ficam (voltam em "Todas").
  - **Revisão espaçada pelo peso:** as fora do foco voltam uma vez só (depois de uma semana); as ★★★ voltam mais vezes (1, 2, 5, 12 e 25 dias). O caderno de erros é montado com as mais importantes primeiro.
  - **Plano de estudos:** embaixo da grade, o peso de cada matéria na prova e quanto da semana ela recebe (vermelho = peso alto com pouco tempo; laranja = peso baixo com muito tempo). Os seus números não mudam.
  - **Configurações → Questões e concurso:** liga/desliga, peso de cada matéria (Não cai até ★★★) e os anos. O padrão vem do edital de 2025; quando sair o edital novo, **aba IA → "Edital do concurso"** (escolha o PDF) e cole a resposta: os pesos e os assuntos que mais caem passam a valer.

## Novidades da v2.9.1

- **Questão com o texto de outra (corrigido):** nas aulas do Estratégia, quando o texto do caso ("Um aplicativo para edição de textos…") e o "Com referência a essa situação hipotética, julgue o próximo item." vinham um pouco mais afastados do número da questão seguinte, eles iam parar no fim da questão ANTERIOR — e a seguinte ficava sem o caso. Ex.: 03 Informática, DPDF/2022 (IaaS/PaaS) e PETROBRAS/2022 ("A situação descreve…"). Os cadernos com aulas do Estratégia se remontam sozinhos ao abrir (respostas, números e escrita continuam).

## Novidades da v2.9.0

- **Degradê nas formas já desenhadas:** selecione formas (retângulo, círculo, seta, linha, colchete…) com o laço → botão de cor → cartão **"Degradês"**. Tocar num degradê aplica a cor ao longo do contorno (o preenchimento fica como está). Com várias formas, o degradê continua de uma para a outra. Também vale para traços da caneta selecionados; texto e marca-texto não mudam. O "+" do cartão cria um degradê novo e aplica ao tocar em Pronto. Desfaz com o desfazer.

## Novidades da v2.8.0

- **Recuperar carimbos das notas:** quem perdeu os carimbos (ex.: ao perder as configurações) pode trazê-los de volta a partir dos que já estão nas notas.
  - **Carimbo de texto:** painel de ajustes → "Recuperar carimbos das notas". O app procura em todas as notas, mostra cada carimbo diferente com prévia e quantas vezes aparece, e você marca os que voltam para a barra de baixo (texto, tamanho, cor, fonte, negrito/itálico/sublinhado).
  - **Carimbo de data:** painel de ajustes → "Recuperar carimbos de data das notas". Reconhece a data no texto e volta a montar o modelo com os códigos (ex.: "Aula dia 05/12/2026" → "Aula dia {dd}/{mm}/{aaaa}"), inclusive a linha acima (tracejada, largura da página etc.). Confira a lista: algum texto seu com data pode aparecer.
  - Daqui em diante os carimbos de data também ficam marcados na nota, para a próxima recuperação ser exata.

## Novidades da v2.7.1

- **Tela preta ao mexer em tabela (corrigido):** depois de excluir uma linha/coluna (ou desfazer) com células selecionadas, a seleção apontava para células que não existiam mais e a nota inteira parava de ser desenhada. Agora a seleção se ajusta ao tamanho da tabela, e um erro na barra da seleção não apaga mais a nota.
- **Linha de título em tabela já criada:** no painel da tabela selecionada, "Peças → Linha de título" põe (ou tira) uma célula de ponta a ponta em cima; a escrita desce junto e dá para desfazer.
- **Mover sem deixar rastro:** ao arrastar uma tabela, a guia acesa da célula vai junto (antes ficava no lugar antigo até soltar); o mesmo com as linhas e pontos laranjas de "editar pontos" das formas.

## Novidades da v2.7.0

- **Janela de progresso igual à da restauração do Drive em todo o app:** em vez de avisos que piscam embaixo, as tarefas demoradas mostram uma janela no canto com barra, %, "x de y", tempo, quanto falta, o que está fazendo agora, botão Parar (quando dá para parar) e **– para minimizar** (vira uma pílula com a %). Vale para gerar PDF/imagens, enviar o PDF ao Drive, importar/inserir PDF, copiar e restaurar do tablet, arrumar o Drive, cadernos do TEC (montar, atualizar, reorganizar, adicionar questões, questões das aulas), recortar o comentário do Estratégia, reconhecer escrita, envio da aba IA e gerar flashcards.
- Só aparece se a tarefa passar de 1 segundo. Terminou bem → mostra o resumo e fecha sozinha em 5 s; com erro, fica aberta até você fechar. Várias ao mesmo tempo ficam empilhadas.

## Novidades da v2.6.9

- **Cópia no tablet voltou a funcionar:** um PDF anexado já existia na pasta Documentos › Traço › Backup, sobra de uma instalação anterior do app. O Android não deixa o app atual mexer nesse arquivo, e a cópia parava nele toda vez, sem copiar o que vinha depois. Agora, se o nome estiver ocupado, o arquivo é gravado com um nome alternativo (ex.: `arquivo-…~2.pdf`), e um erro num arquivo não interrompe mais o resto. A restauração reconhece esses nomes.

## Novidades da v2.6.8

- **As letras não mudam mais ao soltar a caneta (app nativo):** a tinta que aparece enquanto você escreve e o traço que fica gravado na página caíam em posições diferentes por até 1 pixel. Por isso, ao levantar a caneta, a letra parecia engrossar um pouco e andar para o lado. Agora, ao encostar a caneta, a página faz um ajuste invisível (menos de meio pixel) para que os dois coincidam.

## Novidades da v2.6.7

- **Barra da seleção nunca fica por baixo das barras da esquerda:** ao selecionar algo perto da margem, a barra preta (copiar, recortar, excluir…) e as setinhas de ajuste começam sempre à direita da barra de ferramentas e da de cores. O mesmo vale para a barra do recorte de imagem.
- **Espessuras mais legíveis no vidro:** os números e os tracinhos das espessuras (barra de baixo e barra de cores) ganharam o mesmo brilho em volta que os ícones já tinham. No tema escuro, por cima da folha branca, eles não somem mais.

## Novidades da v2.6.6

- **Botão de avançar a escrita mede pela última letra da linha:** antes ele usava o último traço que você fez — se você voltava para corrigir ou pôr acento numa palavra anterior, a página parava no lugar errado. Agora ele procura a letra mais à direita da linha em que você está escrevendo, então o espaço livre para continuar fica sempre no mesmo ponto da tela. A opção em Configurações passou a se chamar "Onde a última letra da linha para ao avançar".

## Novidades da v2.6.5

- Flashcards → Todos os cartões → **♻️ Recomeçar do zero**. Apaga todos os cartões e deixa as notas e questões virarem cartão de novo. O app guarda uma cópia: o botão "Restaurar cópia" traz a lista antiga de volta.
- Regras novas para gerar cartões (API, chat e /flashcards). É revisão rápida: cada cartão se responde de cabeça em poucos segundos. Nada de cálculo, lançamento contábil, resolução escrita ou cartão vago.
- Das questões erradas, só as conceituais viram cartão. Ao gerar, as notas já vêm marcadas e as questões desmarcadas.

## Novidades da v2.6.4

- Flashcards mais misturados:
  - Os cartões de cada sessão vêm em ordem embaralhada (novos, vencidos e antigos intercalados).
  - Na revisão geral, "Todas misturadas" intercala as matérias; escolher uma matéria revisa só ela.
  - Cartão novo que você acerta de primeira volta em 3 dias, não mais no dia seguinte. Depois de um erro, continua voltando no dia seguinte.
  - Os cartões que já estavam marcados para hoje continuam para hoje; a mudança vale daqui para frente.

## Novidades da v2.6.3

- Tabelas: botão **Alinhar a escrita**. Com a tabela selecionada, ele arruma a tabela toda. Com células selecionadas, só elas. Em cada célula, a escrita vai para o meio e a base das letras fica sobre a linha guia. Célula com várias linhas de escrita só fica centralizada no meio dela. A escrita nunca sai da célula, e um desfazer volta tudo.

## Novidades da v2.6.2

- Alinhamento com tabelas: ao arrastar escrita (ou outro item) com o dedo para dentro de uma célula, ela gruda no meio da célula na horizontal e a base das letras assenta na linha guia (as pernas do g/p ficam abaixo dela, como no papel pautado). Aparece a linha azul de alinhamento. A caneta e o segundo dedo continuam movendo livre. Interruptor em Configurações → Formas e alinhamento → "Tabelas".

## Novidades da v2.6.1

- Tabelas: a guia da célula onde você escreve continua mais forte depois de levantar a caneta, até você escrever em outra célula ou fora da tabela (antes ela apagava e acendia a cada traço e piscava).

## Novidades da v2.6.0 — tabelas refeitas

- **Escrever sem selecionar:** escrever, tocar com o dedo ou tocar com o laço dentro de uma célula não seleciona mais a tabela. Para selecionar: o quadradinho no canto de cima à esquerda (toque com o dedo ou a caneta, em qualquer ferramenta), o laço tocando numa linha da grade ou o laço em volta.
- **Um modo só (estilo Notewise):** com a tabela selecionada aparecem as faixas das linhas e colunas, "+" no fim delas (linha/coluna nova no fim) e "+" pequenos nas divisões (inserir no meio). Tocar numa célula seleciona a célula; arrastar as divisões muda o tamanho; o círculo no canto de baixo redimensiona a tabela toda; o botão de pontinhos no canto de cima a move. Acabou o botão "editar células".
- **Célula de título:** na barra das células. Fundo num tom da cor da tabela e a borda de baixo mais grossa. Vale para uma célula, várias, uma linha ou coluna inteira. A cor dos títulos fica nos Ajustes da tabela.
- **Remover uma célula:** ela vira espaço em branco (sem borda, fundo nem guia; a escrita fica). Com a tabela selecionada, a célula removida aparece tracejada: toque nela e em "Restaurar célula".
- **Guia de escrita:** linha fina e clara em cada célula, um pouco abaixo do meio, para centralizar a escrita. Só aparece na tela, não sai no PDF nem na imagem. Enquanto você escreve numa célula, a guia dela fica mais forte. Altura, opacidade e liga/desliga nos Ajustes da tabela.
- **Linha cresce com a escrita:** se a escrita passar do fundo da célula, a linha aumenta e o resto da tabela desce (desfaz junto com o traço; dá para desligar nos Ajustes).
- **Duplicar e mover linhas/colunas:** "Duplicar" na barra das células copia a estrutura (tamanho, título, cor) sem a escrita. Selecione uma linha ou coluna pela faixa e arraste a faixa para outro lugar: a escrita vai junto.
- Tabela nova sai na cor do app (azul-petróleo). As tabelas que você já tem passam para o formato novo sozinhas ao abrir a nota (cabeçalho vira célula de título; cores e mesclagens continuam).

## Novidades da v2.5.2

- O voltar agora volta para a tela de onde você veio, como sair de uma subpasta: aba IA → Flashcards → voltar = aba IA (antes caía na tela inicial).
- Abrir uma nota ou questão a partir de uma tela (flashcards, aba IA, Orientação da IA, "O que revisar", "Ontem e hoje", relatório de estudo, simulado, sugestão de plano) guarda essa tela: ao fechar a nota, você volta para ela, com as de baixo também (ex.: estudo → flashcards → aba IA).
- Botões dentro dessas telas (Estudar, Flashcards, O que revisar, Ver a orientação…) abrem a próxima por cima, sem fechar a atual.

## Novidades da v2.5.1

- Flashcards agora também servem para estudar quando você quiser, não só a revisão do dia:
  - **🃏 Estudo livre** na aba "Para estudar" (todas as matérias) e **🃏 Estudar esta matéria** dentro de cada pasta de "Todos os cartões" (lá também tem "Estudar todos os cartões").
  - No estudo livre não há limite: vêm primeiro os que vencem hoje, depois TODOS os novos (sem o limite de 20 por dia) e depois o resto.
  - Matéria em dia na lista "Por matéria": tocar nela abre o estudo livre dela ("✓ livre ▶").
  - O "Para estudar" do dia (revisões + até 20 novos) continua igual.
  - No estudo livre, acertar um cartão que ainda não venceu não adianta a próxima revisão dele (a data fica igual); errar conta normalmente e ele volta antes.

## Novidades da v2.5.0

- Flashcards → "Todos os cartões" agora mostra uma pasta por matéria (quantos cartões, novos e suspensos). Toque na pasta para ver os cartões dela; "‹ Matérias" volta. A busca com uma pasta aberta procura só nela; sem pasta aberta, procura em todas.
- Gerar cartões de novo manda só o que é novo: página que já virou cartão e em que você escreveu mais vai só com as linhas novas, junto com a lista dos cartões que já existem dela (para a IA não repetir). Página sem nada novo nem é enviada. Vale para a API, para o chat do Claude e para o arquivo do Drive (/flashcards).
- Páginas que viraram cartão antes desta versão: na primeira vez vão inteiras, mas com a lista dos cartões já feitos; daí em diante, só o trecho novo.

## Novidades da v2.4.5

- Caderno de questões: nos itens com o mesmo enunciado, a pílula ✏️ Rascunho não fica mais por cima do ✓/✗, do ↺ e do 💬 Comentário depois de responder — ela vai para depois delas, na mesma linha.

## Novidades da v2.4.4

- **Caderno de questões: números dos itens do grupo maiores.** As etiquetas no canto do quadro ("7 ✗", "8"…) ficaram cerca de 25% maiores e mais fáceis de tocar. Vale também para os cadernos já montados.

## Novidades da v2.4.3

- **Caderno de questões: pílula "Rascunho" dos itens em grupo dentro do quadro.** Nos itens com enunciado comum, ela ficava embaixo do quadro (ou em cima dos números dos itens). Agora fica na linha do Certo/Errado, logo depois do último botão. As outras pílulas (🔎 Termos, 🕘 Anterior, Dividir) vêm à direita dela.

## Novidades da v2.4.2

- **Alinhamento com linhas retas da caneta:** traços retos feitos com a caneta (linhas endireitadas, finos e compridos) agora alinham e servem de referência, como as formas. A escrita à mão continua sem grudar.
- **Caderno de questões (aulas do Estratégia):** quando vários itens usam o mesmo texto ou tabela, o enunciado comum agora vai só até o 1º item da aula. Antes, se esse 1º item não estava no seu caderno, o texto dele aparecia dentro do enunciado (ex.: "1. … há duas contas credoras…"). Um item sozinho com texto comum também mostra o enunciado separado ("Enunciado comum · questão N"), em vez de "1 itens com o mesmo enunciado". Os cadernos já montados são refeitos uma vez, sozinhos, ao abrir.

## Novidades da v2.4.1

- **Alinhamento: as peças de dentro da seleção também alinham.** Ao mover uma seleção com várias coisas (ex.: um "T" de razonete com título, linhas e valores), cada forma, texto ou imagem dela gruda nas bordas e centros dos objetos da tela, não só a caixa inteira. Assim dá para deixar a linha horizontal de um "T" na mesma altura da do outro.
- Linhas finas alinham exatas (topo com topo, centro com centro), sem ficar 1–2 px fora.

## Novidades da v2.4.0

- **Alinhamento novo, estilo Canva** (o antigo saiu inteiro):
  - Linha-guia **fina e contínua, no azul do app**, só entre o item que você move e o objeto em que ele alinhou (não atravessa mais a página). O objeto de referência ganha um contorno leve. Meio da página: linha da página inteira, na mesma cor, com um pontinho quando fica no centro exato.
  - Gruda em **bordas e centros dos objetos que estão na tela** (formas, imagens, textos, post-its, tabelas) e nas **bordas e meio da página**. A atração é a mesma em qualquer zoom e não fica "pulando".
  - **Espaçamento igual:** ao deixar o mesmo espaço entre itens, aparecem réguas com a medida.
  - **Tamanho igual:** ao redimensionar, gruda na largura/altura de outro objeto ("mesma largura"/"mesma altura").
  - Escrita à mão selecionada só gruda no meio da página. Mover livre: 2º dedo na tela ou caneta, como antes.
  - As guias aparecem e somem suavemente.
- **Configurações → Formas e alinhamento → Alinhamento:** prévia e interruptores (objetos, página, espaçamento igual, tamanho igual, pauta/grade do modelo — esta desligada por padrão — ângulo, proporção…).

## Novidades da v2.3.16

- **Editar pontos (seleção laranja): arrastar uma aresta não entorta mais a forma.** A aresta anda só para fora/dentro, mantendo os cantos como estavam: um retângulo continua retângulo ao aumentar a altura. Para mover a aresta livre (em qualquer direção), apoie um 2º dedo na tela enquanto arrasta, como já funciona nos vértices.

## Novidades da v2.3.15

- **Retângulo desenhado meio inclinado fica reto:** ao segurar a caneta para virar forma, um retângulo ou quadrado desenhado com até ~25° de inclinação agora vira um retângulo reto. Antes, a partir de ~13° ele virava um polígono inclinado, e esticar a altura deixava ele torto. Os que já estão nas notas não mudam: apague e desenhe de novo.

## Novidades da v2.3.14

- **Correção (relatório de 11/12):** ao tirar o zoom, podiam aparecer as posições antigas de formas e escrita que você tinha movido ou apagado com o zoom alto. Isso acontecia na qualidade de zoom "alta": a camada que aparece ao afastar ficava com a imagem velha. Agora ela é redesenhada logo que a tela fica parada.

## Novidades da v2.3.13

- **Cor própria para o sinal do atalho:** no Romano, Número e Letra, a telinha do atalho → aba **Estilo** agora tem a parte **"Sinal (. ) -)"**, logo abaixo da cor do atalho. Ali você escolhe a cor do ponto/parêntese/hífen separada da cor do número ("do atalho" = igual). Vale em todas as notas ou "📒 Só nesta nota", como o resto do estilo.

## Novidades da v2.3.12

- **Voltar para os flashcards:** ao abrir a questão/nota de um cartão (📄) ou outra tela (O que revisar, Ontem e hoje, Orientação…), os flashcards ficam guardados. Ao voltar, eles reaparecem no mesmo cartão.
- **Cronômetro fica verde na revisão:** batida a meta da revisão (da matéria escolhida ou, sem ela, da revisão geral), a pílula fica verde.
- **Painel do cronômetro em revisão:** os botões não ficam mais por cima do texto e da coluna da direita.
- **Relatório:** o Caderno de erros aparece laranja nas barras (estava marrom).

## Novidades da v2.3.11

- **Revisão com flashcards não para mais em 20:** quando acabam os cartões do lote, o app continua na mesma matéria com os próximos 20 (avisa "Mais 20 cartões desta matéria"), até acabarem os cartões dela. Só então passa para a próxima matéria (ou quando você toca em "Próxima matéria ⏭"). Vale também para o 🃏 de uma matéria só. O estudo normal ("Para estudar") continua com o limite de novos por dia.

## Novidades da v2.3.10

- **Escolher a matéria antes dos flashcards de revisão:** ao abrir os flashcards da revisão geral, aparece primeiro uma tela com as matérias (quantos cartões cada uma tem e quantos são para hoje). Toque na matéria para começar por ela. Quando ela acabar (ou no "Próxima matéria ⏭"), segue para as outras. Também há "Todas, começando pela que tem mais para hoje".

## Novidades da v2.3.9

- **Flashcards que se sustentam sozinhos:** a IA (pela API e pelo chat, comando `/flashcards`) agora é instruída a não fazer cartões que dependem do texto da prova ("no texto", "o trecho", "o autor", "linha 5"…). Em questões de interpretação, ela faz o cartão da regra geral cobrada (crase, regência, concordância, função do "que"/"se"…) com um exemplo no próprio cartão. Se for só interpretação daquele texto, não faz cartão.
- **Achar os cartões antigos assim:** em Flashcards → Todos os cartões aparece "🔎 N cartões parecem depender do texto da prova — ver". Ali dá para conferir, editar um por um ou suspender todos de uma vez.

## Novidades da v2.3.8

- **Pular um flashcard (↑) agora deixa ele de fora pelo mesmo tempo do "Não lembrei"** (10 min, ajustável). Ele volta depois, sem contar como erro.
- **Revisão geral: botão "Próxima matéria ⏭"** no topo dos flashcards. Passa para a próxima matéria na hora, e o resto da matéria atual fica para depois. Dá para desfazer com ↶.

## Novidades da v2.3.7

- **Revisão geral passa por todas as matérias:** nos flashcards da revisão geral, ao terminar os cartões de uma matéria, o app segue sozinho para a próxima (avisa "Próxima matéria: …"). Primeiro vêm as matérias com cartões para hoje e depois as outras, com os próximos cartões de cada uma, até acabarem as matérias. Os cartões de "Não lembrei" continuam voltando pelo tempo, no meio da matéria seguinte.

## Novidades da v2.3.6

- **Flashcard de "Não lembrei" volta por tempo:** antes ele reaparecia só 4 cartões depois. Agora sai da pilha e volta depois de **10 minutos**, enquanto você segue nos outros. Se os outros acabarem antes, aparece "Pausa curta ⏳" com quanto falta. O cartão volta sozinho quando der o tempo, ou na hora pelo botão "Revisar agora". Se você sair e voltar antes do tempo, ele continua esperando.
- O tempo é ajustável na aba IA → ⚙️ → Estudo ("Não lembrei" volta depois de … min).

## Novidades da v2.3.5

- **Cronômetro dentro dos flashcards:** na tela dos flashcards e durante o estudo dos cartões, o cronômetro aparece no canto de cima. Toque nele para abrir o painel completo (modo, matéria, Zerar…) e no botão ao lado para pausar/continuar (ou iniciar, se estiver parado).
- **Pausar/continuar na tela inicial:** ao lado do cronômetro do topo da tela inicial agora há o botão ⏸/▶, como dentro da nota.

## Novidades da v2.3.4

- **Título 1 e Título 2 por nota:** a cor e a espessura dos botões T1/T2 agora ficam guardadas em cada nota. Pode usar cores diferentes em cada caderno — mudar numa nota não mexe nas outras. A nota que já tinha títulos no sumário continua com o estilo de antes; as outras começam sem estilo (toque em T1/T2 para escolher).

## Novidades da v2.3.3

- **Envios ao Drive da aba IA com progresso de verdade:** ao pedir a orientação ou usar uma ferramenta, a janela mostra as etapas (montar o material → abrir a pasta Traço Notas › IA → enviar → pronto), com barra de porcentagem, quanto já subiu (KB) e quanto tempo levou.
- Se o envio falhar, a janela diz o motivo (sem internet, Drive instável, conta precisa ser reconectada…) e oferece **"Tentar de novo"** ou **"Continuar sem o Drive"** (copiar o pedido). Antes, só aparecia "Enviando ao Drive…" e o erro sumia.
- Se o backup estiver usando o Drive na hora, aparece "Esperando a sincronização do backup terminar…".
- O botão "Enviar ao Drive" dos flashcards mostra a porcentagem e "✓ Enviado".
- Na parte "Ponte com o Claude", cada arquivo mostra quando foi enviado e o tamanho.

## Novidades da v2.3.2

- **Várias notas de uma vez** no **Resumo** e no **Sumário automático** (a Correção da escrita já aceitava): cada nota escolhida recebe o próprio resumo/sumário. Na lista de notas, cada matéria tem **"marcar todas"**.

## Novidades da v2.3.1

- **A aba IA (e a tela de flashcards) voltou a rolar:** o conteúdo passava da tela e ficava preso.

## Novidades da v2.3.0 — Ferramentas de IA

- **Seis ferramentas novas na aba IA** (bloco "Ferramentas"), todas pelo chat do Claude, sem gastar créditos:
  - **✍️ Corrigir a leitura da escrita** — a IA arruma os erros do reconhecimento da sua letra; flashcards, resumos e a orientação passam a usar o texto corrigido (enquanto a escrita da página não mudar).
  - **📝 Resumo de uma nota** — resumo em tópicos que entra como página(s) nova(s) no fim da nota (dá para desfazer se a nota estiver aberta).
  - **🎯 Simulado sob medida** — itens Certo/Errado no estilo CEBRASPE, das suas notas, nos assuntos em que você mais erra; responde no app e vê a explicação.
  - **📑 Sumário automático** — títulos por página entram no sumário da nota (sem repetir).
  - **📅 Ajuste do plano de estudos** — sugestão de minutos por semana por matéria, com o porquê (só sugestão: o plano não muda sozinho).
  - **📊 Resumo da semana** — o que melhorou, o que piorou e onde focar.
- **Um botão para todas as respostas:** "📋 Colar resposta da IA" no topo da aba reconhece sozinho o tipo (orientação, flashcards ou qualquer ferramenta).
- **Drive sem acumular:** as ferramentas usam um só arquivo fixo, Traço Notas › IA › `traco-pedido.txt`, reescrito a cada pedido. Numa sessão do projeto, o comando é **/ia**.
- **Ajustes da IA na engrenagem ⚙️** do topo da aba (chave da API, saldo, cartões novos por dia). Saíram das Configurações.
- **Limpeza:** 122 regras de estilo e 11 funções que nada mais usava foram removidas (o visual das telas foi comparado pixel a pixel com a versão anterior).

## Novidades da v2.2.0

- **Aba "IA" com tudo num lugar só** (barra lateral → "IA e flashcards"): **Orientação de revisão** (resumo e prioridades da última, "Atualizar a orientação", "Colar orientação", "Ver a orientação"), **Flashcards** (estudar os de hoje, gerar, colar, ver por matéria/todos), **Ponte com o Claude** (quando cada arquivo do Drive foi atualizado + passo a passo) e **API do Claude** (chave, saldo e cartões novos por dia). Os atalhos na revisão e no cronômetro continuam.

## Novidades da v2.1.0 — Orientação da IA

- **🤖 Orientação da IA (o que revisar):** em Relatório → aba Revisão, na Revisão de ontem e hoje e no cronômetro em modo 🔄 Revisão. O app monta um retrato do seu estudo e manda sozinho ao Drive: questões erradas/com dúvida (enunciado + gabarito), acertos por matéria e assunto, tempo estudado, os flashcards que você mais esquece e o texto das suas notas escritas (sem as aulas em PDF).
- Toque em **"📋 Copiar o comando"** e cole numa conversa do Claude com o Google Drive ligado (ou numa sessão do projeto, onde também dá para digitar **/revisao**). Copie a resposta e toque em **"Colar orientação"**: vira uma página com o diagnóstico, as prioridades por matéria (com botões para as questões, as páginas das notas, os flashcards e o O que revisar) e um plano para os próximos dias.
- **Drive sem repetidos:** tudo da IA fica na pasta **Traço Notas › IA** em dois arquivos fixos, reescritos a cada envio: `traco-revisao.txt` e `traco-flashcards.txt` (os flashcards também passaram a usar o arquivo fixo). Os arquivos antigos com data, na pasta "Flashcards", podem ir para a lixeira.

## Novidades da v2.0.7

- **Flashcards: lados como antes.** Arrastar para a **direita = lembrei**, para a **esquerda = não lembrei** (desfeita a inversão da v2.0.6).

## Novidades da v2.0.6

- **Flashcards: lados invertidos.** Arrastar para a **esquerda = lembrei**, para a **direita = não lembrei**. Os botões ✓ (esquerda) e ✗ (direita) também trocaram de lugar.

## Novidades da v2.0.5

- **Item 🔄 de revisão do plano de hoje, em duas partes:** o círculo ▶ do canto direito liga o cronômetro (como antes); tocar no resto do retângulo abre o **🧭 O que revisar** da matéria. Na **Revisão geral** (sem matéria), abre a revisão de ontem e hoje.
- **Revisão de ontem e hoje (nova):** junta as matérias que você estudou ontem e hoje (tempo no cronômetro ou questões respondidas) e mostra, por matéria, as questões erradas/com dúvida (as vencidas primeiro) e os flashcards. "▶ Começar pelos flashcards" faz uma rodada com os cartões dessas matérias e, no fim, "Ir para as questões" volta para a lista. Também no relatório (aba Revisão → "📅 Ontem e hoje") e no cronômetro em modo 🔄 Revisão.

## Novidades da v2.0.4

- **Arrastar os flashcards segue o dedo:** segure o cartão em qualquer lugar (até em cima do texto) e leve: ele acompanha o dedo, inclina conforme o ponto que você pegou, e o cartão de trás vai aparecendo. Soltar rápido também arremessa.
- **Direções:** ← **não lembrei** · **lembrei** → · ↑ **próximo** (sem responder) · ↓ **volta ao anterior**. Toque = virar.
- **Flashcards como opção de revisão em mais lugares:** faixa "🃏 Flashcards" no topo da aba Revisão do relatório (todas as matérias ou uma só) e botão "🃏 Flashcards" no cronômetro em modo 🔄 Revisão. Continuam também no item 🔄 do plano de hoje e no Plano de revisão da matéria. Todos ligam o cronômetro em revisão.

## Novidades da v2.0.3

- **Estudo de flashcards novo, com cartões empilhados:** toque no cartão para virar. Arraste para a **direita = lembrei**, **esquerda = errei**, **para cima = fácil**, **para baixo = difícil**. Botões embaixo: ↶ desfazer, ✗, virar, ✓ e ⤼ pular (o cartão vai para o fim). A cor da matéria aparece na borda do cartão. Corrigido o "null" que aparecia no lugar da resposta e travava a passagem.
- **Flashcards no tempo de revisão:** no plano de hoje, o item 🔄 de revisão ganhou o botão 🃏 (com quantos cartões tem), e o Plano de revisão da matéria tem "🃏 Revisar com flashcards". Os dois ligam o cronômetro em revisão daquela matéria. Se não houver cartão vencido, revisa os próximos 20 da matéria.
- **Traço Nativo: "Sem conexão com a API" corrigido.** O pedido à IA agora sai pelo Android (instale o APK novo pelo link de sempre). Se der erro, a mensagem mostra o detalhe.

## Novidades da v2.0.2

- **Flashcards sem as aulas em PDF:** "Notas de <matéria>" agora pega só as suas notas escritas. Notas com PDF (aulas do Estratégia etc.) não entram, e mesmo em "Esta nota" as páginas de PDF são ignoradas, com ou sem anotação. As questões que você errou continuam entrando (inclusive as das aulas).

## Novidades da v2.0.1

- **Passo a passo dos flashcards sem créditos dentro do app:** botão ❓ na tela Flashcards (e na janela do material e no "Colar cartões"). Explica os dois jeitos: colar no chat comum do Claude (funciona em qualquer conversa) ou o comando /flashcards (só nas sessões do Claude Code com o projeto Traço).

## Novidades da v2.0.0 — Flashcards com IA

- **Flashcards** (barra lateral → Flashcards, ou ⋯ da nota → "Gerar flashcards desta nota"): cartões criados a partir das **suas notas** (a escrita lida pelo OCR e as caixas de texto) e das **questões que você errou ou marcou dúvida** (enunciado do TEC + gabarito). Os PDFs das aulas não são lidos.
- **Gerar com a IA (Claude Sonnet 5.5):** cole a chave da API da sua organização em Configurações → Inteligência artificial (ela fica só no tablet, não vai para o backup). Antes de enviar, o app conta os tokens (grátis) e mostra o custo: **agora** ou **em lote** (metade do preço, fica pronto em minutos a algumas horas; o app confere sozinho a cada 2 minutos).
- **Saldo estimado:** a API não informa o saldo da conta, então você digita o saldo uma vez e o app desconta o custo exato de cada uso.
- **Sem créditos: pelo chat do Claude.** O app monta o material ("Copiar" ou "Compartilhar") para você colar numa conversa do app do Claude (sua assinatura); a resposta vem num bloco JSON que você cola em Flashcards → "Colar cartões" (ou importa o arquivo). Com o Drive conectado, dá para "Enviar ao Drive" (pasta Traço Notas › Flashcards) e pedir a uma sessão do Claude com acesso ao Drive que faça os cartões.
- O que já virou cartão não é enviado de novo (não paga duas vezes).
- **Estudo com repetição espaçada:** frente → "Mostrar resposta" → Errei / Difícil / Bom / Fácil (cada botão mostra quando o cartão volta). Até 20 cartões novos por dia (ajustável). Na tela inicial aparece "🃏 N flashcards para hoje".
- Os cartões vão no backup do Drive e na cópia do tablet.

## Novidades da v1.92.1

- **Excluir várias sessões de uma vez** (Relatório → Sessões): toque em "Selecionar" e depois nas sessões (a sessão inteira, com todos os trechos) ou em "Selecionar o dia"; a barra de baixo mostra quanto vai sair e tem o botão Excluir. Logo depois aparece "Desfazer".
- **Sem sombra na linha pontilhada:** com as páginas coladas, o tema claro mostrava uma sombra escura nas pontas da linha que separa as páginas. Agora o bloco de páginas coladas tem uma sombra só. No Traço Nativo, a correção vem no APK novo.

## Novidades da v1.92.0
- **Títulos e subtítulos no sumário.** Na barra da caneta entram os botões **T1** (título) e **T2** (subtítulo):
  - Segure o botão para escolher a cor e a espessura de cada um.
  - Toque para escrever no estilo; toque de novo para voltar à caneta de antes.
  - Toda linha escrita nesse estilo (com o botão ou à mão, também nas notas antigas) entra sozinha no **Meu sumário**, como título ou subtítulo, com o recorte da sua escrita.
  - Entrou algo errado? Toque no item do sumário → **Remover**, e ele não volta.
- **Rascunho das questões agrupadas.** No rascunho de um item de grupo há o botão **┄ Dividir**. Toque nele e depois, com a caneta, onde quer a linha pontilhada: o que ficar **acima** aparece em **todos os itens** do grupo, e o que ficar **abaixo** é **só do item** aberto. "┄ Tirar linha" desfaz.
- **Trocar de item com o rascunho aberto** agora mantém o rascunho aberto no próximo item. Antes ele fechava quando o próximo nunca tinha tido rascunho.
- **Caderno de erros:** tocar na meta dele abre o caderno, mesmo que a configuração tenha se perdido (como na restauração). A lista "Refazer erros" ganhou o botão **📕 Abrir o caderno de erros**.
- **Visual:** cores da barra um pouco mais altas, e ferramentas, espessuras e tipos de caneta em retângulos de cantos suaves, no lugar dos círculos.
- **Marcador da busca e dos 🔎 Termos** mais leve, como um marca-texto (sem a borda grossa), e some sozinho quando você rola para longe.
- **Bloqueio do lado da mão:** a barra de rolagem rápida da direita funciona mesmo com o lado bloqueado.
- **Aba Estilo do atalho** mais curta: cores e espessuras numa faixa que rola de lado.
- **Depois de restaurar do Drive,** o backup é atualizado na hora (lista e configurações).

## Novidades da v1.91.0
- **Atalho rápido: aba "Estilo" no lugar da aba "Cor".** Cor e espessura agora ficam num lugar só, em três partes:
  - **o atalho** (hífen, tópico, romano, número, letra, seta, caixa);
  - **a escrita depois** dele;
  - **o colchete** do toque duplo.
- **"Vale para: Todas as notas / 📒 Só nesta nota".** O padrão desta nota agora inclui **cores**. Ao escolher "Só nesta nota", ele começa com o que vale em todas, e você ajusta só o que quiser.
- **A caneta acompanha cor e espessura.** Com a opção marcada, depois do atalho a caneta fica com a cor e a espessura da "Escrita depois" e, depois do colchete, com as dele. Na "Escrita depois", "manter" deixa a cor da caneta como estava.
- A aba "Colchete" ficou só com a forma (curvatura, início, comprimento, fim, ponta). Cor e espessura dele estão na aba Estilo, sem repetição.

## Novidades da v1.90.5
- **O backup agora guarda tudo o que você tem no app, não só as notas.** Entram também, no Drive e na cópia do tablet:
  - as **configurações**: tema, canetas, espessuras, estabilização, palma, atalhos (hífen, colchete, romanos…), barras, plugins, metas e o resto;
  - a **biblioteca de itens copiados**;
  - a **página onde você parou** em cada nota;
  - a **Lixeira**;
  - os **rascunhos de quando você errou** as questões (🕘 Anterior).
- **Na restauração**, se o app tiver começado zerado, as configurações voltam inteiras (a conexão com o Drive continua a daqui) e o app recarrega ao fechar o painel. O resto sempre se junta ao que já está no tablet, sem apagar nada. As configurações de um app que acabou de zerar nunca passam por cima das suas.
- Chaves de login não vão para o backup.

## Novidades da v1.90.4
- **A restauração põe tudo como estava.** O Drive guarda o arquivo de toda nota que já existiu, inclusive as que estavam na Lixeira, e por isso voltavam cadernos antigos soltos fora das pastas. Agora a restauração segue a lista de pastas e notas do seu backup:
  - nota que estava na lista volta para a **pasta dela**;
  - nota que tinha sido apagada vai para a **Lixeira** (não é apagada de vez; dá para recuperar por 30 dias);
  - nota criada ou editada no tablet depois do backup não é mexida.
- **Corrige o que já foi restaurado.** Basta tocar em "Restaurar do Drive" de novo: ele arruma as notas que já estão no tablet (fase "Arrumando pastas") e o painel mostra quantas voltaram à pasta e quantas foram para a Lixeira.
- Quando há mais de uma lista no Drive (a de antes e a que o app criou depois de esvaziar), vale a mais antiga, a do seu uso normal. As pastas vêm de todas.

## Novidades da v1.90.3
- **Painel da restauração do Drive.** Ao tocar em "Restaurar do Drive" aparece um painel com:
  - barra de progresso e porcentagem;
  - quanto já baixou do total (MB);
  - velocidade e tempo que falta;
  - arquivos (feitos/total), notas no app, PDFs/imagens baixados, os que já estavam no tablet, falhas e novas tentativas;
  - espaço livre no tablet;
  - os arquivos sendo baixados agora;
  - avisos de "sem internet" e "conexão instável".

  Dá para minimizar (vira uma pílula com a porcentagem) e para **Parar**. Tocar em Restaurar de novo **continua de onde parou**, sem baixar outra vez as notas e anexos que já vieram. No fim, o painel mostra o resumo e "Tentar de novo os que falharam".
- **Restauração mais rápida e mais segura:**
  - baixa vários arquivos ao mesmo tempo (2 notas, 4 anexos);
  - as miniaturas ficam para o fim, depois dos PDFs;
  - a tela fica acesa sozinha;
  - o backup automático e a cópia no tablet esperam a restauração acabar;
  - o app não recarrega sozinho com versão nova no meio dela;
  - ela não começa se o app estiver sem acesso aos dados do tablet ou se não houver espaço, e para com aviso claro se o disco encher.

## Novidades da v1.90.2
- **O app abre com internet ruim.** Antes, com internet lenta (acesso pessoal do celular com sinal fraco), o app ficava parado na tela de abertura, esperando a rede. Agora, se a internet não responde em 2 segundos, ele abre com a cópia já guardada no tablet e se atualiza quando a rede responder.

## Novidades da v1.90.1
- **"Restaurar do Drive" não trava mais quando a internet cai.** Cada arquivo tem um tempo-limite e é tentado de novo até 4 vezes. Sem internet, a restauração espera a conexão voltar e continua sozinha.
- **As notas vêm primeiro.** A restauração agora traz a lista de pastas e as notas antes dos anexos (PDFs e imagens), e as notas já aparecem na tela enquanto os anexos baixam. Um anexo que falhar não para o resto. Tocar de novo em "Restaurar do Drive" continua de onde parou.

## Novidades da v1.90.0
- **Cópia automática no tablet (Traço Nativo, precisa do APK novo).** Além do backup no Drive, o app guarda uma segunda cópia das notas, anexos, histórico de estudo e configurações na pasta **Documentos › Traço › Backup** do tablet, fora da área do app. Se o app abrir vazio de novo, ele avisa e oferece "Restaurar do tablet", **sem internet** e em poucos minutos. A cópia só grava o que mudou, espera você parar de escrever e para sozinha se o tablet tiver menos de 1,5 GB livres. Fica em Configurações → Backup e dados → Cópia local: ligar/desligar, "Copiar agora", "Restaurar da cópia do tablet" e "Escolher a pasta da cópia…" (só depois de desinstalar e instalar o app de novo).
- **Painel "Armazenamento"** (Configurações → Backup e dados): espaço livre no tablet (com barra e aviso quando passa de 2 GB livres para menos), quanto o Traço Nativo ocupa, quanto ocupam as notas, PDFs e imagens e quanto ocupa a cópia no tablet. Mostra também se o app está sem acesso ao banco de dados.

## Novidades da v1.89.6
- **Proteção contra o "abriu tudo zerado".** Se, ao abrir, o app não conseguir ler os dados salvos no tablet, ele tenta de novo algumas vezes. Se ainda assim não der, aparece o aviso "Não consegui abrir suas notas", com o botão "Tentar de novo" e a explicação de que nada foi apagado. Antes, o app abria vazio e com as configurações de fábrica, sem avisar. Enquanto isso acontece, o backup no Drive fica parado, para não misturar o vazio com o seu backup.
- **O app abriu vazio num tablet que já era usado?** Aparece o aviso "O app abriu vazio", com o botão que leva direto ao "Restaurar do Drive".

## Novidades da v1.89.5
- **Cadernos de questões nas cores do app.** O número da questão, a faixa do cabeçalho, o "TEC nº"/"Estratégia", as setas e a borda da página do grupo, o botão Certo/Errado marcado e o aviso de questão já acertada saem do roxo para o azul-petróleo. A pílula de PF/PRF continua dourada.
- **Cada caderno é remontado uma vez, sozinho**, na primeira vez que você abri-lo depois de atualizar. Leva alguns segundos. Respostas, dúvidas, escrita e rascunhos continuam no lugar (é o mesmo processo da v1.84). O PDF exportado também sai na cor nova.

## Novidades da v1.89.4
- **Acerto que não engana.** Com menos de 5 questões feitas num tema, a barra de acerto fica cinza e mostra "1 de 2 · poucas questões" em vez de "50%" em vermelho. A partir de 5 questões aparece a porcentagem colorida, com o total ao lado (ex.: "58% · 7/12").
- **Ordem dos temas pelo que mais importa.** Os temas agora sobem pela **proporção de erro** junto com quantas questões estão em revisão. Poucas questões não puxam um tema para o topo. Um tema com 60% de acerto em 20 questões fica na frente de um com 85% em 36. Um "1 de 2" vai para o fim.
- Na aba Questões, a lista "Por assunto" segue a mesma regra: assunto com 1 ou 2 questões não vai mais para o topo como "pior".

## Novidades da v1.89.3
- **Revisão: resumo por matéria no alto.** Antes da lista de temas aparece um cartão por matéria com quantas questões são para hoje, quantas estão em revisão e quantas são erradas ou dúvidas. Tocar num cartão desce direto até a matéria.
- **Menos rolagem.** Cada matéria mostra os 6 temas principais. O resto fica em "Ver mais N temas", que também diz quantas desses são para hoje. No Plano de revisão da matéria continuam aparecendo todos.
- **Sem temas falsos.** Questões do Estratégia sem assunto (que apareciam como "02 Lingua portuguesa", "03 Informática", "Aula 01: …") e números romanos soltos (como "LXXIX") ficam juntos num tema só: "Questões das aulas (sem assunto)", com o nome das aulas embaixo. Dá para mover cada aula para outro tema tocando nela, como antes.
- A linha do caderno onde o app procura as páginas ficou mais curta. A dica do "Meu sumário" só aparece no Plano de revisão.

## Novidades da v1.89.2
- **Revisão mais fácil de ler.** Na aba Revisão do relatório (e no Plano de revisão da matéria), cada tema virou um cartão, em colunas lado a lado. Os números ficam junto do nome e com legenda: "6 para hoje" em âmbar (ou "em dia" em verde), quantas erradas e quantas dúvidas, e uma barrinha de **acerto** colorida (vermelho abaixo de 60%, laranja até 80%, verde acima). Temas com questões para hoje têm uma faixa âmbar na borda. O nome do tema aparece em até 2 linhas, sem cortar. O cabeçalho da matéria também diz quantas são para hoje.

## Novidades da v1.89.1
- **Ícone novo no Traço Nativo:** a mesma folha com o traço, agora nas cores novas (azul-petróleo). Para ver, instale o APK novo pela pílula "APK" da tela inicial. A abertura do app no tema escuro também ficou na cor nova.
- O Traço antigo (o app do PWABuilder) continua com o ícone de antes: ele só mudaria se o APK fosse gerado de novo no PWABuilder.

## Novidades da v1.89.0
- **Visual próprio do Traço.** Sai o roxo do visual "Notewise" e entra uma tinta azul-petróleo sobre fundo cor de papel, igual em todas as telas (tela inicial, nota, janelas, Configurações, relatório, cronômetro). O modo escuro ficou mais quente, sem o tom azulado. Laço, alças da seleção, régua e tabela em edição também usam a cor nova. O ícone do app na tela do tablet continua o mesmo.
- **Tela inicial mais direta.** O "Hoje no plano" vem primeiro. Embaixo dele aparecem as questões com revisão vencida ("🔄 N questões para revisar hoje", abre a aba Revisão do relatório). A data ficou menor, sem o fundo lilás pontilhado.
- **Matérias com o tempo da semana.** O cartão de cada pasta-matéria mostra quanto você estudou dela nos últimos 7 dias.
- **Barra lateral.** "Relatório de estudo" entrou logo abaixo do Início. "Com marcadores", "Lixeira" e "Configurações" desceram para o pé da barra, menores.
- **Atualização sem botão grande.** O app confere sozinho se há versão nova. A pílula do topo fica pequena (só o ícone e a versão) e só se destaca, com "Atualizar", quando há versão nova. Tocar continua atualizando como antes.
- Os botões "Questões TEC" e "Questões da aula" da matéria ficaram em tom mais leve.
- O 🔎 Termos, quando ligado, fica azul (o âmbar é só do 💬) e perdeu a setinha.

## Novidades da v1.88.1

- **🔎 Termos no lugar certo:** a marca amarela agora cai exatamente sobre o trecho citado (antes saía deslocada algumas letras para a esquerda, como "consis**te, isto**" no lugar de "isto é").
- **🔎 Termos liga/desliga como o 💬:** tocar acende o botão (âmbar cheio, com ▴) e marca os trechos; tocar de novo apaga as marcas e o botão. As marcas não somem mais quando a caneta toca a folha, só pelo botão (ou ao fazer outra busca).

## Novidades da v1.88.0

- **Abertura mais limpa:** o app abre direto no tema certo (sem o quadro claro antes do escuro) e aparece de uma vez, já com os cartões "Estudo de hoje" e "Hoje no plano" no lugar. Antes, eles chegavam ~1 s depois e empurravam as pastas para baixo. Se a última nota estava aberta, ela aparece direto, sem passar pela biblioteca. No app nativo (depois de instalar o APK novo), a tela branca da abertura virou o fundo escuro com o ícone do Traço.
- **Botão 💬 Comentário:** fica aceso (âmbar cheio, com ▴) enquanto o comentário do professor está aberto. Fechado, volta ao clarinho.
- **Botão de avançar a escrita:** rola um pouco menos. O fim da última palavra para a um quarto da tela (antes ia até a borda esquerda). Dá para mudar em Configurações → Aparência e barras → "Onde o fim da palavra para ao avançar" (0% = na borda, 50% = no meio).
- **Trocar de item do grupo (enunciados iguais) sem quadrados:** a página do PDF do item novo é preparada antes da troca, então ela muda inteira de uma vez, sem pedaços aparecendo um a um.
- **Sumário no tema escuro:** a escrita dos itens (atalhos e tópicos) aparece clara no fundo escuro, mantendo as cores.
- **Gerenciar sumário:** janela grande no centro da tela (⋯ → Gerenciar sumário, ou "⤢ Gerenciar" no Meu sumário):
  - renomear digitando direto na lista (vazio = mostra a escrita);
  - ✍️ ler a escrita do item (precisa de internet), com as outras leituras para escolher;
  - **Aa** corrigir a ortografia (acentos e letras trocadas, usando o dicionário e as palavras das suas notas e PDFs; siglas ficam como estão);
  - "Selecionar vários": subir/descer nível, pôr dentro de um título, ler, corrigir ou excluir vários de uma vez;
  - arrastar pela alça ⠿;
  - prévia da página do item à direita (durante o arrasto, mostra a do lugar onde vai cair). Os botões "Ler as escritas" e "Corrigir todos" agem no sumário inteiro.

## Novidades da v1.87.0

- **Botão de avançar a escrita:** agora o FIM da última palavra vai para a borda esquerda (antes era o começo), sobrando mais espaço para continuar.
- **Degradê nas formas:** as cores em degradê da caneta também valem na ferramenta de Formas (na linha do retângulo, círculo, seta…). Basta escolher a bolinha do degradê com a ferramenta de formas.
- **Formas voltam a alinhar:** ao mover ou redimensionar uma forma, ela gruda nas bordas e centros de outras formas, imagens e caixas de texto, nas bordas e no meio da página e na grade — se "Outros objetos" e "Diretrizes da página" estiverem ligados em Configurações → Ajustes automáticos. A escrita continua sem grudar.
- **Palma não seleciona mais formas:** com o dedo, uma forma só é selecionada tocando na linha dela (com uma folga de uns 18 px). Apoiar a mão dentro de um retângulo não o seleciona.
- **Linha pontilhada das páginas:** não some mais enquanto você move algo, e acompanha o zoom (fica maior ao aproximar).
- **Atalhos no sumário:** no "Meu sumário" → ⚡ Atalhos, ligue um tipo de atalho rápido a um nível (ex.: Romano → Título, Número → Subtítulo). Cada atalho desse tipo, também os já colocados, entra no sumário com o que você escrever na linha dele, na ordem da nota — um título posto entre eles já os organiza embaixo. Apagar o atalho tira o item; "Remover" no item tira só do sumário.

## Novidades da v1.86.0

- **Meu sumário em árvore:** até 6 níveis (botões − e + no topo do "Meu sumário"; tirar um nível sobe os itens dele). Arraste um item pela alça ⠿: solto entre dois itens, quanto mais à direita, mais para dentro fica; solto no meio de um item, vai para dentro dele (com os filhos junto). No lápis de cada item: subir/descer nível e remover (os filhos sobem). Depois de arrastar, vale a sua ordem; "↺ ordem da nota" volta à ordem das páginas.
- **Páginas coladas com linha pontilhada:** nas notas com páginas, elas ficam juntas, com uma linha pontilhada cinza onde uma página acaba, mostrando como vai ficar no PDF exportado (a linha não sai no PDF). Dá para voltar ao espaço entre páginas em Configurações → Zoom → "Páginas coladas".
- **Plano de revisão refeito:**
  - **Matéria das questões:** questões de cadernos fora das pastas de matéria agora entram na matéria certa: pela pasta do caderno, pela matéria do TEC ("Informática" → pasta "Info"; "Língua Portuguesa" → "Português") e pelo que você já respondeu em outros cadernos. O que sobrar em "Sem matéria" tem o botão "Atribuir à matéria…" (uma vez por matéria do TEC).
  - **Só o seu caderno:** o app procura só na nota com o nome da matéria (na pasta dela), na escrita lida pelo OCR, nas caixas de texto e no PDF dela, usando o assunto E o texto das questões que você errou. Mostra poucas páginas, as mais ligadas, com os trechos marcados. Os temas seguem os títulos do seu "Meu sumário".
  - **Dúvidas à vista:** filtro "Todas / ✗ Erradas / ? Dúvidas" na aba Revisão e no Plano. Em Dúvidas, cada questão aparece com a própria imagem dela, o motivo da dúvida e "Abrir no caderno". O quadro "Com dúvida" também abre essa lista.

## Novidades da v1.85.0

- **Revisão por temas:** os assuntos do TEC, que são muito picados, agora são juntados em temas pelo material da própria matéria. O app lê as notas da pasta da matéria (PDFs das aulas, resumos, sua escrita) e acha em que capítulo cada assunto é tratado. Na aba Revisão do relatório, cada matéria mostra os temas onde você mais erra, com quantas questões estão em revisão, quantas vencem hoje e o % de acerto.
- **O que reler:** ao tocar num tema aparecem as páginas do material que tratam dele (aula, página, subtítulo e um trecho). Tocar abre a página com os trechos marcados em amarelo, e a pílula "‹ Plano de revisão" leva de volta. O quadradinho marca a página como já relida.
- **Plano de revisão:** tocar num item 🔄 Revisão do plano de hoje (ou em "🧭 O que revisar" no cronômetro, ou em "Plano ›" na aba Revisão) abre o plano da matéria, com uma sugestão de temas que cabe nos minutos do dia, as páginas para reler e as questões para refazer.
- **Ajustes:** toque num assunto para movê-lo para outro tema, ou use "Juntar com outro tema…". "Juntar por Capítulo | Aula" troca para uma visão mais ampla (a aula inteira). "✓ Revisei este tema" manda o tema para o fim da lista até você errar de novo nele.
- A primeira leitura do material de uma matéria demora um pouco (aparece o progresso); depois é rápida.

## Novidades da v1.84.1

- **Escrita no lugar certo nos grupos.** Nos cadernos que viraram "rolo contínuo" na v1.84.0, a escrita do rascunho das questões com o mesmo enunciado (página do grupo) tinha subido cerca de uma linha e ficava por cima da linha do "Rascunho". Ao abrir o caderno, ela volta para o lugar sozinha (uma vez só; a escrita feita depois da atualização não é mexida). Cadernos antigos que ainda vão virar rolo já entram certos.
- **Rascunho e comentário abrem de uma vez.** No app nativo, ao abrir/fechar o rascunho, abrir o comentário ou trocar o item do grupo, a tela não mostra mais o texto da questão esticado nem pedaços velhos e novos misturados: a folha muda inteira, num passo só. Também ficou mais leve: só a parte de baixo da folha é redesenhada.

## Novidades da v1.84.0

- **Cadernos de questões em rolo contínuo.** Cada questão vira uma folha colada na seguinte. O comentário do professor e o rascunho abrem embaixo da própria questão ("✏️ Rascunho ▾"), e "＋ espaço" aumenta o rascunho. Os cadernos antigos são remontados sozinhos ao abrir. Nos grupos (mesmo enunciado), cada item tem a sua escrita.
- **Caderno de erros:** o rascunho também abre embaixo da questão. **"🕘 Anterior"** mostra o rascunho que você fez quando errou ou ficou com dúvida. O botão Atualizar não fica mais por cima do pause.
- **Revisão espaçada.** A questão errada (ou com dúvida) volta para refazer em 1 dia; acertando, volta em 1, 3, 7 e 15 dias e sai da revisão. O filtro "Para refazer hoje" do caderno de erros segue essa agenda.
- **Relatório → aba "Revisão".** Contagem do que vence hoje, das erradas e das com dúvida, organizadas por matéria e assunto. Tocar numa questão abre o caderno nela.
- **"Matérias no período" mais visual.** Uma barra por matéria com o tempo feito × o planejado até hoje, e a marca da meta.
- **🔎 Termos (Português).** Nas questões que citam palavras entre aspas, a pílula "🔎 Termos" marca no texto onde elas aparecem.
- **Meu sumário.** Selecione um título com o laço → "Adicionar ao sumário" na barra da seleção. Escolha o nível (1–3). O sumário da nota mostra "Meu sumário" no início, com recolher/expandir e tocar para ir.
- **Botão de avançar a escrita.** Um botão semitransparente leva a folha para a esquerda, para você continuar a linha sem arrastar. Pode ser arrastado (lembra o lugar). Em Configurações → Aparência e barras: "Botão de avançar a escrita" e "Avançar sozinho".
- **Formas com preenchimento.** Preenchimento com opacidade própria (painel da ferramenta forma) e botão de preenchimento na barra da seleção para mudar a cor ou a opacidade depois.
- **Cronômetro verde ao bater a meta** do item do plano (ou do dia). Ao começar outra etapa do plano pela tela inicial, a contagem mostrada recomeça.
- **Voltar para a matéria:** ao fechar uma nota aberta por uma tarefa do plano, a biblioteca volta à pasta da matéria.
- **Mini painel da meta do dia** dentro das pastas.
- **Metas dos dias passados não mudam mais** quando você edita o plano. No editor do plano, "Metas de dias passados" deixa corrigir um intervalo de dias com outro plano.
- Correções na leitura das aulas do Estratégia: a faixa "LISTA DE QUESTÕES" não aparece mais no topo do grupo, e a busca no PDF do TEC respeita as duas colunas.

## Novidades da v1.83.1

- **Distância do sinal até o número.** Na telinha do atalho → aba "Sinal" (romano, número ou letra), o novo ajuste **"Distância do sinal até o número"** afasta ou aproxima o ponto, o hífen ou o parêntese do fim do número: 100% é a distância de antes, 0% encosta, até 400%. O "Aplicar a todos" dos romanos também usa essa distância.

## Novidades da v1.83.0

- **Números do atalho viram uma forma só.** Ao tocar ou passar o laço num número romano, num número ou numa letra do atalho rápido, as peças dele (letras, barras, ponto) são selecionadas juntas, como um grupo. Vale também para os que já estão nas suas notas. Se quiser mexer numa peça só, use "Desagrupar" na barra da seleção.
- **Trocar o estilo de todos os romanos da nota.** Na telinha do atalho → Romano → aba "Sinal", escolha o estilo manuscrito (Serifa única, Serifado ou Sem serifa) e toque em **"Aplicar a todos"** (linha "Nesta nota"). Todos os números romanos do atalho daquela nota mudam para o estilo escolhido (e o espaço entre letras atual), mantendo o número, o tamanho, a cor, a espessura, o sinal e o lugar. Funciona também com os antigos (letras largas) e dá para desfazer.

## Novidades da v1.82.1

- **Número romano do atalho rápido: tudo no estilo manuscrito.** As letras agora são sempre as manuscritas (juntinhas, como escrito à mão). Na telinha do atalho, a linha "Manuscrito" tem três variações: **Serifa única** (padrão — uma barra em cima e outra embaixo do número inteiro, como era o Manuscrito), **Serifado** (tracinho em cima e embaixo de cada letra) e **Sem serifa** (só os traços). Quem usava o antigo "Serifa única" passa para a nova.

## Novidades da v1.82.0

- Questões das aulas com o mesmo enunciado, da mesma prova, agora ficam juntas numa página só, como já acontecia com as do TEC. Isso vale para dois casos: quando o texto do caso se repete em cada questão (ex.: as três do Túlio, CEBRASPE TCE RJ 2022) e quando há um "Texto para as próximas questões". O enunciado fica em cima, e o quadro de baixo mostra um item por vez, com as setas ‹ ›. Só entram questões de Certo/Errado.
- Recortes das questões das aulas corrigidos:
  - O comando que vem antes do número ("Considerando os conceitos…, julgue o item a seguir.") ficava de fora e agora aparece.
  - Quando a questão passa de uma página para outra na aula, não fica mais um vão em branco no meio do texto.
  - No "Texto para as próximas questões", o começo das linhas não é mais cortado à esquerda.
  - O número da questão que a aula desenha à parte ("10.", "12.") não aparece mais em pedaços.
- Os cadernos que têm questões de aulas são ajustados uma vez quando você os abre. As questões, as respostas, as dúvidas e o que você escreveu continuam lá. As questões de um mesmo grupo passam a ficar seguidas, então os números podem mudar a partir delas.
- Cadernos só com questões do TEC não mudam.

## Novidades da v1.81.2

- Questões das aulas com as alternativas "C) Certo." e "E) Errado." agora viram Certo/Errado, com gabarito (antes apareciam como A–E e "sem gabarito"). O recorte termina antes dessas duas linhas.
- Cadernos que já têm essas questões são ajustados sozinhos quando você abrir, com as mesmas questões e os mesmos números. Se você já tinha respondido "C" ou "E" numa delas, a resposta vira Certo/Errado, recebe a correção e entra no relatório e no caderno de erros. Resposta com outra letra (A, B, D) nessas questões é apagada, porque não fazia sentido.
- Botão "Reorganizar questões" no topo do caderno de questões (ícone de setas girando, ao lado do ⋯).

## Novidades da v1.81.1

- Questões das aulas do Estratégia cuja banca tem letras minúsculas (ex.: "6. (Avança SP / Prefeitura de Vinhedo - SP - 2025)") não eram reconhecidas e ficavam grudadas na questão de antes. Agora viram questões separadas (na aula 08 de Informática eram 10).
- Cadernos que já têm questões de aula são ajustados sozinhos na próxima vez que você abrir: mesmas questões, mesmos números, respostas e escrita mantidas; só o recorte da questão que tinha outra grudada fica certo.
- As questões que estavam grudadas não entram sozinhas. Para trazê-las, use "Questões da aula" de novo. Atenção: como sempre ao adicionar, as questões já respondidas saem do caderno.

## Novidades da v1.81.0

- Dentro da pasta da matéria, o botão "Adicionar questões" virou dois: **Questões TEC** (PDF do TEC) e **Questões da aula** (aulas do Estratégia da pasta).
- Caderno novo já vem **embaralhado** e com os **enunciados iguais juntos**.
- Ao trazer questões das aulas, só vêm as que você ainda não fez: ficam de fora as já respondidas em qualquer caderno e as que você já fez no PDF da aula. O aviso diz quantas ficaram de fora. Para trazer todas mesmo assim, marque "Trazer também as que já fiz".

## Novidades da v1.80.2

- Questões das aulas do Estratégia sem cortes: o começo da banca (o "(" logo depois do número) e o fim das linhas aparecem inteiros.
- Quando a questão continua na página seguinte da aula, não vêm mais junto a corujinha, o rodapé do curso nem a onda roxa do cabeçalho.
- O comentário do professor não é mais partido entre duas páginas do caderno: se não cabe no resto da página, ele aparece inteiro no alto da página seguinte.
- Os cadernos que já têm questões das aulas são refeitos sozinhos uma vez ao abrir, com os mesmos números, as mesmas respostas e a escrita no mesmo lugar. Nenhuma questão sai.

## Novidades da v1.80.1

- As aulas de **Contabilidade** do Estratégia (00 e 01) agora têm as questões reconhecidas (34 + 21). O Traço não entendia alguns jeitos de escrever dessas aulas: título de seção em duas linhas, banca sem o ano ou quebrada em duas linhas, gabarito em tabela no formato "1 CERTO" e em duas colunas.
- O comando ("Julgue os itens a seguir…") e o texto de um caso ("Determinada empresa…") que ficam antes da questão passam a ir junto com ela, e não no fim da questão anterior. Quando o comando vale para vários itens da mesma prova, eles mostram o mesmo texto de apoio.
- Observação: na aula 01, a questão 16 tem gabarito diferente no comentário (Certo) e na tabela do fim (Errado). O Traço usa o do comentário.

## Novidades da v1.80.0

- **Questões que você já fez na aula ficam de fora:** ao trazer as questões das aulas para o caderno da matéria, o Traço olha o PDF da aula no app. Se você escreveu em cima de uma questão, ela conta como feita e não entra. Vale para a "Lista de questões" e para o enunciado na parte "Questões comentadas". Grifos no comentário do professor não contam.
- Na janela "Trazer questões das aulas" há uma caixa para trazer também essas, se você quiser refazer.
- O aviso no fim diz quantas ficaram de fora.

## Novidades da v1.79.0

- **Questões das aulas do Estratégia no caderno da matéria.** No ⋯ do caderno de questões (ou no ⋯ da pasta-matéria) há "Trazer questões das aulas…": você marca as aulas em PDF da pasta e as questões da "Lista de questões" do fim de cada aula entram no caderno, embaralhadas com as que faltam. Nada disso é automático. Também dá para mandar uma aula aberta pelo ⋯ → "Enviar questões ao caderno da matéria".
- O PDF da aula não muda, e o caderno continua leve: só as páginas da lista entram. Uma aula de 200 páginas deixou o caderno com 0,45 MB.
- Questões iguais entram uma vez só, mesmo que estejam em duas aulas ou também num PDF do TEC; nesse caso fica a versão do TEC.
- Responda tocando em **Certo/Errado** ou nas letras **A B C D E**. O gabarito vem do comentário do professor e foi conferido com a tabela do fim da aula: 234 de 234 iguais nas três aulas de exemplo.
- Depois de responder aparece **💬 Comentário**. Um toque abre, logo embaixo da questão, o comentário do professor recortado da aula; outro toque (no comentário ou no botão) fecha.
- Para tirar as questões de uma aula: ⋯ do caderno → "Remover PDF adicionado…", marcando a aula.
- **Escrita nos cadernos ao remover/reorganizar questões (correção).** Ao remover uma questão anulada que tinha 2 itens com o mesmo enunciado, o que você escreveu ficava solto no item seguinte. Agora:
  - o que está no enunciado fica na mesma linha do texto;
  - o que está no quadro do item ou no rascunho fica na mesma distância dos botões Certo/Errado.
  - Também corrigido: ao "separar" os enunciados, a escrita do quadro ia para o cartão de outro item; ao "juntar" de novo, ela subia.

## Novidades da v1.78.0

- Mover voltou ao jeito de antes: com um dedo, o arrasto que sai reto para o lado fica na mesma altura (e o meio da página continua marcando); com dois dedos, é totalmente livre. Arrastar não anda mais em quadrados.
- Setinhas da seleção: ao selecionar algo aparece uma cruz com 4 setas perto da seleção. Cada toque anda um quadrado para o lado ou uma linha para cima/baixo, ficando na mesma posição dentro do quadrado. Desfazer volta um passo por toque.

## Novidades da v1.77.5

- As barras de vidro voltaram ao cinza claro de antes, também no tema escuro.
- Nova opção em Configurações → Aparência e barras → **Tom do vidro das barras**: Transparente, Cinza claro (padrão), Médio ou Escuro.

## Novidades da v1.77.4

- **Caderno de erros que acabou:** se não sobrar nada para refazer, a meta do caderno de erros do dia passa a ser o tempo que você já fez, sem precisar tocar em nada. O painel e o relatório mostram "acabou o caderno ✓". Se aparecerem erros novos no mesmo dia, a meta volta ao normal. Os dias que já passaram não mudam.
- **Tema escuro:** as barras de vidro ficavam cinza-claras em cima do papel claro, e textos como "1/1" e o zoom quase sumiam. Agora o vidro é mais escuro no tema escuro.
- Revisão geral: testes de todas as telas (sem erros) e remoção de código que não era mais usado.

## Novidades da v1.77.3

- O painel do cronômetro não mostra mais os botões Encerrar, Adiar e Acabaram no "Hoje no plano" (fica só o resumo). Eles continuam no cartão "Hoje no plano" da tela inicial.

## Novidades da v1.77.2

- Painel do cronômetro ("Hoje no plano") arrumado: o nome da matéria fica numa linha inteira, os tempos embaixo com espaço para não cortar, e os botões Encerrar/Adiar/Acabaram deitados numa linha própria (antes empilhavam embaixo do nome e bagunçavam a lista).
- Relatório: avisos como "adiado e cumprido" e "acabaram" agora ficam numa linha pequena embaixo da barra, sem passar por cima da coluna vizinha.

## Novidades da v1.77.1

- Arrastar a seleção com **um dedo** agora é livre de novo: vai para onde você soltar, sem pular de quadrado em quadrado.
- Para andar em **quadrados inteiros** da grade, encoste um **segundo dedo** na tela enquanto arrasta. Ao tirá-lo, volta a ser livre.
- Imagens voltam a se alinhar facilmente com outras imagens (com um dedo, o quadrado não atrapalha mais).

## Novidades da v1.77.0

- **Mover em quadrados da grade:** ao arrastar uma seleção com o dedo numa folha com grade ou pauta, ela anda em quadrados inteiros (para os lados e para cima/baixo) e continua na mesma posição dentro do quadrado. Ideal para levar um atalho + escrita uma coluna para o lado.
- **Menos alinhamentos que atrapalhavam:** escrita e formas agora só grudam no meio da página. As bordas da página e de outras coisas não puxam mais.
- **Imagens:** grudam também nas bordas e no centro de outras imagens da mesma página, ao mover e ao redimensionar, com uma atração mais fraca que antes.
- Com a caneta o movimento continua livre, para os ajustes finos. O 2º dedo também solta tudo.

## Novidades da v1.76.0

- **Atalho → caneta:** depois de colocar um atalho (hífen, bolinha, número…), o app já volta para a caneta, com a cor da caneta e, se a nota tiver padrão com "Escrita depois", nessa espessura.
- **Enviar para trás:** novo botão na barra da seleção, ao lado do "Trazer para frente".
- **Pausar do cronômetro mais confiável:** o botão de pausar/continuar responde mesmo no meio de uma rolagem ou com a mão apoiada na tela.
- **Abrir espaço (laço):** novo modo na barra do laço. Toque numa altura e arraste para baixo: tudo abaixo desce (em linhas inteiras da pauta/grade), e o que passa do fim da página vai para o começo da próxima. Arrastar para cima fecha o espaço. Se faltar página, uma nova é criada no fim.
- **Seleção em várias páginas:** um laço que passa por mais de uma página seleciona nas duas. Arraste a seleção para mover; o que cruzar o fim da página vai para a seguinte. Há também "Excluir".
- **Mais espaço no fim da nota:** o fim da última página pode subir até a altura do botão do dedo, para escrever no fim dela com folga.

## Novidades da v1.75.0

- **Ponta da seta do atalho ajustável:** a telinha do atalho (Seta → Tamanho) ganhou o ajuste **"Ponta"**, em % do quadrado. Antes a ponta tinha um tamanho mínimo fixo e ficava comprida demais nas setas pequenas.
- O padrão agora é 18% do quadrado, menor que antes. As setas que você já colocou continuam como estão.

## Novidades da v1.74.0

- **O + das espessuras e dos tamanhos de letra deixa escolher o valor:** ele abre uma janelinha com prévia, um campo para digitar (ex.: 1,4), a barra com − e + e o botão "Adicionar". Ela começa no valor que você está usando. Não é mais preciso mudar a ferramenta antes de salvar.
- A espessura ou o tamanho novo entra na lista em ordem.
- Vale para a caneta, o marca-texto, as formas, o texto, a borracha e os tamanhos dos carimbos de texto e de data.

## Novidades da v1.73.0

- **Carimbo de data com predefinições:** os carimbos de data salvos aparecem na barra de baixo, cada um com a prévia do texto, na cor e com a linha. Toque num deles para usar. O **+** cria uma cópia da predefinição atual (abre os ajustes para mudar o texto, a cor e a linha). Segure para reordenar ou apagar.
- **Tamanho rápido:** a barra da esquerda tem os tamanhos de letra (14, 16, 20, 24, 28), como no texto. O + salva o tamanho atual e segurar reordena ou apaga.
- O carimbo que você já tinha virou a 1ª predefinição.

## Novidades da v1.72.0

- **Plano de estudos: mudar a ordem dos itens.** Segure um item do dia (ex.: "15 min de Contabilidade") até ele "levantar" e arraste para cima ou para baixo, como nas cores. Um toque rápido continua abrindo o item para editar.
- **Correção: total da semana do plano.** O "Semana: …" embaixo da grade só somava estudo e questões; agora soma também revisão e caderno de erros.

## Novidades da v1.71.0

- **Plano de estudos: tempo mais rápido de ajustar.** Ao tocar num item do plano, o tempo agora tem botões **−5** e **+5** ao lado do campo, e mais predefinições: 5, 10, 15, 20, 25, 30, 40, 45, 50 min, 1h, 1h15, 1h30, 1h45, 2h, 2h30, 3h, 3h30 e 4h. A predefinição igual ao tempo escolhido fica marcada.

## Novidades da v1.70.1

- **Página do grupo volta ao texto do PDF:** o item da vez aparece como recorte do PDF original, nítido e sem virar texto selecionável. As setas ‹ › trocam a página para a do próximo item: o enunciado, o rascunho e o que você escreveu continuam no lugar.
- As etiquetas dos itens (embaixo à direita do quadro) não se selecionam mais. Elas mostram ✓/✗ quando respondido e ↺ quando o item já foi feito em outro caderno.
- Cadernos montados na v1.70.0 são refeitos sozinhos ao abrir, com os mesmos números e respostas.

## Novidades da v1.70.0

- **Página do grupo (enunciado igual):** cada grupo de itens da mesma prova agora ocupa uma página própria:
  - o enunciado fica no topo, uma vez só;
  - logo abaixo, um quadro com o item da vez, com Certo/Errado, as setas ‹ › para passar ao próximo e etiquetas com o número de cada item (✓/✗ quando respondido; tocar leva ao item);
  - o resto da página é rascunho.
- Começa no primeiro item. O número no quadro continua marcando dúvida, e o "TEC nº" abre a questão no TEC.
- Só junta quando o enunciado tem pelo menos 2 linhas iguais: os grupos de "Julgue o item a seguir…" voltam a ser questões normais.
- Cadernos que já estavam agrupados são refeitos sozinhos ao abrir. O que você escreveu em cima do enunciado vai junto, no mesmo trecho do texto.

## Novidades da v1.69.1

- **Enunciados iguais só da mesma prova:** o agrupamento agora exige a mesma prova E o mesmo cargo (banca, órgão, cargo, área e ano iguais), além do mesmo texto no começo. Questões de provas ou cargos diferentes com o enunciado igual não se juntam mais.

## Novidades da v1.69.0

- **"Acabaram" com opções:** ao tocar em "Acabaram" nas questões do plano, o Traço pergunta o que fazer com o resto da meta:
  - **Refazer erros:** o tempo que faltava vira caderno de erros, que já abre com o cronômetro contando.
  - **Compensar com estudo:** o tempo que faltava vira estudo da mesma matéria, com a nota da matéria aberta.
  - **Só considerar cumprida:** como era antes.
- O botão mostra a escolha ("acabaram → estudo ✕"); tocar nele desfaz tudo.

## Novidades da v1.68.0

- **Enunciados iguais juntos:** questões com o mesmo enunciado (mesma prova, só muda o item final) ficam em sequência. O texto aparece só na primeira; nas seguintes vem só o item, com "^ Mesmo enunciado da N" no cabeçalho e o próprio Certo/Errado.
- Cada grupo tem **um rascunho só, maior**, depois do último item (cresce com o número de itens; aparece mesmo nos cadernos sem rascunho embaixo).
- Vale para cadernos novos e o que for adicionado neles. Nos cadernos que já existem, ligue no ⋯ → **Enunciados iguais: Juntos** (as respostas e a escrita vão junto; os números mudam).

## Novidades da v1.67.1

- **Cores em retângulos:** na barra da esquerda, as cores e os degradês da caneta, do marca-texto e do texto agora são retângulos com cantos arredondados, da largura da barra, em vez de bolinhas. Fica mais fácil acertar o toque. Segurar e arrastar para reordenar e o × para remover continuam iguais.

## Novidades da v1.67.0

- **Remover questões por assunto:** no ⋯ de um caderno de questões, "Remover questões por assunto…" mostra os assuntos do caderno (agrupados por matéria), com quantas questões cada um tem, quantas você já respondeu e os números. Marque os que vieram errados e toque em Remover: elas saem, as outras são renumeradas e mantêm as respostas e o que você escreveu. As removidas não voltam ao adicionar PDFs, reorganizar ou atualizar o caderno de erros. Se alguma já foi respondida, dá para marcar também "tirar as respostas delas das estatísticas e do caderno de erros" (vem desmarcado).

## Novidades da v1.66.0

- **Meio da página em destaque:** ao mover uma forma (ou qualquer seleção), quando o MEIO dela se alinha com o meio da página — na vertical, na horizontal ou nos dois — a linha guia deixa de ser rosa tracejada e vira uma linha verde cheia e mais grossa, com a etiqueta "meio da página" (ou "centro da página" nos dois eixos, com uma marca no centro). O tablet vibra de leve ao encaixar. As outras guias continuam como antes.

## Novidades da v1.65.1

- **Colar o print com o laço:** depois de tirar um print (laço → print), o botão **Colar** do laço já cola esse print, também em outra nota. Se você descartar o print, o Colar volta para o que estava copiado antes.

## Novidades da v1.65.0

- **Padrão desta nota em todos os atalhos:** além do hífen e da bolinha, agora o número romano, o número, a letra, a seta e a caixa também têm o "📒 Padrão desta nota" (telinha do atalho → aba Cor). Cada um tem a espessura dele, a espessura da escrita depois e a do colchete.
- **Mudar a ordem das ferramentas:** na barra da esquerda, segure uma ferramenta (caneta, marca-texto, borracha, laço, formas, texto, post-it, tabela, carimbos, imagem, biblioteca, régua, transferidor) e arraste para cima ou para baixo. A ordem fica salva.

## Novidades da v1.64.0

- **Colchete com um toque só.** Um toque com a caneta em cima de um colchete continua o colchete, e um toque num atalho rápido (hífen, bolinha, número, letra, romano, seta, caixa) cria o colchete embaixo dele — não precisa mais de toque duplo. Só vale encostando no próprio colchete/atalho: um ponto escrito ao lado continua sendo ponto. O toque com o dedo continua só selecionando. O hífen desenhado à mão ainda pede toque duplo (com um toque só, o corte do "t" ou um "=" virariam colchete). O toque duplo continua funcionando e faz um colchete só.

## Novidades da v1.63.0

- **Padrão desta nota (hífen e bolinha do tópico): "Escrita depois".** Além da espessura do próprio atalho e da do colchete, agora há uma terceira linha, "Escrita depois": o atalho é desenhado na espessura dele (ex.: bolinha 1,1) e, logo depois de colocá-lo, a caneta passa para a espessura de escrita que você escolheu (ex.: 1,4). Depois do colchete do toque duplo, a caneta continua indo para a espessura do colchete. Fica em Atalho rápido → aba Cor → Padrão desta nota (com "A caneta acompanha" ligado).

## Novidades da v1.62.0

- **Adiar o resto de uma matéria para amanhã:** no "Hoje no plano" (tela inicial) e no painel do cronômetro, uma matéria que não vai fechar hoje tem o botão **Adiar ⇢**. Hoje passa a contar como cumprido (a sequência não quebra), e amanhã aparece um item extra "Matéria · adiado de ontem" com o tempo que faltou. O tempo que você estudar da matéria amanhã cobre primeiro a meta normal e depois o adiado.
- Se amanhã terminar sem cumprir a meta normal + o adiado, o dia de hoje volta a ficar como não batido (aparece "adiado, não cumprido"). Tocar em "adiado ✕" no mesmo dia desfaz.
- O cartão "Estudo de hoje" agora atualiza na hora ao tocar em Encerrar/Acabaram/Adiar.

## Novidades da v1.61.0

- **Segurar o dedo também seleciona formas:** além das palavras escritas, segurar o dedo (0,4 s) em cima de um colchete, reta ou linha com cantos feitos com o "segurar para forma" (e dos atalhos rápidos) seleciona a forma. Arrastando depois, junta palavras e formas por onde o dedo passa. Atalhos rápidos (ex.: número romano) entram inteiros. As formas selecionadas ganham o mesmo brilho roxo das palavras.

## Novidades da v1.60.0

- **"Encerrar" no estudo e na revisão:** igual ao "Acabaram" das questões. Quando falta pouco (ex.: 54 de 60 min de Informática) e não dá para começar o próximo tema, toque em **Encerrar** no item do "Hoje no plano" (ou no painel do cronômetro). A meta de hoje daquela matéria fica no tempo que você fez (54 de 54 ✓), sem inventar tempo — o resto fica para a próxima aula. "encerrado ✕" desfaz. O botão aparece quando você já estudou algo da matéria e ainda não bateu a meta.

## Novidades da v1.59.2

- **Tela inicial numa rolagem só:** os cartões (continuar, estudo de hoje, plano) e as pastas agora rolam juntos — arraste em qualquer lugar e a tela inteira desce até as pastas. A barra das pastas (Início, ordenar, lista/grade, selecionar) fica presa no topo enquanto você rola.

## Novidades da v1.59.1

- **Plano abre a nota certa:** ao tocar num item de estudo/revisão do "Hoje no plano", abre a nota que tem **o mesmo nome da pasta da matéria** (ex.: pasta "Informática" → nota "Informática"), mesmo que você tenha aberto um PDF de aula depois. Maiúsculas e acentos não importam. Se a matéria não tiver uma nota com esse nome, aparece a lista para escolher.

## Novidades da v1.59.0

- **"Acabaram" nas questões do plano:** quando as questões de uma matéria acabam antes da meta (ex.: 18 de 30 min), toque em **Acabaram** no cartão "Hoje no plano" ou no painel do cronômetro. A meta de questões daquela matéria vale como cumprida hoje com o tempo que você fez (nada de tempo inventado) — o dia, a sequência e o relatório acompanham. Tocar em "acabaram ✕" desfaz.
- **Abrir a nota pelo plano:** tocar num item do "Hoje no plano" inicia o cronômetro e abre a nota certa: questões → o caderno de questões da matéria; caderno de erros → o caderno de erros; estudo/revisão → a última nota que você abriu daquela matéria. Se não der para saber qual, aparece a lista das notas da matéria para escolher (ou "Só o cronômetro").

## Novidades da v1.58.1

- Remover questão anulada agora é um botão: toque no número da questão (o mesmo toque da dúvida) e, na telinha do motivo, toque em **🗑 Remover questão (anulada)**. Ela sai do caderno, das estatísticas e do caderno de erros, e não volta ao adicionar PDFs. O item com números no ⋯ saiu.

## Novidades da v1.58.0

- **Remover PDF adicionado** (⋯ do caderno de questões): escolha quais PDFs saem do caderno; o último que você adicionou já vem marcado. As outras questões continuam com as respostas e o que você escreveu, e a anotação "parou em" daquela adição também sai.
- **Remover questões (anuladas)** (⋯ do caderno): digite os números (ex.: 12, 15, 30-32). Elas saem do caderno e não voltam quando você adicionar PDFs, reorganizar ou atualizar o caderno de erros. Se quiser, saem também do histórico (respostas, estatísticas e caderno de erros). Quando o gabarito do próprio PDF marca alguma como anulada, o app sugere.

## Novidades da v1.57.1

- Na tela cheia (e escrevendo), a pílula do topo com o nome da nota, o relógio e a bateria fica igual à de fora: em vidro, sem o sombreado em volta das letras.
- O botão do Carimbo de data ganhou um ícone de calendário no mesmo traço dos outros (antes era um emoji colorido).

## Novidades da v1.57.0

- As barras em vidro agora são o padrão em todo lugar, não só na tela cheia: barra lateral, barra das cores/espessuras, barra de baixo e as pílulas do topo (voltar, botões, título, ⋯). É o mesmo vidro leve da tela cheia.
- Se notar travadas na pinça ou na rolagem, dá para desligar em Configurações → "Barras em vidro (transparentes)".

## Novidades da v1.56.4

- Com o lado direito bloqueado, os botões da barra do objeto selecionado (cor, copiar, excluir…) voltam a funcionar com o dedo.

## Novidades da v1.56.3

- No lado bloqueado, o dedo agora também **move, redimensiona e gira** o que está selecionado (palavras, imagens, formas). Só a rolagem e o zoom continuam travados ali.

## Novidades da v1.56.2

- O bloqueio do lado direito agora vale só para o que mexe a tela (rolar, zoom e a barra de rolagem rápida). Botões, barras, menus e o botão de pausar/continuar o cronômetro funcionam normalmente com o dedo, e a seleção na folha continua como na v1.56.1.

## Novidades da v1.56.1

- No lado bloqueado, o dedo continua **selecionando**: tocar numa imagem ou forma seleciona, e segurar o dedo numa palavra faz a seleção de palavras. Só a rolagem e o zoom ficam bloqueados desse lado.
- Se a palma estiver apoiada no lado bloqueado e você rolar com um dedo do outro lado, a rolagem funciona normalmente (a palma não entra no gesto).

## Novidades da v1.56.0

- Botão novo na barra da esquerda, logo acima da mãozinha: **bloquear o lado direito da tela**. Ligado, todo toque do dedo que começa nesse lado é ignorado na nota (a caneta continua escrevendo normalmente). Ao ligar, a área bloqueada aparece por um instante, listrada.
- **Segure o botão** para ajustar quanto da tela fica bloqueado (padrão 50%). Também dá para ajustar em Configurações → Caneta e escrita, junto da palma.
- Janelas, menus e Configurações abertos por cima não são bloqueados. Para canhoto, o lado bloqueado é o esquerdo.

## Novidades da v1.55.1

- Números do atalho rápido de pé (sem inclinação), mantendo o jeito de escrita à mão.

## Novidades da v1.55.0

- **Agrupar:** selecione vários itens (traços, formas, imagens, textos…) e toque em "Agrupar" na barra da seleção. Depois, tocar ou laçar um item seleciona o grupo inteiro. "Desagrupar" separa de novo. Cópias e duplicados viram um grupo próprio.
- **Tabelas:** duplicar uma tabela agora leva a escrita dela junto e põe a cópia embaixo (ou ao lado) da original, sem ficar uma em cima da outra — antes as escritas se misturavam. Copiar a tabela também leva a escrita.
- **Números do atalho rápido** redesenhados com jeito de escrita à mão (inclinados, mais estreitos, 4 aberto, 1 sem base). Os romanos não mudaram.

## Novidades da v1.54.1

- Os tempos de bloqueio de toque depois da caneta agora são configuráveis em Configurações → Caneta e escrita (0 desliga):
  - "Bloqueio do lado da mão depois da caneta" (a zona da mão da calibração; no seu aparelho estava em 1,5 s).
  - "Bloqueio de todo toque na folha logo depois da caneta" (padrão 300 ms).

## Novidades da v1.54.0

- Faixa "sempre dedo": no lado da tela oposto à mão que escreve (para destro, a esquerda), o toque nunca é tratado como palma, nem logo depois de escrever nem com o dedo deitado. Padrão: 25% da largura da tela. Ajuste em Configurações → Caneta e escrita → "Faixa sempre dedo" (0 desliga). Só enquanto a caneta está encostada escrevendo o dedo continua ignorado, para não cortar o traço.

## Novidades da v1.53.1

- Corrigida uma causa dos quadrados escuros e da grade bagunçada ao tirar o zoom que aparecia depois de "Verificar atualização" (Traço Nativo com o desenho nativo da nota). A parte web já ajuda sozinha; o APK novo evita o problema na origem.

## Novidades da v1.53.0

- Colchete com dois cantos ("[" ou "]") feito segurando a caneta: o canto de baixo fica com o mesmo arredondamento do canto de cima (o que você fez primeiro). O comprimento das pontas continua como você desenhou.

## Novidades da v1.52.1

- Corrigida a linha branca fina no pé da tela da nota no Traço Nativo (com o desenho nativo da nota ligado). Precisa do APK novo.

## Novidades da v1.52.0

- **Padrão da nota também na bolinha do tópico.** Na telinha do atalho, com o tipo "Tópico" escolhido, aba Cor: "📒 Padrão desta nota" com a espessura da bolinha e a do colchete (toque duplo na bolinha), e a opção de a caneta acompanhar. Funciona separado do padrão do hífen: cada um liga e desliga por conta própria, só naquela nota.

## Novidades da v1.51.0

- **Botão do APK na tela inicial.** No Traço Nativo, ao lado de "Verificar atualização", aparece a pílula "APK" com a versão instalada. Quando sai um APK mais novo, ela fica roxa como "Instalar APK 1.0.N". Um toque baixa o APK; depois é só abrir o download para instalar.

## Novidades da v1.50.0

- **Escolher PDF direto do Drive.** No Traço Nativo, com o backup no Drive conectado, ao importar um PDF (adicionar questões, importar PDF, inserir PDF na nota) abre a lista dos PDFs do seu Drive, dos mais novos para os mais antigos, com busca. Ela vem direto do Drive, então o que você acabou de enviar já aparece, sem precisar abrir o app do Drive. "Arquivos do aparelho…" abre o seletor de sempre. Na 1ª vez o Google pede a permissão de leitura do Drive. Precisa do APK novo.

## Novidades da v1.49.0

- **Questões da PF e da PRF espalhadas no embaralhado.** Ao importar questões num caderno embaralhado, ao trocar para "Embaralhado" e ao reorganizar com "todas", as questões em destaque (PF/PRF) agora ficam distribuídas por igual ao longo do caderno, em vez de poderem cair todas juntas no começo ou no fim. A ordem continua aleatória. "Em ordem" e os cadernos que mantêm a numeração não mudam.

## Novidades da v1.48.0

- **Períodos no plano de estudos (férias, semana de provas…).** No Plano de estudos, o cartão novo "Períodos" → "+ Novo período": dê um nome (ex.: Férias), as datas de início e fim e escolha o plano. Nos dias do período vale esse plano, por cima do ciclo. Ao criar, um plano com o mesmo nome é criado a partir do desta semana, para ajustar na grade.
- Quando o período acaba, o ciclo recomeça da 1ª semana. Uma semana com "Plano só desta semana" continua vencendo o período.

## Novidades da v1.47.1

- Relatório de problema mais completo para o desenho nativo da nota (quantos pedaços da página estão na tela sem imagem e em que nível de zoom). Precisa do Traço Nativo 1.0.27.

## Novidades da v1.47.0

- Atalho rápido → aba Colchete → Espessura: além de "caneta" e "do atalho", agora dá para escolher uma das espessuras predefinidas do grupo (ex.: 1,1). Vale por tipo de atalho, como antes.

## Novidades da v1.46.16

- Escrita em degradê (e outros traços desenhados pela página, como o marca-texto) não pisca mais ao levantar a caneta com o desenho nativo da nota: o traço provisório só sai depois que a camada nativa já mostra a letra. Precisa do Traço Nativo 1.0.26.

## Novidades da v1.46.15

- Letras piscando logo depois de escrever (com o desenho nativo da nota): a tinta da caneta agora só sai da tela depois que a página com a letra nova já chegou na camada nativa. Precisa do Traço Nativo novo (baixe o APK de novo).

## Novidades da v1.46.14

- Palma: volta ao jeito de antes das mudanças de 28/11. A mão do lado em que você escreve só é ignorada por um instante logo depois da caneta (o tempo da calibração), não mais por 30 segundos. Continuam valendo os gestos com vários dedos (relatório de 4 dedos, pinça) e a correção do toque preso.

## Novidades da v1.46.13

- Gestos com vários dedos (4 dedos para o relatório, pinça, 2/3 dedos para desfazer/refazer) voltam a funcionar logo depois de escrever: se pelo menos um dos dedos está fora da área da mão, os outros contam como dedos, não como palma. A palma sozinha continua ignorada.

## Novidades da v1.46.12

- Toque "preso": se o fim de um toque se perder (o app passava a achar que um dedo continuava na tela, e aí nada rolava nem o relatório de 4 dedos funcionava), agora basta tirar todos os dedos da tela que o app solta o toque fantasma sozinho.

## Novidades da v1.46.11

- Desenho nativo da nota: ao tirar (ou dar) o zoom de uma vez, a imagem anterior fica na tela até os pedaços novos chegarem, em vez de aparecerem quadrados escuros (o papel sem a grade) por um instante. Precisa do Traço Nativo novo (baixe o APK de novo).

## Novidades da v1.46.10

- Palma: volta ao jeito de antes. Toque do lado da mão que escreve (à direita e abaixo da caneta) é ignorado por inteiro, mesmo se a palma escorregar, e o tempo volta a contar também da caneta perto da tela. Agora vale por até 30 s depois da última vez que a caneta foi vista. Os dedos da outra mão (lado oposto) funcionam normalmente.

## Novidades da v1.46.9

- Palma ao posicionar a mão ANTES de escrever: com a caneta perto da tela (pairando), um toque à direita e abaixo da ponta é ignorado; só vira dedo se arrastar bastante. Dedos da outra mão continuam normais.

## Novidades da v1.46.8

- Palma: depois de escrever, a mão apoiada à direita e abaixo de onde a caneta escreveu continua sendo ignorada por até 30 segundos (antes, só por cerca de 1 segundo). Nesse período, um toque ali só vira dedo se for uma rolagem de verdade (arrastar bem mais que um escorregão). Os dedos da outra mão, na metade oposta, funcionam como sempre.

## Novidades da v1.46.7

- Correção (APK novo): ao tirar o zoom de uma vez a partir do zoom máximo, podiam aparecer quadrados escuros, da cor de fora da nota, até a página carregar. A camada nativa liberava a memória de um pedaço trocado enquanto o Android ainda o desenhava. Agora espera um instante antes de liberar.

## Novidades da v1.46.6

- Rolagem e zoom mais leves no Traço Nativo (APK novo): durante o gesto, os pedaços da página que ficam prontos são entregues ao Android aos poucos (sem travar o quadro), e cada pedaço vai sem uma cópia extra de 1 MB. Enquanto um pedaço novo não chega, aparece o anterior por um instante.

## Novidades da v1.46.5

- Zoom mais leve no Traço Nativo (APK novo): a sombra das páginas agora é desenhada com contornos simples. Antes, a cada quadro do zoom, o Android recalculava uma sombra desfocada do tamanho da página inteira. O visual é praticamente o mesmo.

## Novidades da v1.46.4

- Menos trabalho à toa depois de rolar ou dar zoom (APK novo). Logo depois de um gesto, o app prepara em segundo plano os pedaços da página em volta da tela. Antes, cada pedaço pronto fazia a tela inteira ser redesenhada, mesmo quando ele estava fora da vista. No teste no tablet isso dava uns 38 quadros por segundo de desenho inútil por alguns segundos, refazendo o vidro da tela cheia toda vez. Agora só redesenha quando o pedaço aparece. Parado de verdade, o app já não desenhava nada (0 quadros, medido no tablet).

## Novidades da v1.46.3

- "Vidro leve" nas barras da tela cheia: o efeito de vidro continua, com desfoque menor e um pouco mais de cor no fundo das barras. No teste feito direto no tablet, o vidro antigo custava 2–3 ms a cada quadro e dobrava os quadros travados na tela cheia.

## Novidades da v1.46.2

- Desenho nativo da nota mais leve (APK novo): a página deixa de desenhar a cada quadro os pedaços que estão fora da tela, e os pedaços ficam guardados direto na placa de vídeo do tablet. A ideia é rolar e dar zoom com menos quadros travados. Veio do primeiro teste de desempenho feito direto no seu tablet.

## Novidades da v1.46.1

- Os relatórios de problema (toque com 4 dedos) vão sozinhos para o seu Google Drive, na pasta "Traço Notas › Relatórios de problema". No Traço Nativo (APK novo), cada um leva também um print da tela do momento. Não precisa mais copiar e colar. Dá para desligar em Configurações → Avançado → Diagnóstico, onde também há um botão "Drive" para mandar os relatórios antigos. "Compartilhar" e "Copiar" continuam lá.

## Novidades da v1.46.0

- **Desenho nativo da nota (1ª etapa, Traço Nativo, precisa do APK novo).** A página da nota passa a ser mostrada pelo Android, numa camada atrás do app, e não mais dentro do navegador. O desenho e a qualidade continuam iguais. A ideia é que botões, barras, Configurações e canetas parem de piscar: eles disputavam a memória de desenho do navegador com a nota.
- Interruptor em Configurações → "Desenho nativo da nota". Se a página aparecer errada (fora do lugar, faltando pedaço, em branco), desligue e me mande um relatório.

## Novidades da v1.45.12

- Correção: o APK da v1.45.11 não compilou (erro de escrita no código do Android). Este é o APK com o diário de toques da v1.45.11.

## Novidades da v1.45.11

- Relatório de problema visual (Traço Nativo, APK novo): agora ele também grava o que o Android entrega ao app nos últimos 30 s: dedo encostou/soltou/cancelado, caneta encostou/soltou, caneta chegou perto/saiu de perto. É para descobrir se o dedo que não rola com a caneta por perto chega ao app ou se o próprio sistema o descarta.

## Novidades da v1.45.10

- Relatório de problema visual mais completo. No Traço Nativo (precisa baixar o APK novo), ele passa a gravar a cada segundo quanto de memória de desenho o app usa segundo o Android, a memória total do app e quanto sobra no aparelho. Grava também os avisos de "memória baixa" que o Android manda. Em qualquer versão, ele registra quando uma tela de desenho é descartada por falta de memória. Quando a tela piscar, faça o toque com 4 dedos logo em seguida.

## Novidades da v1.45.9

- Tabela: arrastar para selecionar várias células (no modo de editar células) voltou a funcionar. Desde a v1.44.1 esse arrasto dava erro e a seleção não crescia.

## Novidades da v1.45.8

- Dedo logo depois de escrever, perto da caneta: antes, a "zona da mão" (calibração da palma) descartava esse toque. Agora ele fica em espera. Se você arrastar (ou fizer pinça), ele vale como dedo e a folha anda desde o ponto onde o dedo encostou. Se ficar parado, como a palma apoiada, continua ignorado.

## Novidades da v1.45.7

- **Dedo logo depois de soltar a caneta:** o app ignorava qualquer toque até 0,3 s depois da caneta (proteção antiga contra a palma) — o arrasto feito logo em seguida era perdido inteiro. Agora essa proteção só vale do lado da mão que escreve; com a palma calibrada, quem decide é a calibração (tamanho e zona da mão). O dedo da outra mão mexe a folha na hora.

## Novidades da v1.45.6

- **Primeiro deslize depois de escrever:** logo depois de um traço o app fica alguns instantes ocupado (salvando e desenhando). Se você deslizava o dedo nesse momento, o deslize perdia o "embalo" e a folha andava só o tanto que o dedo andou — parecia que precisava de dois toques. Agora o embalo é calculado pela hora em que o dedo realmente se mexeu, então o primeiro deslize já continua deslizando.

## Novidades da v1.45.5

- **Dedo travado depois de escrever:** com a calibração da palma ligada ("zona da mão"), a caneta só pairando perto da tela fazia o app achar que o dedo era a palma — o primeiro arrasto para rolar era ignorado. Agora o prazo conta só a partir do último toque da caneta na tela.
- Se ainda acontecer, faça um relatório (toque com 4 dedos) logo em seguida: ele agora registra por que cada toque foi ignorado.

## Novidades da v1.45.4

- As questões da **PRF** também ficam em destaque (mesmo visual da PF, com a etiqueta "PRF"). Os cadernos já existentes são refeitos sozinhos uma vez ao abrir.

## Novidades da v1.45.3

- **Cabeçalho das questões completo:** o assunto fica numa linha (ou duas, se for longo) e a banca/órgão/ano/cargo inteiro na linha de baixo — nada mais cortado com "…".
- **Questões da Polícia Federal em destaque:** cartão com borda dourada, cabeçalho amarelado, número em azul-marinho e a etiqueta "PF" antes da banca.
- Os cadernos que você já tem são refeitos sozinhos uma vez ao abrir (mesmos números, respostas, dúvidas e escrita).

## Novidades da v1.45.2

- O botão de pausar/continuar o cronômetro fica no mesmo lugar dentro e fora da tela cheia: no canto de cima à direita, logo abaixo da barra.

## Novidades da v1.45.1

- **Esconder cartões da paleta:** cada paleta pronta (e os Recentes) tem um × no canto para esconder. No fim da aba aparece "Mostrar cartões escondidos" para trazer todos de volta.
- **Botão de pausar/continuar maior e sempre à mão:** com o cronômetro ligado, aparece na nota um botão redondo logo abaixo do botão de tela cheia (fora e dentro da tela cheia). Roxo = rodando (toque pausa), laranja = pausado (toque continua).

## Novidades da v1.45.0

- **Seletor de cores mais organizado:** na aba Paleta, cada grupo de cores fica num cartão próprio com título. O "Grupo atual" (com o nome do grupo) vem destacado em roxo, e logo abaixo ficam os "Recentes". No Espectro e na Roda, os Recentes também aparecem num cartão.
- **Paletas novas:** saíram a Vibrante, a Terra, a Marca-texto e a grade sem nome que se confundia com o grupo. Entraram "Canetas de estudo" (tons escuros e legíveis para escrever), "Suaves" (cores apagadas e elegantes, em versão forte e clara) e "Natureza / Outono" (mostarda, ferrugem, oliva, musgo…). Notewise, Pastel e Tons de cinza continuam.
- A cor atual aparece marcada em qualquer cartão em que estiver.

## Novidades da v1.44.3

- **Inserir coluna ou linha não embaralha mais a escrita:** pela barra de editar células, a mesclagem (título, rodapé, coluna única) crescia o dobro e a escrita caía nas células erradas. Corrigido.
- **Contagem de colunas/linhas nos Ajustes da tabela:** agora acrescenta (ou tira) uma coluna no fim / uma linha antes do rodapé, com a escrita acompanhando a célula dela. Antes só redividia a largura e a escrita ficava parada, metade numa coluna e metade em outra. Se a coluna/linha que vai sair tiver escrita, ele pergunta antes.
- Título, rodapé e coluna única se estendem sozinhos quando entra coluna ou linha nova no fim.

## Novidades da v1.44.2

- **Redimensionar a tabela pelo canto:** a tabela inteira aumenta ou diminui na mesma proporção, **com a escrita junto** (título e tudo o que está nas células encolhe ou cresce do mesmo jeito). Pelos lados, continua esticando só a tabela. Com o segundo dedo, o canto estica livre, como antes.
- **Tabela solta por cima de escrita:** a escrita que já estava na página não "entra" mais na tabela — continua sua, e não vai junto quando a tabela é movida. Se você levar a escrita para dentro da tabela de propósito, aí ela passa a ser da tabela.

## Novidades da v1.44.1

- **Editar tabela com título/cabeçalho:** os Ajustes da tabela agora reconhecem a linha e a coluna de cabeçalho de uma tabela montada com título, rodapé ou coluna única (ligar não pinta mais por cima do título). Tabelas feitas na versão anterior são reconhecidas sozinhas ao abrir os Ajustes.
- **Peças numa tabela pronta:** dá para ligar e desligar linha de título, rodapé e coluna única também numa tabela já colocada, e trocar a cor do cabeçalho e do título.
- **Escrita levada para cima da tabela:** agora fica por cima dela (antes sumia embaixo das células pintadas) e passa a andar junto com a tabela.
- **Aumentar a tabela sem partir a escrita:** a escrita de uma célula mesclada (como o título) anda inteira ao esticar a tabela.

## Novidades da v1.44.0

- **Tabelas montadas antes de inserir:** no painel da Tabela, em "Peças", dá para ligar uma **linha de título** (uma célula de ponta a ponta em cima), uma **linha de rodapé** (embaixo) e uma **coluna única** (uma célula de cima a baixo, à esquerda), junto com a linha/coluna de cabeçalho de sempre. A prévia mostra como vai ficar.
- **Cores do título e do cabeçalho:** escolhidas no painel, separadas da cor da borda ("padrão" = um tom da borda).
- **Modelos de tabela:** monte uma tabela do seu jeito (mesclando células, colorindo, mudando larguras), selecione-a, abra os Ajustes da tabela e toque em **"Salvar como modelo"**. Depois ela aparece em "Modelos" no painel da Tabela: escolha e toque na página para inserir igual. ✎ apaga modelos.

## Novidades da v1.43.3

- **Rolar por cima das cores:** nas barras e painéis com muitas cores (e espessuras e carimbos), arrastar o dedo por cima das bolinhas agora rola a lista. Para reordenar, continua igual: segure um instante e arraste.

## Novidades da v1.43.2

- **Escrita que mudava de formato ao levantar a caneta (Traço Nativo):** às vezes o Android passava menos pontos para a página do que desenhava na tela, e o traço gravado saía "cortando caminho". Agora a página grava exatamente os pontos que o Android desenhou. Precisa do **APK novo** (Configurações → Sobre → baixar o app).

## Novidades da v1.43.1

- **Selecionar escrita em degradê com o dedo:** segurar o dedo numa palavra em degradê seleciona a palavra inteira (antes cada letra contava como uma palavra separada e, ao arrastar, algumas letras ficavam para trás).

## Novidades da v1.43.0

- **Formas com degradê:** com a caneta em degradê, o que vira forma ao segurar (reta, retângulo, círculo, triângulo, linha com cantos, colchete, seta) também fica em degradê, ao longo do contorno. O próximo traço continua a cor de onde a forma terminou.

## Novidades da v1.42.14

- **Pontos com degradê:** o pingo do i e outros pontos saíam pretos (ou nem apareciam) com a cor em degradê. Agora saem na cor do degradê naquele trecho — inclusive os que já estão nas notas.

## Novidades da v1.42.13

- **Seleção de palavras depois de mover:** ao arrastar escrita para outro lugar, segurar o dedo no lugar novo agora seleciona a escrita (antes ela continuava "presa" no lugar antigo até a página mudar de outro jeito).

## Novidades da v1.42.12

- **Degradê mais suave:** a troca de cor ao longo do traço agora é gradual (64 passos por troca em vez de 12), sem degraus nem emendas visíveis.
- No tinteiro e no pincel, o traço com degradê não fica mais "picotado" (cada pedaço afinava nas pontas).

## Novidades da v1.42.11

- **Brilho da seleção mais leve e mais fraco.** Agora é um contorno roxo suave em volta da tinta, sem o efeito de luz pesado. Ele não deixa mais a rolagem e o zoom lentos.
- **Só na seleção de palavras com o dedo.** O laço voltou a mostrar só a caixa, como antes.
- Durante a rolagem e a pinça o brilho não é desenhado; ele volta quando você para.

## Novidades da v1.42.10

- **Dá para ver o que está selecionado.** Cada traço selecionado ganha um brilho roxo em volta da própria tinta, além da caixa tracejada. Assim fica claro quais palavras, letras e acentos entraram, e o que ficou de fora. Vale para toda seleção: segurar o dedo nas palavras, laço, etc. Enquanto você move a seleção, o brilho some e volta ao soltar.

## Novidades da v1.42.9

- **Painel do cronômetro:** a lista de matérias embaixo do gráfico agora mostra só **um dia**. Ao abrir, é o dia de hoje. Toque numa barra dos últimos 7 dias para ver as matérias daquele dia; a barra escolhida fica destacada e o título mostra o dia e o total.

## Novidades da v1.42.8

- O registro de "iniciou/pausou/saiu do app" agora é gravado na hora. Antes, ele só era salvo junto com o próximo trecho de estudo, e por isso a recuperação da v1.42.7 não achou o início do seu estudo de ontem.

## Novidades da v1.42.7

- **Corrigido: estudo que não era contado.** Se o app fosse atualizado ("Verificar atualização") ou fechado com o cronômetro **pausado**, ele ficava marcado como "fora da tela". Ao tocar em Iniciar/Continuar, o cronômetro andava, mas o relatório não gravava nada até você sair do app e voltar. Agora isso é corrigido na hora.
- O tempo perdido desde a v1.42.2 é recuperado uma vez, ao atualizar. Por exemplo: os ~17 min de Língua Portuguesa de hoje, entre 20:57 e 21:14.

## Novidades da v1.42.6

- **"Gerenciar cores" virou o gerenciador geral de cores.**
  - **Escolher o grupo:** no topo aparecem todos os grupos (os subgrupos com "›") e "Todos os grupos". Toque em um para mexer nele.
  - **Adicionar:** "+ Adicionar cor" abre o seletor de cor de sempre (paleta, espectro e roda). A cor entra no grupo escolhido, ou em todos se "Todos os grupos" estiver marcado.
  - **Tirar:** marque várias cores e toque em "Tirar de …".
  - **Caneta e marca-texto** ficam em abas separadas.

## Novidades da v1.42.5

- **"Gerenciar cores"** (era "Limpar cores") agora abre no **grupo atual**. Marque várias cores e toque em **"Tirar de "<grupo>""**: elas saem só desse grupo e os outros não mudam. Use **"Marcar tudo"** e **"Desmarcar tudo"** para marcar mais rápido. Para tirar de todos os grupos de uma vez, toque em **"Todos os grupos"** no topo da tela.

## Novidades da v1.42.4

- **"Adicionar também aos outros grupos" vale só quando você marca.** A caixa agora começa sempre desmarcada. Marcada, ela vale só para a cor escolhida naquela janela; na próxima vez, volta desmarcada.
- **O × tira a cor só do grupo atual**, como antes. Para tirar de todos os grupos de uma vez, use "Limpar cores…".

## Novidades da v1.42.3

- **Limpar cores dos grupos.** Uma tela nova mostra todas as cores de todos os grupos e, embaixo de cada uma, em quantos grupos ela está ("todos", "1 de 5"…). Toque nas cores que quer tirar e depois em **"Tirar de todos os grupos"**. O botão "Marcar as que estão nos N grupos" marca de uma vez as que foram para todos os grupos. Há uma aba para a caneta e outra para o marca-texto. Para abrir: toque no nome do grupo (na barra da esquerda) → "Limpar cores dos grupos…", ou no "+" de cor → "Limpar cores…", ao lado de "Adicionar também aos outros grupos".
- **O × também tira de todos os grupos** quando "Adicionar também aos outros grupos" está ligado. Para isso, segure uma cor da barra e toque no ×.

## Novidades da v1.42.2

- **Os vãos de uma sessão agora mostram o motivo.** No relatório → Sessões, abra uma sessão com vários trechos. Entre eles aparece o que houve: "cronômetro pausado", "app fora da tela (não contou)" ou "sem registro". "Sem registro" (em laranja) é o caso estranho: me mande um print.
- **Traço Nativo:** o tempo continua contando quando algo fica por cima do app, como o Gemini/Assistente, a cortina de notificações ou uma janela do sistema. Antes, o app achava que tinha saído da tela. Esta parte precisa do APK novo (link em Configurações → Sobre).

## Novidades da v1.42.1

- **Saídas rápidas do app contam no estudo.** Antes, o relatório só contava o tempo com o Traço na tela. Se você ia conferir uma questão no app do TEC, esse tempo ficava de fora, mesmo com o cronômetro correndo. Agora, uma saída de até 15 minutos conta como estudo, na mesma matéria e na mesma sessão. Saídas mais longas, como esquecer o cronômetro ligado com a tela apagada, continuam de fora e aparecem em "Não contado".
- A sessão de Informática de 26/11 (18:49–19:52) teve os vãos preenchidos uma vez e agora soma 1h03, como o cronômetro mostrava.

## Novidades da v1.42.0

- **Dois toques no botão da caneta → carimbos:** em Configurações → Botões da caneta, a ação nova "Ir para os carimbos de texto (e voltar)" é de **dois toques rápidos** no botão. Pode ser o mesmo botão do atalho rápido: um toque abre o atalho e dois toques abrem os carimbos. Dois toques de novo voltam para a caneta. (Quando o botão tem as duas ações, o toque simples espera um instante para ver se vem o segundo.)
- **Mudar os carimbos já colocados:** no painel de ajustes do carimbo de texto, o botão **"Aplicar nos já colocados nesta nota (N)"** passa o estilo atual (tamanho, cor, fonte, negrito, itálico, sublinhado) para todos os carimbos iguais a ele que já estão na nota. O texto deles não muda, e o desfazer volta tudo de uma vez. Os carimbos antigos são reconhecidos pelo texto: se o carimbo tem data, qualquer data conta.

## Novidades da v1.41.0

- **Padrão do hífen por nota (título + colchete):** na telinha do atalho rápido, aba **Cor**, com o Hífen escolhido, aparece o quadro **"📒 Padrão desta nota"**. Ligado, ele vale só na nota aberta:
  - o hífen sai com a espessura escolhida (ex.: 1,7) e a caneta fica nela para você escrever o título;
  - com dois toques no hífen, o colchete sai com a outra espessura (ex.: 1,1) e a caneta passa para ela para escrever embaixo.
  - O interruptor "A caneta acompanha" desliga a troca automática da caneta: aí só o hífen e o colchete usam essas espessuras.

## Novidades da v1.40.2

- **"30 de 30" agora conta como feito:** o tempo aparece arredondado ao minuto. Por isso, 29 min e 40 s apareciam como "30 de 30" sem o ✓. Agora, se aparece igual à meta, ganha o ✓. Vale no plano, no cartão "Hoje no plano", no relatório (dias na meta, barras, calendário, questões) e no painel do cronômetro.

## Novidades da v1.40.1

- **A nota da dúvida agora abre e fecha:** no caderno de erros, cada questão com dúvida mostra só uma pílula "🤔 Sua dúvida ▾". Um toque, com a caneta ou com o dedo, abre a caixa com o que você anotou, por cima do enunciado e do tamanho que o texto precisar. Outro toque fecha. Ela sempre começa fechada, e agora os emojis também aparecem. Para os cadernos que já existem, toque em "Atualizar".

## Novidades da v1.40.0

- **Sua dúvida aparece no caderno de erros:** se você marcou a questão com dúvida e escolheu um motivo, ou escreveu um no "Outro…", o caderno de erros mostra esse texto numa caixinha âmbar com "Sua dúvida:", entre o cabeçalho e o enunciado. A caixa cresce o quanto precisar, então textos longos aparecem inteiros. Vale para o caderno criado a partir de agora e para o atual depois de tocar em "Atualizar". Emojis não aparecem na caixa; letras com acento aparecem normalmente.

## Novidades da v1.39.2

- **"TEC nº…" abre no app do TEC Concursos** (no Traço Nativo, depois de baixar o APK novo). Se o app do TEC abrir links de questão, a questão abre direto nele. Se ele não aceitar links, o Traço abre o app do TEC e copia o link da questão. Sem o app do TEC instalado, abre o navegador como antes.

## Novidades da v1.39.1

- **Cadernos novos começam sem rascunho embaixo.** Para pôr o espaço num caderno: ⋯ → "Rascunho embaixo" (Pequeno, Médio ou Grande). Os cadernos que já têm rascunho continuam com ele.
- **Pausar com um toque na tela cheia:** com o cronômetro, o temporizador ou o Pomodoro em andamento, aparece um botão redondo à direita da bateria. Um toque pausa e outro continua. Fica roxo quando está contando e laranja quando está pausado.

## Novidades da v1.39.0

- **Rascunho embaixo de cada questão** (cadernos de questões e caderno de erros): toda questão ganha logo abaixo um espaço quadriculado do mesmo tamanho, para fazer contas sem precisar ir para o lado. O tamanho fica no ⋯ → "Rascunho embaixo": Sem, Pequeno, Médio (padrão) ou Grande. Trocar o tamanho remonta o caderno com os mesmos números, respostas, dúvidas e escrita.
- Os cadernos que você já tem ganham o espaço médio sozinhos na próxima vez que abrir (uma vez só). O rascunho ao lado sai desses cadernos, porque estava vazio. Ele só continua aparecendo no ⋯ se tiver alguma escrita.

## Novidades da v1.38.4

- **Marcas fora do lugar no caderno de questões, agora de vez:** além do fundo roxo, algumas marcas (o "Certo/Errado" roxo, o ✓/✗, o ↺ e o número amarelo da dúvida) tinham ido parar em outras questões depois de remontar o caderno. Agora, ao abrir o caderno, o Traço refaz as marcas de cada questão a partir das suas respostas e dúvidas, no lugar certo. Respostas, dúvidas (com o motivo), histórico e caderno de erros não mudam.
- Trocar Em ordem/Embaralhado também passou a redesenhar as marcas no lugar certo.

## Novidades da v1.38.3

- **Barras roxas fora do lugar no caderno de questões, corrigido:** quando o caderno era remontado (trocar Em ordem/Embaralhado ou a atualização do cabeçalho da v1.38.2), o texto "Certo"/"Errado" que você marcou ia para a questão certa, mas o fundo roxo ficava no lugar antigo, em cima de outras questões. O mesmo podia acontecer com o número amarelo da dúvida.
- Ao abrir o caderno, o Traço conserta sozinho: cada fundo roxo/amarelo volta para o botão ou número da sua questão. Suas respostas não mudam.

## Novidades da v1.38.2

- **Cabeçalho das questões corrigido:** era um erro do Traço, não do PDF. O TEC imprime a linha completa (ex.: "CEBRASPE (CESPE) - PCF/PF/Área 1/2018"), mas o Traço só mostrava os dois últimos pedaços ("Área 1/2018"), e o órgão e o cargo sumiam. Quando aparecia "Administração", era a área do cargo, não a matéria.
- Agora mostra **banca · órgão e ano · cargo (área)**, por exemplo: "CEBRASPE · PF 2018 · PCF (Área 1)" ou "CEBRASPE · SECONT ES 2022 · Aud Est (Administração)". Áreas genéricas como "Sem Área" não aparecem.
- **Cadernos que você já tem também mudam:** na 1ª vez que abrir cada um, ele é refeito com o cabeçalho novo (leva alguns segundos). Os números, respostas, dúvidas e o que você escreveu continuam iguais.

## Novidades da v1.38.1

- **"+ Outro…" na dúvida não vira mais opção fixa:** o que você escreve fica só naquela questão (aparece no caderno de erros). A lista de respostas rápidas fica sempre com as 5 de sempre.

## Novidades da v1.38.0

- **Dúvida mais bonita nos cadernos de questões:** tocar no número da questão agora pinta o número de **amarelo** (no lugar do círculo laranja). Tocar de novo tira.
- **"Por que a dúvida?"** — ao marcar, aparece uma telinha ao lado do número com respostas rápidas: *Não tenho certeza*, *Não lembro*, *Chutei*, *Fiquei entre duas*, *Não entendi o enunciado*, ou **+ Outro…** (o que você escrever vira opção rápida). Pode ignorar e fechar.
- O motivo aparece no caderno de erros (lista para refazer), ao lado do assunto.
- **Cadernos que você já tem também mudam:** ao abrir, as dúvidas marcadas com o círculo antigo viram o número amarelo sozinhas.

## Novidades da v1.37.1

- **Vários PDFs de uma vez no Traço Nativo:** escolher 2 ou mais PDFs no seletor não fazia nada, porque o app só sabia receber um arquivo. Agora recebe todos. **Precisa do APK novo** (baixe em Configurações → Sobre, ou pelo link de sempre).
- O caderno de questões da matéria aparece na pasta na hora, mesmo antes de você escolher os PDFs.
- Cancelar o seletor de arquivos não deixa mais o app "esperando".

## Novidades da v1.37.0

- **Ordem das questões no caderno:** no ⋯ do caderno de questões há um interruptor **Em ordem | Embaralhado**.
  - **Em ordem:** as questões ficam como o TEC imprimiu (por assunto). PDFs adicionados depois entram no fim, também em ordem.
  - **Embaralhado:** tudo misturado, como era antes.
  - Trocar não perde nada: respostas, dúvidas, correções e o que você escreveu vão junto com cada questão.
  - Caderno novo (vazio) começa **em ordem**; cadernos que já tinham questões continuam embaralhados até você trocar.
- Testado com os seus 2 PDFs de Navegadores (letra grande): 200 + 37 questões lidas, todos os gabaritos certos.

## Novidades da v1.36.6

- **Rabiscar para apagar em textos maiores:** agora o zigue-zague (ou as laçadas) que vai andando por cima de uma linha inteira também apaga. Só apaga a escrita que ficou bem coberta e cruzada pelo rabisco; escrever "mmm" ou "www" num lugar vazio continua sendo tinta normal.
- **Nome da nota no topo:** a pílula do meio usa o espaço livre entre os botões, e o nome só é cortado quando não cabe mesmo, terminando em "…". Na tela cheia e enquanto você escreve, o nome aparece inteiro.

## Novidades da v1.36.5

- Corrigido: o toque no topo para sair da tela cheia podia selecionar a palavra que estava ali atrás e deixar o dedo "preso" — depois disso um dedo só fazia zoom em vez de rolar. Agora o toque só sai da tela cheia, não seleciona nada e o dedo volta ao normal.

## Novidades da v1.36.4

- Corrigido: tocar no topo para sair da tela cheia acionava o botão escondido que estava ali (ex.: voltar fechava a nota). Agora o 1º toque só sai da tela cheia (ou traz as barras de volta, na tela cheia de escrita); o botão só funciona no toque seguinte, quando você já está vendo ele.

## Novidades da v1.36.3 — menos avisos óbvios

- Saíram os avisos que só repetiam o que você acabou de ver: "Desfeito", "Refeito", "Colado", "Colchete", "Nota movida", "Itens movidos", "Página X de Y", "Cor/espessura/tamanho salvo", "Modelo aplicado/salvo", "Print descartado", "Sessão excluída" e outros.
- As **dicas de como usar** ("Tela cheia — toque duas vezes…", "Toque no × para remover", "Arraste sobre a área para tirar o print", "Arraste os pontos laranja…", post-it, conta-gotas, células da tabela, hífen, matéria) agora aparecem **só uma vez** — e como você já as viu, não vão mais aparecer.
- Erros e avisos que você não veria de outro jeito continuam (Lixeira, caderno de erros, "Volte de novo para sair", "Salvo em Downloads", progresso do backup etc.).

## Novidades da v1.36.2

- Barras em vidro da tela cheia mais "clean": tirei a sombra escura das espessuras, números e cores; os ícones ficam só com um halo claro e a sombra em volta da barra ficou bem mais leve. Continua só na tela cheia.

## Novidades da v1.36.1

- **Sair da tela cheia tocando no topo:** na tela cheia (a do toque duplo), um toque com o dedo na faixa de cima — onde ficam os botões normalmente — sai dela, como já acontecia com a tela cheia de quando você escreve. Arrastar a partir do topo continua rolando normalmente, e tocar no relógio/tempo de estudo continua abrindo o cronômetro.

## Novidades da v1.36.0 — barras em vidro na tela cheia

- Em **tela cheia**, as barras de ferramentas (esquerda, cores/espessuras e a de baixo) ficam em **vidro bem transparente**: a página aparece desfocada por trás, com sombra suave e os ícones com um leve contorno para continuar legíveis. Fora da tela cheia ficam como antes.
- Dá para desligar em Configurações → Tela e zoom → "Barras de ferramentas em vidro (transparentes) na tela cheia" — use se as barras piscarem ou o tablet ficar mais lento.

## Novidades da v1.35.3 — avisos mais discretos

- Os avisos do canto inferior direito deixaram de ser pretos: agora são uma pílula de **vidro claro** translúcido no tom do app (no tema escuro, escura translúcida), menores e com texto mais leve.
- Avisos simples somem em ~1,5 s; erros e avisos importantes continuam pelo tempo de antes. **Tocar no aviso fecha.**

## Novidades da v1.35.2

- Corrigido: sair do app no meio de uma sincronização (trocar de app, mudar de aba, apagar a tela) e voltar fazia o Traço achar que tinha travado ("O app fechou durante o backup…") e deixar o backup mais leve sem precisar. Agora, se o app saiu da tela durante o envio, isso não conta como travamento. Travamento de verdade, com o app aberto, continua sendo avisado.

## Novidades da v1.35.1

- Corrigido: com o Drive sincronizando (texto longo na pílula), o texto da busca da tela inicial passava da caixa. Agora a caixa de busca mantém o tamanho e o texto da sincronização é que encurta com "…" (o texto inteiro aparece ao segurar/passar sobre a pílula).

## Novidades da v1.35.0 — revisão e limpeza

- **Reorganizar questões** (⋯ do caderno) agora **remonta o próprio caderno** em vez de criar outro: "Só as que não fiz", "As que não fiz + as que errei" ou "Todas, embaralhadas de novo". A escrita das questões que você ainda não respondeu vai junto; as que você já respondeu ali voltam limpas (o histórico continua).
- **Saíram (a pedido):** "Importar questões do TEC" avulso no + da biblioteca (use o caderno da matéria), o Caderno de caligrafia e o botão ✨ "Melhorar escrita" da seleção, e o importador do Notewise. O "melhorar escrita automático" ao levantar a caneta continua.
- Limpeza de código que não era mais usado (sem mudança para você).
- Revisão geral: roteiro de testes passando por biblioteca, caneta, formas, marca-texto, borracha, texto, laço, desfazer, tabela, pinça, páginas, menus, atalho rápido, cronômetro e relatório, plano, exportar PDF, tela cheia, Configurações, palma, TEC e caderno de erros, capa e lixeira — sem erros.

## Novidades da v1.34.0 — capa dos cadernos

- Os cadernos de questões das matérias (e o caderno de erros) agora aparecem na biblioteca com uma **capa**: na **cor da pasta da matéria**, com ícone, o nome da matéria e quantas questões tem (no caderno de erros, quantas faltam refazer). Também na barra lateral, em Notas recentes.
- **Personalizar:** ⋯ da nota na biblioteca → **Capa…** — escolha outra cor, outro ícone, ou volte a mostrar a página. Funciona em qualquer nota, não só nos cadernos.

## Novidades da v1.33.0 — anotar o tópico onde parou

- Ao tocar em **Adicionar questões**, aparece antes uma janela com **"Da última vez você parou em: …"** (com a data e quantas questões novas entraram) e um campo **"Até qual tópico vai o PDF de agora?"** (opcional). Depois é só tocar em "Escolher PDFs".
- O tópico fica guardado no caderno da matéria; o ⋯ do caderno também mostra "parou em: …" no item Adicionar questões.

## Novidades da v1.32.0 — caderno de questões em cada matéria

- Ao **criar uma matéria** ou **marcar uma pasta como matéria**, o Traço já cria dentro dela o caderno **"Questões — <nome da matéria>"** (vazio, com uma explicação até o 1º PDF).
- Dentro da pasta-matéria aparece o botão **"Adicionar questões"** (ao lado de ordenar), e o ⋯ da pasta também tem **"Adicionar questões (PDF)"**: escolha um ou mais PDFs do TEC e eles vão para o caderno da matéria — as já respondidas saem, as novas entram embaralhadas.
- Matérias que você já tinha: o caderno é criado na primeira vez que você tocar em "Adicionar questões".

## Novidades da v1.31.2 — caderno de erros sem spoiler

- O caderno de erros **não traz mais a escrita antiga** das questões (nem a da margem do caderno de origem, nem a de uma tentativa anterior no próprio caderno de erros): cada questão volta limpa para você pensar de novo.
- Só fica o rascunho de uma questão que você ainda **não respondeu** ali, para não perder o que estava fazendo ao tocar em Atualizar.

## Novidades da v1.31.1 — margem separada por questão

- Nos cadernos do TEC com rascunho ao lado, a margem ganha uma **linha tracejada roxa no começo de cada questão**: tudo que estiver entre o topo de uma questão e o da próxima (no cartão, entre os cartões ou na margem) é dela.
- Ao **adicionar questões**, a escrita acompanha a questão: as que continuam levam a escrita para a posição nova, e as que **saem levam a escrita guardada**. Se uma delas aparecer no **caderno de erros**, a escrita da margem volta junto (o caderno de erros liga a margem sozinho quando precisa).
- A largura da margem continua a mesma depois de adicionar questões.

## Novidades da v1.31.0 — adicionar questões ao caderno da matéria

- No ⋯ de um caderno do TEC montado (os de "Importar questões do TEC"): **"Adicionar questões (PDF)"**. Escolha o PDF novo (ex.: o do domingo) e o Traço junta com o caderno que já existe:
  - as questões que você **já respondeu nele saem** (continuam no histórico, no relatório e no caderno de erros);
  - as que faltavam + as novas ficam **embaralhadas**, sem repetidas;
  - o que você escreveu numa questão que continua no caderno vai junto com ela.
- Assim dá para ter **um caderno só por matéria** que vai recebendo os tópicos novos.
- "Ver" de um erro de uma questão que já saiu do caderno avisa e sugere abrir no TEC.

## Novidades da v1.30.1 — volta ao recorte original do TEC

- Desfeito o texto refeito da v1.30.0 (letras e símbolos diferentes não eram reconhecidos). Os cadernos do TEC voltam a ser montados com o recorte do PDF original, como antes. O próximo teste é imprimir no TEC com letra grande.

## Novidades da v1.30.0 — questões do TEC com letra maior

- **Texto refeito nos cadernos montados do TEC:** ao montar um caderno (Importar questões do TEC, Reorganizar ou caderno de erros), o enunciado é reescrito com letra bem maior e quebra de linha nova, cabendo na largura da página — dá para ler com a página inteira na tela, deitado.
- Questões com **imagem ou tabela** continuam como recorte do PDF original (para não estragar a figura).
- **Tamanho da letra:** no ⋯ da nota → Reorganizar questões, escolha Original / Grande / Maior. Para refazer um caderno que você já tem, use "Mesmas questões, mesma ordem" (cria um caderno novo com os mesmos números).
- Certo/Errado, dúvida, busca e marca-texto continuam funcionando no texto refeito.

## Novidades da v1.29.2 — dia de pausa não soma na sequência

- Dias de pausa agora são neutros na sequência de estudo 🔥: continuam não quebrando, mas também não contam como um dia a mais — mesmo que você tenha estudado nele.

## Novidades da v1.29.1 — botão roxo inteiro

- Ao tocar em **Errado** (ou Certo) num caderno do TEC, às vezes um pedaço do botão ficava sem o roxo. Corrigido: o botão escolhido fica roxo por inteiro na hora.

## Novidades da v1.29.0 — cronômetro conta o caderno de erros sozinho

- Com o cronômetro rodando, o tempo que você passa **dentro do caderno de erros do TEC** conta automaticamente como **"Caderno de erros"** (o 🔁 do plano e do relatório), **no geral**, sem matéria — mesmo que a nota esteja numa pasta de matéria e mesmo que o cronômetro esteja no modo Estudo ou Questões.
- Ao sair do caderno de erros, volta a contar como antes (o modo e a matéria escolhidos no cronômetro).
- Enquanto você está no caderno de erros, o cronômetro do topo mostra a etiqueta **E**.

## Novidades da v1.28.0 — caderno de erros fixo com botão Atualizar

- **Um caderno de erros só, no lugar que você escolher:** na 1ª vez, Biblioteca → + → "Caderno de erros" pergunta **em qual pasta** ele fica. Depois, o mesmo item **abre o seu caderno** em vez de criar outro (se você já tinha criado um, ele vira o oficial). Dá para mudar de pasta pelo ⋯ → Mover para.
- **Botão "↻ Atualizar"** no canto de cima (embaixo do olho e dos ⋯): refaz o caderno com o filtro atual — **tira as questões que você já acertou de novo** e **traz os erros novos** dos outros cadernos. O que você escreveu em cada questão continua com ela.

## Novidades da v1.27.0 — botões Certo/Errado, nome do caderno e caderno de erros inteligente

- **Certo e Errado viram botões** nos cadernos montados pelo "Importar questões do TEC": toque (caneta ou dedo) no botão, que fica **roxo cheio**; o resultado aparece ao lado (**✓** ou **✗ Errado**) e o **↺** limpa.
- **Nome do caderno:** ao importar um ou mais PDFs, o Traço pergunta o nome (já vem uma sugestão). Cada importação vira o caderno que você quiser, e você vai criando outros conforme avança nas matérias.
- **Caderno de erros (questões do TEC)** — Biblioteca → + → "Caderno de erros": junta, de **todos** os cadernos do TEC, as questões que você **errou ou acertou com dúvida** e ainda não refez certo. Pílula no alto: escolha **matérias** (uma, várias ou todas) e **Para refazer** / **Todas que já errei**, e toque em **Montar**: a mesma nota se refaz, embaralhada.
  - Acertou (sem dúvida) refazendo ali? Sai da lista de refazer (e do 🔁 do caderno de erros do plano).
  - O que você escrever em cada questão fica guardado com ela.
- O "Caderno de respostas" da v1.26 foi um mal-entendido: virou este caderno de erros. Se você chegou a criar um, pode excluí-lo ou montá-lo de novo pela pílula.
- A–E: quando você começar a importar questões de múltipla escolha, me avise para fazer os botões delas.

## Novidades da v1.26.0 — caderno de respostas (todas as questões do TEC numa nota só)

- **Biblioteca → + → "Caderno de respostas":** cria uma nota que junta as questões de **todos os seus cadernos do TEC** (os PDFs que você abriu e os montados pelo "Importar questões"), sem repetidas.
- No alto da nota aparece a pílula **"📚 Todas as matérias · todas · 400 ▾"**. Tocando nela você escolhe:
  - **Matérias:** Todas, ou uma ou várias (Informática, Raciocínio Lógico…), com a quantidade de cada;
  - **Situação:** Não feitas, Não feitas + erradas, ou Todas;
  - **Montar:** a mesma nota se refaz com as questões do filtro, embaralhadas.
- **O que você escreveu fica com a questão:** rascunho e anotações dentro do cartão de uma questão são guardados e voltam junto quando ela aparecer de novo, em qualquer filtro.
- As questões que você já fez aparecem com a etiqueta "já feita" (ou escondidas, se acertou sem dúvida), como nos outros cadernos.
- Correção: a banca que quebrava em duas linhas no PDF virava uma matéria estranha ("…/2020 Raciocínio Lógico"); agora é lida certo.

## Novidades da v1.25.0 — correção mais limpa e resposta com o dedo

- **Correção mais discreta:** ao lado de Certo/Errado fica só **✓** (acertou) ou **✗ Certo** / **✗ Errado** (errou, com o gabarito), em pílulas pequenas, e o limpar virou um **↺** pequeno. A etiqueta das repetidas também encurtou ("já feita 25/11 · errada").
- **Responder com o dedo:** tocar em Certo ou Errado com o dedo também responde (e no número marca dúvida; no ↺ limpa). Útil quando você está com a caneta escrevendo em outro lugar.
- Lembrete: em "Importar questões do TEC" dá para escolher **vários PDFs de uma vez**: as questões de todos se misturam numa ordem embaralhada, sem repetidas.

## Novidades da v1.24.0 — limpar questão e número original do TEC

- **"↺ limpar"**: toda questão respondida ganha essa pílula ao lado da correção. Toque nela com a caneta e a questão volta ao zero: tira a resposta, a dúvida, o registro no relatório e o erro do caderno de erros, como se você nunca tivesse feito.
- **Desfazer e refazer** agora acompanham tudo: desfazer uma resposta também a tira do relatório e do caderno de erros; refazer devolve. Desfazer o "limpar" traz a resposta de volta.
- **Número original do TEC:** no caderno montado, o botão da direita do cabeçalho mostra a posição da questão no caderno impresso do TEC (ex.: **"TEC nº 10 >"**). O número roxo é o da ordem embaralhada. Tocar em "TEC nº…" abre a questão no site.
- Só os cadernos montados a partir de agora mostram o "TEC nº"; para os de antes, use ⋯ → Reorganizar questões → Todas.

## Novidades da v1.23.0 — importar questões do TEC num caderno próprio

- **Biblioteca → + → "Importar questões do TEC":** escolha um ou mais PDFs impressos do TEC. O Traço junta as questões, **tira as repetidas**, **embaralha** e cria uma nota nova, já na pasta da matéria se houver uma com o mesmo nome.
- **Visual no estilo do app:** cada questão num cartão arredondado, com um cabeçalho lilás (número numa etiqueta roxa, assunto, banca/ano e "abrir no TEC >"). Sem as 3 linhas do TEC em cima. As questões continuam nítidas em qualquer zoom e o arquivo fica leve (400 questões ≈ 2 MB).
- **Responder:** toque em Certo ou Errado, como antes. **Dúvida:** toque na etiqueta roxa do número. **"abrir no TEC >":** abre a questão no site.
- **Seleção e correção separadas** (vale em todos os cadernos do TEC): a sua resposta fica circulada em **roxo**, e o resultado aparece numa pílula ao lado, **"✓ Acertou"** (verde) ou **"✗ Errou · gabarito: Errado"** (vermelha).
- **⋯ da nota → "Reorganizar questões":** cria outro caderno com **só as que não fiz**, **as que não fiz + as que errei** ou **todas embaralhadas de novo**. O caderno atual fica como está.
- **Dica para o TEC:** na tela Imprimir, use **"Início da impressão: A partir da questão"** (1, depois 201…) em vez de "Aleatoriamente": assim nada se repete entre as impressões. Deixe o cabeçalho **"Com matéria e assunto"** e o gabarito **"No fim do caderno"**. **Tamanho da fonte "Grande"** deixa a letra maior.

## Novidades da v1.22.0 — questões repetidas do TEC

- O Traço agora **lembra de cada questão do TEC que você respondeu**, pelo número da questão no site, em qualquer caderno. A lista vai junto no backup do estudo.
- Ao abrir um caderno novo, ele avisa quantas você já fez em outros cadernos (ex.: "23 de 200 você já fez: 15 certas, 8 erradas").
- **As que você errou ou acertou com dúvida** ganham uma etiqueta ao lado de Certo/Errado: "↺ já feita em 25/11 · errou". Vale responder de novo.
- **As que você acertou sem dúvida** ficam atrás de uma faixa cinza ("✓ Questão 10 já acertada em 25/11 — toque para mostrar") para você pular direto. Toque na faixa para ver a questão.
- ⋯ da nota → **Caderno do TEC:** mostra quantas são repetidas, tem o botão **"Mostrar as acertadas escondidas"** e a opção de desligar o esconder nos próximos cadernos. O "Ir para a próxima" pula as escondidas.
- Só contam as respostas a partir da v1.21.

## Novidades da v1.21.0 — cadernos do TEC Concursos e rascunho ao lado

- **O Traço reconhece sozinho os cadernos impressos do TEC Concursos.** Abra o PDF como nota (de preferência numa pasta de matéria) e o app lê as questões e o gabarito do final em menos de um segundo.
- **Responder:** toque com a caneta em **Certo** ou **Errado**. O app corrige na hora: verde se acertou; se errou, vermelho na sua resposta e verde tracejado na certa. Errou? A questão vai sozinha para o caderno de erros.
- **Dúvida (chute):** toque no **número da questão** ("10)") para marcar dúvida, que fica em laranja. Acerto com dúvida também vai para o caderno de erros, para revisar.
- **Mudar de ideia:** toque de novo na resposta para apagá-la. O desfazer também funciona.
- O **gabarito** do PDF fica coberto por um bloco cinza, para você não ver sem querer. Se quiser ver, apague o bloco.
- Cada resposta entra no ✓/✗ do dia, na matéria da pasta. Não precisa ligar o modo Questões nem usar os botões flutuantes. O **tempo** continua contando só pelo cronômetro.
- **Relatório → Questões → Por assunto:** acertos de cada assunto do TEC (ex.: "Protocolos de Redes 4/9"), com os piores primeiro.
- **Refazer erros:** as questões do TEC aparecem como "Q10 · assunto", com o botão **Ver** (abre a nota na questão, destacada) e o botão **TEC** (abre a questão no site, com os comentários).
- ⋯ da nota → **Caderno do TEC:** quantas você já respondeu, o acerto, as dúvidas, os acertos por assunto e um botão para ir à próxima questão sem resposta.
- ⋯ da nota → **Rascunho ao lado:** uma faixa em branco à direita de cada página do PDF (40%, 60%, 80% ou 100% da largura), com as linhas ou a grade da nota. Serve para qualquer PDF, e você liga só nos cadernos que quiser. A faixa sai junto ao exportar o PDF.

## Novidades da v1.20.1 — voltar depois de reabrir o app

- Quando você saía do app e voltava, ele reabria a nota, mas o botão voltar saía do aplicativo em vez de fechar a nota. Agora o voltar fecha a nota e depois volta para a pasta e para a tela inicial. Só na tela inicial ele avisa "Volte de novo para sair".
- A correção é do **Traço Nativo** e vem num APK novo, que já está sendo gerado: baixe e instale por cima pelo link em Configurações → Sobre.

## Novidades da v1.20.0 — cor nova em todos os grupos

- Ao tocar no **+** das cores (caneta ou marca-texto), a janela da cor tem embaixo a opção **"Adicionar também aos outros grupos"**. Marcada, a cor escolhida entra no grupo atual e em todos os outros grupos e subgrupos, sem repetir onde ela já existe.
- A escolha fica lembrada: deixe marcada se quiser sempre assim, ou desmarque para voltar a adicionar só no grupo atual.
- Vale também para o "+ barra" das paletas e para o "+" de salvar a cor atual no painel da ferramenta.
- A opção só aparece quando você tem mais de um grupo.

## Novidades da v1.19.0 — número romano no estilo manuscrito

- O atalho do número romano ganhou o estilo **Manuscrito**, no modelo que você fazia à mão: as hastes juntas e uma barra em cima e outra embaixo do número inteiro, passando um pouco das pontas. Ele agora é o padrão.
- Os estilos antigos (Serifado, Serifa única, Sem serifa) continuam na telinha do atalho → aba **Sinal** → Estilo. Se você já tinha escolhido um deles, toque em "Manuscrito" para trocar.
- O "Espaço entre letras" continua valendo: no Manuscrito, 30% deixa as hastes do III a 0,4 da altura umas das outras.

## Novidades da v1.18.1 — marca-texto com anotação logo embaixo

- Quando há uma anotação pequena logo abaixo da linha (ex.: "↳ causava falta de reparação"), o app às vezes lia as duas como uma linha só, e a faixa do marca-texto descia para perto da anotação. Agora as duas linhas são separadas antes (setas e hastes que ligam uma à outra não atrapalham).
- O relatório de problema (toque com 4 dedos) agora guarda os dados da última marcação grudada na escrita — se a faixa sair torta, mande um relatório logo depois.

## Novidades da v1.18.0 — palavras separadas, seleção em todas as ferramentas e colar com dois dedos

- **Palavras próximas:** o app separa as palavras olhando os espaços da própria linha (os espaços entre letras e entre palavras), em vez de uma medida fixa. Palavras escritas perto não viram mais uma só — vale para o marca-texto e para a seleção com o dedo.
- **Seleção de palavras com o dedo em todas as ferramentas:** segurar o dedo parado numa palavra (0,4 s) seleciona; arrastando, junta as palavras tocadas. Antes só funcionava com a caneta selecionada.
- **Colar da biblioteca com dois dedos:** segure **dois dedos parados** por meio segundo para abrir o "colar aqui" (antes era um dedo com o laço, que agora seleciona palavras). Um toque rápido com dois dedos continua desfazendo.

## Novidades da v1.17.4 — marca-texto: altura da faixa

- Quando a linha escrita tem palavras um pouco mais altas e outras mais baixas, a faixa usava a altura das mais altas e ficava acima das letras. Agora ela usa a média da linha.

## Novidades da v1.17.3 — marca-texto centrado nas letras

- A faixa do marca-texto sobre a sua escrita ficava alta demais (puxada pelas letras com haste, como A, l, t, d). Agora ela é centrada no corpo das letras (a altura das letras "baixas": a, e, o, s…).

## Novidades da v1.17.2 — marca-texto na escrita: correções

- Palavras de cores diferentes coladas (ex.: "orgão" em azul encostado em "Aquele" em preto) não são mais tratadas como uma só: marcar o texto preto não pega mais a palavra azul.
- Palavras da mesma linha que ficaram um pouco mais altas ou mais baixas não partem mais a marcação em duas faixas (o vão entre "ser" e "episódica").

## Novidades da v1.17.1 — espessura do marca-texto na escrita

- Ao grudar na sua escrita, a faixa agora usa a espessura escolhida no marca-texto (fina, média, grossa…), centrada nas letras. Antes ela sempre tinha a altura da letra.
- No texto dos PDFs continua como antes (altura da linha do texto).

## Novidades da v1.17.0 — marca-texto alinhado à sua escrita

- O marca-texto passado por cima da sua letra (escrita com a caneta) vira uma faixa reta, na altura das letras, como já acontecia com o texto dos PDFs.
- Se você começa ou termina o traço no meio de uma palavra, a faixa pega a palavra inteira. Dá para marcar várias linhas num traço só.
- Circular uma palavra, riscar na vertical ou passar o marca-texto onde não há escrita continua como você desenhou.
- Para desligar: no painel do marca-texto, "Grudar na escrita".

## Novidades da v1.16.0 — tempo de revisão no plano

- **Revisão no plano de estudos:** além de Estudo, Questões e Caderno de erros, um item pode ser 🔄 Revisão. Escolha uma matéria (revisão daquela matéria) ou "Qualquer matéria (geral)".
- **Modo 🔄 Revisão no cronômetro** (4º botão). Com uma matéria escolhida, o tempo cumpre primeiro a revisão dela no plano; o que sobrar (e a revisão sem matéria) conta para a revisão geral.
- O cartão "Hoje no plano", o painel do cronômetro e o relatório mostram a revisão (🔄 feito/meta); tocar num item de revisão no cartão já começa o cronômetro no modo certo.
- Nas sessões do relatório, a revisão tem a etiqueta 🔄 Revisão (dá para trocar o tipo ao editar).

## Novidades da v1.15.0 — caderno de erros no plano e "Hoje no plano"

- **Caderno de erros nas semanas:** no plano de estudos, um item pode ser 📖 Estudo, ✍️ Questões ou 🔁 Caderno de erros (com o tempo, sem matéria). Ele entra na meta do dia como os outros.
- **Modo 🔁 Erros no cronômetro:** ao lado de Estudo e Questões. O tempo nesse modo conta para o item "Caderno de erros" do plano (mesmo sem matéria escolhida). Com o cronômetro rodando, o botão 🔁 fica na tela no lugar do ✓/✗, com o número de erros pendentes.
- **Lista para refazer:** tocar no 🔁 abre os erros pendentes (mais antigos primeiro, com filtro por matéria). ✓ acertei = sai da lista; ✗ errei de novo = continua e marca quantas vezes você errou.
- **"Hoje no plano" na tela inicial:** um cartão com o que fazer hoje (matéria, tipo, feito/meta e ✓ quando cumpre). Tocar num item já escolhe a matéria e o modo no cronômetro e começa a contar; o item do caderno de erros também abre a lista. Embaixo, "🔁 N erros para refazer".
- No relatório, as sessões de caderno de erros aparecem com a etiqueta 🔁 Erros (dá para trocar o tipo ao editar uma sessão).

## Novidades da v1.14.0 — plano de estudos (cronograma) e caderno de erros

- **Plano de estudos:** no relatório (Visão geral → "Montar plano de estudos…") você monta o cronograma da semana com as suas matérias: em cada dia, itens de 📖 estudo ou ✍️ questões com o tempo. Toque num item para trocar a matéria, o tipo ou o tempo; toque no dia para copiar para outros dias ou limpar.
- **Ciclo:** já vêm os planos "Foco" e "Recuperação" com a ordem Foco, Foco, Foco, Recuperação (dá para criar outros, renomear e mudar a ordem). Escolha a segunda-feira em que o ciclo começa e o app calcula sozinho em que semana você está.
- **Flexível:** "Esta semana é a…" muda a posição no ciclo (falhou uma semana ou precisa descansar antes); "Plano só desta semana" troca o plano ou põe descanso; "Editar só esta semana" muda dias só dela. Mudar um plano vale da semana atual em diante — as semanas que passaram não mudam.
- **Metas pelo plano:** com o plano valendo, a meta do dia, a sequência, o painel do cronômetro ("Hoje no plano") e o relatório (dia e semana) mostram, por matéria, 📖 feito/meta e ✍️ feito/meta. Sem plano, continuam as metas antigas.
- **Caderno de erros:** a cada ✗ no modo questões, aparece um tecladinho para anotar a aula e o número da questão (a aula vem preenchida com a última da matéria), ou "Outro…" para escrever (ex.: "Simulado 3, Q15"). "Pular" não anota; desfazer o ✗ apaga a anotação. A lista fica na aba Questões do relatório, por matéria, para marcar como refeita (✓) no fim da semana.
- O plano e o caderno de erros vão junto do histórico de estudo no backup do Drive.

## Novidades da v1.13.4 — meta de questões na semana e no mês

- Antes, na semana e no mês, a meta de questões aparecia somada. Uma matéria estudada em 2 dias mostrava "de 1h" (30 min × 2), o que parecia errado.
- Agora a semana e o mês mostram em quantos dias você bateu a meta, por exemplo "✍️ 21 min · meta em 0 de 2 dias". O ✓ aparece quando bateu em todos os dias em que estudou a matéria.
- No dia continua "21 min de 30 min".

## Novidades da v1.13.3 — meta de questões junto da meta de estudo

- A meta de questões saiu da aba Questões e foi para a **Visão geral**, logo abaixo da meta de estudo: "✍️ Meta de questões [30] min para cada matéria estudada no dia".
- O botão **Por matéria ▾** abre uma janelinha com um campo para cada matéria. Vazio = igual à geral; 0 = sem meta.
- Em cada matéria (na lista do período e no dia tocado no gráfico) aparece o progresso, por exemplo "✍️ 20 min de 30 min". Fica verde com ✓ quando bate.

## Novidades da v1.13.2 — questões em destaque no relatório

- **Gráficos:** em cada barra, a parte de cada matéria aparece em duas cores. A cor normal é o estudo, e o **tom mais escuro da mesma cor** é o tempo de questões. Há uma legenda embaixo do gráfico.
- **Ao tocar numa barra:** a lista por matéria mostra quanto foi de questões (por exemplo "· ✍️ 20 min"), e a barrinha também fica com a parte escura.
- **Sessões:** cada sessão leva uma etiqueta **📖 Estudo** ou **✍️ Questões**. As de questões têm uma marca laranja na lateral. Estudo e questões não se juntam mais na mesma sessão.
- Ao editar uma sessão, dá para trocar o **Tipo** entre Estudo e Questões.

## Novidades da v1.13.1 — tempo pausado não conta mais

- **Correção importante:** ao tocar em **Continuar** depois de pausar o cronômetro, o tempo em que ele ficou pausado entrava no histórico como estudo (ou como questões). Por isso o relatório mostrava mais tempo do que o cronômetro. O "+5 min" do alarme do temporizador tinha o mesmo problema. Agora só conta o tempo com o cronômetro rodando.
- O tempo já gravado a mais não dá para separar sozinho. Se quiser acertar um dia, em Relatório → Sessões toque no trecho e ajuste o horário.

## Novidades da v1.13.0 — tempo de questões, botões ✓/✗ e meta de questões por matéria

- **Modo Questões no cronômetro:** no painel do cronômetro, escolha **📖 Estudo** ou **✍️ Questões**. O modo vale para o cronômetro, não para a nota, então a mesma nota pode ter aula e questões. No topo, o tempo ganha um "Q" laranja.
- **Botões ✓ e ✗ na tela:** enquanto o cronômetro de questões roda, dois botões grandes ficam na tela, inclusive com a nota em tela cheia.
  - Toque ✓ quando acertar e ✗ quando errar.
  - O **↶** desfaz a última resposta.
  - Segure e arraste para mudar o lugar dos botões.
  - Acima deles aparecem a matéria e a % de acerto de hoje.
- **Meta de questões por matéria:** em Relatório → **Questões**, defina, por exemplo, "30 min para cada matéria estudada no dia". Cada matéria que você estudar pede esse tempo de questões. Também dá para pôr uma meta diferente para alguma matéria.
- **Aba Questões no relatório:**
  - tempo de questões, número de questões, % de acerto e tempo por questão;
  - por matéria: "Português · 20 min de 30 min · ✓ 3 ✗ 1 · 75%".
- O painel do cronômetro mostra **"Questões hoje"** por matéria. O tempo de questões também continua contando no total de estudo.

## Novidades da v1.12.1 — escolher quando a meta nova começa

- Ao lado dos campos de meta (relatório → Visão geral) há um botão **"Mudança vale a partir de: Hoje | Amanhã"**.
  - **Amanhã** (padrão): hoje continua com a meta antiga.
  - **Hoje**: a meta nova já vale para hoje.
- Nos dois casos, os dias que já passaram não mudam, então a sequência não quebra.

## Novidades da v1.12.0 — meta sem quebrar a sequência e total nas barras

- **Mudar a meta não quebra mais a sequência.** A meta nova (seg–sex, sábado ou domingo) passa a valer a partir de amanhã. Hoje e os dias que já passaram continuam com a meta que valia antes. Antes, aumentar a meta fazia os dias antigos "não baterem" e zerava a sequência.
- **Total de horas em cada barra** dos gráficos do relatório (dia, semana, mês e ano): a soma de todas as matérias aparece dentro da barra (ou logo acima, se a barra for baixa). No mês, o número fica na vertical para caber.

## Novidades da v1.11.6 — carimbo de texto gruda só na altura

- O carimbo de texto continua em cima da linha de baixo do quadrado tocado, mas agora começa exatamente onde você tocou: não encosta mais na linha da esquerda.

## Novidades da v1.11.5 — carimbo de texto gruda na grade

- O carimbo de texto agora encaixa no quadrado em que você toca: as letras ficam em cima da linha de baixo e o texto começa encostado na linha da esquerda. Na folha só com linhas, ele fica em cima da linha e começa onde você tocou.
- Dá para desligar em Ajustes do carimbo → "Grudar na grade".

## Novidades da v1.11.4 — degradês que viravam bolinhas cinzas

- **Causa:** o backup do Drive guardava os grupos de cores com as bolinhas de degradê, mas não guardava as cores de cada degradê. No app restaurado do Drive (o Traço Nativo), essas bolinhas apareciam cinzas e não respondiam ao toque.
- **Agora:**
  - Os degradês vão junto no backup.
  - O app procura no Drive as cores que estão faltando, sozinho a cada backup ou na hora ao tocar numa bolinha cinza.
  - Se não achar, a bolinha cinza oferece ser removida.
  - Excluir um degradê tira a bolinha de todos os grupos (antes ficava cinza nos outros).
- **Para recuperar os que sumiram:** abra o app antigo (TWA), toque em "Verificar atualização" e depois em "Fazer backup agora". Em seguida, no Traço Nativo, toque na bolinha cinza.

## Novidades da v1.11.3 — tamanhos do carimbo de texto na barra da esquerda

- Com o carimbo de texto ativo, a barra da esquerda mostra tamanhos de letra prontos: 12, 16, 20, 28 e 40.
- Um toque troca o tamanho do carimbo em uso. O **+** salva o tamanho atual, por exemplo um que você ajustou no painel.
- Como nas espessuras, dá para **segurar e arrastar** para mudar a ordem e usar o lápis da barra de baixo para **excluir**.

## Novidades da v1.11.2 — organizar os carimbos de texto

- Os carimbos da barra de baixo funcionam como as cores e as espessuras.
  - **Segure e arraste** um carimbo para mudar a ordem.
  - O **lápis** no fim da barra (ou segurar o carimbo parado) mostra um **×** em cada um; toque no × para excluir e no ✓ para terminar.
  - O último carimbo não pode ser apagado.

## Novidades da v1.11.1 — print mais rápido e com "Descartar"

- A janela do print do laço abre quase na hora. A imagem nítida termina de ser preparada enquanto você olha a prévia, e os botões Baixar e Colar esperam por ela sozinhos.
- Botão novo **Descartar**: tira o print da biblioteca (e do backup). Se você descartar antes de o print ficar pronto, ele nem chega a ser salvo.

## Novidades da v1.11.0 — carimbo de texto

- **Saiu o ponteiro laser.**
- **Novo: Carimbo de texto** (ícone de carimbo na barra da esquerda, logo abaixo do carimbo de data).
  - Toque na página e o texto aparece ali.
  - Nos ajustes (botão ⚙ ao lado) você escolhe o texto, o tamanho, a cor e a fonte, e liga negrito, itálico ou sublinhado. O texto pode ter mais de uma linha e aceita os códigos de data, como {dd}/{mm}.
  - Pode ter **vários carimbos**: eles aparecem na barra de baixo, cada um com a cor e a fonte dele. Um toque troca de carimbo e o **+** cria outro.
  - O texto colocado é um texto normal: dá para mover, editar (toque duplo) e desfazer.
- Correção: com fontes que ainda estavam baixando, às vezes sobrava um espaço grande entre as palavras de um texto.

## Novidades da v1.10.1 — sessão não se parte por um tempo fora das notas

- Se você sai da matéria por pouco tempo (por exemplo, vai para a biblioteca ou abre uma nota sem matéria) e volta para a **mesma matéria** dentro do limite de pausa escolhido em Sessões, tudo continua sendo **uma sessão só**. O tempo fora entra como pausa e não conta como estudo.
- Se o tempo fora passar do limite, ou se você voltar para outra matéria, as sessões continuam separadas, como antes.

## Novidades da v1.10.0 — relatório de estudo

- **Tempo repetido removido:** sessões que ocupam o mesmo horário eram contadas duas vezes, e isso aparecia como tempo "espelhado" ou dobrado. Acontecia principalmente depois de restaurar o histórico pelo Drive vindo de outro aparelho. Agora o app tira essas repetições sozinho ao abrir e depois de restaurar: a sessão que está inteira dentro de outra sai, e a que se sobrepõe em parte é cortada. Antes da primeira limpeza ele guarda uma cópia do histórico.
- **Sessões com pausas:** na aba Sessões, trechos seguidos da mesma matéria com pausas pequenas viram uma sessão só, com o tempo de estudo e o total de pausas ("2 trechos · pausas 3 min"). Toque nela para ver e editar cada trecho. O limite fica no topo da aba: não juntar, 5, 10 (padrão), 15 ou 30 min. A contagem de sessões em Matérias segue a mesma regra.

## Novidades da v1.9.0 — calibrar a palma

- **Configurações → Caneta e escrita → "Calibrar a palma…":** uma página em 2 passos. Primeiro você escreve normalmente com a mão apoiada, e cada toque da palma aparece em vermelho. Depois você rola e dá zoom só com o dedo, e os toques aparecem em azul.
- **Resultado:** o app propõe o tamanho a partir do qual um toque é palma e liga a **zona da mão**: um toque que começa logo depois da caneta encostar ou chegar perto da tela, do lado da mão que escreve, é ignorado. Ele mostra quantos toques da palma seriam ignorados e quantos do dedo continuariam funcionando, pinta cada toque de verde (acertou) ou laranja (errou), e você pode mexer no tamanho antes de tocar em "Aplicar".
- O dedo da outra mão, longe da caneta, continua rolando normalmente mesmo logo depois de escrever.

## Novidades da v1.8.0 — post-it

- **Selecionar a escrita sem levar o post-it:** como na tabela, o laço em volta da escrita que está dentro do post-it pega só a escrita. Para pegar o post-it, o laço precisa passar pela borda dele (ou toque nele). Vale para o laço livre, o retangular e o modo "Tocar".
- **Redimensionar: só o papel ou tudo:** com o post-it selecionado, o botão "Ao redimensionar" alterna entre mudar só o papel (padrão) e mudar o papel e a escrita juntos. Quando a opção de mudar os dois está ligada, o botão fica verde.
- **Recolher e abrir:** o botão "Recolher o post-it" na barra de seleção transforma o post-it num pequeno símbolo. A escrita dele fica guardada e some da página. Toque no símbolo (com o dedo ou com a caneta) para abrir: tudo volta no lugar, mesmo que você tenha movido o símbolo. Recolher e abrir entram no desfazer.

## Novidades da v1.7.0 — post-it

- **Escrita faz parte do post-it:** o que você escreve em cima dele vai junto ao mover, girar, apagar, copiar, duplicar e trazer para frente. Ao mudar o tamanho do post-it, a escrita fica como está.
- **Colar e escrever:** ao colar um post-it, a ferramenta volta para a caneta (o teclado não abre mais). Para digitar nele, toque duas vezes.
- **Aumentar e diminuir:** o post-it agora tem alças também em cima e embaixo, além dos cantos e das laterais.
- **Cores salvas à esquerda:** as cores do post-it na barra da esquerda viraram uma lista sua. O "+" adiciona uma cor, segurar mostra o × para remover e arrastar reordena. Uma cor escolhida no painel também entra na lista.
- **Mudar a cor de um post-it:** com o post-it selecionado, o botão de cor da barra de seleção ("Cor do post-it") muda a cor do papel. Antes ele mudava a cor do texto, e por isso parecia não fazer nada.

## Novidades da v1.6.1

- **A IA integrada saiu.** Com o plano gratuito do Gemini, um único sumário já esgotava a cota. A leitura da escrita e o sumário automático voltaram a funcionar como na v1.5.0, e a chave de API salva foi apagada do aparelho. As páginas já lidas pela IA mantêm o texto até serem alteradas.

## Novidades da v1.6.0 — IA integrada (removida na v1.6.1)

- **Configurações → Inteligência artificial:** escolha o provedor (Google Gemini, Claude, OpenAI ou qualquer serviço compatível com OpenAI, como OpenRouter, Groq ou Ollama), cole a sua chave de API e toque em "Carregar modelos" e depois em "Testar". A chave fica só neste aparelho: não vai para o Drive, para a cópia local nem para o relatório de problema.
- **Leitura da escrita pela IA:** com a IA ligada, as páginas novas ou alteradas são lidas por ela em segundo plano. Ela entende melhor letra corrida, siglas e termos técnicos, e a busca e o sumário passam a usar esse texto. Para reler com a IA uma nota já lida: ⋯ da nota → "Ler esta nota com a IA". Se a cota acabar ou a chave for recusada, o app volta ao leitor comum por 10 minutos.
- **Sumário com IA:** Sumário → "Analisar com IA". Um modelo que pensa mais olha a nota inteira (tamanho da letra, espessura, cor, recuo, espaço, numeração e o sentido do texto) e separa títulos, subtítulos, seções e tópicos. O resultado fica salvo na nota; quando a nota muda, aparece o aviso para refazer.
- Dois modelos: um rápido para ler a escrita e outro que "pensa mais" para o sumário (no Gemini, o app sugere o Flash e o Pro mais novos).

## Novidades da v1.5.0

- **Mudar o tamanho de todas as células de uma vez:** no modo de editar células da tabela, há uma alça roxa no meio da borda de baixo (altura de todas as linhas) e outra no meio da borda direita (largura de todas as colunas). Por padrão as células crescem juntas e mantêm as proporções. O botão "Igualar" na barra da tabela (ícone de caixa entre duas linhas) faz as alças deixarem todas as linhas/colunas do mesmo tamanho; com ele ligado, as alças mostram um "=".
- **Ícones mais fáceis de distinguir:** "Editar células" agora tem uma célula marcada no meio; "Ajustes da tabela" tem uma engrenagem; "Trazer para frente" virou camadas com uma seta para cima (antes parecia o "Copiar").

## Novidades da v1.4.1

- **Tabelas travadas para o dedo no zoom alto:** do zoom máximo até 50% abaixo dele (ex.: máximo 750% → a partir de 700%), o dedo não seleciona, não move nem abre as células de uma tabela — só rola, faz zoom e as demais funções. A caneta (laço) continua selecionando normalmente, e em zoom menor tudo funciona como antes.

## Novidades da v1.4.0

- **Telinha do atalho rápido reorganizada em abas.** Nada saiu.
  - Em cima ficam sempre o tipo de atalho, a prévia, o próximo número e o Fixar.
  - Embaixo, uma aba por vez, cada uma com uma explicação curta:
    - **Tamanho:** predefinições, tamanho, altura e espaço entre letras.
    - **Cor:** cor, espessura e cor do sinal.
    - **Sinal:** o que vem depois do número, a posição e o estilo do romano. Só aparece nos tipos com contagem.
    - **Colchete:** espessura, cor e forma do colchete do toque duplo.
- **Atalhos salvos por grupo/subgrupo de caneta.** Cada grupo guarda o seu conjunto completo: tipo escolhido, tamanhos, cores, espessuras, sinais, forma do colchete e predefinições.
  - Ao trocar de grupo, a telinha troca junto, e o nome do grupo aparece no topo dela.
  - Um grupo usado pela primeira vez começa com os ajustes que estavam em uso.
  - A contagem (I, II…, 1, 2…, a, b…) continua por nota.
- O colchete do toque duplo agora tem **curvatura padrão de 5%** (antes 18%).

## Novidades da v1.3.2

- Arrastar a página com o dedo logo depois de escrever funciona no primeiro toque. Antes, a proteção contra a palma também contava a caneta só pairando perto da tela, e o primeiro arrasto era ignorado. Agora só a caneta encostada conta, e a espera depois dela caiu de 0,5 s para 0,3 s. A palma continua sendo barrada pelo tamanho do toque.

## Novidades da v1.3.1

- Traço Nativo (APK novo): corrigido o "Erro no backup: Drive 401" que aparecia de vez em quando. O Android guardava a chave de acesso do Google mesmo depois de vencida e entregava a mesma de novo. Agora, quando o Drive recusa a chave, o app pede ao Android para esquecê-la e pega uma nova sozinho.

## Novidades da v1.3.0

- Configurações → Backup e dados → **Arrumar o Drive…**. O app analisa a pasta "Traço Notas" e mostra uma lista antes de mexer em qualquer coisa:
  - **Pastas repetidas** com o mesmo nome no mesmo lugar, como as duas "Direito", são juntadas na que o app usa.
  - **Cópias antigas** de PDFs e listas internas que já têm uma versão nova vão para a lixeira do Drive. Dá para recuperar por 30 dias.
  - **Nada que o app usa é apagado.** Notas diferentes com o mesmo nome (por exemplo, duas "Nota sem título") ficam separadas.
  - Só executa depois de você tocar em **Arrumar**.
- Use no Traço Nativo, com o backup automático do app antigo **desligado**. Se o antigo voltar a fazer backup, ele recria as pastas antigas.

## Novidades da v1.2.6

- O nível de zoom aparece ao lado do número da página, no topo da nota (ex.: "1 / 2  430%"). Tocar nele abre o menu de zoom (ajustar à largura, página inteira, níveis prontos).
- Configurações → Tela e zoom → "Zoom máximo" agora anda de 10 em 10%, então dá para escolher 750%. Antes ia de 100 em 100.

## Novidades da v1.2.5

- Traço Nativo (APK novo): ao levantar a caneta, a tinta do Android espera a página dizer onde o traço termina e acaba exatamente ali. O último pedacinho que o Android via e a página não via deixou de aparecer e sumir.

## Novidades da v1.2.4

- Traço Nativo (APK novo): a tinta do Android termina no mesmo ponto que o traço gravado. O relatório mostrou que o Android desenhava um último pedacinho (até ~5 px) que a página não recebe, e era isso que "voltava" ao levantar a caneta.

## Novidades da v1.2.3

- Traço Nativo: o relatório de problema visual (⋯ → "Relatar problema visual", ou toque com 4 dedos) agora inclui os últimos 5 traços. Eles vêm como a tinta do Android desenhou e como a página gravou, com a diferença medida entre os dois. Isso serve para achar a "mexidinha" ao levantar a caneta. Precisa do APK novo.

## Novidades da v1.2.2

- Com o "Melhorar escrita automático" desligado, a caneta não alisa mais o traço depois que você levanta. O traço gravado fica exatamente como você viu enquanto escrevia, e no Traço Nativo ele não "mexe" mais na troca. A estabilização durante a escrita continua igual. Com o "Melhorar escrita" ligado, o arredondamento depois de levantar continua, de propósito.

## Novidades da v1.2.1

- Traço Nativo: o fim do traço não "volta" mais um pouco quando você levanta a caneta. O traço gravado agora vai até o ponto exato onde a caneta saiu da tela, igual à tinta nativa (vale também fora do app nativo).

## Novidades da v1.2.0

- Atalho rápido → Colchete (toque duplo) → **Forma**: agora tem **+ Salvar**, para guardar com nome a forma atual do colchete (curvatura, início, comprimento, fim e ponta). Tocar na predefinição aplica.
- As predefinições de **Tamanhos** e de **Forma** podem ser **movidas e apagadas**. Toque no **✎**: cada uma ganha ‹ › para mudar de lugar e ✕ para apagar. Toque em **✓ Pronto** para terminar.
- P, M e G viraram predefinições comuns, então também dá para mover ou apagar. O "Padrão" continua fixo.
- A predefinição que está em uso fica destacada.

## Novidades da v1.1.0

- Traço Nativo: nova qualidade de zoom **Ultra**, em Configurações → Tela e zoom → Qualidade ao tirar o zoom.
  - Guarda bem mais pedaços da nota em alta resolução: no Pad 7, uns 160, contra 100 na Alta e 64 na Econômica.
  - A imagem de reserva de cada página fica mais nítida (1440 px em vez de 960). Afastar, aproximar e segurar o zoom borra bem menos.
  - Usa até uns 300 MB de memória de desenho. Se as barras voltarem a piscar, volte para Alta.
  - Só aparece no app nativo.

## Novidades da v1.0.4

- O histórico do relatório de estudo agora também vai para o backup do Drive (arquivo "estudo.json"). Ao restaurar, as sessões do Drive se juntam às que já estão no aparelho, sem repetir.
- Traço Nativo: ao levantar a caneta, a tinta nativa espera a página mostrar o traço antes de sair (antes o traço piscava).

## Novidades da v1.0.3

- "Restaurar do Drive" também procura as notas, os anexos e a lista de pastas pelo nome dos arquivos, não só pelas marcas internas, que o app nativo pode não enxergar. Se houver mais de uma lista de pastas, usa a mais completa.
- No fim, a mensagem diz quantas notas e anexos foram encontrados no Drive, para ficar claro o que aconteceu.
- Uma nota com problema não interrompe mais a restauração das outras.
- O app recém-instalado e vazio não manda mais uma lista de pastas vazia para o Drive.

## Novidades da v1.0.2

- Traço Nativo: corrigido o "Conectando…" que não terminava. A resposta do login do Android não chegava à página. O mesmo defeito afetava os botões da notificação do cronômetro e os PDFs recebidos pelo "Abrir com".

## Novidades da v1.0.1

- Traço Nativo: em Configurações → Backup e dados, o "Conectar" agora mostra o resultado na hora ("✅ Conectado" ou a mensagem de erro do Google) e já liga o backup. Antes a tela continuava dizendo "desligado" mesmo depois de escolher a conta.

## Novidades da v1.0.0 — começa o Traço Nativo

- **App nativo para Android ("Traço Nativo")**, instalado ao lado do app atual enquanto está em teste. A biblioteca, as configurações, o cronômetro e o resto continuam vindo do site (o "Verificar atualização" segue valendo). O Android cuida das partes em que o navegador limita:
  - **Tinta nativa:** o traço que você está escrevendo é desenhado direto na tela pelo Android, com o mínimo de atraso. Quando você levanta a caneta, ele passa para a nota como sempre. Dá para desligar em Configurações → Caneta e escrita → "Tinta nativa do Android".
  - **Drive pela conta do tablet:** o login usa a conta Google do Android, porque o login do site é bloqueado pelo Google dentro de apps. Não precisa de Client ID.
  - **Abrir com / Compartilhar PDF:** o Traço Nativo aparece na lista ao tocar num PDF ou compartilhar um.
  - **Cronômetro:** as notificações são do Android, e o alarme toca na hora mesmo com o app fechado.
  - **Compartilhar e salvar arquivos:** usam o compartilhamento do Android; salvar vai para Downloads/Traço.
- **Como baixar:** https://github.com/vinift/Traco/releases/latest/download/traco-nativo.apk (link fixo, sempre a versão mais nova). Para atualizar a parte nativa: Configurações → Avançado → Sobre → "Baixar a versão mais nova do app nativo".
- **Para passar as notas para o app novo:** no app atual, faça o backup no Drive. No Traço Nativo, conecte o Drive e use "Restaurar do Drive".
- No navegador e no app atual, nada muda.

## Novidades da v0.58.3

- **Menos memória de desenho (barras piscando em notas grandes):** o relatório que você mandou mostrou 267 MB de memória de desenho.
  - **Qualidade "Alta" com limite:** a Alta continua, mas agora guarda só os pedaços de página que cabem num limite de memória. No Pad 7 são cerca de 105 em vez de 200.
  - **Telas liberadas quando paradas:** as duas telas de tela cheia, que ocupam cerca de 52 MB, agora só ocupam memória enquanto estão em uso. A do traço volta assim que a caneta chega perto da tela, e a de cima volta quando há seleção, guias, busca, recorte ou texto em edição.
  - Resultado: parado, de ~89 MB para ~40 MB numa nota comum. Na sua nota grande com a Alta, de ~267 MB para ~120 MB.
- **Corrigido:** um erro do backup ("reading 'drive'") que acontecia ao voltar para o app antes de ele terminar de carregar.

## Novidades da v0.58.2

- **Limpeza e otimização:** saiu código antigo que não era mais usado (versões anteriores do ✨, do reconhecimento de colchete, do zoom por toque duplo e de menus antigos). Nada do que você usa mudou. O app ficou um pouco mais leve e o zoom gasta um pouco menos de processamento.
- Revisão geral: todas as telas e ferramentas foram percorridas num teste automático, sem erros. Abrir e fechar notas várias vezes não acumula memória.

## Novidades da v0.58.1

- **Laço "Tocar" corrigido:** agora é o laço fechado de sempre, mas basta ele **encostar** numa letra ou traço para selecionar. Entra tudo que tiver alguma parte dentro do laço ou que o contorno dele cruzar. Antes era preciso pegar a letra quase inteira. Em "Área" continua como antes. A faixa de pincel da v0.58.0 saiu.

## Novidades da v0.58.0

- **Mover para outra página:** ao arrastar algo selecionado (forma, escrita, texto, imagem), ele aparece por cima das páginas durante o arrasto. Se você soltar com o centro dele em outra página, ele passa para aquela página. O desfazer devolve para a página original.
- **Laço: Área ou Tocar:** na barra do laço há duas opções novas.
  - **Área** (como antes): seleciona o que ficar dentro do laço.
  - **Tocar:** seleciona tudo em que o traço do laço encostar, como um pincel. O laço vira uma faixa roxa enquanto você passa. No laço retangular, seleciona tudo que tiver alguma parte dentro do retângulo.

## Novidades da v0.57.0

- **Qualidade Ultra no PDF:** nova opção acima da Máxima, com 600 dpi sem perda. Para o tablet aguentar, a página é desenhada em faixas, sem emendas visíveis. O arquivo fica grande e demora mais para gerar.
- **Enviar o PDF exportado para o Drive:** na tela de exportar, marque "Enviar também para o Drive". O PDF, com a qualidade escolhida, vai para a pasta da nota no Drive no lugar do PDF do backup. Ele fica lá até a próxima vez que você editar a nota; aí o backup gera de novo com a qualidade das Configurações. Só vale para a nota inteira (não para páginas específicas), e a opção só aparece com o Drive conectado.
- As qualidades Alta e Máxima também passaram a ser desenhadas em faixas, o que usa menos memória.

## Novidades da v0.56.1

- **"Todas as páginas" rápido em notas grandes e PDFs:** a tela de páginas não gera mais a miniatura de todas as páginas de uma vez. Ela abre já na página em que você está e só desenha as miniaturas que aparecem na tela, uma de cada vez, conforme você rola. Ao marcar ou selecionar uma página, a tela não volta mais para o topo.

## Novidades da v0.56.0

- **Ajustes do colchete na telinha do atalho:** nova seção "Colchete (toque duplo)", que vale para o colchete que sai com toque duplo em um atalho ou hífen.
  - **Espessura:** "caneta" (como era) ou "do atalho". Fica salva para cada tipo de atalho.
  - **Cor:** "caneta" (como era) ou "do atalho". Também fica salva para cada tipo.
  - **Forma:** Curvatura, Início (quanto abaixo da linha começa), Comprimento (quantas linhas desce), Fim (quanto abaixo do centro termina) e Ponta (tamanho do traço do final). O botão **Padrão** volta ao colchete de sempre.
  - A prévia da telinha mostra o colchete enquanto a seção está aberta. A curvatura vai no máximo até o tamanho da ponta: para curvas maiores, aumente também a Ponta.
- O ajuste "Colchete" que ficava nos Ajustes do hífen foi para essa seção (agora é o "Fim").

## Novidades da v0.55.0

- **Espessura própria para cada atalho rápido:** na telinha do atalho, abaixo da "Cor", há agora a linha "Espessura". "caneta" usa a espessura que estiver na caneta; as outras opções são as espessuras do seu grupo. Fica salva para cada tipo: por exemplo, número romano mais grosso e hífen com a espessura da caneta.

## Novidades da v0.54.0

- **Relatar problema visual:** quando notar algo estranho (barra sumindo, piscando, travada), toque com **4 dedos** na nota ou use ⋯ → "Relatar problema visual". O app guarda os últimos 30 segundos do que aconteceu (gestos de zoom e rolagem, quadros lentos, quais barras estavam visíveis, memória de desenho) e o estado da tela. Você escreve uma frase sobre o que viu e salva.
- Os relatórios ficam em Configurações → Avançado → Diagnóstico (até 20), com **Compartilhar** (arquivo .json) e **Copiar** (para colar na conversa).

## Novidades da v0.53.2

- **Trava de eixo ao mover:** se você começa a arrastar uma forma, texto ou imagem quase reto para o lado, a altura fica exatamente igual, mesmo com o dedo tremendo. Para soltar, puxe uns 20 px para cima ou para baixo. Começando na vertical, vale o mesmo para o lado. Arrastando na diagonal, o movimento é livre como antes. Com a caneta continua sempre livre.

## Novidades da v0.53.1

- **Mover sem pular para outra altura:** arrastando uma forma, texto ou imagem para o lado, ela mantém a altura. Só gruda na pauta, na grade ou em outro objeto na vertical depois que você arrasta de verdade para cima ou para baixo (e o mesmo vale ao contrário).
- **Alinhamento mais suave:** o "grudar" agora só puxa quando o item já está bem perto da linha (5 px na tela, antes 9).

## Novidades da v0.53.0

- **Cor própria para cada atalho rápido:** na telinha do atalho, a "Cor" (e a "Cor do sinal" dos números) agora fica salva para cada tipo. Por exemplo: hífen na cor da caneta, número romano em vermelho, números em azul. A cor que você tinha escolhido antes continua valendo para os tipos em que você ainda não mexeu.

## Novidades da v0.52.1

- **Trocar de cor sem piscar:** tocar numa cor da barra agora só move a marcação. Antes as barras inteiras eram refeitas a cada toque, e a tela piscava no tablet.

## Novidades da v0.52.0

- **Barras deslizantes novas em todo o app:** as barras agora são caixas maiores, com os cantos arredondados, que enchem de roxo até o valor, com marquinhas dividindo em 5 partes. Nas Configurações o valor fica escrito dentro da barra. Tocar em qualquer ponto ou arrastar muda o valor.

## Novidades da v0.51.0

- **Configurações em abas que expandem:** as opções agora estão em 7 grupos: Caneta e escrita · Formas e alinhamento · Botões da caneta · Tela e zoom · Leitura da escrita (OCR) · Backup e dados · Avançado. Fechada, cada aba mostra um resumo do que está ligado (ex.: "Palma 40 px · pressão 60%"). Tocar abre só aquela aba. A lista da esquerda abre a aba direto, e a busca abre sozinha as abas que têm o que você procurou.
- **Menos repetição:** saíram das Configurações o que já existe na nota. Os tamanhos dos atalhos rápidos (hífen, romano, bolinha, colchete) ficam na telinha do atalho → Ajustes. "Escrever com o dedo" fica no botão de mão da barra. O campo de nome saiu, porque o nome não aparece mais. Textos de ajuda antigos foram corrigidos.

## Novidades da v0.50.1

- **Meta de sábado e de domingo separadas:** no relatório (Visão geral), embaixo do gráfico, agora há "Meta seg–sex", "Sábado" e "Domingo". Vazio = igual à de segunda a sexta; 0 = descanso (não quebra a sequência). Quem já tinha a meta de fim de semana continua com ela nos dois dias.
- **Sem piscar a tela inicial:** ao abrir o relatório, as Configurações ou o caderno de caligrafia, e ao trocar de aba/período neles, a tela inicial ficava aparecendo por um instante. Agora ela fica escondida enquanto essas páginas estão abertas.

## Novidades da v0.50.0

- **Meta diferente no fim de semana:** no relatório (Visão geral, embaixo do gráfico) agora há **"Meta seg–sex"** e **"Sáb e dom"**. Deixe "Sáb e dom" vazio para usar a mesma meta, ou ponha **0** para o fim de semana ser descanso.
  - A sequência, os "dias na meta", o calendário, o painel do cronômetro e o cartão da tela inicial usam a meta de cada dia.
  - No gráfico, a linha tracejada é a meta de seg–sex; sábado e domingo ganham um tracinho com a meta deles.
- **Dia de pausa (feriado, viagem…):** marque um dia como pausa e ele **não quebra a sequência** (se estudar nele, conta).
  - Para hoje: no painel do cronômetro, "⏸ Marcar hoje como dia de pausa".
  - Para qualquer dia (inclusive futuro): no relatório → Dia (ou toque no dia no Calendário) → "⏸ Marcar como dia de pausa". No calendário o dia aparece riscado com ⏸.

## Novidades da v0.49.0

- **Selecionar palavras com o dedo (com a caneta ativa):** segure o dedo parado **0,4 s** em cima de uma palavra escrita. Ela é selecionada e o tablet vibra de leve. Sem soltar, **arraste por cima** de outras palavras: cada palavra que a faixa tocar entra na seleção, inclusive em outras linhas.
  - Ao soltar, aparece a **barra da seleção normal** (cor, espessura, copiar, ✨, excluir…).
  - A **caneta continua ativa**: encostar a caneta na seleção move as palavras; encostar fora desfaz a seleção e você volta a escrever.
  - Só pega **tinta da caneta** (formas, marca-texto, imagens e texto digitado ficam de fora).
  - Mexer o dedo antes de 0,4 s continua **rolando a página** como sempre; segurar num lugar sem escrita não faz nada.

## Novidades da v0.48.1

- O ícone de "sincronizando" do Google Drive agora gira continuamente. Antes ele voltava ao começo a cada atualização da porcentagem e parecia ir e voltar.

## Novidades da v0.48.0

- **Ir para página rápido:** toque no contador de páginas do topo (ex.: "1 / 25") e aparece um teclado numérico grande.
  - Digite o número: se ele não pode mais crescer (ex.: "7" numa nota de 25 páginas), vai **sozinho**; senão toque em **Ir**.
  - Botões de **primeira**, **anterior**, **próxima** e **última**, e as **páginas marcadas** para tocar direto.
  - "Todas as páginas…" abre a tela de páginas de antes.
  - Também em ⋯ → "Vá para página" e como ação de um botão da caneta ("Ir para página"). Num teclado físico, os números e o Enter também funcionam.

## Novidades da v0.47.6

- **Ajustes da telinha mais precisos:** no lugar das barras deslizantes, cada ajuste tem botões **− / +** que mudam de 1 em 1 (segurando, repetem), o **número pode ser digitado** e embaixo aparece o que ele significa (ex.: "10% p/ baixo").
- **Tamanhos prontos:** linha "Tamanhos" com **P**, **M** e **G** (pequeno, médio e grande, para o tamanho principal do atalho) e **Padrão** (volta todos os ajustes daquele atalho ao original).
- **Suas predefinições:** "+ Salvar" guarda os ajustes atuais com um nome (ex.: "Caderno"). Tocar no nome aplica; o ✕ apaga. Até 8 por tipo de atalho.

## Novidades da v0.47.5

- O colchete do toque duplo em números romanos (e em números, letras e os outros atalhos) agora sai **igual ao do hífen**: a reta desce do meio do quadrado do atalho e a ponta termina onde terminaria a de um hífen. Antes ela ia até o fim do número e, nos números longos, parava muito à direita.

## Novidades da v0.47.4

- **Ponto dos números menor:** o "Tamanho do sinal" (Ajustes de Número, Letra e Romano) agora vai até 10%. O ponto diminui de verdade: antes ele parava num tamanho mínimo ligado à espessura da caneta. Em 100% fica igual a antes.
- **Posição do número:** nova linha "Posição" na telinha, com **Centralizado** (no meio do quadrado, como antes) ou **À esquerda** (sempre começando na borda esquerda do quadrado). Vale para número, letra e romano e fica salva.

## Novidades da v0.47.3

- Os colchetes criados pelo toque duplo da caneta (embaixo de um atalho, de um hífen ou continuando outro colchete) agora saem com a **cor da caneta selecionada**, e não com a cor do que foi tocado.

## Novidades da v0.47.2

- **Toque duplo em qualquer atalho rápido cria o colchete embaixo dele**, como já acontecia com o hífen: número, letra, romano, tópico, seta e caixa. O colchete sai no meio do atalho, com a ponta até o fim dele (por exemplo, até o ponto do "1."), com a espessura da caneta selecionada e sem trocar de ferramenta. Vale para os atalhos colocados a partir desta versão.

## Novidades da v0.47.1

- O botão da caneta que fazia **só o tópico** agora faz o **hífen direto**, como era antes: aperte e toque no quadrado, sem telinha. Quem já tinha um botão com o tópico passa a ter o hífen direto sozinho. O tópico continua na telinha do atalho rápido e no toque duplo.
- **Cor só do sinal:** em Ajustes de Número, Letra e Romano, "Cor do sinal" deixa o ponto, o hífen ou o parêntese de outra cor ("igual" = mesma cor do número).

## Novidades da v0.47.0

- **Mais atalhos na telinha:**
  - **1. Número** (1, 2, 3… até 999) e **a) Letra** (a até z), desenhados em traços limpos. Têm o mesmo jeito do romano: contagem por nota com − / + / Recomeçar, sinal depois (nada, ".", "-", ")") e centralizados no quadrado, crescendo para a direita quando não cabem.
  - **→ Seta** e **☐ Caixa** (caixinha de marcar), centralizadas no quadrado, com comprimento/tamanho e altura em "Ajustes".
- **Cor só do atalho:** linha "Cor" na telinha. "caneta" usa a cor da caneta; as bolinhas são as cores do grupo atual. Fica salva.
- **📌 Fixar:** toque em "Fixar" para colocar vários seguidos (por exemplo 1., 2., 3. tocando em três quadrados) sem a telinha fechar. Cada toque da caneta na folha coloca um até você tocar em ✕. Sem o "Fixar", ela fecha depois de colocar, como antes. O "Fixar" não fica salvo: toda vez que abrir a telinha, precisa tocar nele de novo.

## Novidades da v0.46.0

- **Telinha do atalho rápido melhorada:**
  - **Prévia ao vivo:** um pedacinho de grade mostra exatamente o que vai sair (hífen, bolinha ou número), com a cor e a espessura da caneta atual.
  - **Ajustes** (toque para abrir/fechar; fica lembrado): os mesmos das Configurações, mas só os do atalho escolhido.
    - Hífen: comprimento, altura e o colchete do hífen.
    - Tópico: tamanho e altura.
    - Romano: tamanho do número, altura, espaço entre letras e **tamanho do sinal** (ponto, hífen ou parêntese depois do número).
  - **Estilo do número romano:** **Serifado** (serifa em cada letra), **Serifa única** (uma barra em cima e outra embaixo do número inteiro, estilo Ⅲ) ou **Sem serifa**. Fica salvo.

## Novidades da v0.45.0

- **Atalho rápido com telinha:** o botão da caneta que fazia o hífen agora abre uma telinha no canto inferior direito. Escolha **Hífen**, **Tópico** ou **Romano** e toque no quadrado com a caneta. A escolha fica salva para as próximas vezes. Apertar o botão de novo (ou o ✕) fecha a telinha.
- **Números romanos:** desenhados com traços retos e serifas, na cor e espessura da caneta.
  - **Posição:** centralizados no quadrado; se o número for mais largo que o quadrado, começa na borda esquerda dele e cresce para a direita. Assim ficam alinhados um embaixo do outro.
  - **Contagem:** por nota (I, II, III…). Na telinha dá para ver o próximo, mudar com − / + ou tocar em **Recomeçar**. Vai até LXXXIX (89).
  - **Sinal depois:** nada, "I.", "I -" ou "I)", escolhido na telinha e salvo como padrão.
  - **Desfazer** tira o número inteiro de uma vez.
  - **Ajustes:** em Configurações → Botões da caneta → "Número romano rápido": altura (% do quadrado, padrão 50%) e deslocamento.

## Novidades da v0.44.0

- **Tópico rápido:** uma bolinha vazia no centro do quadrado tocado, do mesmo jeito do hífen rápido. Usa a cor, a espessura e o tipo de linha da caneta selecionada.
  - **Pelo botão da caneta:** em Configurações → Botões da caneta, escolha "Tópico (bolinha vazia) no quadrado". Aperte o botão e toque no quadrado com a ponta.
  - **Pelo toque duplo da caneta:** escolha a opção "Tópico (bolinha) no quadrado tocado".
  - **Ajustes:** em Configurações → Botões da caneta → "Tópico rápido (bolinha)": tamanho (% do quadrado, padrão 30%) e deslocamento para baixo do centro (padrão igual ao do hífen).

## Novidades da v0.43.1

- **Verificar atualização** saiu de baixo da barra lateral e agora fica no topo da tela inicial, ao lado do botão da barra lateral, como o Drive e a busca (com a versão atual). Também está no menu **⋯ da nota**: atualiza e volta na mesma nota e página.
- A atualização agora recarrega **uma vez só** (antes a tela piscava duas vezes).
- **Relatório:** não pisca mais ao abrir. Só o tempo de **matérias** entra nos gráficos e números. O tempo fora das notas ou em notas sem matéria continua na aba Sessões, apagado e marcado "não conta"; mude a matéria da sessão para ele contar. O painel do cronômetro avisa quando o tempo está indo para "Sem matéria".
- **Painel do cronômetro:** agora em duas colunas (controles à esquerda, números à direita) e sempre cabe na altura da tela. Em telas estreitas, rola por dentro.

## Novidades da v0.43.0 — relatório e cronômetro de estudo refeitos

**Relatório de estudo** (agora em tela inteira):
- **Período no topo:** Dia, Semana, Mês ou Ano, com ‹ › para voltar e avançar e o botão "Hoje". O botão **Recarregar** continua lá.
- **Abas:**
  - **Visão geral:** total (comparado com o período anterior), média por dia, dias na meta, sequência atual e a melhor, número de sessões e o tempo que não contou. O gráfico mostra cada barra dividida pelas cores das matérias. Tocar numa barra mostra as matérias daquele dia, hora ou mês, com o botão "Abrir o dia →". A meta diária é ajustada aqui.
  - **Calendário:** cada dia é um quadrado com o tempo estudado, mais forte quanto mais perto da meta (✓ = meta batida). No Ano aparecem os 12 meses. Tocar num dia abre esse dia.
  - **Matérias:** gráfico de rosca e a lista de matérias. Tocar numa matéria mostra as notas estudadas nela, o número de sessões e a média por sessão.
  - **Horários:** quanto você estuda de madrugada, de manhã, à tarde e à noite, o gráfico por hora com o horário de pico e a grade dia da semana × hora.
  - **Sessões:** cada sessão com início, fim, matéria e nota. Toque para mudar a matéria ou o horário, ou para excluir. "+ Adicionar sessão" serve para um estudo que não foi registrado (substitui o "Ajustar tempo").
  - **Notas:** as notas mais estudadas no período; toque para abrir.
- O histórico antigo foi convertido sozinho e continua nos totais e no calendário. Ele não tem horário, então fica fora da aba Horários.

**Cronômetro:**
- Painel novo com um anel grande. No temporizador e no Pomodoro o anel mostra o progresso; no cronômetro, mostra a meta do dia. No Pomodoro, bolinhas mostram os focos feitos.
- **Escolher a matéria:** toque na matéria embaixo do anel. Por padrão o tempo vai para a matéria da nota aberta; escolhendo uma, o tempo vai para ela mesmo lendo um PDF de outra pasta ou estando na biblioteca. Volta a "pela nota" ao tocar em Zerar/Parar.
- Barra "Hoje: X de Y", aviso do tempo que não contou com o app fora da tela, gráfico dos 7 dias com a linha da meta e o botão "Abrir relatório".

## Novidades da v0.42.3

- Corrigido: no gráfico "Tempo por dia" do relatório, a linha tracejada da meta ficava alta demais, e os dias que bateram a meta pareciam abaixo dela. Agora a barra de um dia com exatamente a meta encosta na linha.

## Novidades da v0.42.2

- **Recarregar o relatório:** botão **Recarregar** no topo do relatório de estudo. Ele grava o tempo que está correndo agora, relê o histórico salvo e redesenha os números e gráficos.

## Novidades da v0.42.1

- **Ajustar tempo no relatório:** botão **Ajustar tempo** (ao lado da meta diária) para adicionar ou tirar minutos de uma matéria num dia, quando perceber que o registro ficou errado. Os ajustes ficam listados na mesma janela e cada um pode ser desfeito. Tirar nunca deixa a matéria abaixo de zero naquele dia.
- Corrigido: aparecia a palavra "null" solta no relatório.

## Novidades da v0.42.0

- **Alarme bem mais chamativo:** quando o temporizador ou uma fase do Pomodoro termina com o app na tela, um aviso grande cobre a tela piscando, com som mais alto (bipes em dois tons) e vibração repetindo a cada 2 segundos até você tocar em **Parar** (para sozinho depois de 1 minuto, mas o aviso fica). No temporizador há **+5 min**; no fim da pausa do Pomodoro, **Iniciar foco**.
- **Tela sempre acesa com o cronômetro rodando:** o tablet não apaga mais a tela sozinho enquanto o tempo conta. Era o motivo mais provável de o relatório mostrar menos tempo que o cronômetro: com a tela apagada o tempo não conta.
- **Relatório mostra o tempo que não contou:** se o app ficou fora da tela (tela apagada ou outro app) com o cronômetro rodando, o relatório avisa quanto foi no período e no dia tocado.

## Novidades da v0.41.6

- **Colchete do hífen termina um pouco abaixo do centro do quadrado,** igual ao hífen (padrão 10% para baixo). Dá para ajustar em Configurações → Botões da caneta → "Hífen rápido" → "Colchete do hífen".

## Novidades da v0.41.5

- **Colchete do hífen com a espessura selecionada:** o colchete criado pelo toque duplo num hífen agora usa a espessura que está selecionada na caneta. A cor continua a do hífen.

## Novidades da v0.41.4

- **Toque duplo num hífen cria um colchete embaixo dele:**
  - A reta sai do meio do hífen, começa logo abaixo da linha dele e desce até o centro do quadrado duas linhas abaixo.
  - A ponta curva vai até onde o hífen termina, com a mesma cor e espessura do hífen.
  - Dá para tocar duas vezes no colchete novo para continuar descendo, e a ferramenta não muda.

## Novidades da v0.41.3

- **Colchete reconhecido com mais facilidade e mais rápido:**
  - Colchetes com curva grande ou com a reta um pouco torta agora viram colchete, em vez de linha curva.
  - Basta segurar a caneta parada 0,25 s no fim (antes 0,3 s, e quando falhava só saía uma curva depois de 0,6 s).
  - Parênteses e "C" continuam virando curva.

## Novidades da v0.41.2

- **Tamanho do hífen rápido nas Configurações:** em Configurações → Botões da caneta → "Hífen rápido" dá para ajustar o **comprimento** (em % do quadrado, padrão 25%) e o **deslocamento** em relação ao centro do quadrado (padrão 10% para baixo; também dá para subir).

## Novidades da v0.41.1

- **Hífen rápido menor:** agora com cerca de um quarto da largura do quadrado (antes quase metade).

## Novidades da v0.41.0

- **Hífen rápido no quadrado:** o hífen sai no centro do quadrado da grade, um pouquinho abaixo do meio, com a cor, a espessura e o tipo da caneta selecionada. Duas formas de usar (escolha nas Configurações → Botões da caneta):
  - **Botão da caneta:** em "Hífen no quadrado", toque em "Definir" e aperte o botão que quer usar. Depois, é só apertar o botão e tocar com a ponta no quadrado. Apertar o botão de novo antes de tocar cancela.
  - **Toque duplo com a ponta:** escolha "Hífen no quadrado tocado" em "Toque duplo com a ponta". Os dois toques não deixam marca.
  - Na pauta (só linhas), o hífen fica no meio da faixa entre as linhas, onde você tocou. Na folha lisa, fica onde você tocou.

## Novidades da v0.40.1

- **Tocar no tempo na tela cheia:** com a nota em tela cheia, tocar no tempo do cronômetro (ou no relógio) no topo abre o painel de sempre (pausar, zerar, trocar de modo…). Antes, na tela cheia, o topo não respondia a toques.
- **Saiu o cronômetro em tela cheia da v0.40.0** (não era o que você queria).

## Novidades da v0.40.0

- **Cronômetro em tela cheia:** no painel do cronômetro, toque em "Tela cheia".
  - O tempo aparece bem grande, com a fase (Cronômetro, Foco, Pausa…), a barra de progresso no temporizador e no Pomodoro, o nome da nota e os botões Pausar/Continuar, Zerar e Pular.
  - A cor muda: roxo rodando, verde na pausa do Pomodoro, laranja pausado.
  - Enquanto está aberta, a tela não apaga sozinha. Fecha pelo × ou pelo voltar do Android.
- **Continuar colchete com toque duplo da caneta:** dê um toque duplo com a caneta em cima de um colchete.
  - Sai um colchete novo que continua a mesma reta e termina duas linhas da pauta/grade abaixo do fim do anterior (pula uma linha), com a mesma ponta, curva, cor e espessura.
  - Pode repetir no colchete novo para continuar descendo.
  - Nesse caso a ferramenta não muda (o toque duplo em outro lugar continua trocando laço/caneta).

## Novidades da v0.39.2

- **Melhorar escrita (✨) sem letras subindo e descendo:**
  - A parte de baixo de cada letra agora encosta na linha da pauta (ou da grade) em que a frase está.
  - Letras com perna (g, p, q, j) continuam com a perna abaixo da linha.
  - Sinais pequenos no meio da altura, como o hífen, ficam onde estão.
  - Em página lisa, as letras se alinham pela base da própria frase.
- **Relatório de estudo:** tocar numa barra mostra as matérias estudadas naquele dia (ou naquela semana, em "12 semanas") e o tempo de cada uma, incluindo "Fora das notas" (tempo com o cronômetro rodando na biblioteca).

## Novidades da v0.39.1

- **Mover só um pouquinho funciona:** arrastar uma seleção por 1 ou 2 pixels (com a caneta ou o dedo) agora fica gravado. Antes, qualquer movimento menor que ~3,5 px era tratado como toque e a forma voltava ao lugar. Só conta como toque o que quase não mexe, ou um toque rápido.

## Novidades da v0.39.0

- **Tabela com dois modos, como a caixa de texto:**
  - **Selecionada com o laço:** a tabela se comporta como qualquer item. Arrastar por dentro move, as alças redimensionam e o que estiver escrito dentro vai junto.
  - **Editar células:** toque na tabela (com o dedo, ou duas vezes com a caneta) ou use o novo botão de grade na barra da seleção. A moldura fica verde-azulada e aparecem as faixas de linhas e colunas e a alça de mover no canto. Dá para tocar nas células para colorir, inserir ou excluir linhas e colunas, mesclar etc.
  - O mesmo botão (verde-azulado) volta a mover e redimensionar.

## Novidades da v0.38.2

- **Cor em degradê:** tocar na cor normal que é igual à primeira cor do degradê agora troca para a cor normal de verdade. Antes o app voltava direto para o degradê.

## Novidades da v0.38.1

- Barra lateral mais enxuta: saíram "Recentes" (as Notas recentes da barra já cobrem) e "Estudo" (o relatório abre pelo cartão "Estudo de hoje" da tela inicial e pelo painel do cronômetro).

## Novidades da v0.38.0

- **Cores em degradê:** na barra de cores da caneta há um botão novo (bolinha colorida com +). Ele cria uma "cor" que vai alternando entre as cores que você escolher (2 a 8) e fica na lista como uma cor comum.
  - **Dentro do traço:** a cor muda aos poucos enquanto você escreve e continua no traço seguinte (letras seguidas vão mudando). "Tamanho de cada troca" define a rapidez.
  - **Uma cor por traço/letra:** cada traço sai de uma cor só, andando aos poucos para a próxima. "Traços para trocar de cor" define o ritmo.
  - Toque no degradê já selecionado para configurar (cores, modo, velocidade, excluir). Escolher outra cor volta ao normal.

## Novidades da v0.37.1

- **Estabilização da caneta até 20:** o 10 (o que você usava) agora é o padrão em todas as canetas, e de 11 a 20 vem uma estabilização forte ("· forte" no controle): a ponta "puxa" o traço como numa cordinha e tremidos somem — círculos ficam redondos e retas, retas. Quanto maior, mais suave (e um pouco mais "atrasado" atrás da caneta). Ajuste em Caneta → Estabilização.

## Novidades da v0.37.0

- **Tela inicial com cara própria:** saiu o "Olá, Vinicius". No lugar:
  - **A data de hoje** em destaque e uma **frase curta de estudo** que muda todo dia.
  - **Continuar de onde parei:** cartão com a última nota aberta, a miniatura da página onde você parou ("página 3 de 12"), a matéria e o botão Continuar.
  - **Estudo de hoje:** anel com o tempo de hoje em relação à meta, a sequência 🔥 de dias seguidos na meta e as 3 matérias mais estudadas na semana. Toque para abrir o relatório.
- Os cartões aparecem só no Início (somem dentro de pastas e na busca).

## Novidades da v0.36.3

- **Tamanho da letra no caderno de caligrafia** (coluna da esquerda, 20–100%): diminui as linhas-guia no meio da folha para você escrever do tamanho com que está acostumado. A letra é gravada do mesmo jeito (relativa às linhas), então o ✨ funciona igual. O tamanho fica lembrado.

## Novidades da v0.36.2

- **Caderno de caligrafia como uma nota:** uma folha grande no meio da tela para escrever a letra (com a letra de referência bem clarinha ao fundo enquanto a versão está vazia). As 3 versões ficam em miniatura na coluna da esquerda — toque para escolher qual escrever —, longe da mão de quem é destro.
- A letra fica num botão no topo (toque para abrir a grade com Minúsculas/Maiúsculas/Números/Acentos), com ← e → para andar entre as letras.
- **Caneta ou Dedo** no topo (padrão: Caneta). No modo Caneta só a caneta escreve; no modo Dedo, a palma (toque grande) não escreve e a caneta tem prioridade.
- **Rejeição de palma na página toda:** com a caneta encostada (e meio segundo depois) nenhum toque passa — a palma não aperta botões nem risca.
- "Desfazer" (último traço) e "Limpar" ao lado das versões.

## Novidades da v0.36.1

- **Caderno de caligrafia em página inteira:** abre como as Configurações e só fecha pelo botão voltar (← no topo ou o voltar do Android). A palma encostando fora das telas não fecha mais o caderno.
- **À prova de palma:** depois que a caneta escreve, o dedo e a palma não riscam as telas das letras; e se a palma encostar primeiro, a caneta tem prioridade (o risco da palma some e a caneta escreve). Dá para fazer pingos e pontos normalmente.
- **Pontos aparecem como bolinhas** e as telas das letras ficaram maiores. Botão ← para voltar à letra anterior e contador de versões salvas no topo.

## Novidades da v0.36.0

- **Caderno de caligrafia** (Configurações → Escrita e caneta → "✍ Caderno de caligrafia…"): escreva cada letra (minúsculas, maiúsculas, números e acentos) do seu jeito mais bonito, em cima da linha de base — até 3 versões por letra. O app guarda e usa no "Melhorar escrita".
- **"Melhorar escrita" (✨ no laço) refeito:**
  - endireita a linha e **corrige a inclinação** (letras em pé);
  - reconhece cada letra comparando com o seu caderno e **aproxima** a sua letra do modelo (padrão 60%, ajustável no caderno); se não tiver certeza de qual letra é, não mexe (evita trocar letra errada);
  - deixa o **espaço entre letras** e a altura das palavras mais iguais, de forma suave (antes aumentava demais as palavras);
  - alisamento leve. Desfazer volta tudo de uma vez.
  - Letras emendadas (cursiva ligada) não dá para separar: elas só recebem o "arrumar".
- **Busca nas Configurações:** campo "Buscar uma opção…" no topo da lista — mostra só as opções com o texto procurado (sem diferenciar acento/maiúscula).

## Novidades da v0.35.0

- **Tempo de estudo por matéria:** pastas podem virar **matérias** — o tempo de estudo das notas dentro delas (e das subpastas) soma para a matéria.
  - menu ⋯ de uma pasta → **"Marcar como matéria"** (ou "Deixar de ser matéria");
  - menu ⋯ de PF/Direito → **"Transformar as subpastas em matérias"** (todas de uma vez);
  - **"Nova matéria"** no botão + da tela inicial e "Nova matéria dentro" no menu da pasta;
  - as matérias ganham o selo "matéria" e, na barra lateral, um anel na bolinha de cor.
- O painel do cronômetro mostra **"Matérias nos últimos 7 dias"** e o relatório de estudo mostra o tempo **por matéria** (com "Sem matéria" para notas fora delas); as notas mais estudadas continuam embaixo no relatório.
- O histórico antigo também passa a aparecer por matéria (ele é guardado por nota e agrupado na hora).

## Novidades da v0.34.6

- **Colchete mais rápido no "segurar para desenhar":** o colchete agora vira forma com a caneta parada por ~0,3 s (antes 0,6 s). As outras formas (linha, retângulo, círculo…) continuam com o tempo de antes, para não virarem forma sem querer.

## Novidades da v0.34.5

- **Zoom com dois dedos em cima de caixas de texto:** encostar dois dedos numa caixa de texto selecionada (ou aberta para escrever) agora faz zoom/rolagem em vez de mexer na caixa. Um dedo só continua movendo a caixa selecionada.
- **Rabiscar para apagar não apaga caixas de texto** (só traços e formas). Rabiscar por cima de um texto vira tinta normal.

## Novidades da v0.34.4

- **Tela cheia / escrevendo:** a barra do meio perdeu o fundo cinza — ficam só as informações (nome, horário, bateria) com uma sombrinha leve para dar para ler sobre a folha, e o fundo roxo do tempo de estudo.

## Novidades da v0.34.3

- **Tela cheia e escrevendo com a caneta:** a barra do meio agora fica inteira — nome da nota, horário, bateria e tempo de estudo (antes só o tempo de estudo ficava). Os botões dos cantos continuam escondidos e a barra não atrapalha a escrita (toques passam por ela).

## Novidades da v0.34.2

- **Tipo de linha na seleção:** selecione linhas, formas ou traços da caneta, toque no botão de espessura da barra da seleção e escolha também o **tipo de linha** (sólida, pontilhada, traço longo, traço curto, ponto e traço, traços mistos). Vale para vários itens de uma vez e o desfazer volta tudo num passo. (Marca-texto não muda.)

## Novidades da v0.34.1

- **Colchetes que continuam um no outro:** começando um colchete perto do canto (ou da reta) de outro, ele gruda: mesma reta vertical e a reta nova sai de onde a curva do anterior começa — fica uma linha só com os ganchos saindo dela, como no caderno. Vale até ~34 px de distância (antes 14).
- **Mesmo formato do colchete conectado:** o novo copia a curva e o comprimento da ponta daquele em que se conectou (segurando a caneta, a ponta ainda dá para ajustar).

## Novidades da v0.34.0

- **Relatório de estudo** (tela inicial → "Estudo", ou no painel do cronômetro → "Ver relatório completo"):
  - períodos de **7 dias, 30 dias e 12 semanas**; total, média por dia, **dias na meta** e **sequência** de dias seguidos batendo a meta;
  - gráfico de barras por dia (ou por semana) com a **linha da meta**; tocar numa barra mostra o tempo;
  - **meta diária** ajustável (padrão 60 min);
  - tempo **por matéria** (pasta de cima da nota, com a cor da pasta) e as **notas mais estudadas** (tocar abre a nota).
- **Otimização (sem perder qualidade):**
  - a tela inicial desenha ~40% mais rápido com muitas pastas e notas (as contagens/datas das pastas são calculadas uma vez só);
  - ao fechar uma nota, o editor devolve ~50 MB de memória de desenho (antes ficava ocupada até abrir outra nota) — ajuda o tablet a não ficar sem memória gráfica.
- **Visual mais aconchegante:** controles deslizantes e caixas na cor do app (antes azul do navegador), escolhas em pílula, campos arredondados, título da nota com fundo de vidro fosco (legível no tema escuro), nome do grupo de cores inteiro ("Geral"), toques com resposta suave.

## Novidades da v0.33.1

- **Nomes de pastas e notas na tela inicial** não passam mais por cima dos três pontinhos: usam até 2 linhas e depois cortam com "…". (Era um efeito colateral do menu ⋯ novo da v0.30.)

## Novidades da v0.33.0

- **Notas recentes na tela inicial:** na barra da esquerda, embaixo das pastas, aparecem as 4 últimas notas abertas (com miniatura); tocar abre a nota.
- **Pastas que expandem:** na barra da esquerda, a seta ao lado de uma pasta mostra/esconde as subpastas (em vários níveis). O app lembra quais deixou abertas, e ao entrar numa subpasta as pastas de cima já ficam abertas.
- **Tela infinita → Voltar ao centro:** no menu ⋯ da nota, "Voltar ao centro" leva de volta ao ponto onde a tela começa (com uma animação curta, mantendo o zoom).

## Novidades da v0.32.2

- **Leitura da escrita com sugestões:** o reconhecedor agora devolve até 5 leituras de cada linha e o Traço escolhe a que tem palavras que existem — em **português**, em **inglês** (conceitos técnicos) ou que **já aparecem nas suas notas** (textos digitados, leituras anteriores e texto dos PDFs; assim termos como "titularidade" ou "jurisprudência" contam). A regra é branda: a 1ª leitura do Google só é trocada quando tem palavras claramente inexistentes; siglas (TCP/IP, CF), números e artigos (5º) não atrapalham.
- As outras leituras ficam guardadas e **também valem na busca** — se a escolhida errou uma palavra, a busca ainda acha pela alternativa.
- Listas de palavras: FrequencyWords (Hermit Dave, CC BY-SA 4.0), ver `vendor/palavras-LEIAME.txt`.

## Novidades da v0.32.1

- **Leitura da escrita (OCR) mais precisa:**
  - a escrita é ampliada antes de ir para o reconhecedor (antes ia muito pequena e arredondada, e o formato das letras se perdia);
  - os traços vão na ordem em que você escreveu (pingo do i, corte do t e acentos no lugar certo), não mais da esquerda para a direita;
  - cada linha vai com o fim da linha anterior como contexto, o que ajuda a acertar palavras.
  - As páginas já lidas são relidas aos poucos com o método novo (precisa de internet).

## Novidades da v0.32.0

- **Sumário automático ("Tópicos"):** no Sumário (menu ⋯ → Sumário) aparece a seção **Tópicos (automático)**, montada a partir da sua escrita e sempre atualizada:
  - **título** = linha com letras claramente maiores (≥ 1,4× a escrita comum) **ou** caneta claramente mais grossa que a espessura que você mais usa na nota;
  - a **cor** só ajuda: uma linha curta em outra cor e um pouco maior também conta, mas cor sozinha não (grifos e anotações coloridas ficam de fora);
  - **níveis** (título / subtítulo / sub-subtítulo): cada espessura de caneta é um estilo; o tamanho da letra só separa níveis quando a diferença é grande;
  - cuidados contra erro: desenhos, sinais soltos e uma página inteira escrita maior não viram título; se a nota não tem um padrão claro, nada é marcado;
  - o nome mostra o texto lido (quando a leitura da escrita já passou pela página) ou um recorte do título como você escreveu; tocar leva até ele e destaca.

## Novidades da v0.31.2

- **Reordenar cores e espessuras:** às vezes o item arrastado ficava cinza e, ao tocar em outro, voltava para o lugar antigo (o soltar se perdia). Corrigido — inclusive soltando fora da barra.
- **Conta-gotas com prévia:** encoste na página e aparece uma lupa com a cor embaixo do dedo/caneta; arraste até a cor certa e **solte para confirmar** (soltar fora da página cancela).

## Novidades da v0.31.1

- **Espessura das formas do "segurar":** agora saem exatamente com a espessura selecionada na caneta (antes ficavam um pouco mais finas, 90% dela — ex.: 2,5 virava 2,25).

## Novidades da v0.31.0

- **Colchete ("└") mais confiável:** quando a curva do canto é grande, o reconhecimento separava em dois cantos (4 vértices) e aí não alinhava. Agora junta num canto só (3 vértices), com a reta exatamente vertical e a ponta exatamente horizontal. Um ganchinho na hora de pousar a caneta também é ignorado.
- **A ponta não entorta mais enquanto você segura:** depois de reconhecido, segurar a caneta ainda ajusta o comprimento da ponta, mas ela continua reta.
- **Colchetes parecidos:** a curva do canto e o comprimento da ponta seguem o último colchete que você fez (quando estão perto dele). Se você fizer um bem diferente de propósito, ele fica como desenhado e vira o novo padrão.
- **Formas que se conectam** (Configurações e painel da caneta → "Conectar formas", ligado):
  - o colchete vai para a **mesma reta vertical** de um colchete/linha vertical vizinho (até ~2 cm de tela de distância para o lado), e a ponta de cima gruda no canto do colchete de cima quando começa perto dele;
  - linhas e linhas com cantos: cada ponta gruda na ponta/vértice/canto de outra forma que esteja perto (ou em cima da linha mais perto).

## Novidades da v0.30.4

- **Tela de páginas (grade de miniaturas):** agora dá para rolar começando o arrasto em cima de uma página (antes só funcionava nos espaços vazios). Tocar abre a página; **segurar parado** e arrastar continua mudando a ordem — e isso foi corrigido também: soltar a página no lugar novo às vezes não era registrado.
- A faixa de miniaturas da tela de exportar voltou à rolagem normal da v0.30.0 (as mudanças das v0.30.1–v0.30.3 nela foram desfeitas, porque o problema era na tela de páginas). Continuam o carregamento aos poucos das miniaturas e a correção da janela que saía da tela.

## Novidades da v0.30.3

- **Miniaturas da exportação (de novo):** o arrasto agora é reconhecido pela posição do dedo/caneta dentro da faixa, não pelo elemento tocado — então começar em cima de uma página rola a faixa, com dedo ou caneta. O toque sem arrastar acha a página pela posição (inclui o número embaixo).

## Novidades da v0.30.2

- **Miniaturas da exportação:** tocar em cima de uma página e arrastar agora rola a faixa (antes só funcionava começando no espaço entre as páginas). Com o dedo, o arrasto usa os eventos de toque direto, que o Android não cancela; com a caneta também funciona. Um toque sem arrastar continua marcando/desmarcando a página.

## Novidades da v0.30.1

- **Miniaturas da tela de exportar mais fáceis de rolar:** arraste em qualquer direção (dedo ou caneta) que a faixa rola de lado, com embalo; um toque sem arrastar marca/desmarca a página. As miniaturas carregam aos poucos (só as perto da tela), sem travar.
- Correção: em notas com muitas páginas, a janela de exportar podia abrir deslocada para fora da tela.
- Saiu do topo o botão de tela dividida — abra ao lado pela troca rápida (abas de notas → "Abrir ao lado"). Para fechar a tela dividida, use o botão entre os dois lados.

## Novidades da v0.30.0

- **Nova tela de exportar (estilo Notewise):** abas **Nota inteira** / **Páginas específicas**. Em páginas específicas aparecem as miniaturas com ✓ (toque para marcar/desmarcar), o campo de intervalo ("2-5, 8") e "Selecionar tudo". Exportar como **PDF** (com a qualidade Leve/Normal/Alta/Máxima ali mesmo) ou **Imagens** (uma PNG por página). Botões **Salvar** e **Compartilhar**. Também abre pelo menu da nota na biblioteca.
- **PDFs gerados recentemente:** os últimos PDFs gerados (até 8) ficam guardados e aparecem no fim da tela de exportar, com botões para compartilhar ou salvar de novo sem gerar outra vez — mesmo depois de fechar e abrir o app.
- **Menu "⋯" no canto de cima à direita:** cabeçalho com a nota, atalhos **Exportar**, **Renomear**, **Marcar página**, e a lista: Mover para, Vá para página, Sumário, Alterar modelo, Zoom, Definições, Detalhes e Excluir nota.
- **Menos botões no topo:** marcador, sumário, modelo de página e zoom foram para o "⋯". Ficaram voltar, troca rápida, tela dividida, páginas, adicionar página, buscar, compartilhar/exportar, sincronização, modo leitura, tela cheia e o número da página.
- **Visual mais suave:** barras e pílulas sem borda dura, sombras leves, botões arredondados que "afundam" no toque, janelas e menus abrem com animação curta, abas em formato de pílula.
- Correção: uma nota excluída podia voltar para a biblioteca se a leitura da escrita (OCR) terminasse logo depois.

## Novidades da v0.29.0

- **Qualidade do PDF ao exportar/compartilhar:** ao exportar ou compartilhar aparece a escolha **Leve** (150 dpi, para WhatsApp), **Normal** (300 dpi), **Alta** (400 dpi, quase sem perda) ou **Máxima** (450 dpi, imagem sem perda, para impressão; mais lenta). Fica marcada a última que você usou. As páginas de PDFs importados continuam idênticas ao original; a qualidade vale para a sua escrita e para as páginas de caderno.
- **O Traço como app para abrir PDFs:** abrir um PDF com o Traço ("Abrir com") ou compartilhar um PDF para o Traço leva à página **Abrir PDF**, onde você escolhe:
  - **Nota nova:** nome e pasta (dá para criar uma pasta ali mesmo);
  - **Inserir em nota existente:** com busca; as páginas entram no fim, e dá para desfazer.
  - **Importante:** para o Android mostrar o Traço em "Abrir com"/"Compartilhar", é preciso gerar o APK de novo no PWABuilder (essas opções vêm do manifesto na hora de gerar), usando a mesma chave de assinatura de antes.
- **O app lembra onde você estava:** além de reabrir a nota em que você estava, agora volta para a mesma pasta/visão da biblioteca quando o Android fecha o app em segundo plano (não só depois de atualizar).
- **Tela cheia ao escrever:** um toque com o dedo no topo (onde ficam as barras) traz as barras de volta na hora.
- **Toque duplo com o dedo numa área vazia liga/desliga a tela cheia** (antes dava zoom).

## Novidades da v0.28.1

- **Colchete sempre alinhado:** ao segurar a caneta no fim de um colchete do seu jeito ("[", "]", "└", "┌": reta comprida com uma ou as duas pontas curtas dobrando para o mesmo lado), a reta fica exatamente **vertical** e as pontas exatamente **horizontais**, mesmo que você tenha desenhado um pouco torto (até ~25°). O comprimento e o arredondamento das curvas continuam como você desenhou. As outras formas não são alinhadas (continuam no ângulo em que foram feitas). Um colchete com um ganchinho só numa ponta também não vira mais linha reta.

## Novidades da v0.28.0

- **Busca dentro do PDF:** a lupa da nota agora também procura no texto do PDF importado.
  - Toque num resultado para ir direto ao trecho, que fica marcado em amarelo até você encostar a caneta na página.
  - Na primeira busca de cada PDF, o app lê o texto das páginas (aparece "lendo X de Y páginas"). Depois fica guardado e as próximas buscas são instantâneas.
  - Acentos e maiúsculas não importam ("funcao" acha "função").
  - PDFs escaneados (só imagem, sem texto) não têm o que achar.
- **Palma ignorada em todo o app:** toque com área grande (palma) não rola, não dá zoom, não aperta botões, não conta para o desfazer/refazer com 2/3 dedos e não mexe no lado da tela dividida nem nas listas.
  - Com a caneta encostada, qualquer outro toque é ignorado.
  - Se um toque vira palma no meio (o contato cresce), a folha para onde estava.
  - Em Configurações → Escrita e caneta dá para ajustar a partir de que tamanho um toque conta como palma. O app mostra o tamanho do seu último toque para ajudar a calibrar.
- **Cores do grupo e cor personalizada em todo lugar:**
  - Todos os seletores de cor mostram primeiro as cores do grupo atual: seleção, texto, post-it, formas, tabela, pasta, modelo de página e moldura.
  - Todos têm a opção de cor personalizada (espectro, roda, código e conta-gotas).
  - A cor do modelo de página agora usa o seletor do app.
- **Zoom mais leve:** a qualidade "econômica" guarda menos imagem pronta (blocos e miniaturas) para não faltar memória de desenho no tablet, o que fazia partes das barras sumirem ao mexer no zoom.

## Novidades da v0.27.0

- **Moldura em caixas de texto e imagens:** selecione um texto ou uma imagem (ou vários) com o laço e toque no novo botão de moldura na barra da seleção. Dá para escolher:
  - a cor;
  - o estilo (contínua, tracejada ou pontilhada);
  - a espessura;
  - os cantos arredondados (na imagem, os cantos da própria imagem também ficam arredondados);
  - no texto, o espaço entre o texto e a moldura.

  "Sem moldura" tira a moldura. A última moldura usada vira o padrão da próxima.
- **Rolagem rápida de volta à direita:** ela continua ignorando a palma e toques logo depois da caneta.
- **Mais espaço embaixo da última página:** dá para rolar mais (cerca de um terço da tela) antes de começar o "puxar para adicionar página", e escrever no fim da folha fica mais confortável.
- **Saiu a "barra do sistema por cima do app" da v0.26.3:** voltou ao comportamento anterior.

## Novidades da v0.26.3

- **A barra do sistema não empurra mais a tela:**
  - O app agora fica no modo tela cheia "imersivo" do Chrome. Quando a barra de horário/bateria aparece (painel de volume, deslizar do topo), ela fica por cima do app e some sozinha, sem a página descer.
  - Se o Android tirar o app desse modo, o próximo toque na tela o coloca de volta.
  - O botão voltar do Android continua funcionando normalmente.
  - Dá para desligar em Configurações → Aparência e barras → "Barra do sistema por cima do app".

## Novidades da v0.26.2

- **Avisos no canto inferior direito:** as mensagens pretas ("Colado", "Arraste os pontos…" etc.) agora aparecem no canto de baixo à direita, em vez de no meio da tela sobre a barra de baixo. As mais longas quebram em duas linhas.

## Novidades da v0.26.1

- **Criar e remover vértices no "editar pontos":**
  - Toque duplo no quadradinho de um lado, ou em qualquer lugar em cima da linha, cria um vértice ali.
  - Toque duplo num vértice o remove.
  - Funciona em linhas com cantos, polígonos, retas (que viram linha com cantos), retângulos, losangos e triângulos. Dá para desfazer.
  - Enquanto você edita pontos, o toque duplo da caneta não troca de ferramenta.
- **Pontos e alças menores:** os círculos, quadradinhos e losangos do "editar pontos" e as alças de redimensionar e girar ficaram menores, cobrindo menos o desenho. A área de toque continua do mesmo tamanho, então continua fácil pegar.

## Novidades da v0.26.0

- **Zoom e rolagem no estilo Notewise:**
  - A folha usa o espaço entre as barras da esquerda (ferramentas + cores) e uma margem pequena à direita. "Ajustar à largura" encaixa a folha exatamente nesse espaço.
  - Com zoom grande, a rolagem para os lados para quando a borda da folha encosta nas barras ou na margem (não sobra faixa vazia).
  - Tirando o zoom, a folha fica encostada nas barras e, quando já cabe com folga, vai para o meio da tela aos poucos. A partir daí a rolagem lateral trava (o dedo só rola para cima e para baixo).
  - A opção "Trava de rolagem (%)" saiu das Configurações, porque as margens decidem isso sozinhas. Trocar de ferramenta não faz a folha pular.
- **Linhas curvas no "segurar a caneta":** colchetes, "L", arcos e outras linhas abertas viram uma linha limpa com cantos, e cada canto tem o seu arredondamento. Um pedaço de círculo vira um arco perfeito. Enquanto você segura, a ponta final acompanha a caneta (escolha onde a linha termina).
- **Editar pontos:**
  - O vértice arrastado se move sozinho e em qualquer direção (ex.: a pontinha do colchete mais para cima ou para baixo).
  - Os quadradinhos no meio dos lados movem o lado inteiro.
  - Cada losango muda só a curvatura daquele canto.
  - O vértice gruda quando o lado fica a 0°, 45° ou 90°. Um segundo dedo na tela solta, e dá para desligar em Configurações → Ajustes automáticos.
- **Laço pega a forma em qualquer ponto:** basta o traço do laço passar por cima da linha da forma.
- **Mover só um pouquinho:** arrastar uma seleção por poucos pixels não volta mais ao lugar ao soltar. Antes, menos de 8 px contava como toque e a grade puxava de volta.
- **Linhas curtinhas no segurar:** linhas pequenas (a partir de ~10 px na tela) também viram retas.
- **Tela dividida sem piscar:**
  - Ao arrastar a divisória, só ela se move. Os lados mudam de tamanho uma vez, ao soltar.
  - O editor usa menos memória de desenho quando a tela está dividida.
  - As telas não são mais refeitas sem necessidade.
  - A barrinha de rolagem não é medida a cada rolagem.

## Novidades da v0.25.0

- **Tela dividida de verdade (duas notas lado a lado):**
  - As duas metades agora são editáveis. A que está em uso tem um contorno roxo e as ferramentas, cores, desfazer e barras agem nela. É só encostar a caneta na outra metade: ela vira a ativa na hora e o traço já começa ali. Um toque rápido só troca de lado, sem fazer um ponto. Cada nota guarda o seu próprio desfazer.
  - As barras de ferramentas, cores e espessuras são as mesmas para os dois lados (ficam nas bordas da tela).
  - Cada lado tem o seu topo: nome da nota (toque para trocar de nota), página e zoom (toque no zoom para ajustar à largura).
  - Perto da divisória ficam os botões para **trocar as notas de lado**, **travar o lado direito** e fechar. Com o lado direito travado, a caneta e a palma não o ativam sem querer; o dedo ainda rola a nota.
  - O lado que não está em uso rola com inércia e dá zoom com dois dedos como o editor, sem piscar: a imagem fica na tela até a nova ficar pronta, e com zoom grande a parte visível é redesenhada nítida.
  - Arraste a divisória para mudar o tamanho (toque duplo nela volta para metade/metade).
  - Na biblioteca, o menu ⋯ de uma nota tem **"Abrir ao lado da última nota"**.
- **Editar pontos de uma forma:** selecione uma forma (linha, seta, retângulo, elipse, triângulo, losango, polígono ou colchete) e toque no novo botão de pontos na barra da seleção. A seleção fica laranja e aparecem os pontos. Os círculos são vértices, os quadradinhos arrastam a aresta inteira e os losangos mudam a curvatura do colchete. A espessura não muda. Redimensionar normalmente continua igual.
- **Forma de "segurar a caneta" continua mudando enquanto você segura:** depois que o colchete aparece, mova a caneta para escolher onde ele termina (comprimento e rabinho). Triângulos e quadriláteros crescem ou encolhem seguindo a caneta. Linha, retângulo e elipse já faziam isso.
- **Mover, redimensionar e girar com a caneta é sempre livre:** sem grudar nas guias, na grade ou nos ângulos, como já acontecia com dois dedos.
- **Rolagem rápida longe da palma:**
  - Para destros, a barrinha de rolagem rápida agora fica do lado esquerdo, logo depois das barras de ferramentas e cores. Para canhotos, continua à direita.
  - Ela ignora a palma (toque com área grande) e toques com a caneta em uso ou até 1,5 s depois.
  - Tocar no trilho não pula mais de página: só arrastar o marcador funciona.
- **Print do laço não fica como padrão:** depois de tirar o print (ou ao trocar de ferramenta, ou ao abrir uma nota), o laço volta a ser o livre.
- **Toque duplo da caneta mais exigente:** escrever ":" (dois pontinhos) não dispara mais o toque duplo. Agora ele precisa ser no mesmo ponto (até 8 px), com toques curtos e o segundo logo em seguida.

## Novidades da v0.24.10

- **Colchete arredondado no "segurar para forma":** faça uma linha reta (vertical ou horizontal) com as pontas curvando para o mesmo lado — como "[", "└" ou só uma ponta — e segure a caneta parada no fim. O traço vira uma versão limpa: reta, com curvas redondas do tamanho que você desenhou e o rabinho no comprimento que você fez.

## Novidades da v0.24.9

- **Linha do carimbo de data acima da data:** ela fica exatamente sobre a linha da pauta/grade logo acima do texto e ocupa a largura inteira da página ("Linha inteira"; ou "Do tamanho do texto"). Em página sem pauta/grade, fica um pouco acima do texto.

## Novidades da v0.24.8

- **Carimbo de data com linha:** no painel da ferramenta (toque de novo no 📅), ligue "Adicionar uma linha embaixo da data". Dá para escolher:
  - o estilo (contínua, tracejada, traço longo, pontilhada, traço e ponto);
  - o comprimento (até a margem da página ou do tamanho do texto);
  - a espessura e a cor.
  
  A data e a linha entram juntas, e um "desfazer" tira as duas.
- **Carimbo de data junto com as outras ferramentas na barra lateral**, sem divisória (o ponteiro laser também).

## Novidades da v0.24.7

- **Compartilhar notas voltou a funcionar:** o Android só abre o menu de compartilhar logo depois de um toque, e gerar o PDF demorava o suficiente para esse toque "expirar". Agora aparece a janela **PDF pronto** com os botões **Compartilhar** (abre o menu do Android: WhatsApp, Drive, e-mail…) e **Salvar**. Também dá para compartilhar direto da biblioteca: menu da nota → "Compartilhar PDF…".
- **Tempo da tela cheia ao escrever ajustável:** Configurações → Aparência e barras → "Barras voltam depois de parar de escrever" (1 a 15 s; padrão 2,5 s).
- **Depois de "Verificar atualização", você volta para a pasta em que estava** na biblioteca (antes voltava para o Início).

## Novidades da v0.24.6

- **Mover objetos pequenos:** em pontos, acentos e outras coisas pequenas selecionadas, tocar dentro da seleção sempre move; as alças de redimensionar só pegam quando você toca do lado de fora dos cantos (com área de toque menor). Em objetos grandes nada mudou.

## Novidades da v0.24.5

- **Rabisco leve em qualquer direção:** vertical, diagonal ou horizontal. O app mede a direção principal do rabisco.
- **Escrever "B" maiúsculo não apaga mais a haste:** o rabisco leve agora exige linhas bem juntinhas e compactas, e as barrigas do "B", as corcovas de "m"/"nn" e o "z" ficam de fora. Voltinhas largas ("ondinhas") deixam de valer como rabisco leve.
- **Desfazer** (botão, 2 dedos na metade esquerda ou atalho da caneta) devolve o que o rabisco apagou.
- **Rabisco forte apaga também o que está encostado:** com 5 ou mais idas e voltas, o rabisco apaga tudo o que toca por dentro (ex.: riscar a haste de um "a" leva a bolinha junto). Para tirar só um traço, use 3 ou 4 passadas.

## Novidades da v0.24.4

- **Rabiscar para apagar bem menos exigente:** agora há o "rabisco leve" — 3 idas e voltas na horizontal (ou voltinhas/caracóis), curtinho, em cima de uma letra ou de um traço só (como a haste de um "a" de forma) — que apaga só o que ficou bem coberto pelo rabisco (pelo menos ~35%). O rabisco forte (4+ idas e voltas) continua apagando tudo em que passa por cima, como antes.
  - Se não houver nada embaixo, o rabisco vira tinta normal; e letras cursivas como m, n, u, w (idas e voltas na vertical) e "z" não são tomadas por rabisco, mesmo encostadas em outras letras.

## Novidades da v0.24.3

- **Rabiscar para apagar funciona com coisas pequenas:** um rabisco pequeno em cima de um ponto, acento, pingo do "i" ou letra pequena agora apaga só aquilo, sem levar o vizinho.
  - O rabisco é reconhecido pelos pontos reais da caneta, antes da estabilização (que arredondava o vai-e-vem rápido).
  - O tamanho mínimo é medido na tela (~9 px), e não na folha, então funciona igual em qualquer zoom.
  - Letras com vai-e-vem (m, w, M, "mm", "nn", "uu", z) continuam sem ser confundidas com rabisco.
- **Trava de rolagem ajustável:** Configurações → Zoom → "Trava de rolagem". Escolha até que zoom a folha fica centralizada e só rola na vertical (padrão 70%; 0 desliga).

## Novidades da v0.24.2

- **Trava de rolagem a partir de 70%:** com zoom de 70% ou menos (antes 60%), a folha fica centralizada e a rolagem é só vertical.

## Novidades da v0.24.1

- **Barras piscando no zoom com dois dedos:**
  - **Menos memória na qualidade "Econômica" (padrão):** ela volta ao consumo de antes da v0.23.1 (menos blocos e miniaturas guardados, sem a camada afastada e sem criar miniaturas no meio do gesto). Com a memória de desenho cheia, o Android redesenhava as barras piscando. No teste, o pico durante as pinças caiu de ~145 MB para ~105 MB. Os extras continuam na qualidade "Alta".
  - **Número do zoom na barra de cima:** durante a pinça, ele é atualizado no máximo ~8 vezes por segundo, em vez de a cada quadro, então a barra não é redesenhada o tempo todo.

## Novidades da v0.24.0

- **Cronômetro nas notificações do tablet:** ao iniciar o cronômetro pela primeira vez, o app pede permissão para notificar.
  - **Enquanto roda:** fica uma notificação fixa e silenciosa na cortina e na tela de bloqueio ("⏱ Foco · termina às 14:32"), com os botões **Pausar** e **Abrir**. Pausado, mostra quanto falta e o botão **Continuar**.
  - **Ao terminar:** aparece um alarme do sistema com vibração, que fica até você tocar. Funciona com o app em segundo plano ou a tela apagada. No Pomodoro, quando a pausa acaba, a notificação tem o botão **Iniciar foco**.
  - **Liga/desliga:** no painel do cronômetro, "Avisar pelas notificações do tablet".
  - **Limites do Android/Chrome:** um site instalado não consegue tocar alarme se o Android tiver encerrado o app (nesse caso o aviso aparece quando você volta), e depois de muito tempo em segundo plano o alarme pode atrasar até ~1 min. Se as notificações não aparecerem, libere em Configurações do Android → Apps → Traço → Notificações.

## Novidades da v0.23.7

- **Zoom de volta ao jeito de antes, com ajustes:**
  - **Até 60% de zoom:** a folha fica centralizada e a rolagem é só vertical.
  - **Acima de 60%:** a folha pode passar da borda da tela como antes (até ~35% da tela), mas essa folga não encolhe mais ao tirar o zoom.
  - **Durante a pinça:** o ponto entre os dedos fica parado; depois que você solta, a tela fica onde está (sem pulo), e arrastar só traz a folha de volta para dentro.

## Novidades da v0.23.6

- **Abaixo de 50% de zoom, rolagem só na vertical:** arrastar com um dedo (e o embalo depois de soltar) não mexe mais para os lados quando a página está bem afastada. A pinça continua normal.
- **"Puxe para adicionar uma página" mais exigente:** é preciso puxar cerca de 340 px além do fim (antes ~150), e só vale se o gesto começar com você já parado no fim da nota. Uma rolagem que chega ao fim e continua no mesmo movimento não adiciona página.

## Novidades da v0.23.5

- **Tirar o zoom só diminui, sem mexer a tela:** o ponto da folha que está entre os seus dedos fica exatamente no lugar durante todo o gesto. Antes, perto das bordas da folha, a tela ia para o centro no meio do gesto e depois voltava. A regra de limite agora é única e não muda com o zoom: a folha precisa ocupar pelo menos metade da largura da tela (ou aparecer inteira, quando é mais estreita).

## Novidades da v0.23.4

- **Tirar o zoom não puxa mais a tela para o centro:** quando a folha fica mais estreita que a tela (abaixo de ~150% no Pad 7), ela não é mais centralizada à força; só precisa continuar inteira dentro da tela. O ponto entre os dedos fica onde estava.
- **Qualidade ao tirar o zoom: "Econômica" passa a ser o padrão** (a "Alta" continua disponível em Configurações → Zoom, mas pesou no tablet).

## Novidades da v0.23.3

- **A página em que você está fica nítida ao tirar o zoom, inteira:** com a tela parada, o app prepara aos poucos a página atual completa (mais a área em volta) com ~71% do zoom atual. Ao tirar o zoom, letra e modelo continuam nítidos do começo ao fim do gesto, e a rolagem dentro da página também fica coberta.
- **Configurações → Zoom → "Qualidade ao tirar o zoom":** *Alta* (padrão) usa mais memória (até ~200 blocos de imagem). Se o tablet ficar pesado, mude para *Econômica*, que volta ao limite anterior (as bordas podem desfocar por um instante).

## Novidades da v0.23.2

- **Movimento horizontal mais livre:** a trava que segura a tela na vertical agora só entra quando o dedo sai quase reto (até ~11°, antes ~22°) e solta com 14 px para o lado (antes 32 px). Arrastar levemente na diagonal já move para o lado.
- **Tirar o zoom sem desfoque nas bordas:** com a tela parada, o app prepara aos poucos uma camada com metade do zoom atual cobrindo o dobro da largura e da altura da tela. Ao tirar o zoom, as bordas que aparecem já vêm nítidas (letra e modelo), em vez da miniatura borrada da página. Quando você solta, a qualidade total volta logo em seguida.

## Novidades da v0.23.1

- **Tirar o zoom não faz mais nada sumir:**
  - durante o gesto, a reserva de blocos é sempre o último zoom que ficou completo (antes, uma pausa no meio do gesto podia esconder partes da página);
  - a miniatura de cada página (o fundo que aparece enquanto os blocos nítidos ficam prontos) não é mais jogada fora a cada traço: ela recebe o traço novo na hora e, se precisar ser refeita, a antiga fica na tela até a nova ficar pronta;
  - as miniaturas das páginas que entram na tela são montadas durante o próprio gesto, e as de até 4 páginas de cada lado ficam prontas com antecedência;
  - o que está na tela não é mais descartado da memória enquanto aparece.

  Zoom e rolagem passam a parecer uma folha só, sem página em branco nem piscada.

## Novidades da v0.23.0

- **Tela não pisca mais ao parar de escrever:** a prévia do traço só sai quando a página já mostra o traço pronto (antes sumia um quadro antes, ou vários quando a área precisava ser redesenhada).
- **Espessura da seleção com − 0,1 e + 0,1:** na janela de espessura do laço, ajusta todos os itens selecionados de 0,1 em 0,1.
- **Tempo de estudo bem visível:** fundo roxo cheio com letra branca (verde nas pausas do Pomodoro, laranja quando pausado). Escrevendo ou em tela cheia, o topo some, mas o tempo continua à vista.
- **Toque duplo com a caneta (antes triplo):** dois toques rápidos no mesmo lugar. A ação é escolhida em Configurações → Botões da caneta → "Toque duplo com a ponta": alternar laço ↔ caneta (padrão), alternar caneta ↔ borracha, desfazer, refazer, modo leitura ou nada. Os toques não deixam marca. Dois pontos escritos um embaixo do outro (":") não disparam.
- **Destro/canhoto:** Configurações → Escrita e caneta → "Mão que escreve". Destro (padrão): toques de 2 e 3 dedos (desfazer/refazer) só valem na metade esquerda da tela; a palma apoiada na direita não desfaz mais nada. Canhoto: o contrário.
- **Melhorar escrita:**
  - **Automático** ao levantar a caneta: arredonda as curvas e tira o tremido medindo pela distância percorrida (não pelo número de pontos), e mantém os cantos das letras (v, z, r…) no lugar. Nível em Configurações → Escrita e caneta (0 desliga; padrão 5).
  - **Botão ✨ "Melhorar escrita"** no laço (escrita selecionada): alisa com mais força, endireita cada linha e deixa as palavras do mesmo tamanho e na mesma altura. Pontuação fica como está. Desfazer volta ao original.

## Novidades da v0.22.0

- **Tempo de estudo só com o app aberto:** o histórico soma apenas o tempo em que o cronômetro/temporizador/Pomodoro roda **com o app na tela**. Com o app fechado, em segundo plano ou com a tela do tablet apagada, não conta (o relógio do cronômetro continua andando, só o histórico não soma).
- **Horário, bateria e tempo maiores** no topo, mais fáceis de ler.
- **Sem o menu do Chrome ao segurar:** segurar o dedo em botões, miniaturas, textos e campos parados não abre mais seleção nem menu do navegador. Em um campo de texto que você já está usando, copiar/colar continua funcionando.
- **Espessuras da seleção:** ao mudar a espessura de algo selecionado, aparecem as mesmas espessuras da sua barra da caneta (as do grupo atual).
- **Segurar o dedo com o laço:** abre um painel com o último item salvo na biblioteca (toque para colar exatamente onde segurou) e os itens recentes, além de um atalho para a biblioteca completa.
- **Alças em todos os lados:** a seleção agora tem alças nos 4 cantos (redimensionam mantendo a proporção, presos no canto oposto) e no meio dos 4 lados (esticam só a largura ou só a altura). Em texto, as alças laterais mudam a largura da caixa. Itens girados ficam só com os cantos.
- **Escrita mais fiel:** a estabilização deixou de "puxar com corda" nos níveis normais (isso arredondava e encolhia letras pequenas), ficou um pouco mais leve e o alisamento depois de levantar a caneta é mais suave. Se quiser mais firmeza, aumente a estabilização da caneta no painel da ferramenta.
- **Escrita mais rápida e sem travadas:**
  - cada traço novo é pintado direto por cima da página, em vez de redesenhar todos os traços da área (em páginas cheias isso travava o começo do próximo traço);
  - os pontos da caneta são lidos assim que chegam, sem esperar o próximo quadro da tela;
  - no modo de baixa latência, a tela rápida já fica preparada antes de a caneta encostar.

## Novidades da v0.21.0

- **Cronômetro de estudo:** toque no horário, no topo da nota, para abrir o painel. Três modos:
  - **Cronômetro** — conta para cima (Iniciar, Pausar, Continuar, Zerar).
  - **Temporizador** — contagem regressiva com atalhos (5 a 90 min) ou o tempo que você digitar; avisa com som, vibração e mensagem quando acaba.
  - **Pomodoro** — foco e pausa automáticos (padrão 25/5, pausa longa de 15 a cada 4 focos, tudo ajustável). A pausa começa sozinha; o próximo foco espera você tocar em Iniciar. Dá para pular a fase.
  - Enquanto está ligado, o tempo aparece no topo ao lado do horário e da bateria (verde nas pausas, piscando quando pausado) e também na tela inicial, ao lado do backup. Com o tablet em pé, onde o título some, o tempo continua aparecendo.
  - **Histórico:** o tempo de estudo é somado por dia e pela nota que estava aberta (as pausas do Pomodoro não contam). O painel mostra o total de hoje, dos últimos 7 dias (com barrinhas por dia) e as notas em que você mais estudou na semana.
  - O tempo continua certo com o app em segundo plano ou fechado. Se um temporizador acabar com o app fechado, o aviso aparece quando você voltar (com o horário em que acabou).
- **Três toques com a caneta, de novo:** se o laço já estiver ativo, os três toques voltam para a caneta (com o tipo, a cor e a espessura de antes).

## Novidades da v0.20.0

- **Grade não engrossa mais ao tirar o zoom:** as linhas (e os pontos) afinam junto com a folha até o mínimo de 1 pixel da tela do tablet; daí para baixo ficam mais claras, em vez de grossas. Antes o mínimo era ~3 pixels no Pad 7, e a grade parecia mais pesada afastando.
- **Três toques rápidos com a caneta = laço:** com qualquer ferramenta, toque três vezes rápido no mesmo lugar com a caneta e o app muda para o laço. O que os toques criariam (pontinhos, borrachadas, seleção, caixa de texto) é descartado e não fica no desfazer. Dá para desligar em Configurações → Escrita e caneta.
- **Mais espaço dos lados com zoom:** com a folha maior que a tela, dá para arrastar além da borda da página (até cerca de 1/3 da tela), para escrever confortável perto das margens. A folga cresce aos poucos com o zoom, sem pulos.

## Novidades da v0.19.1

- **Grade da tela infinita corrigida:** acima e à esquerda do ponto inicial, alguns pedaços ficavam só com linhas ou só com colunas (e o canto, vazio). Agora a grade, as linhas e os pontos continuam em todas as direções, sem falhas nas emendas.

## Novidades da v0.19.0

- **Recorte direto na página:** laço → selecione a imagem → botão de recorte. A imagem inteira aparece apagadinha no próprio lugar, com a moldura do recorte e 8 alças. Arraste as alças com a caneta ou o dedo; arraste o meio para mover a moldura; toque na parte apagada para desenhar outra moldura. Proporções Livre, Original, 1:1, 4:3, 3:4 e 16:9 na barrinha, além de ↻ (restaurar a imagem inteira), ✕ (cancelar) e ✓ (aplicar). Também aplica com Enter, tocando fora da imagem ou trocando de ferramenta; Esc ou desfazer cancela. Fora da imagem o dedo continua rolando e dando zoom. Funciona com imagens giradas.
- **Bateria do tablet** ao lado do horário e do nome da nota (com raio quando está carregando e em vermelho abaixo de 15%).
- **Barra de horário/bateria do Android:** as barras do app não descem mais quando a barra do sistema aparece por cima (as margens da "área segura" ficam congeladas; só mudam quando a tela gira). A cor da barra do sistema agora acompanha a tela atual (fundo da mesa na nota, fundo da biblioteca no início), em vez de uma cor fixa.
- **Desfazer/refazer páginas:** adicionar, excluir, duplicar, mudar a ordem (arrastar ou "Mover para o início/fim") e inserir PDF agora entram no Desfazer/Refazer (botões, 2/3 dedos ou atalhos da caneta). Excluir páginas não apaga mais o histórico de desfazer.

## Novidades da v0.18.0

- **Recortar imagem:** selecione a imagem com o laço → botão de recorte na barra da seleção. Arraste cantos/lados da moldura (ou o meio para mover; toque fora para desenhar outra), com proporções Livre, Original, 1:1, 4:3, 3:4 e 16:9. O recorte não apaga nada da imagem: dá para refazer ou "Restaurar original" depois, e o desfazer funciona. Funciona também com imagens giradas.
- **Importação do Notewise respeita o recorte:** imagens recortadas no Notewise chegam recortadas, no tamanho e lugar certos.
- **Corrigir notas já importadas:** Biblioteca → Importar → "Corrigir imagens recortadas". Escolha o mesmo .notewise/.zip que você importou: o Traço acha as notas pelo título e aplica só o recorte (não duplica notas, não mexe na escrita). Imagens que você já moveu ou redimensionou ficam como estão — essas você recorta à mão.

## Novidades da v0.17.0

- **Organizar grupos de cores:** menu do grupo → "Organizar grupos e subgrupos…". Para cada grupo: renomear, subir/descer, escolher "Dentro de…" (vira subgrupo de outro ou volta ao nível principal) e excluir — sem precisar ativar o grupo.
- **A barra de horário do Android não bagunça mais o layout:** encolhidas pequenas e passageiras da tela (puxar a barra de horário/bateria) são ignoradas — o app não redimensiona nem redesenha. Teclado e giro da tela continuam ajustando normalmente.
- **Relógio** discreto ao lado do nome da nota, no topo.

## Novidades da v0.16.0

- **Cores e espessuras não se movem mais sem querer:** para reordenar, segure ~0,5 s (o item "levanta") e então arraste. Arrastar direto não faz nada; segurar parado por mais tempo mostra o × para remover.
- **Conta-gotas corrigido** (não funcionava desde a v0.13 em nenhuma nota): agora lê a cor exata do traço tocado.
- **Pingos do i e dois-pontos de volta:** os pontinhos (traços com todos os pontos no mesmo lugar) não estavam sendo desenhados desde a otimização da v0.10. Só numa nota de teste eram 582 pontinhos — todos aparecem de novo.
- **Subgrupos de cores:** no menu do grupo (chip no topo da barra de cores) há "Novo subgrupo dentro de…" e "Tirar de dentro do grupo". O menu mostra a hierarquia (ex.: Direito › Constitucional, Penal). Ao excluir um grupo, os subgrupos sobem um nível.

## Novidades da v0.15.1

- Corrigido: ao sair da tela cheia, a barra de horário/bateria do Android aparecia e desalinhava o app. No app instalado a tela cheia agora só esconde as barras do próprio app (a do sistema continua escondida).

## Novidades da v0.15.0

- **Tela cheia** (botão ⛶): esconde só as barras do topo — ferramentas, cores e espessuras continuam. Para sair, toque no botão discreto (meio transparente) no canto superior direito.
- **Escrevendo com a caneta**, as barras do topo também somem e voltam ~2,5 s depois de parar. O dedo não esconde nada.
- **Baixa latência sem piscar:** antes a tela inteira ficava no modo "rápido" e piscava ao rolar/dar zoom. Agora só a tinta vai para uma tela rápida, e apenas enquanto a caneta escreve; ao soltar, o traço passa para a página e a tela rápida some. Rolar e dar zoom usam sempre o modo fluido normal.

## Novidades da v0.14.0

| Item | Como funciona |
|---|---|
| Tamanho das barras | Configurações → Aparência e barras: além de Normal/Compacta/Bem compacta, um controle de 55% a 130% |
| Texto com o dedo | Com a ferramenta Texto (ou Post-it), tocar num espaço vazio — com o dedo ou a caneta — cria uma caixa. Em qualquer ferramenta, tocar num texto com o dedo **seleciona**; tocar de novo **edita** |
| Editar ↔ selecionar | Na barra de edição de texto, o botão de retângulo pontilhado vira "seleção da caixa" (mover/redimensionar); na seleção, o botão T volta a editar |
| Marca-texto reto | "Sempre reto", "segurar para ficar reto" e o marca-texto no PDF agora têm pontas redondas, como o traço normal |
| Tela cheia | Botão ⛶ no topo: esconde todas as barras. Toque com o dedo num espaço vazio para mostrá-las por 4 s |
| Barras somem ao escrever | Enquanto a caneta escreve, as barras somem e voltam 1,5 s depois (pode desligar em Aparência e barras) |
| Nome da nota | Agora fica no centro do topo, discreto; toque para renomear |
| Voltar dentro de pastas | Corrigido: o Android às vezes "pulava" o voltar e saía do app. Agora dá para voltar várias telas seguidas; na tela inicial, "volte de novo para sair" |

## Novidades da v0.13.0 — rolagem e zoom pela placa de vídeo

- **Rolar e dar zoom não redesenham mais nada:** os pedaços prontos da página ficam na tela e só a "folha" inteira é movida/ampliada pela placa de vídeo (como num app nativo). O trabalho do app por quadro caiu de ~12 ms para ~1 ms ao rolar, deixando o tablet livre para acompanhar o dedo (inclusive em telas de 120/144 Hz).
- Na pinça, a página amplia na hora; a versão nítida aparece logo depois de soltar, começando pelo centro. A qualidade final é idêntica (conferido pixel a pixel).
- A inércia desenha no mesmo quadro (sem um quadro de atraso).
- **Trava de rolagem mais leve:** só segura na vertical quando o gesto começa quase reto (até ~22°) e solta assim que o dedo vai para o lado (~30 px).
- Se o modo de baixa latência estiver ligado, o app usa o desenho antigo (ele precisa da tela desenhada de uma vez).

## Novidades da v0.12.0 — backup em segundo plano

Ao sair do app, ele começa a enviar o backup na hora e também pede ao Android para **terminar o envio em segundo plano** (recurso "Background Sync" do Chrome). Se o app for pausado ou fechado no meio, o service worker (a parte do app que roda sem tela) continua enviando quando houver internet.

- Vai em segundo plano: notas, imagens e PDFs anexados, pastas, exclusões e a lista da biblioteca.
- Fica para quando o app estiver aberto: o **PDF gerado** de cada nota (desenhar as páginas precisa da tela).
- O app e o segundo plano nunca enviam ao mesmo tempo (trava compartilhada), e nada é enviado duas vezes.
- Ao voltar para o app, aparece "Backup concluído em segundo plano ✓" quando foi o caso.
- O login do Google agora fica guardado por até 1 hora: reabrir o app não pede para conectar de novo nesse tempo.
- Quem decide quando roda é o Android (normalmente assim que há internet). Com economia de bateria muito agressiva, pode atrasar — se acontecer, em Configurações do Android → Apps → Traço Notas (ou Chrome) → Bateria, escolha "Sem restrições".

## Novidades da v0.11.0

| Item | Como usar |
|---|---|
| Alternar rapidamente | Botão de camadas no topo do editor: notas **Fixadas** (arraste ⋮⋮ para reordenar) e **Recentes**. Fixe pelo ⋯ do painel ou pelo menu da nota na biblioteca |
| Volta onde parou | Se o Android fechar o app em segundo plano, ao abrir de novo ele volta para a nota (e a tela dividida) em que você estava |
| Tela dividida | Botão de painel lateral no topo: escolha outra nota (ou a mesma) para ler ao lado. Arraste a borda para mudar a largura, pinça ou −/+ para ampliar, ↻ troca os lados |
| Sumário | Botão de lista no topo: marcadores com nome (ex.: "Art. 5º") e o índice do PDF, quando o PDF tiver |
| Marca-texto no PDF | Em páginas de PDF a marcação vira uma faixa reta exatamente sobre a linha do texto (pode desligar no painel do marca-texto) |
| Busca com destaque | O trecho encontrado pisca em amarelo — em textos e também na escrita à mão |
| Laço: espessura | Selecione traços/formas → botão de linha → escolha a espessura, ou "Mais fino/Mais grosso" |
| Número da página | Não encosta mais no zoom com 2 ou 3 algarismos |

A escrita à mão já lida antes é relida aos poucos (com internet) para a busca saber a posição de cada linha.

## Novidades da v0.10.1

- **PDF das notas de PDF sem estourar a memória:** a escrita por cima de cada página era guardada como uma imagem da página inteira, descompactada até o fim. Agora vai só o retângulo onde há escrita, já compactado na hora. Memória para gerar o PDF de "01 Informática": 527 MB → 106 MB; "00 Informática": 804 MB → 103 MB. Ficou também mais rápido (14 s → 8 s). O PDF automático dessas notas foi religado.
- **Envio para o Drive resistente a queda de internet:** arquivos grandes sobem em pedaços de 4 MB; se a conexão cair no meio, continua de onde parou (era o erro "Failed to fetch"). Pedidos que falham por rede são repetidos até 3 vezes.

## Novidades da v0.10.0 — otimização pesada

Medido com as suas notas do PF.zip (Informática: 31 páginas, 36 mil traços):

| | Antes | Agora |
|---|---|---|
| Memória depois de rolar a nota inteira | ~1,8 GB | ~0,8 GB |
| Preparar os traços de uma página cheia | 511 ms | 10 ms |
| Abrir a nota | 600 ms | ~100 ms |
| Salvar depois de um traço | 60 ms | ~33 ms |
| Travadinhas com o app parado (prepara o entorno) | até 600 ms | ≤ 120 ms |

- **Traços de espessura constante** (esferográfica e tudo que veio do Notewise) agora são desenhados como uma linha com pontas redondas — o mesmo formato de antes (diferença em 0,2% dos pixels da borda), 50× mais rápido e com muito menos memória.
- **Pontos dos traços em formato compacto** (metade da memória; abrir e salvar mais rápido). As notas antigas são convertidas aos poucos, sem travar.
- **Memória com teto:** os caminhos de desenho ficam só os usados por último; o PDF de fundo é desenhado uma página por vez, só as que estão na tela (rolar rápido num PDF de 200 páginas abria dezenas de desenhos ao mesmo tempo).
- **Miniaturas em pedaços:** a imagem de fundo usada no zoom é montada aos poucos, sem segurar a tela.

## Novidades da v0.9.9

- **Achado o que derrubava o app no backup:** o PDF das notas que vieram de PDF (aulas, apostilas) era montado copiando as fontes e imagens do original de novo em cada página. Um PDF de 4 MB virava 400–900 MB e estourava a memória ("Ah, não!"). Agora as páginas são copiadas juntas e o PDF sai do tamanho do original (ex.: 00 Informática, 229 páginas: 15 MB). As anotações continuam por cima, no lugar certo.
- **Progresso por nota:** o ícone da nuvem mostra qual nota está sendo enviada e a % dela (ex.: `3/12 · PDF "00 Informática" 45%`).
- **Zoom mais limpo:** a imagem provisória durante a pinça ficou mais nítida e a grade não engrossa; depois de soltar, a versão final aparece mais rápido, começando pelo centro da tela.

## Novidades da v0.9.8

- **Grade nítida ao afastar o zoom:** as linhas do modelo ficam encaixadas nos pixels da tela, com espessura inteira, sem borrão.
- **Segurar o dedo não abre mais o menu do navegador** (copiar, salvar imagem, selecionar). Em campos de texto, copiar e colar continuam funcionando.
- **Backup sem derrubar o app:** o PDF automático do Drive agora sai em 200 dpi (dá para escolher 150 ou 300 em Configurações → Google Drive). Se o app fechar enquanto gera o PDF de uma nota, na próxima vez ele tenta em 120 dpi; se fechar de novo, o PDF automático daquela nota é desligado e o app avisa. O registro fica em Configurações → Diagnóstico.

## Novidades da v0.9.7

- **Salvar ficou muito mais leve.** Antes, a cada traço o app regravava a nota inteira; numa nota grande (Informática: 36 mil traços, 59 MB) isso levava 2 a 4 segundos e travava a escrita. Agora cada página é guardada separada e só a página mexida é gravada (≈60 ms). Na primeira abertura, cada nota antiga é convertida sozinha.
- **O backup espera você escrever.** Enquanto você escreve (e até 25 s depois), nada é enviado. O PDF da nota só é gerado com a nota fechada ou depois de 3 min parado — e se você voltar a escrever no meio, ele para e tenta depois. Ao sair do app, as notas são salvas no Drive na hora (o PDF continua esperando).
- **Arquivos do Drive 4× menores.** O arquivo .traco agora vai compactado (59 MB → 14,5 MB) e é montado aos poucos, sem travar a tela. A restauração aceita os dois formatos.

## Novidades da v0.9.6

A pinça agora só amplia a folha. Antes, se a pinça começava em cima de uma barra ou da biblioteca, o navegador ampliava a tela inteira, e as barras saíam da tela e pareciam sumir. Se o Chrome estiver com "Forçar ativação do zoom" ligado (Acessibilidade), o app avisa e libera a pinça na folha para você afastar e voltar ao normal.

## Novidades da v0.9.5

| Item | Como funciona |
|---|---|
| Botão voltar do tablet | Fecha o que estiver por cima (menu, janela, painel, seleção), depois sai da nota, sobe uma pasta e, na tela inicial, pede "volte de novo para sair" |
| Progresso do backup | O ícone da nuvem mostra "Enviando 3 de 12" com a porcentagem e uma barrinha |
| Zoom mínimo e máximo | Configurações → Zoom (de 10% a 2000%) |
| Estabilização por caneta | No painel de cada caneta, de 0 a 10. A esferográfica vem em 8. Do 6 para cima a ponta "puxa o traço por uma cordinha", tirando o tremido fino |
| Rabiscar para apagar | Basta ir e voltar 4 vezes (antes eram 5 e mais longas) |
| Grade ao afastar | A grade mantém a espessura mínima de 1 px; muito longe vira um tom suave em vez de sumir |
| Rolagem para cima | Para logo acima da primeira página |
| Diagnóstico | Configurações → Diagnóstico: guarda os erros. Se travar ou as barras sumirem, toque em "Copiar relatório" e mande para o Claude |
| Memória | O app usa bem menos memória de desenho (blocos, PDF e imagens são liberados ao sair da nota), o que evita a tela "quebrar" no Android |

## Segurança das notas

- As notas ficam no armazenamento do Chrome do tablet. **Não limpe os dados do site** sem um backup.
- Além do Drive, existe **Configurações → Cópia local → Exportar tudo**, que gera um arquivo único com todas as notas, imagens e PDFs.
- No Drive, cada nota é um arquivo `nota-….json`. O Drive guarda o histórico de versões de cada arquivo (botão direito → Gerenciar versões).
