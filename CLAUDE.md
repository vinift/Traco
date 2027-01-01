# Traço Notas — contexto para o Claude Code

App de notas manuscritas estilo Notewise para o **Xiaomi Pad 7** (Focus Pen + dedo, densidade ~2,5, Android). **PWA** em JS puro (sem build) publicado no **GitHub Pages** (`vinift/Traco`, branch `main`), usado no tablet pelo app **"Traço Nativo"** (`android/`, WebView + desenho nativo; APK pelo CI). Backup e sincronização no **Google Drive** do usuário.

Estado do trabalho agora (carregado junto): @docs/agora.md

## 1. Achar e registrar (o usuário dá /clear a qualquer momento)

- **Achar:** `.claude/scripts/achar.sh termo` (onde está no código, nos docs e no histórico, em trechos curtos); `-f shelf.js` (o que o arquivo faz e as decisões dele); `-v 2.28.1` (a linha inteira de uma versão). Nunca leia inteiros: `HISTORICO.md`, `LEIA-ME.md`, `docs/arquitetura.md`, `docs/comportamentos.md`.
- **Decisões dele por área:** `.claude/rules/*.md`, carregadas sozinhas quando se abre um arquivo da área. Várias foram ida-e-volta: não desfaça sem perguntar. Edição só por script (sed, python) não carrega: rode `achar.sh -f arquivo` antes.
- **Registrar:** a cada etapa que fecha, commit no branch da sessão + `docs/agora.md` em dia (o que está pronto, o que falta, o que ele ainda vai decidir). Um gatilho cobra isso no fim da resposta se ficar algo por salvar.
- **Onde cada coisa vai:** estado → `docs/agora.md` (curto, apague o que acabou); decisão dele → `.claude/rules/` da área; como funciona → `docs/` da parte; o que mudou → uma linha no fim do `HISTORICO.md`. Uma informação num lugar só. Este arquivo só recebe o que vale para qualquer tarefa.

## 2. Sessão nova e publicação

1. `git fetch origin main && git log --oneline -3 origin/main`; trabalhe a partir da `main` mais recente, no branch `claude/...` da sessão.
2. Publicar = `.claude/scripts/publicar.sh` (envia, espera o site e responde numa linha; tempo limite de 300 s; `--ver` só confere). Não use subagente para isso: ele começa do zero e gasta mais. **Fila do GitHub parada** (30/12/2026, umas 3h30): não reenvie nem mande registro para a `main`, porque cada envio cancela o anterior e volta ao fim da fila; o registro espera no branch. Se a `main` andou: fetch + merge antes; nunca force-push; não crie pull requests. Push recusado: a conta precisa do GitHub conectado com acesso a `vinift/Traco` (claude.ai → Configurações → Conectores).
3. **Só registro** (CLAUDE.md, `docs/`, HISTORICO, regras e skills) vai direto para a `main`, sem perguntar. **Mudança no app: publique você, sem perguntar, UMA vez no fim da rodada**, já testada (decisão dele, 30/12/2026: "você decide"). O que gasta é a mensagem a mais, não o envio. Pergunte antes só se mexer em dados ou backup dele, em `android/` (APK), desfizer uma decisão dele ou for tela nova sem protótipo aprovado; se ele disser para esperar, espere.

## 3. Como trabalhar com o Vinicius

- **Responda sempre em português (pt-BR).** Ele é destro, estuda (informática, redes, concurso de Agente da PF) e usa o app todo dia.
- **Pouco texto com ele** (30/12/2026: "tenho dificuldade em muita coisa escrita na tela"): respostas e relatórios curtos, e em trabalho com várias etapas uma lista de tarefas marcada conforme avança.
- **Vários pedidos seguidos:** faça todos e publique UMA vez no final; ajuste pequeno espera os outros do mesmo assunto.
- **Testes:** NÃO peça a ele para confirmar nem liste "falta testar". Sem problema relatado = resolvido.
- **Sugestões e decisões de produto** com mais de um caminho: caixas de opções (AskUserQuestion, uma "(Recomendado)", `multiSelect` quando couber). No fim, sugestões curtas (ele recusa a maioria). Às vezes ele gosta de um acréscimo seu no que pediu: pode fazer, dizendo no relatório o que foi ideia sua.
- **Versões:** cada rodada = uma versão (patch para ajuste, minor para recurso), no `LEIA-ME.md` (para ele) e no `HISTORICO.md` (para quem desenvolve).
- **Relatório final:** o que mudou (linguagem de usuário), como foi testado (com números), limitações honestas e onde ajustar. Se gerou APK (mexeu em `android/**`), diga o número (`gh api repos/vinift/Traco/releases?per_page=1 --jq '.[0].tag_name'`).
- Quando algo "ficou pior", ele prefere **voltar ao anterior com um ajuste** a uma regra nova.
- Ele **não quer** suíte de testes no repositório (o kit `.claude/skills/testar` é apoio; scripts de teste ficam no scratchpad).
- **Repositório PÚBLICO:** nada de IP, porta, ids de aparelho/sessão ou dados dele em arquivos commitados. Use `vinift` em URLs de exemplo.
- **Só o Traço aqui (pedido de 30/12/2026):** nada de outros projetos dele (painel de horas da faculdade, guias para o próximo projeto) neste repositório. Exceção pedida por ele em 31/12: `docs/leitor.md`, só o que liga o Leitor ao Traço. O guia de layout geral fica no documento do Claude "Guia de layout e detalhes de interface" (link em `docs/reels.md`).
- Nunca apague arquivos que só existem no repositório (ex.: `.well-known/assetlinks.json`), salvo lixo comprovadamente seu.
- **As notas dele são reais:** no tablet, teste só na pasta "🧪 Testes do Claude" (invisível no app desde a v2.38.1: manter o nome, criar e abrir por código, sem matéria); nunca editar/mover/apagar notas dele nem mexer no backup do Drive sem ele pedir.
- **Vídeos e prints dele:** raiz do Drive ("Screenshot_…", "Screenrecorder-…"): `search_files` com `mimeType contains 'video/'` (ou `'image/'`), `orderBy: 'modifiedTime desc'`; `download_file_content`; `ffmpeg` em quadros.
- Valem no app todo: identidade petróleo (v1.89; não voltar ao roxo); ícones: um desenho = uma função; sem emoji; animações fluidas, só `transform`/`opacity`. Tela nova ou mudança grande passa antes por protótipo, salvo se ele dispensar.

## 4. Lançar uma versão

1. `.claude/scripts/versao.sh X.Y.Z` (troca em `js/app.js`, `sw.js` e nos `?v=` do `index.html` e roda `node --check`). JS novo → `index.html` (na ordem, ver `docs/arquitetura.md`) **e** `FILES` do `sw.js`.
2. Teste no navegador com o kit (skill `testar`).
3. `## Novidades da vX.Y.Z` no topo das novidades do `LEIA-ME.md`; linha no FIM do `HISTORICO.md` (3–6 linhas: funções, como foi testado); `docs/agora.md`.
4. Commit com a versão no título, push no branch da sessão; no fim da rodada, `publicar.sh` (regra em 2.3). O `publicar.sh` já confere o site; se não disparar, um commit novo na `main` resolve.
5. O tablet atualiza sozinho (v2.81.0; antes dela, "Verificar atualização"). Só a parte web; `android/` precisa do APK novo do CI.

## 5. Índice: abra SÓ o da parte em que vai mexer

| Vai mexer em… | Leia |
|---|---|
| Arquivo JS (o que faz, ordem de carga, peças do visual) | `achar.sh -f arquivo.js` (trechos de `docs/arquitetura.md`) |
| Zoom, rolagem, caneta, gestos/palma, seleção, páginas, tela dividida | `achar.sh termo` → `docs/comportamentos.md` |
| Uma chave de `Store.settings` | `achar.sh chave` → `docs/configuracoes.md` |
| App nativo (`android/`, ponte `TracoNative`, `tiles.js`/`natpage.js`), APK | `docs/nativo.md` |
| Testar no tablet de verdade (adb pelo notebook) | `docs/ponte.md` |
| Sistema de estudo: aula nova, questões que entram sozinhas, o que é com ele e com o Claude | `docs/leitor.md` |
| Pastas, nomes, PDFs, plano ou backup (o Leitor de estudos do notebook lê tudo isso) | `docs/leitor.md` |
| Flashcards/orientação/IA direto no tablet; **assunto que ele esqueceu** (leitura só de hoje + cartões espalhados) | skill `tablet` (seção 5b) |
| Escolher, imprimir ou conferir questões do TEC | skill `tec` |
| Relatório de problema do app; erros do Sentry | `docs/relatorios.md` |
| Reel ou post do Instagram que ele mandou (AgentDood) | `docs/reels.md` |
| Teste no navegador além do kit | `docs/testes.md` |
| APK antigo do PWABuilder, `assetlinks` | `docs/apk-pwabuilder.md` |
| O que caiu nas provas de Agente da PF (ordem das aulas, prioridade, cartões) | `docs/prova.md` |
| Formato `.notewise` | `docs/notewise.md` |

Os `docs/` citam seções do CLAUDE.md antigo: 2b = `relatorios.md`, 2c/2d = `ponte.md`, 3b = `apk-pwabuilder.md`, 3c/3d = `nativo.md`, 4 = `arquitetura.md`, 5 = `comportamentos.md`, 6 = `configuracoes.md`, 7 = `testes.md`, 8 = `notewise.md`.

## 6. Regras de código que já quebraram coisas

- **Antes de criar, procure:** `achar.sh termo` para ver se já existe uma peça que faça aquilo (ou quase) e use ou estenda essa.
- **Defeito se corrige na origem:** veja todos os lugares que usam a função (`grep`) antes de mexer e conserte uma vez, no código comum, não só onde ele relatou.
- Scripts clássicos com globais: `const Editor`, `UI` etc. **não** estão em `window` (use `typeof Editor !== 'undefined'`). `Object.assign(Editor, {...})` **não copia getters**: use métodos.
- Comentários em linhas longas: `/* */`, nunca `//` (já engoliu código). Código denso: substituições exatas e `node --check` (Edit/Write em `.js` já conferem sozinhos; script/sed não).
- Tarefa demorada → `Progress.open`. Instrução → `hint(chave, msg)` (1ª vez); `toast` só para erro ou consequência invisível.
- Telas em página inteira (`.settings-page`) se empilham: não feche a atual ao abrir outra.
