# Relatórios de problema (bug) do usuário

(Movido do CLAUDE.md em 17/12/2026, v2.24.0. Leia quando a tarefa mexer nesta parte; ao mudar regra/arquitetura daqui, atualize ESTE arquivo.)

## 2b. Como receber os relatórios de problema (bug) do usuário — vale para qualquer conta

O usuário relata problemas pelo app: toque com 4 dedos na nota, ou ⋯ → "Relatar problema visual". Cada relatório é um JSON com o estado, os eventos dos últimos 30 s e, no app nativo, um print da tela. Ele chega por um destes caminhos:
1. **Google Drive (v1.46.1, automático):** pasta "Traço Notas › Relatórios de problema" no Drive do usuário, com `traco-bug-AAAA-MM-DD-HHMMSS-xxxx.json` e o print `.jpg` do mesmo nome. Se a sessão tiver o conector do Google Drive, procure por nome (`traco-bug-`) e leia o mais recente. Envio automático só com o backup no Drive conectado; interruptor `S.bugDrive`; botão "Drive" na lista para reenviar. Desde a v2.38.2 o que não subiu nos últimos 7 dias é reenviado sozinho (20 s após abrir o app e no fim de cada backup); se o usuário diz que mandou e não está no Drive, peça para abrir o app com internet e procure de novo.
2. **Sem conector do Drive:** peça ao usuário para abrir Configurações → Avançado → Relatórios de problema e tocar em "Copiar" (o JSON sem o print, para colar na conversa) ou "Compartilhar" (o arquivo `.json` com o print dentro, campo `print` em base64).
3. **Prints e vídeos de exemplo** (não são relatórios): o usuário põe na raiz do Drive ("Screenshot_…_io.github.vinift.traco.nativo.jpg", "VID_….mp4"). Procure com `search_files` por `mimeType contains 'image/'` (ou `'video/'`) e `modifiedTime` recente, `orderBy: 'modifiedTime desc'`; vídeo → `ffmpeg` em quadros (tem no ambiente). Só leitura.
4. Questão errada (sem texto, mal cortada): `estado.questoes.naTela` (v2.40.6) diz o PDF, o número no original e `recortes` [página, de, até]; baixe a aula no Drive e rode `Estr.parse`/`Tec.parse`. Travou? Veja `long` (tarefa longa), `gi.atraso` e `tar` (v2.40.5: tarefa em segundo plano que rodava) em `eventos`. Leitura dos campos: seção 4 (`js/bugreport.js`) e os itens do `HISTORICO.md` da v0.54, v1.2.3, v1.45.5, v1.45.10, v1.45.11 e v1.46.

## Erros automáticos (Sentry)

Projeto "traco", org `traco-xo`; envio pelo `ErrSend` (util.js). Leia com o conector Sentry (`search_issues`) quando o usuário falar de e-mail de erro. Já resolvidos: TRACO-2/TRACO-3 (ruído: app fechado nos recentes, internet caída; filtrados na v2.26.2), TRACO-4 (cópia local com nomes ~2…~5 ocupados; v2.28.2), TRACO-6 (403 ao arrumar o Drive; v2.32.1), TRACO-7 (reconectar o Google; filtrado na v2.99.2), TRACO-A (worker da cópia no tablet não abriu e a cópia parava; v2.99.2). Abertas: TRACO-2 (o Android fechou o app; desde a v2.99.2 só chega se ele estava na tela ou sem como saber: "app na tela" é defeito a investigar), TRACO-9 (queda falsa no PDF; v2.99.2) e TRACO-8 (memória do PDF; a v2.65.0 passou a limpar a cada página).

Desde 18/12/2026 a tarefa agendada "Erros do Traço no Sentry" (todo dia ~21h50, nuvem) investiga issues novas, corrige num branch `claude/sentry-AAAA-MM-DD` sem publicar e avisa no celular. Ela precisa do conector Sentry e do repositório `vinift/Traco` nas fontes da própria tarefa (claude.ai/code → rotinas); sem o repositório o push é recusado.
