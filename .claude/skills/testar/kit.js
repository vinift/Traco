/* Kit de teste do Traço no navegador (Playwright). NÃO é suíte de testes: é apoio para scripts avulsos no scratchpad.
   Uso (script no scratchpad):
     const K = require('/home/user/Traco/.claude/skills/testar/kit.js');   // ou o caminho do repositório
     const t = await K.open({ tablet: true });            // servidor sobe sozinho na porta 8765
     await t.note('teste', { pages: 2 });                 // nota nova aberta no editor
     await t.pen([[500, 400], [600, 430]]);              // traço de caneta (px da tela)
     await t.tap(640, 30); await t.drag(400, 650, 400, 150);
     console.log(await t.ev(() => Editor.note.pages.length)); await t.shot('a.png'); await t.close();  */
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const http = require('http'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const up = (port) => new Promise((r) => http.get({ host: '127.0.0.1', port, path: '/index.html', timeout: 800 }, (res) => { res.resume(); r(res.statusCode === 200); }).on('error', () => r(false)).on('timeout', function () { this.destroy(); r(false); }));
async function server(port = 8765, root = ROOT) {
  if (await up(port)) return null;
  const s = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore', detached: true }); s.unref();
  for (let i = 0; i < 50 && !(await up(port)); i++) await new Promise((r) => setTimeout(r, 100));
  return s;
}
async function open(o = {}) {
  const port = o.port || 8765; const srv = await server(port, o.root || ROOT);
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: o.viewport || { width: 1280, height: 800 }, hasTouch: true, deviceScaleFactor: o.tablet ? 2.5 : 1 });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  if (o.init) await p.addInitScript(o.init);
  await p.goto(`http://127.0.0.1:${port}/?x=${Date.now()}`); await p.waitForFunction(() => typeof App !== 'undefined' && typeof Store !== 'undefined' && Store.settings, null, { timeout: 15000 }); await p.waitForTimeout(800);
  const c = await ctx.newCDPSession(p); if (o.cpu) await c.send('Emulation.setCPUThrottlingRate', { rate: o.cpu });
  const wait = (ms) => p.waitForTimeout(ms);
  const t = {
    b, ctx, p, c, errs, wait,
    ev: (fn, arg) => p.evaluate(fn, arg),
    /* nota nova aberta; opts: pages (n), w/h, mode, tpl (modelo de página) */
    async note(title = 'teste', op = {}) {
      return p.evaluate(async ([title, op]) => { const n = newNote({ title }); if (op.mode) n.mode = op.mode; const p0 = n.pages[0];
        if (op.w) p0.w = op.w; if (op.h) p0.h = op.h; if (op.tpl) p0.template = op.tpl; for (let i = 1; i < (op.pages || 1); i++) n.pages.push(newPage(p0.w, p0.h, p0.template ? JSON.parse(JSON.stringify(p0.template)) : null));
        await Store.putNote(n); await App.openNote(n.id); return n.id; }, [title, op]).then(async (id) => { await wait(700); return id; });
    },
    tool: (k) => p.evaluate((k) => UI.setTool(k), k),
    /* caneta: pontos [[x, y], …] em px da tela; espera 600 ms no fim (proteção de palma antes do dedo) */
    async pen(P, op = {}) {
      const ev = (type, [x, y]) => c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, pointerType: 'pen', force: op.force || 0.5, clickCount: 1 });
      const pts = P.length === 2 && !op.raw ? Array.from({ length: 12 }, (_, i) => [P[0][0] + (P[1][0] - P[0][0]) * i / 11, P[0][1] + (P[1][1] - P[0][1]) * i / 11]) : P;
      await ev('mousePressed', pts[0]); for (const q of pts.slice(1)) { await ev('mouseMoved', q); await wait(op.dt ?? 8); } if (op.hold) await wait(op.hold); /* segura parada: vira forma (850 ms) */ for (const q of op.then || []) { await ev('mouseMoved', q); await wait(12); if (op.each) await op.each(q); } /* then = continua arrastando depois de segurar */ await ev('mouseReleased', (op.then || pts)[(op.then || pts).length - 1]); await wait(op.after ?? 600);
    },
    /* dedo (raio 5 px, senão o gesto não anda) */
    async tap(x, y, ms = 60) { const tp = [{ x, y, radiusX: 5, radiusY: 5 }]; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp }); await wait(ms); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(300); },
    async drag(x0, y0, x1, y1, op = {}) { const n = op.steps || 25, tp = (x, y) => [{ x, y, radiusX: 5, radiusY: 5 }];
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(x0, y0) }); if (op.pre) await wait(op.pre); /* pre = segura antes de arrastar */
      for (let i = 1; i <= n; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) }); await wait(16); }
      if (op.hold) await wait(op.hold); if (op.beforeUp) await op.beforeUp(); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(op.after ?? 500); },
    async pinch(cx, cy, d0, d1, steps = 20) { const tp = (d) => [{ x: cx - d / 2, y: cy, radiusX: 5, radiusY: 5, id: 1 }, { x: cx + d / 2, y: cy, radiusX: 5, radiusY: 5, id: 2 }];
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(d0) }); for (let i = 1; i <= steps; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(d0 + (d1 - d0) * i / steps) }); await wait(16); }
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(500); },
    shot: (file, op = {}) => p.screenshot({ path: file, ...op }),
    async close() { await b.close(); },
  };
  return t;
}
module.exports = { open, server, ROOT };
