---
paths:
  - "js/{editor,tables,align,bucket,geom,render,navigation,natpage,tiles,native,toolbar,shapeedit,crop,fade,colorpicker,split,beautify,ocr,spell,palmcal,bugreport}.js"
  - "android/**"
---
# Nota (escrita, formas, gestos): decisões dele e cuidados

- Zoom, memória, palma e rolagem foram ida-e-volta: antes de mudar, `achar.sh` pela função e leia o porquê no histórico.
- **Tela cheia** (v2.24.1): entra ao escrever com a caneta ou com toque duplo numa área vazia; sai só tocando no topo; sem botões e sem aviso.
- **Previsão do traço** (`S.inkPredict`) fica ligada.
- **Tabela** = formato `tv: 2` (v2.6).
- **Alinhamento:** o antigo (`snap1`/`setGuides`) saiu de vez (v2.4). Com a caneta e com o 2º dedo, mover é sempre livre (v0.25; confirmado em 23/12/2026: a caneta não alinha). Escrita à mão não gruda em formas, só no meio da página e na célula da tabela (v1.77).
- `Spell`: não criar método `words`; o estado da barra é `sbar` (`strip` é tirar acento).
- **Geometria em dois lugares:** mudou o traço/modelo na web (`geom.js` `penRadii`/`splinePts`/`buildRadiiPath`/`buildPolyPath`, `render.js` `drawTemplate`, `editor.js` `drawPageSep`) ou a estabilização (`addDrawPoint`/`mapPressure`/`penRadius`)? Mude também no Android (`page/InkLayer.kt`, `ink/StrokeFilter.kt`).
