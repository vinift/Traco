#!/usr/bin/env bash
# Procura barata no projeto (trechos curtos em vez de linhas de milhares de letras).
#   achar.sh termo [mais termos]   onde está: definição e uso no código, decisões, docs e histórico (mais novo primeiro)
#   achar.sh -f shelf.js           ficha do arquivo: o que faz, decisões da área e índice das funções com a linha
#   achar.sh -v 2.28.1             linha(s) inteira(s) daquela versão no histórico
#   -n 20                          mostra mais resultados por parte (padrão 6)
exec python3 -I - "$(git rev-parse --show-toplevel)" "$@" <<'PY'
import sys, re, os, glob, unicodedata, fnmatch
root, args = sys.argv[1], sys.argv[2:]; os.chdir(root)
n = 6
if '-n' in args: i = args.index('-n'); n = int(args[i + 1]); del args[i:i + 2]
if not args: sys.exit('uso: achar.sh termo | -f arquivo.js | -v 2.28.1')
def fold(s): return ''.join(unicodedata.normalize('NFD', c)[0] for c in s).lower()  # 1 letra -> 1 letra: as posições batem
def lines(p): return open(p, encoding='utf-8', errors='replace').read().split('\n')
def expand(g): # {a,b} -> a | b
    m = re.search(r'\{([^}]*)\}', g); return [g] if not m else [y for x in m.group(1).split(',') for y in expand(g[:m.start()] + x + g[m.end():])]
HIST = 'HISTORICO.md'
if args[0] == '-v':
    v = args[1].lstrip('v'); r = [f'{i + 1}: {l}' for i, l in enumerate(lines(HIST)) if re.match(r'^- \W*v' + re.escape(v) + r'(?![\d.]*\d)', l)]
    sys.exit(print('\n'.join(r) if r else f'nada para v{v}'))
if args[0] == '-f':
    f = os.path.basename(args[1]); f += '' if '.' in f else '.js'; hit = [p for p in glob.glob('js/*') + glob.glob('*.js') if os.path.basename(p) == f]
    print('== ' + (hit[0] if hit else f)); arq = [l for l in lines('docs/arquitetura.md') if re.match(r'^\s*- [^—]{0,60}`(js/)?' + re.escape(f), l)]
    if not arq: # sem ficha própria: o trecho dos docs que fala dele e o comentário do alto do arquivo
        for l in lines('docs/arquitetura.md'):
            j = l.find(f)
            if j > 0 and not re.search(r'carregados nesta ordem', l): arq.append(('…' if j > 200 else '') + l.strip()[max(0, j - 200):j + 600])
        arq = arq[:3]
        if hit: c = re.search(r'/\*.*?\*/', open(hit[0], encoding='utf-8').read()[:4000], re.S); arq += [c.group(0)[:700]] if c else []
    print('\n'.join(arq) or '(sem descrição)')
    for r in sorted(glob.glob('.claude/rules/*.md')):
        t = open(r, encoding='utf-8').read(); head = t.split('---')[1] if t.startswith('---') else ''
        if hit and any(fnmatch.fnmatch(hit[0], g) for p in re.findall(r'"([^"]+)"', head) for g in expand(p)): print(f'== decisões da área: {r}\n' + t.split('---', 2)[2].strip())
    if hit:
        F = []
        for i, l in enumerate(lines(hit[0])):
            m = re.match(r'^(?:const (\w+) = \{|(?:async )?function (\w+)\(|  (?:async )?(\w+)\([^)]*\) \{)', l)
            if m and (m.group(1) or m.group(2) or m.group(3)) not in ('if', 'for', 'while', 'switch', 'catch'): F.append(f'{m.group(1) or m.group(2) or m.group(3)}:{i + 1}')
        print(f'== funções ({len(F)}): ' + ' '.join(F))
    sys.exit()
T = [fold(a) for a in args]
def cut(l, w):
    s = l.strip()
    if len(s) <= w: return s
    q = fold(s); i = max(0, q.find(T[0]) - w // 3); return ('…' if i else '') + s[i:i + w] + '…'
def scan(paths):
    for p in paths:
        for i, l in enumerate(lines(p)):
            q = fold(l)
            if all(t in q for t in T): yield p, i + 1, l
def show(title, R, w, k):
    if R: print(f'== {title} ({len(R)})'); print('\n'.join(f'{p}:{i}: {cut(l, w)}' for p, i, l in R[:k])); 
    if len(R) > k: print(f'   … mais {len(R) - k} (-n para ver)')
code = list(scan(sorted(glob.glob('js/*.js')) + ['sw.js', 'index.html'] + glob.glob('css/*.css') + glob.glob('android/app/src/main/**/*.kt', recursive=True)))
d = re.compile(r'(?:^|\W)(?:function |const |let |class |fun |object |val |var )?' + re.escape(args[0]) + r'\s*(?:\([^)]*\)\s*(?::\s*\w+\??\s*)?\{|=\s*[({\[]|: (?:function|async|\())', re.I)
defs = [x for x in code if len(args) == 1 and d.search(x[2])]; ids = {(p, i) for p, i, _ in defs}
show('definição', defs, 200, n); show('uso no código', [x for x in code if (x[0], x[1]) not in ids], 170, n)
show('decisões', list(scan(sorted(glob.glob('.claude/rules/*.md')))), 420, n)
show('docs', list(scan(sorted(glob.glob('docs/*.md')))), 420, n)
show('histórico, mais novo primeiro', [((re.search(r'v\d+(?:\.\d+)+', l[:40]) or [HIST])[0], i, l) for p, i, l in reversed(list(scan([HIST])))], 320, n)
PY
