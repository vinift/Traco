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
O que ele marca entra no próprio PDF, sobe por cima do mesmo arquivo do Drive e o Traço busca (`js/pdfext.js`, v2.75.0). Nunca com páginas a mais ou a menos: os dois lados recusam. O progresso de leitura fica só no notebook; o Traço não o vê.

## Aula nova
Hoje o caminho completo é importar no Traço (daí ela chega ao Leitor sozinha). Aula posta direto na pasta do notebook aparece só no Leitor; fazê-la chegar ao Traço está na lista de lá. Ele quer pôr todas as aulas do curso, nos dois apps (31/12/2026): quem faz é a outra sessão. Baixar do Estratégia é sempre ele (os termos proíbem robô).
