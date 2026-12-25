"""Converte um modelo Llama do Hugging Face para o arquivo TLM2 do Traço (lm.c). Só precisa de numpy.
   uso: python converter.py PASTA_DO_MODELO SAIDA.tlm      (pasta com config.json, tokenizer.json e model.safetensors)
   Bits por parte medidos em 25/12/2026 (o que cada parte tolera): ver BITS."""
import sys, json, struct, numpy as np
BITS = {'embed': 4, 'lm_head': 5, 'q_proj': 5, 'k_proj': 5, 'v_proj': 6, 'o_proj': 5, 'gate': 6, 'up_proj': 6, 'down_proj': 6}

def load(d):
    f = open(d + '/model.safetensors', 'rb'); n = struct.unpack('<Q', f.read(8))[0]; h = json.loads(f.read(n)); W = {}
    for k, v in h.items():
        if k == '__metadata__': continue
        a, e = v['data_offsets']; f.seek(8 + n + a); r = np.frombuffer(f.read(e - a), np.uint16 if v['dtype'] == 'BF16' else np.float32)
        if v['dtype'] == 'BF16': r = (r.astype(np.uint32) << 16).view(np.float32)
        W[k.replace('model.', '')] = r.reshape(v['shape'])
    return W

def quant(W, bits):
    """linhas em grupos de 4, blocos de 32 colunas; escala do bloco = u8 × f32 da linha, escolhida pelo menor erro"""
    n, k = W.shape; z = 1 << (bits - 1); B = W.reshape(n, k // 32, 32); i = np.abs(B).argmax(-1); mx = np.abs(np.take_along_axis(B, i[..., None], -1)[..., 0]); best = be = None
    for f in np.linspace(0.72, 1.1, 9) * z:
        s = np.maximum(mx / f, 1e-12); q = np.clip(np.rint(B / s[..., None]), -z, z - 1); d = (q * B).sum(-1) / np.maximum((q * q).sum(-1), 1e-9); d = np.where(d > 0, d, s); e = ((B - q * d[..., None]) ** 2).sum(-1)
        if best is None: best, be = d, e
        else: w = e < be; best = np.where(w, d, best); be = np.where(w, e, be)
    r = (best.max(-1) / 255).astype(np.float32); u = np.clip(np.rint(best / r[:, None]), 1, 255).astype(np.uint8); s = u * r[:, None]; q = np.clip(np.rint(B / s[..., None]), -z, z - 1)
    er = float(((B - q * s[..., None]) ** 2).sum() / (B ** 2).sum()); g = (q + z).astype(np.uint64).reshape(n // 4, 4, k // 32, 8, 4).transpose(0, 2, 3, 1, 4).reshape(-1, 8)
    v = np.zeros(len(g), np.uint64)
    for j in range(8): v |= g[:, j] << np.uint64(j * bits)
    return struct.pack('<III', n, k, bits) + r.tobytes() + u.tobytes() + v.view(np.uint8).reshape(-1, 8)[:, :bits].tobytes(), er

def main(src, out):
    c = json.load(open(src + '/config.json')); W = load(src); tk = json.load(open(src + '/tokenizer.json')); voc = [b''] * c['vocab_size']
    for t, i in tk['model']['vocab'].items(): voc[i] = t.encode()
    for a in tk.get('added_tokens', []): voc[a['id']] = a['content'].encode()
    b0 = voc.index(b'<0x00>') if b'<0x00>' in voc else 0; V = b''.join(bytes([len(t)]) + t for t in voc); D, H = c['hidden_size'], c['num_attention_heads']; assert c.get('num_key_value_heads', H) == H and max(map(len, voc)) < 256
    O = [struct.pack('<8I', 0x324d4c54, D, H, c['num_hidden_layers'], c['intermediate_size'], c['vocab_size'], b0, len(V)), V, (1 / (c['rope_theta'] ** (np.arange(0, D // H, 2) / (D // H)))).astype(np.float32).tobytes()]; E = {}
    def mat(k):
        nm = next(x for x in BITS if x in k); b, e = quant(W[k], BITS[nm]); O.append(b); E.setdefault(nm, []).append(e)
    vec = lambda k: O.append(W[k].astype(np.float32).tobytes())
    mat('embed_tokens.weight'); mat('lm_head.weight')
    for l in range(c['num_hidden_layers']):
        p = f'layers.{l}.'; vec(p + 'input_layernorm.weight')
        for k in 'qkvo': mat(p + f'self_attn.{k}_proj.weight')
        vec(p + 'post_attention_layernorm.weight')
        for k in ('gate', 'up', 'down'): mat(p + f'mlp.{k}_proj.weight')
    vec('norm.weight'); open(out, 'wb').write(b''.join(O)); print('MB', round(sum(map(len, O)) / 1e6, 1), 'erro por parte', {k: round(float(np.mean(v)), 5) for k, v in E.items()})

if __name__ == '__main__': main(*sys.argv[1:3])
