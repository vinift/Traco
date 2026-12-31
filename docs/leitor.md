# Leitor de estudos (app do notebook dele): o que o Traço precisa saber

Registrado a pedido dele em 31/12/2026 ("para ele saber que eu estou fazendo isso nas próximas coisas que a gente fizer"). É um projeto **separado**, feito em outra sessão, só no notebook (`~/leitor-estudos`, com o próprio `LEIA-ME.md`; troca de PDFs em `~/leitor-pdf-mint`). O código dele não entra neste repositório; aqui fica só o que liga os dois.

## Divisão de trabalho
- **Leitor (notebook):** ler as aulas em PDF, passar marca-texto, comentar, "Parei aqui", progresso e histórico de leitura.
- **Traço (tablet):** caderno escrito à mão, questões, erros, revisão, cartões, plano e cronômetro.
- Questões não aparecem no Leitor (pedido dele, 31/12/2026).

## O que o Leitor lê do Traço (mudou aqui, quebra lá: avise-o e diga o que ajustar na outra sessão)
| No Traço | Uso no Leitor |
|---|---|
| Backup no Drive: `arquivo-<blobId>.pdf` e as notas `.traco` | os PDFs chegam ao notebook com o nome da nota, na mesma árvore de pastas |
| `biblioteca.json`: `folders` (nome, `parentId`, `color`, `ord`), `heads` (`title`, `folderId`, `qb`), `groups[].colors.highlighter` | matérias, cores, marca-textos; `qb` = caderno de questões, fica de fora |
| `estudo.json`: plano, períodos, ciclo e semanas | "Hoje no plano"; a conta do `StudyPlan.week` está copiada lá |
| PDF das notas, em Pasta/Título/Título.pdf | notas, só leitura |
| Nomes das pastas principais (PF, Direito, Outros) e número no começo do título ("05 …", "Aula 05 …") | setor e o que é aula (aqui, a mesma regra está em `Shelf.num`, v2.87.0) |

## O que volta
- **Marcas:** entram no próprio PDF, sobem por cima do mesmo arquivo do Drive e o Traço busca (`js/pdfext.js`, v2.75.0). Nunca com páginas a mais ou a menos: os dois lados recusam.
- **Onde parou** (v2.89.0) e **trecho de hoje** (v2.93.0): `leitura.json`, na pasta de dados do Drive. Traço = `js/leitura.js`; Leitor = `~/leitor-estudos/leitura.py`. Formato no topo dos dois; mudou num, mude no outro.

## Plano combinado (31/12/2026): "faça o que achar melhor"
1. **Onde parou, nos dois:** feito (v2.89.0) e conferido de verdade em 31/12: as 35 aulas do Leitor aparecem no tablet. O Leitor acha a pasta de dados pelo id (há pastas de mesmo nome no Drive).
2. **Leitura das questões** de todas as aulas: feito (v2.90.0), 9.426 com gabarito, de 9.428. É a base do passo 3; falta o mapa assunto → páginas de teoria → questões.
3. **Guia do que ler: nada é pulado** (decidido em 31/12, ele deixou comigo: "garanta que vai ser o melhor… um erro aqui pode custar muito"). A ideia do teste curto para pular assunto foi medida e **descartada**: com 6 de 7, quem acerta só 70% do assunto seria mandado pular em 33% das vezes (com 9 de 10, 15%), e só ~15% das páginas têm questões do Cebraspe suficientes por assunto. Ele já acerta de 78% a 88% nas matérias que estuda (2.400 questões): o método funciona, o risco é a cobertura. Então: ler tudo, em ordem, com a quantidade do dia; e abrir as matérias de peso que estão fora do plano, primeiro Estatística (peso 3 em `FOCO_PF2025`), no lugar da teoria de RL quando ela acabar. Feito nos dois (v2.93.0): o trecho do dia é combinado pelo `leitura.json` (campos `d` e `r`, formato no topo de `js/leitura.js`). A conta do fim pode diferir em 1 ou 2 páginas (o Leitor não conta resumo no meio da aula); por isso vale o combinado.
   - **Dentro do PDF** (pedido dele, 31/12): o guia aparece na própria visualização da aula (o que ler, o que pular), não numa tela à parte; nos dois apps. Depende do mapa por aula: assunto → páginas de teoria → questões.
   - **Como ele estuda** (31/12): lê no Leitor (computador) com o caderno do Traço aberto no tablet, ao lado. Então: guia de leitura no PDF do Leitor; teste antes de ler, "o que e quando" e "terminei" no Traço. Questões continuam fora do Leitor e o PDF nunca é cortado.
   - **Plano:** vale o do app (`StudyPlan`), não as imagens de cronograma dele (desatualizadas na revisão, dito por ele). Os horários e a rotina são pessoais: não registrar aqui (repositório público). Ideia: o app gerar a imagem do cronograma a partir do plano.
   - **Início do Leitor** (31/12, pedido dele: "mais direto… sem eu ter que pensar muito"): uma coisa só, o que fazer agora, com botão; o resto do dia embaixo; matérias e gráfico fora da frente. Não voltar a encher.
   - No Leitor (31/12, decisão deixada comigo): páginas do dia no início e no topo da aula, linha fina onde termina. Sem "pode passar", sem questões, PDF inteiro.
   - **Anotar ou só marcar** (31/12, ele topou e pediu bem evidente): no Leitor, faixa fixa por assunto; média, alta e altíssima = anote no caderno; baixa e baixíssima = só marca-texto. Fonte: a marca do professor, que só existe em Informática (46% das páginas que faltam são de baixa). As outras matérias esperam fonte real: ele não quer número de plataforma de questões, só de **provas de fato** (cadernos oficiais da PF) e o Raio-X do curso, que ELE baixa. Deduzir pelas questões da aula: testado, erra 37%, descartado.
   - **Cartões pelo que mais cai** (ideia dele, 31/12): fazer junto, com a mesma fonte, usando o que já existe (`PFoco.alto`, `S.foco`).
   - **Ele lê e transcreve** um resumo no caderno (dito por ele em 31/12): o ritmo é o dos dois juntos. Medido por `ritmo.py` (notebook), só aulas lidas com o cronômetro e sem "pulei a leitura": Informática 9 páginas por hora (era 18 contando as de novembro), RL 9,7, Português 8, Constitucional 5,7, Contabilidade 6 (sem o tempo de revisão). A primeira medida (35, 45, 14, 8, 7) estava errada. O app ajusta sozinho (`Guia.learn`).
   Base: pré-teste ajuda no que foi testado (metanálise de 2024, g = 0,54), pouco no resto; parar de estudar o que já se sabe custa pouco, parar de testar custa muito (Kornell e Bjork, 2008).
4. **Leitor na internet.** A tela dele (`app/`) já conversa com um motor por `api/…`. Mesma tela, dois motores: no notebook fraco continua o local (poppler, rápido); em qualquer outro computador, uma página com pdf.js, páginas desenhadas antes e guardadas, PDFs e progresso no Drive. Preocupação dele: desempenho; medir no notebook antes de trocar qualquer coisa.
- **Leve sempre** (pedido dele): arquivos pequenos, nada de relatório grande para IA ler. As medidas de cada aula (teoria × questões) estão em `~/traco-ponte/analise/` no notebook, com um `LEIA-ME`.
- **Outra conta do Claude Code dele** (mais conectores: Gmail, Drive): começa por este repositório, tudo está aqui e nos `LEIA-ME` do notebook.

## Aula nova
- **Baixar do Estratégia é sempre ele, com o clique dele.** Os termos (4.13) proíbem "utilizar meios automatizados para acessar o material", com cancelamento sem reembolso (6.3) e 50 downloads por dia por produto (3.5.9). Não abrir aula, baixar nem percorrer o site por robô. Exceção única, a pedido dele em 31/12: ler a página "Meus cursos" para saber os nomes das matérias (feito, abaixo). Ele concordou em 31/12/2026: "eu baixo e você incorpora".
- **Incorporar é automático:** `~/traco-ponte/importar_aulas.py` no notebook lê a capa do PDF baixado (número e matéria), acha a pasta-matéria no Traço e importa pelo cabo; pula o que já existe e só cria notas novas. Sem opção mostra o que faria; `--enviar` importa; `--vigiar` fica olhando a pasta Downloads (ligado em 31/12 com `systemd-run --user --unit=traco-aulas`; some ao reiniciar; `journalctl --user -u traco-aulas` mostra o que entrou). Só importa se o nome disser a versão ("completo", "simplif" ou nome dado por ele); senão responde "DÚVIDA" e espera. Matéria sem pasta: "SEM PASTA". Painel ao lado (`~/.local/share/traco-aulas/aulas.html`): o que entrou, a próxima e o link do curso (`CURSO`, tirado do nome dos arquivos). Abrir a página do curso para ele pode, como um favorito; abrir aula por aula ou clicar por ele, não. Precisa do Traço aberto, sem nota aberta. Do Traço, a aula chega ao Leitor sozinha em menos de 1 minuto.
- **Aula só de questões** (31/12/2026): o vigia põe "(só questões)" no nome e o Traço a separa para o final (v2.88.0). O Leitor ainda conta a 12 de Português como teoria (145 páginas): ajustar lá pelo nome.
- **Todas as aulas, nos dois apps** (escolha dele, 31/12/2026). As 11 matérias com PDF do pacote batem com o edital do app (`FOCO_PF2025`). As 6 que ele ainda não começou têm pasta em PF desde 31/12, fora do plano: Estatística, Direito Administrativo, Direito Penal, Processo Penal (no curso, "Processual Penal"), Legislação Especial ("Legislação") e Direitos Humanos. Administrativo: Prof. Herbert Almeida, decisão minha a pedido dele, com pouca evidência; trocar é mudar `PROF` no script. Contabilidade: a dos profs. Cardozo, Rosa e Sande (há outra, do Possati, no pacote).
- **Simplificada e completa** (31/12/2026): ele lê a simplificada quando já conhece o assunto; as questões vêm da completa (`Estr.simp`/`fullOf`). No Leitor, com os dois PDFs do mesmo número, hoje conta como aula o primeiro em ordem alfabética (a completa): ajustar lá para contar a simplificada.
