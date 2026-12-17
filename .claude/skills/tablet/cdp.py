#!/usr/bin/env python3
"""Roda JS no Traço Nativo pelo depurador do WebView (adb + CDP), sem dependências.
Uso: python3 cdp.py arquivo.js [saida.json]
  O arquivo é o CORPO de uma função async (use await e return). O resultado volta como
  {"ok": valor} ou {"err": "pilha"}; sem saída, imprime até 20 mil letras.
Precisa do tablet no `adb devices` (cabo ou Wi-Fi; com os dois, defina ANDROID_SERIAL) e do app aberto."""
import base64, json, os, socket, struct, subprocess, sys, time, urllib.request
PKG, PORT = 'io.github.vinift.traco.nativo', int(os.environ.get('CDP_PORT', '9222'))

class WS:
    def __init__(s, port, path):
        s.k = socket.create_connection(('127.0.0.1', port), timeout=120); key = base64.b64encode(os.urandom(16)).decode()
        s.k.sendall(f'GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n'.encode())
        r = b''
        while b'\r\n\r\n' not in r: r += s.k.recv(1)
        if b' 101 ' not in r.split(b'\r\n')[0]: raise SystemExit('handshake recusado: ' + r.decode('latin1'))
    def send(s, t):
        d = t.encode(); n = len(d); h = bytearray([0x81])
        if n < 126: h.append(0x80 | n)
        elif n < 65536: h.append(0x80 | 126); h += struct.pack('>H', n)
        else: h.append(0x80 | 127); h += struct.pack('>Q', n)
        m = os.urandom(4); s.k.sendall(bytes(h) + m + bytes(b ^ m[i & 3] for i, b in enumerate(d)))
    def rd(s, n):
        b = b''
        while len(b) < n:
            c = s.k.recv(n - len(b))
            if not c: raise EOFError('ws fechado')
            b += c
        return b
    def recv(s):
        msg = b''
        while True:
            h = s.rd(2); op = h[0] & 15; n = h[1] & 127
            if n == 126: n = struct.unpack('>H', s.rd(2))[0]
            elif n == 127: n = struct.unpack('>Q', s.rd(8))[0]
            if h[1] & 128: s.rd(4)
            p = s.rd(n)
            if op == 8: raise EOFError('ws close')
            if op in (9, 10): continue
            msg += p
            if h[0] & 128: return msg.decode('utf-8', 'replace')

class CDP:
    def __init__(s, ws): s.ws, s.n = ws, 0
    def ev(s, expr):
        s.n += 1; i = s.n; s.ws.send(json.dumps({'id': i, 'method': 'Runtime.evaluate', 'params': {'expression': expr, 'returnByValue': True}}))
        while True:
            m = json.loads(s.ws.recv())
            if m.get('id') == i:
                r = m.get('result', {})
                if 'exceptionDetails' in r: raise SystemExit('JS: ' + json.dumps(r['exceptionDetails'])[:800])
                return r['result'].get('value')

def connect():
    pid = subprocess.run(['adb', 'shell', 'pidof', PKG], capture_output=True, text=True).stdout.split()
    if not pid: raise SystemExit('O Traço Nativo não está rodando no tablet (abra o app) ou o adb não vê o tablet.')
    subprocess.run(['adb', 'forward', f'tcp:{PORT}', f'localabstract:webview_devtools_remote_{pid[0]}'], check=True, capture_output=True)
    pages = json.loads(urllib.request.urlopen(f'http://127.0.0.1:{PORT}/json').read())
    pg = [p for p in pages if p.get('type') == 'page' and 'Traco' in p.get('url', '')]
    if not pg: raise SystemExit('Página do Traço não encontrada no depurador.')
    return CDP(WS(PORT, '/' + pg[0]['webSocketDebuggerUrl'].split('://', 1)[1].split('/', 1)[1]))

if __name__ == '__main__':
    src = open(sys.argv[1], encoding='utf-8').read(); out = sys.argv[2] if len(sys.argv) > 2 else None
    c = connect()
    c.ev("window.__res = undefined; (async () => { try { window.__res = { ok: await (async () => {" + src + "\n})() }; } catch (e) { window.__res = { err: String(e && e.stack || e) }; } })(); 'ok'")
    t0 = time.time()
    while (n := c.ev("window.__res === undefined ? null : JSON.stringify(window.__res).length")) is None:
        if time.time() - t0 > 900: raise SystemExit('tempo esgotado (15 min)')
        time.sleep(0.3)
    s = ''.join(c.ev(f'JSON.stringify(window.__res).slice({i}, {i + 200000})') for i in range(0, n, 200000))
    if out: open(out, 'w', encoding='utf-8').write(s); print('salvo', out, len(s), 'letras')
    else: print(s[:20000])
