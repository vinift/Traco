# Agora (estado do trabalho)

Atualize a cada etapa; apague o que acabou (o histórico fica no `HISTORICO.md`). Curto: o que é de uma área só vai para o `docs/` dela.

- **`main` = v2.106.0, tudo publicado, nada pela metade.** Ele está usando: comece pelo que ele pedir. APK 1.0.57 no tablet.
- **v2.106.1 pronta no branch `claude/sentry-2027-01-01`, falta ele autorizar** (Sentry: TRACO-2, TRACO-7, TRACO-9 e TRACO-A; só web). Substitui os branches `claude/sentry-2026-12-24` a `-31`, nunca publicados.
- **Sistema de estudo** (Traço no tablet + Leitor no computador): como funciona, o que é com ele, o que é com o Claude e onde olhar se algo falhar → `docs/leitor.md`. O que caiu nas provas, ordem e tempo das matérias → `docs/prova.md`.
- **Em outra conta:** passo a passo no começo de `docs/ponte.md`. O Leitor e as leituras das questões ficam no notebook (`~/leitor-estudos` e `~/traco-ponte/analise`, cada um com `LEIA-ME.md`), com cópia diária no Drive dele.
- **Planos no tablet:** "Férias totais" (1 a 10/01), depois Férias e, no fim delas, Foco, sozinhos. Férias, Foco e Recuperação refeitos em 01/01/2027, com autorização dele (critério em `docs/prova.md`). Cópias dos anteriores: `~/traco-ponte/planos-antes/` no notebook.

## Com data
- **11/01/2027, Leitor no notebook da empresa:** falta ele rodar lá o teste de Bluetooth (v2.99.0; passos na agenda dele) e mandar o resultado. Não cobrar antes; só então construir (`docs/leitor.md`, passo 4).
- **Abril, fim da teoria de Contabilidade:** rever o plano; o tempo dela vai para Estatística e Informática.

## A fazer quando chegar a hora
- RL só tem questões e revisão nos planos: a aula 09 (geometria, zero nas provas) ficou sem tempo de leitura, pôr no fim. Contagem e probabilidade (uns 9 dos 30 itens de RL) só estão nas aulas 06 e 07 de Estatística.
- Ao montar plano, conferir quantas questões sobram em cada caderno.
- No Leitor, a 12 de Português (só questões) ainda conta como teoria.
- Só se ele pedir: imagem do cronograma; "anote ou marque" em Administrativo e Direitos Humanos, quando entrarem no plano; cores das matérias novas (ele cria os grupos em ⋮ › Cores e títulos; cor errada: `Groups.C`, `twos`, `styles`).
- **Drive do notebook caindo 1 h depois de ligar:** o relógio ligava 3 h adiantado; passado a ele `sudo timedatectl set-local-rtc 0`. Se repetir, conferir `timedatectl`.

## Mais antigo, sem reclamação = resolvido (`achar.sh -v X.Y.Z` traz as funções)
- **Imagem em branco na nota** (v2.85.2): se voltar, `estado.imagens` no relatório (`'loading'` = o arquivo não abre; `enviada` > 0 e em branco = perdeu no Android, `InkLayer.sprite`).
- **Travadas de ~1,9 s** (30/12): suspeita de memória, não provada. Se repetir: `pss`/`livre` e vão entre amostras `s`; depois, reduzir no nativo (`CAP`, figurinhas, `Lm` fechar antes dos 4 min).
- **Aula 08 de RL pelas questões** (v2.76.2): Estudar de RL abre "Questões da aula 08" até acabar; caso único (`S.estNote`, `Tec.estOf`/`estEnd`).
- **Ponto depois de rabiscar para apagar** (v2.76.3): se voltar, `Native.inkDrop`, `InkView.clearUi` (no próximo APK, limpar também a camada guardada).
- **Escrita piscando** e **rolagem com zoom** (26 e 27/12): `memoria.paginaNativa.escrita` e `gfx` no relatório; `InkLayer.kt` → `ovDiv`, `CAP`, `OV_WHOLE`/`IDLE_MS`.

## Depende dele, não cobrar
- Folha Extra nas notas das matérias; 5 subgrupos do 3º período (⋮ › Cores e títulos); limpeza de PDFs sem uso; "Arrumar o Drive" (4 pastas vazias); revisão das semanas de Foco.
- **Questões do TEC** (skill `tec`): pausado por ele em 23/12, achou trabalhoso; próximo seria Português (conjunções e conectivos).
- Reel e carrossel: `docs/reels.md`.

## Aberto, sem pressa

- **"Sem pasta" e Drive:** a ferramenta está pronta no app; quem executa é ele (`.claude/rules/backup.md`).
- **Desenho nativo da nota:** etapas seguintes (aumentar `tileCap`, envio só do visível, gestos no nativo) em `docs/nativo.md`. Nada combinado.
- **Tarefa agendada do Sentry** (todo dia ~21h50): ver `docs/relatorios.md`.
- **Ideias não feitas:** moldura e cantos arredondados das imagens do Notewise (campos 7 e 9 → `e.frame`); "Melhorar escrita" na página inteira; alarme do cronômetro com o app fechado sem o app nativo (fora do alcance do PWA); caminho reserva de atualização (se o GitHub Pages parar, o app buscar a versão direto do repositório): oferecido em 30/12, ele preferiu só esperar.
