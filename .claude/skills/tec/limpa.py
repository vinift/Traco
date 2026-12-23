# Tira questões de um PDF impresso do TEC sem reimprimir (apaga o texto de verdade; o app lê só as que ficam).
# pip install pymupdf; python limpa.py entrada.pdf saida.pdf 1,3,4   (números que FICAM). Depois: questoes.js ler + conferir na saída.
import pymupdf,re,sys
src,out,keep=sys.argv[1],sys.argv[2],set(map(int,sys.argv[3].split(',')))
d=pymupdf.open(src); marks=[]; gab=None
for p in d:
    for b in p.get_text('dict')['blocks']:
        for l in b.get('lines',[]):
            t=''.join(s['text'] for s in l['spans']).strip()
            if re.match(r'^www\.tecconcursos\.com\.br/questoes/\d+',t): marks.append((p.number,l['bbox'][1]))
            if t=='Gabarito': gab=(p.number,l['bbox'][1])
marks.sort(); assert marks and gab, "não parece um caderno do TEC com gabarito"
ends=marks[1:]+[gab]
for i,(a,b) in enumerate(zip(marks,ends),1):
    if i in keep: continue
    for n in range(a[0],b[0]+1):
        p=d[n]; H=p.rect.height; y0=a[1]-1 if n==a[0] else 28; y1=b[1]-1.5 if n==b[0] else H-26
        if y1>y0: p.add_redact_annot(pymupdf.Rect(0,y0,p.rect.width,y1),fill=False)
for p in d: p.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_REMOVE,graphics=pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED)
d.save(out,garbage=4,deflate=True)
