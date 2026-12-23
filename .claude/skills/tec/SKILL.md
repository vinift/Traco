---
name: tec
description: Escolhe e imprime questões do TEC Concursos na conta do usuário pelo navegador (Claude in Chrome), só das matérias que ele já estudou, com filtros para a PF e sem repetir as das aulas do Estratégia nem as já feitas; deixa os PDFs no Drive para o app importar. Use quando ele pedir "/tec", "imprima questões do TEC", "pegue questões novas" ou "confira se este caderno repete questões".
---

# Questões do TEC para o Traço

Precisa do **Claude in Chrome** (sessão no computador dele: `claude --chrome` na pasta do Traço) e do conector do Google Drive. Sem o navegador, faça a parte 1 e a 4 (conferir PDFs que ele mesmo imprimiu). Repositório PÚBLICO: dados e PDFs só no scratchpad. Nunca digite a senha dele: se o TEC pedir login, ele entra.

## 1. O que já foi visto e o que excluir
**Comece pelo que já está pronto** no Drive, pasta "Traço Notas › IA": `traco-tec-plano.txt` (divisão por matéria, assuntos e o que fica fora), `traco-tec-feitas.json` (questões das aulas e já impressas, para o `conferir`) e `traco-tec-ids.json`. Só junte o que mudou desde a data do plano (aulas e respostas novas). Sem esses arquivos, monte assim:
- Drive, pasta "_arquivos do app": `biblioteca.json` (pastas e notas), `estudo.json` (`log.qa`: `x[4]` assunto, `x[1]` acertou, `x[8]` id do TEC ou `e:` = questão de aula). Nota "mapeamento de aulas" = datas de início e fim de cada aula. Notas da matéria (sem número no nome) = anotações dele; as numeradas ("03 Informática") são as aulas.
- Cadernos "Questões — <matéria>.traco" (gzip): `tec.q[].id` (o que está parado lá), `tec.topics` (até onde ele já imprimiu), `tec.srcs`.
- PDFs das aulas já vistas e os já impressos do TEC ("Questões <Matéria> - <assunto>.pdf", nas pastas dele no Drive; os > 10 MB não baixam pelo conector): `node .claude/skills/tec/questoes.js ler <pasta> <saida.json> [porta]` (várias pastas em paralelo, uma porta cada).

## 2. Filtros no TEC
Banca CEBRASPE (CESPE); tipo Certo/Errado; ano 2018 em diante (2015 em diante só para PF); sem anuladas e desatualizadas; só assuntos já vistos (nomes do TEC em `log.qa`). Ordem: PF → PRF, polícias civis e penais, ABIN → demais órgãos, mais novas primeiro. Assunto com menos de 80% de acerto entra primeiro. Antes de gastar o limite do dia, compare os ids e enunciados do caderno com as exclusões (parte 4) e tire as repetidas: cerca de 1 em cada 4 questões do TEC está nas aulas (medido em 23/12/2026: 360 de 1562).

Assunto já impresso com estes filtros volta quase todo repetido: peça só assuntos novos (em 23/12/2026, "Atos e Fatos Contábeis" não tinha nenhuma questão nova).

## 3. Imprimir
Sem o Claude Code no computador (Windows antigo): ele usa só a extensão do Chrome com um pedido pronto, imprime com Ctrl+P e sobe o PDF; a conferência é feita na nuvem.
Um caderno por matéria, em partes de até 200, com cabeçalho "Com matéria e assunto" e gabarito no fim (o app não lê sem isso). Limite do TEC: 1000 questões por dia. Nome: `Questões <Matéria> - <até qual assunto>.pdf`.

## 4. Conferir e entregar
`node .claude/skills/tec/questoes.js conferir novo.json feitas.json ids.json` lista as repetidas por PDF, assuntos, anos e o que fugiu do filtro. Só entregue com 0 repetidas: `limpa.py` (mesma pasta) tira questões do PDF já impresso, sem gastar o limite. Leia as novas: o assunto do TEC é largo e traz temas ainda não estudados (vão num PDF à parte, "(depois)"). Suba os PDFs para a pasta da matéria no Drive. No app: Pastas → matéria → "Do TEC (PDF)" → Do Drive. O app descarta sozinho (v2.40) o que já está no caderno, o que já foi respondido e o que ele fez à mão nas aulas da matéria; NÃO tira questão de aula que ele ainda não fez.
