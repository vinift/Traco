# Leitor de estudos (app do notebook dele): o que o Traço precisa saber

Registrado a pedido dele em 31/12/2026 ("para ele saber que eu estou fazendo isso nas próximas coisas que a gente fizer"). É um projeto **separado**, só no notebook (`~/leitor-estudos`, com o próprio `LEIA-ME.md`; troca de PDFs em `~/leitor-pdf-mint`). O código dele não entra neste repositório; aqui fica só o que liga os dois.

## Divisão de trabalho
- **Leitor (notebook):** ler as aulas em PDF, passar marca-texto, comentar, "Parei aqui", progresso e histórico de leitura.
- **Traço (tablet):** caderno escrito à mão, questões, erros, revisão, cartões, plano e cronômetro.
- Questões não aparecem no Leitor (pedido dele, 31/12/2026).

## Como funciona no dia a dia
**O que é com ele**
1. Seguir o Hoje do Traço com o cronômetro em Estudo. O Leitor mostra a mesma coisa e abre na página; ele lê ali e escreve o resumo no caderno.
2. Ler qualquer uma das versões da aula até o fim vale como aula lida. Não precisa marcar nada nem trazer questão: entram sozinhas, conforme as páginas lidas (aula curta: só no fim), quando o caderno está fechado.
3. Aula nova: **ele** baixa do Estratégia e avisa. O resto é com o Claude. (Aula que já existe e mudou: o importador pula; decidir com ele, por causa das marcas no PDF.)
4. Para o Claude mexer no Leitor ou no tablet: notebook ligado, com o app do Claude aberto; tablet no cabo, com o Traço aberto.

**O que é com o Claude**
- **Aula nova:** `importar_aulas.py` (mostra) → `--enviar` ("Aula nova", abaixo) → mapa das questões (se passar de umas 20 páginas de teoria) → conferir no Leitor a divisão da aula → publicar o `qpag.json`.
- **Matéria nova no plano:** pasta com o nome da matéria, aulas importadas, mapa, ordem das aulas e tempo por `docs/prova.md`.
- **Simplificada e completa da mesma aula:** decidir pelo que caiu na prova (`docs/prova.md`) e pelo que as questões cobram; exceção em `SIMP`, nos dois apps.
- **Fim da teoria de Contabilidade** (previsto para abril): rever o plano.

**Se ele relatar algo, onde olhar**
- Leitor e tablet não se falam na hora → `js/vivo.js` (`Vivo.on`, `Leitura.g.v`) e `vivo.py` (os dois na mesma rede e abertos). Reserva: Drive, `js/leitura.js`.
- Dia errado no Leitor → `Vivo.model` (Traço) e `prontos` (`app.js`). Páginas do dia erradas → `Guia.today`/`theory`, `S.pgh` (ritmo, `Guia.learn`), `S.ordA` (ordem).
- Questões da aula não entraram → `Guia.auto`/`fin`/`Q`; aula com mapa → `Guia.part`/`H` e `T.wt`. Questão sem gabarito ou comentário trocado → `Estr.parse` (conferir com `dif.mjs`, em `~/traco-ponte/analise/`).
- Cartão estranho na frente → `CAIU_PF` e `PFoco.cardW` (`js/pfoco.js`).
- "Anote" ou "só marque" errado → Informática: `incidencia.py`; outras: `caiu.json`, feito de `~/traco-ponte/analise/caiu/mapa.txt` (assunto × provas). Tela: `faixa`, `tarjas` (`app.js`).
- Marca-texto torto ou faltando letra → `alinha`, `encaixa` (`app.js`) e `palavras` (`leitor_dados.py`).
- Voltar o Leitor atrás: `git log --oneline` em `~/leitor-estudos`.
- Recorte não chegou ao caderno → `Vivo.on` e `recortes/` nos dados do Leitor; chegou e não coloca → `Recorte.put` (`js/recorte.js`).
- Questão que entrou cedo ou tarde demais → a página dela em `lotes2.txt` (abaixo, "Mapa questão → página").
- Abriu a versão errada da aula (simplificada ou completa) → `Estr.SIMP` (Traço) e `SIMP` (`app.js` do Leitor).

## O que o Leitor lê do Traço (mudou aqui, quebra lá: ajuste os dois)
| No Traço | Uso no Leitor |
|---|---|
| Backup no Drive: `arquivo-<blobId>.pdf` e as notas `.traco` | os PDFs chegam ao notebook com o nome da nota, na mesma árvore de pastas |
| `biblioteca.json`: `folders` (nome, `parentId`, `color`, `ord`), `heads` (`title`, `folderId`, `qb`), `groups[].colors.highlighter` | matérias, cores, marca-textos; `qb` = caderno de questões, fica de fora |
| `estudo.json`: plano, períodos, ciclo e semanas | "Hoje no plano"; a conta do `StudyPlan.week` está copiada lá |
| PDF das notas, em Pasta/Título/Título.pdf | notas, só leitura |
| Nomes das pastas principais (PF, Direito, Outros) e número no começo do título ("05 …", "Aula 05 …") | setor e o que é aula (aqui, a mesma regra está em `Shelf.num`, v2.87.0) |

## O que volta
- **Marcas:** entram no próprio PDF, sobem por cima do mesmo arquivo do Drive e o Traço busca (`js/pdfext.js`, v2.75.0). Nunca com páginas a mais ou a menos: os dois lados recusam.
- **Símbolo de ligação** (pedido dele): `Vivo.mark` no Traço; `sinal` e `Vivo.n` no Leitor.
- **Ligação direta** (v2.96.0, pedido: "quase instantânea"): `js/vivo.js` ↔ `~/leitor-estudos/vivo.py`, WebTransport na rede da casa; formato no topo dos dois. O dia (trocas, encerrados, adiados, cronômetro) quem calcula é só o Traço; o Leitor mostra. O Drive é a reserva, com os mesmos dados. Testado e recusado pelo Android: `http://` e `ws://` da página.
- **Recorte para o caderno** (v2.98.0): `{y:'img'}` pela ligação direta, `js/recorte.js` ↔ `recorte` em `leitor_dados.py`; o Leitor guarda e reenvia até o Traço confirmar.
- **Cronômetro** (v2.98.1): o dia leva `run` e `le`; o Leitor só conta tempo e página lida com `le` = 1. Sem o tablet há 10 min, vale o relógio dele. Decisão dele: "deve se basear apenas no cronômetro".
- **Onde parou** (v2.89.0) e **trecho de hoje** (v2.93.0): `leitura.json`, na pasta de dados do Drive. Traço = `js/leitura.js`; Leitor = `~/leitor-estudos/leitura.py`. Formato no topo dos dois; mudou num, mude no outro.

## Plano combinado (31/12/2026): "faça o que achar melhor"
Passos 1 (onde parou), 2 (leitura das questões) e 3 (guia) feitos; falta só o 4.

**Decisões dele e o porquê (não desfazer sem perguntar)**
- **Como ele estuda:** lê no Leitor, com o caderno do Traço aberto no tablet, e **transcreve um resumo**. O ritmo é o dos dois juntos: Informática 9 páginas por hora, RL 9,7, Português 8, Constitucional 5,7, Contabilidade 6 (`ritmo.py`, no notebook); o app ajusta sozinho (`Guia.learn`). Uma medida anterior, de 35 e 45, estava errada: contava aula pulada.
- **Contabilidade** (01/01/2027, decisão dele depois da aula 05, que repete razonetes e balanço a cada fato): anotar só o lançamento (D e C) e uma frase, com tema separado para o que volta em outras aulas (Descontos); depois ir às questões e pesquisar o que faltar. Ao ajudar numa aula: dizer o que anotar, o que é só ler e o que já está na nota, pelo que caiu (`caiu.json`) e pelas questões da aula; não adiantar resposta de questão que ele ainda vai fazer.
- **Nada é pulado.** Pular assunto por teste curto foi medido e descartado: quem acerta 70% seria mandado pular em 33% das vezes (6 de 7). Ele acerta de 78% a 88% no que estuda: o método funciona, o risco é a cobertura.
- **Ordem das aulas** pelo que caiu nas provas, só onde não falta base; Estatística e Contabilidade no passo a passo (`docs/prova.md`).
- **Fonte do que cai:** só provas de verdade, nunca plataforma de questões. Deduzir pelas questões da aula erra 37%: descartado.
- **Anotar ou só marcar**: bem evidente, na faixa fixa do Leitor; ele gostou muito. Informática, pela marca do professor; as outras, desde 01/01/2027, pelo que já caiu nos cadernos oficiais da PF (`caiu.json`; como foi feito e o teste: `docs/prova.md`). Onde há poucas questões por prova, "Anote só o essencial", nunca "só marque".
- **Marca-texto na palavra inteira** (relato de 01/01/2027: "fica faltando só uma letrinha"): a camada de texto do PDF é alinhada à posição real de cada palavra e a marca encaixa na palavra. Ctrl = letra por letra.
- **Início do Leitor:** uma coisa só, o que fazer agora ("sem eu ter que pensar muito para estudar"). Não voltar a encher.
- **O dia quem calcula é o Traço** (trocas, encerrados, adiados); o Leitor só mostra. Questões ficam fora do Leitor e o PDF aparece sempre inteiro.
- **Plano:** vale o do app, não as imagens de cronograma dele. Horários e rotina são pessoais: não registrar aqui (repositório público).
- **Leve sempre:** arquivos pequenos, nada de relatório grande para IA ler.

**4. Leitor na internet (falta).** A tela dele (`app/`) já conversa com um motor por `api/…`. Mesma tela, dois motores: no notebook continua o local (poppler, rápido); em outro computador, uma página com pdf.js, páginas desenhadas antes e guardadas, PDFs e progresso no Drive. Preocupação dele: desempenho; medir antes de trocar. A ligação direta (`vivo.py`) só vale na rede da casa.

**Notebook da empresa** (31/12/2026, para o futuro): Windows, conta pessoal liberada, Bluetooth deve funcionar (falta testar). Tablet sem rede. Ele recusou o Drive como ligação: o atraso quebra o cronômetro e o recorte; Drive só de backup.
- **Proposta 1, Bluetooth pelo navegador:** o Leitor vira a página do passo 4 e fala com o tablet por Web Serial (Bluetooth RFCOMM no Chrome/Edge de computador desde a versão 117; aparelho já pareado; SPP sem opção extra). Nada instalado no computador. No tablet, APK novo com um servidor RFCOMM e as mesmas mensagens do `vivo.js`. Uma política da empresa pode bloquear (`DefaultSerialGuardSetting` = 2).
- **Proposta 2, reserva:** um serviço de mensagens na hora pela internet, com o tablet no roteador do celular.
- **PDFs pelo Drive**, não pelo pendrive (preferência dele). **Prazo: 11/01/2027.**
- **Teste pronto (v2.99.0):** `teste-bluetooth.html` no computador, `js/bt.js` + `BtLink.kt` no tablet (o transporte já é o definitivo). Falta rodar em aparelhos de verdade; dá para ensaiar antes no Mint. Abrir a tela do teste no tablet ANTES de parear: o Windows guarda os serviços que viu ao parear. Bom = ida e volta abaixo de 150 ms e recorte de 150 KB abaixo de 4 s.

**Mexer no Leitor:** sempre numa cópia da pasta, testar com dados copiados (`LEITOR_*`, no `LEIA-ME` dele), e só então trazer; ele se atualiza sozinho (só mudança no arquivo `leitor` pede fechar e abrir). No fim, na pasta: `git add -A && git commit -m "o que mudou"` (histórico local, sem GitHub: `git log --oneline`) e `./copia-drive`. O Drive dele tem uma cópia por dia, "Cópia do Leitor de estudos" (22h, guarda 14), conferida e restaurada em 31/12. Arquivo novo que pareça ter chave faz a cópia parar: testar com `./copia-drive --lista`.

## Mapa questão → página (`qpag.json`, v2.101.0; completo na v2.102.0)
Feito por leitura (pedido dele: nada de "scripts cegos"): 106 aulas, 6.301 questões, todas as matérias. Tudo no notebook, em `~/traco-ponte/analise/` (passo a passo no `LEIA-ME.md` de lá; vai na cópia diária do Drive): `./atualiza.sh --novas` põe em dia; em `qpag/`, `lote.py` e `rot.py` mostram questões e páginas; a leitura é anotada em `lotes2.txt` (página em que termina o assunto cobrado; na dúvida, a mais adiante); `gera.py` confere e grava o `qpag.json`, que vem para a raiz do repositório.
- **Sem mapa de propósito** (esperam o fim da aula, que se lê em um ou dois dias): aulas com até umas 20 páginas de teoria, e Contabilidade 12, lida na simplificada (as páginas não batem com a completa, de onde vêm as questões; `FORA` no `gera.py`).
- **Código de questão mudou** (v2.101.2): `Estr.REN` leva resposta e escrita para o código novo. Depois de mexer no `Estr.parse`, `atualiza.sh` refaz os textos e o mapa.
- **Teoria com questões no meio** (Português): até 01/01/2027 o Leitor tirava da contagem as páginas entre uma questão comentada e a teoria seguinte (a aula 11 contava 22 de 101). Corrigido em `conteudo.py`; `Guia.theory` já estava certo.

## Aula nova
- **Baixar do Estratégia é sempre ele, com o clique dele.** Os termos (4.13) proíbem "utilizar meios automatizados para acessar o material", com cancelamento sem reembolso (6.3) e 50 downloads por dia por produto (3.5.9). Não abrir aula, baixar nem percorrer o site por robô. Exceção única, a pedido dele em 31/12: ler a página "Meus cursos" para saber os nomes das matérias (feito, abaixo). Ele concordou em 31/12/2026: "eu baixo e você incorpora".
- **Incorporar é automático:** `~/traco-ponte/importar_aulas.py` no notebook lê a capa do PDF baixado (número e matéria), acha a pasta-matéria no Traço e importa pelo cabo; pula o que já existe e só cria notas novas. Sem opção mostra o que faria; `--enviar` importa; `--vigiar` fica olhando a pasta Downloads (desligado desde 31/12: ele já baixou tudo; não religar sem ele pedir; liga com `systemd-run --user --unit=traco-aulas`; some ao reiniciar; `journalctl --user -u traco-aulas` mostra o que entrou). Só importa se o nome disser a versão ("completo", "simplif" ou nome dado por ele); senão responde "DÚVIDA" e espera. Matéria sem pasta: "SEM PASTA". Painel ao lado (`~/.local/share/traco-aulas/aulas.html`): o que entrou, a próxima e o link do curso (`CURSO`, tirado do nome dos arquivos). Abrir a página do curso para ele pode, como um favorito; abrir aula por aula ou clicar por ele, não. Precisa do Traço aberto, sem nota aberta. Do Traço, a aula chega ao Leitor sozinha em menos de 1 minuto.
- **Aula só de questões** (31/12/2026): o vigia põe "(só questões)" no nome e o Traço a separa para o final (v2.88.0). O Leitor ainda conta a 12 de Português como teoria (145 páginas): ajustar lá pelo nome.
- **Todas as aulas, nos dois apps** (escolha dele, 31/12/2026). As 11 matérias com PDF do pacote batem com o edital do app (`FOCO_PF2025`). As 6 novas têm pasta em PF desde 31/12 (Estatística já entrou no plano; as outras, ainda não): Estatística, Direito Administrativo, Direito Penal, Processo Penal (no curso, "Processual Penal"), Legislação Especial ("Legislação") e Direitos Humanos. Administrativo: Prof. Herbert Almeida, decisão minha a pedido dele, com pouca evidência; trocar é mudar `PROF` no script. Contabilidade: a dos profs. Cardozo, Rosa e Sande (há outra, do Possati, no pacote).
- **Simplificada e completa** (decidido por mim a pedido dele, 01/01/2027: "decide isso por mim e já deixa no esquema"): lê-se a completa; só a **12 de Contabilidade** fica na simplificada (`Estr.SIMP`; no Leitor, `SIMP` em `app.js`: mudar nos dois). Por quê: 07 tem o mesmo texto nas duas; 11, 10 das 30 questões são de ajuste de avaliação patrimonial, que a simplificada resume em 1 página; 13 (DRE) caiu em 2012, 2018, 2021 e 2025; 12, só 1 item da PF, em 2018, e a simplificada tem 20 páginas em vez de 40 e cobre quase tudo. As questões vêm sempre da completa (`Estr.fullOf`). Ler qualquer uma das duas até o fim conta como aula lida (`Guia.fin`).
