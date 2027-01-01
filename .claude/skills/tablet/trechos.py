#!/usr/bin/env python3
"""Reforço de um assunto (SKILL.md, seção 5b): achar e conferir os trechos de uma aula em PDF. Roda no notebook (pdftotext, pdftoppm, PIL).
  trechos.py aula.pdf achar 'OSI|TCP/IP'          páginas que falam do assunto, com quantas questões cada uma tem
  trechos.py aula.pdf linhas 22 23 24             cada linha com a altura (0 a 1) na página
  trechos.py aula.pdf ver saida.png 22:.485-.925,23:.08-.71 9:.62-.925    prévia: um grupo por trecho, emendado (vermelho = emenda)"""
import html, io, re, subprocess, sys
pdf, modo, *a = sys.argv[1:]
run = lambda *c: subprocess.run(c, capture_output=True, check=True).stdout
if modo == 'achar':
    for i, p in enumerate(run('pdftotext', '-layout', pdf, '-').decode('utf8', 'replace').split('\f')):
        n = len(re.findall(a[0], p, re.I))
        if n: print(f'pág {i + 1}: {n}×, {len(re.findall("Comentários", p))} questões, {len(p.split())} palavras | ' + ' / '.join(l.strip()[:60] for l in p.split('\n') if re.search(a[0], l, re.I))[:200])
elif modo == 'linhas':
    for n in a:
        x = run('pdftotext', '-bbox-layout', '-f', n, '-l', n, pdf, '-').decode('utf8', 'replace'); H = float(re.search(r'<page width="[\d.]+" height="([\d.]+)"', x).group(1)); print('## pág', n)
        L = [(float(m[1]) / H, float(m[2]) / H, html.unescape(' '.join(re.findall(r'>([^<]+)</word>', m[3])))) for m in re.finditer(r'<line xMin="[\d.]+" yMin="([\d.]+)" xMax="[\d.]+" yMax="([\d.]+)">(.*?)</line>', x, re.S)]
        for y1, y2, t in sorted(L): print(f'{y1:.3f}-{y2:.3f} {t[:70]}')
elif modo == 'ver':
    from PIL import Image
    cols = []
    for g in a[1:]:
        I = []
        for s in g.split(','):
            p, r = s.split(':'); y1, y2 = map(float, r.split('-')); i = Image.open(io.BytesIO(run('pdftoppm', '-f', p, '-l', p, '-singlefile', '-r', '60', '-png', pdf))).convert('RGB'); I.append(i.crop((0, int(y1 * i.height), i.width, int(y2 * i.height))))
        c = Image.new('RGB', (max(i.width for i in I), sum(i.height + 4 for i in I)), 'red'); y = 0
        for i in I: c.paste(i, (0, y)); y += i.height + 4
        cols.append(c)
    W = Image.new('RGB', (sum(c.width + 8 for c in cols), max(c.height for c in cols)), '#888'); x = 0
    for c in cols: W.paste(c, (x, 0)); x += c.width + 8
    W.save(a[0]); print(a[0], W.size)
else: sys.exit(__doc__)
