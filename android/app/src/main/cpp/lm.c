/* Traço: modelo de linguagem das sugestões (v2.48) — arquitetura Llama (Tucano-160m), só o necessário para dizer quanto cada palavra combina com o texto.
   Pesos no arquivo com 4 a 6 bits (conversor: converter.py), na memória 1 byte cada (0..63, zero = 32). Matriz n×m em grupos de 4 linhas × blocos de 32
   colunas; dentro do bloco, 8 pedaços de 16 bytes = 4 linhas × 4 colunas: um produto (`dot`) já soma as 4 linhas. Entradas em int8 com escala por bloco.
   Contexto e candidatas formam uma árvore: cada ficha enxerga só o caminho dela (UP). O começo igual do contexto é reaproveitado de uma chamada para a outra.
   Compila para Android (NEON + 4 linhas de execução, Android.mk) e para WebAssembly (testes no node: -D sem threads). */
#include "simd.h"
#include "lm.h"
#ifdef __wasm__
static uintptr_t top_;
static void *al(uintptr_t n) { if (!top_) top_ = (uintptr_t)__builtin_wasm_memory_size(0) << 16; /* depois do arquivo, que o teste põe no fim da memória */ top_ = (top_ + 63) & ~(uintptr_t)63; void *p = (void *)top_; top_ += n; uintptr_t need = (top_ + 65535) >> 16, have = __builtin_wasm_memory_size(0); if (need > have && __builtin_wasm_memory_grow(0, need - have) == (uintptr_t)-1) return 0; return p; }
static void freeall(void) {}
void *memcpy(void *d, const void *s, unsigned long n) { __builtin_memcpy_inline(d, s, 0); unsigned char *a = d; const unsigned char *b = s; while (n--) *a++ = *b++; return d; }
void *memset(void *d, int c, unsigned long n) { volatile unsigned char *a = d; while (n--) *a++ = c; return d; }
#else
#include <stdlib.h>
#include <string.h>
#include <pthread.h>
#include <stdatomic.h>
#include <sched.h>
static void *pool_[400]; static int npool_;
static void *al(uintptr_t n) { void *p = 0; if (npool_ >= 400 || posix_memalign(&p, 64, n + 64)) return 0; memset(p, 0, n); pool_[npool_++] = p; return p; }
static void freeall(void) { while (npool_) free(pool_[--npool_]); }
#endif
#define MAXS 768 /* lugares: contexto + galhos */
#define MAXB 16  /* fichas por vez */
#define ML 24
typedef struct { uint8_t *q; float *s; int n, m; } Mat;
static int D, H, NL, FF, VOC, HD, ok_;
static Mat emb, head, M_[ML][7]; static float *n1[ML], *n2[ML], *nf;
static float *K, *VV, *X, *Xn, *Q, *A, *B1, *B2, *LG, *cs, *sn, *xs, *att; static int8_t *xq; static int32_t *xb;
static int TOK[MAXB], PAR[MAXB], SLOT[MAXB], POS[MAXS], UP[MAXS]; static float LK[MAXB];

/* ---------- várias linhas de execução: pedaços pegos por contador (núcleo lento pega menos) ---------- */
typedef void (*Fn)(int a, int b);
#ifdef __wasm__
static void par(Fn f, int n, int ch) { (void)ch; f(0, n); }
static void th_start(int n) { (void)n; } static void th_stop(void) {}
#else
#ifdef __aarch64__
#define REL() __asm__ volatile("yield")
#else
#define REL() ((void)0)
#endif
static int nth = 1; static pthread_t th[8]; static pthread_mutex_t mu = PTHREAD_MUTEX_INITIALIZER; static pthread_cond_t cv = PTHREAD_COND_INITIALIZER;
static Fn jf; static int jN, jc, stop_; static atomic_int ji, jleft, gen;
static void work(void) { int i; while ((i = atomic_fetch_add(&ji, jc)) < jN) jf(i, i + jc < jN ? i + jc : jN); }
static void *loop(void *arg) { int g = (int)(intptr_t)arg; for (;;) { int k = 0; while (atomic_load_explicit(&gen, memory_order_acquire) == g) { if (++k < 4000) { REL(); continue; } pthread_mutex_lock(&mu); while (atomic_load(&gen) == g && !stop_) pthread_cond_wait(&cv, &mu); pthread_mutex_unlock(&mu); break; }
    if (stop_) return 0; g = atomic_load(&gen); work(); atomic_fetch_sub(&jleft, 1); } }
static void par(Fn f, int n, int ch) { if (nth < 2 || n <= ch) { f(0, n); return; } jf = f; jN = n; jc = ch; atomic_store(&ji, 0); atomic_store(&jleft, nth - 1); pthread_mutex_lock(&mu); atomic_fetch_add_explicit(&gen, 1, memory_order_release); pthread_cond_broadcast(&cv); pthread_mutex_unlock(&mu); work(); while (atomic_load(&jleft)) REL(); }
static void th_stop(void) { if (nth < 2) return; pthread_mutex_lock(&mu); stop_ = 1; atomic_fetch_add(&gen, 1); pthread_cond_broadcast(&cv); pthread_mutex_unlock(&mu); for (int i = 1; i < nth; i++) pthread_join(th[i], 0); nth = 1; stop_ = 0; }
static void th_start(int n) { th_stop(); if (n > 8) n = 8; int g = atomic_load(&gen), k = 1; for (int i = 1; i < n; i++) { if (pthread_create(&th[k], 0, loop, (void *)(intptr_t)g)) break; k++; } nth = k; }
#endif

/* ---------- conta ---------- */
static const float *qx; static int qm;
static void quant_(int a, int b) { int nb = qm >> 5; for (int t = a; t < b; t++) for (int k = 0; k < nb; k++) { const float *p = qx + (long)t * qm + k * 32; F m = f1(0); for (int i = 0; i < 32; i += 4) m = mx(m, ab(ld(p + i))); float v = hm(m); F iv = f1(v > 0 ? 127.f / v : 0); int8_t *o = xq + (long)t * qm + k * 32; N s = i1(0);
    for (int i = 0; i < 32; i += 16) { N c0 = toi(rnd(mul(ld(p + i), iv))), c1 = toi(rnd(mul(ld(p + i + 4), iv))), c2 = toi(rnd(mul(ld(p + i + 8), iv))), c3 = toi(rnd(mul(ld(p + i + 12), iv))); s = iadd(s, iadd(iadd(c0, c1), iadd(c2, c3))); pk(o + i, c0, c1, c2, c3); } xs[t * nb + k] = v / 127.f; xb[t * nb + k] = -32 * hi(s); } }
static void quant(const float *x, int T, int m) { qx = x; qm = m; par(quant_, T, 1); }
static const Mat *mM; static int mT; static float *mY;
static void mul_(int a, int b) { const int nb = mM->m >> 5, m = mM->m; for (int g = a; g < b; g++) { const uint8_t *q0 = mM->q + (long)g * nb * 128; const float *s0 = mM->s + (long)g * nb * 4;
    for (int t = 0; t < mT; t++) { F acc = f1(0); const int8_t *x = xq + (long)t * m; const float *sx = xs + t * nb; const int32_t *bx = xb + t * nb; const uint8_t *q = q0; const float *s = s0;
      for (int k = 0; k < nb; k++, q += 128, s += 4, x += 32) { N v = i1(bx[k]); v = dot(v, x, q); v = dot(v, x + 4, q + 16); v = dot(v, x + 8, q + 32); v = dot(v, x + 12, q + 48); v = dot(v, x + 16, q + 64); v = dot(v, x + 20, q + 80); v = dot(v, x + 24, q + 96); v = dot(v, x + 28, q + 112); acc = mla(acc, tof(v), mul(ld(s), f1(sx[k]))); }
      st(mY + (long)t * mM->n + g * 4, acc); } } }
static void mul_mat(const Mat *M, int T, float *y) { mM = M; mT = T; mY = y; par(mul_, M->n >> 2, M->n > 8000 ? 256 : T > 4 ? 16 : 32); }
static void row(const Mat *M, int r, float *y) { int nb = M->m >> 5, g = r >> 2, k = r & 3; const uint8_t *q = M->q + (long)g * nb * 128; const float *s = M->s + (long)g * nb * 4; for (int b = 0; b < nb; b++) for (int i = 0; i < 32; i++) y[b * 32 + i] = (float)(q[b * 128 + (i >> 2) * 16 + k * 4 + (i & 3)] - 32) * s[b * 4 + k]; }
static void rms(const float *x, const float *w, float *y) { F s = f1(0); for (int i = 0; i < D; i += 4) { F a = ld(x + i); s = mla(s, a, a); } F k = f1(1.f / __builtin_sqrtf(hs(s) / D + 1e-5f)); for (int i = 0; i < D; i += 4) st(y + i, mul(mul(ld(x + i), k), ld(w + i))); }
static void rope(float *q, int pos) { int h2 = HD / 2; const float *c = cs + pos * h2, *z = sn + pos * h2; for (int h = 0; h < H; h++, q += HD) for (int i = 0; i < h2; i += 4) { F a = ld(q + i), b = ld(q + i + h2), C = ld(c + i), S = ld(z + i); st(q + i, sub(mul(a, C), mul(b, S))); st(q + i + h2, add(mul(b, C), mul(a, S))); } }
static const float *aK, *aV;
static void attn_(int a, int b) { const float iq = 1.f / __builtin_sqrtf((float)HD);
  for (int j = a; j < b; j++) { int t = j / H, h = j % H, c = 0; const float *q = Q + (long)t * D + h * HD; float *o = A + (long)t * D + h * HD, *w = att + (long)j * (MAXS + 8); float m = -1e30f;
    for (int s = SLOT[t]; s >= 0; s = UP[s]) { const float *k = aK + (long)s * D + h * HD; F u = f1(0), v = u; for (int i = 0; i < HD; i += 8) { u = mla(u, ld(q + i), ld(k + i)); v = mla(v, ld(q + i + 4), ld(k + i + 4)); } float r = hs(add(u, v)) * iq; w[c++] = r; if (r > m) m = r; }
    for (int i = c; i & 3; i++) w[i] = -1e30f; F sm = f1(0); for (int i = 0; i < c; i += 4) { F e = vexp(sub(ld(w + i), f1(m))); st(w + i, e); sm = add(sm, e); } float iv = 1.f / hs(sm); for (int i = 0; i < HD; i += 4) st(o + i, f1(0)); c = 0;
    for (int s = SLOT[t]; s >= 0; s = UP[s]) { F g = f1(w[c++] * iv); const float *v = aV + (long)s * D + h * HD; for (int i = 0; i < HD; i += 4) st(o + i, mla(ld(o + i), g, ld(v + i))); } } }
static void silu_(int a, int b) { for (long i = (long)a * FF; i < (long)b * FF; i += 4) { F g = ld(B1 + i); st(B1 + i, mul(dvd(g, add(f1(1), vexp(sub(f1(0), g)))), ld(B2 + i))); } }
static void plus(int n) { for (long i = 0; i < (long)n * D; i += 4) st(X + i, add(ld(X + i), ld(Q + i))); }
static void run(int n) {
  for (int t = 0; t < n; t++) { int s = SLOT[t], p = PAR[t]; UP[s] = p; POS[s] = p < 0 ? 0 : POS[p] + 1; row(&emb, TOK[t], X + (long)t * D); }
  for (int l = 0; l < NL; l++) { float *KL = K + (long)l * MAXS * D, *VL = VV + (long)l * MAXS * D; Mat *m = M_[l];
    for (int t = 0; t < n; t++) rms(X + (long)t * D, n1[l], Xn + (long)t * D);
    quant(Xn, n, D); mul_mat(&m[0], n, Q); mul_mat(&m[1], n, A); mul_mat(&m[2], n, Xn);
    for (int t = 0; t < n; t++) { int s = SLOT[t]; rope(Q + (long)t * D, POS[s]); rope(A + (long)t * D, POS[s]); for (int i = 0; i < D; i += 4) { st(KL + (long)s * D + i, ld(A + (long)t * D + i)); st(VL + (long)s * D + i, ld(Xn + (long)t * D + i)); } }
    aK = KL; aV = VL; par(attn_, n * H, 6); quant(A, n, D); mul_mat(&m[3], n, Q); plus(n);
    for (int t = 0; t < n; t++) rms(X + (long)t * D, n2[l], Xn + (long)t * D);
    quant(Xn, n, D); mul_mat(&m[4], n, B1); mul_mat(&m[5], n, B2); par(silu_, n, 1); quant(B1, n, FF); mul_mat(&m[6], n, Q); plus(n); }
}
static float lnf(float x) { union { float f; uint32_t i; } u = {x}; int e = (int)(u.i >> 23) - 127; u.i = (u.i & 0x7fffff) | 0x3f800000; float m = u.f; if (m > 1.41421356f) { m *= .5f; e++; } float t = (m - 1) / (m + 1), q = t * t; return e * 0.69314718f + 2 * t * (1 + q * (1.f / 3 + q * (1.f / 5 + q * (1.f / 7 + q / 9)))); }
static void norm_(int a, int b) { for (int i = a; i < b; i++) { float *z = LG + (long)i * VOC; F m = f1(-1e30f), s = f1(0); for (int j = 0; j < VOC; j += 4) m = mx(m, ld(z + j)); float v = hm(m); for (int j = 0; j < VOC; j += 4) s = add(s, vexp(sub(ld(z + j), f1(v)))); LK[i] = v + lnf(hs(s)); } }
/* ln P(próxima ficha) depois das fichas a..a+n-1 do último run = LG[i][ficha] − LK[i] */
static void logits(int a, int n) { for (int i = 0; i < n; i++) rms(X + (long)(a + i) * D, nf, Xn + (long)i * D); quant(Xn, n, D); mul_mat(&head, n, LG); par(norm_, n, 1); }

/* ---------- fichas (BPE do Llama: junta sempre o par de menor código) ---------- */
static uint8_t *vs; static int *vo, *ht; static uint8_t *bnd; static int byte0;
#define HT 131072
static uint32_t hsh(const uint8_t *p, int n) { uint32_t h = 2166136261u; for (int i = 0; i < n; i++) h = (h ^ p[i]) * 16777619u; return h ^ (h >> 15); }
static int find(const uint8_t *p, int n) { for (uint32_t h = hsh(p, n) & (HT - 1);; h = (h + 1) & (HT - 1)) { int i = ht[h] - 1; if (i < 0) return -1; if (vo[i + 1] - vo[i] == n) { const uint8_t *q = vs + vo[i]; int k = 0; while (k < n && q[k] == p[k]) k++; if (k == n) return i; } } }
static int bpe(const uint8_t *w, int n, int *out, int cap) { /* w já com ▁ na frente */
  int a[260], c = 0; if (n > 250) n = 250; for (int i = 0; i < n;) { a[c++] = i; i++; while (i < n && (w[i] & 0xc0) == 0x80) i++; } a[c] = n;
  for (;;) { int b = 1 << 30, k = -1; for (int i = 0; i + 1 < c; i++) { int v = find(w + a[i], a[i + 2] - a[i]); if (v >= 0 && v < b) { b = v; k = i; } } if (k < 0) break; for (int i = k + 1; i < c; i++) a[i] = a[i + 1]; c--; }
  int m = 0; for (int i = 0; i < c; i++) { int v = find(w + a[i], a[i + 1] - a[i]); if (v >= 0) { if (m < cap) out[m++] = v; } else if (byte0 < 1) { if (m < cap && !(m && !out[m - 1])) out[m++] = 0; } else for (int j = a[i]; j < a[i + 1]; j++) if (m < cap) out[m++] = byte0 + w[j]; } return m; } /* sinal que o modelo não conhece: byte a byte, ou <unk> uma vez só */
static int sp(uint8_t c) { return c == ' ' || c == '\n' || c == '\t' || c == '\r'; }
static int enc(const char *t, int *out, int cap) { int m = 0; const uint8_t *p = (const uint8_t *)t; uint8_t w[256]; while (*p) { while (sp(*p)) p++; if (!*p) break; int n = 3; w[0] = 0xe2; w[1] = 0x96; w[2] = 0x81; while (*p && !sp(*p)) { if (n < 250) w[n++] = *p; p++; } m += bpe(w, n, out + m, cap - m); } return m; }

/* ---------- contexto ---------- */
static int CTX[MAXS], nc; static float *l0; static float l0k;
#define CMAX 400
static int setctx(const char *t) { static int T[4096]; int n = enc(t, T, 4096); const int *I = T; if (n > CMAX) { I = T + n - CMAX; n = CMAX; } if (!n) { T[0] = find((const uint8_t *)".", 1); if (T[0] < 0) T[0] = 1; n = 1; I = T; }
  int k = 0; while (k < nc && k < n && CTX[k] == I[k]) k++; if (k == n && nc == n) return n; if (k == n) k--; nc = 0;
  for (int i = k; i < n; i += MAXB) { int m = n - i < MAXB ? n - i : MAXB; for (int j = 0; j < m; j++) { TOK[j] = I[i + j]; SLOT[j] = i + j; PAR[j] = i + j - 1; } run(m); if (i + m == n) { logits(m - 1, 1); for (int j = 0; j < VOC; j += 4) st(l0 + j, ld(LG + j)); l0k = LK[0]; } }
  for (int i = 0; i < n; i++) CTX[i] = I[i]; nc = n; return n; }

/* ---------- árvore das candidatas ---------- */
#define MN 6000
typedef struct { int tok, up, ch, nx, slot, fim; float best, lp; } Node; /* fim = 1ª candidata que termina aqui */
static Node T_[MN]; static int nt; static int *nxC; static int HP[MN], nh;
static void openN(int i, const float *z, float k, const float *c, float lam, float *s) { for (int q = T_[i].ch; q; q = T_[q].nx) { T_[q].lp = T_[i].lp + z[T_[q].tok] - k; for (int j = T_[q].fim; j >= 0; j = nxC[j]) s[j] = c[j] + lam * T_[q].lp; if (T_[q].ch) HP[nh++] = q; } }
int lm_score(const char *ctx, const char *cs_, const float *c, int n, float lam, int top, int max, float *s) {
  static int NX[1024]; if (!ok_ || n < 1 || n > 1024) return -1; nxC = NX; int P = setctx(ctx), slot = P, used = 0; nt = 1; nh = 0; T_[0] = (Node){-1, -1, 0, 0, P - 1, -1, 0, 0}; const char *p = cs_; for (int i = 0; i < n; i++) s[i] = -1e9f;
  for (int i = 0; i < n; i++) { uint8_t w[256] = {0xe2, 0x96, 0x81}; int k = 3, id[64]; while (*p && *p != '\n') { if (k < 250) w[k++] = (uint8_t)*p; p++; } if (*p) p++; int m = bpe(w, k, id, 64), u = 0;
    for (int j = 0; j < m; j++) { int q = T_[u].ch; while (q && T_[q].tok != id[j]) q = T_[q].nx; if (!q) { if (nt >= MN) return -2; q = nt++; T_[q] = (Node){id[j], u, 0, T_[u].ch, -1, -1, -1e30f, 0}; T_[u].ch = q; } if (c[i] > T_[q].best) T_[q].best = c[i]; u = q; } NX[i] = T_[u].fim; T_[u].fim = i; }
  openN(0, l0, l0k, c, lam, s);
  while (nh && used < max) { /* do galho mais promissor para o menos; para quando o teto de quem falta não alcança as `top` melhores */
    float cut = -1e30f; { float b[16]; int m = 0; for (int i = 0; i < n; i++) if (s[i] > -1e8f) { int j = m < top ? m++ : (s[i] > b[m - 1] ? m - 1 : -1); if (j >= 0) { while (j && b[j - 1] < s[i]) { b[j] = b[j - 1]; j--; } b[j] = s[i]; } } if (m >= top) cut = b[top - 1]; }
    int L[8], m = 0; while (m < 8 && nh && used < max && slot + m < MAXS) { int bi = 0; float bv = -1e30f; for (int i = 0; i < nh; i++) { float v = T_[HP[i]].best + lam * T_[HP[i]].lp; if (v > bv) { bv = v; bi = i; } } if (bv <= cut) break; L[m++] = HP[bi]; HP[bi] = HP[--nh]; used++; }
    if (!m) break; for (int j = 0; j < m; j++) { Node *q = &T_[L[j]]; q->slot = slot++; TOK[j] = q->tok; PAR[j] = T_[q->up].slot; SLOT[j] = q->slot; } run(m); logits(0, m); for (int j = 0; j < m; j++) openN(L[j], LG + (long)j * VOC, LK[j], c, lam, s); }
  return used; }

/* ---------- próxima palavra: mesmo caminho, com os galhos vindos do próprio modelo ---------- */
static int letters(int t) { const uint8_t *p = vs + vo[t]; int n = vo[t + 1] - vo[t]; if (n >= 3 && p[0] == 0xe2 && p[1] == 0x96 && p[2] == 0x81) { p += 3; n -= 3; } if (!n || t < 4 || (byte0 > 0 && t < byte0 + 256)) return 0; for (int i = 0; i < n; i++) if (!((p[i] | 32) >= 'a' && (p[i] | 32) <= 'z') && p[i] != 0xc3 && !(p[i] >= 0x80 && p[i] < 0xc0) && p[i] != '-') return 0; return 1; }
static void branch(int i, const float *z, float k, int first, int w) { for (int g = 0; g < w; g++) { int b = -1; float v = -1e30f; for (int t = 0; t < VOC; t++) { if (z[t] <= v || !letters(t)) continue; int s = vs[vo[t]] == 0xe2; if (s != first) continue; int q = T_[i].ch; while (q && T_[q].tok != t) q = T_[q].nx; if (q) continue; v = z[t]; b = t; } if (b < 0 || nt >= MN) return; int q = nt++; T_[q] = (Node){b, i, 0, T_[i].ch, -1, -1, 0, T_[i].lp + v - k}; T_[i].ch = q; HP[nh++] = q; } }
int lm_next(const char *ctx, int k, char *out, int cap, float *s) {
  if (!ok_ || k < 1 || k > 8) return -1; int P = setctx(ctx), slot = P, used = 0, dn = 0, DN[64]; float DV[64]; nt = 1; nh = 0; T_[0] = (Node){-1, -1, 0, 0, P - 1, -1, 0, 0}; branch(0, l0, l0k, 1, 14);
  while (nh && used < 40) { float cut = -1e30f; if (dn >= k) { float b[64]; for (int i = 0; i < dn; i++) b[i] = DV[i]; for (int i = 0; i < k; i++) for (int j = i + 1; j < dn; j++) if (b[j] > b[i]) { float x = b[i]; b[i] = b[j]; b[j] = x; } cut = b[k - 1]; }
    int L[8], m = 0; while (m < 8 && nh) { int bi = 0; for (int i = 1; i < nh; i++) if (T_[HP[i]].lp > T_[HP[bi]].lp) bi = i; if (T_[HP[bi]].lp <= cut) break; L[m++] = HP[bi]; HP[bi] = HP[--nh]; used++; } if (!m) break;
    for (int j = 0; j < m; j++) { Node *q = &T_[L[j]]; q->slot = slot++; TOK[j] = q->tok; PAR[j] = T_[q->up].slot; SLOT[j] = q->slot; } run(m); logits(0, m);
    for (int j = 0; j < m; j++) { const float *z = LG + (long)j * VOC; float e = 0; for (int t = 0; t < VOC; t++) if (bnd[t] && z[t] - LK[j] > -12) { F x = vexp(f1(z[t] - LK[j])); e += hs(x) * .25f; } if (dn < 64) { DN[dn] = L[j]; DV[dn++] = T_[L[j]].lp + lnf(e + 1e-9f); } branch(L[j], z, LK[j], 0, 3); } }
  int o = 0, r = 0; while (r < k && dn) { int b = 0; for (int i = 1; i < dn; i++) if (DV[i] > DV[b]) b = i; int pa[32], c = 0; for (int q = DN[b]; q > 0 && c < 32; q = T_[q].up) pa[c++] = T_[q].tok; int o0 = o; while (c--) { int t = pa[c]; for (int i = vo[t]; i < vo[t + 1]; i++) { if (i == vo[t] && vs[i] == 0xe2) { i += 2; continue; } if (o < cap - 2) out[o++] = (char)vs[i]; } } if (o > o0) { out[o++] = '\n'; s[r++] = DV[b]; } DN[b] = DN[--dn]; DV[b] = DV[dn]; }
  out[o] = 0; return r; }

/* ---------- arquivo ---------- */
static const uint8_t *f_, *fe; static uint32_t u32(void) { uint32_t v = f_[0] | f_[1] << 8 | f_[2] << 16 | (uint32_t)f_[3] << 24; f_ += 4; return v; }
static float f32(void) { union { uint32_t i; float f; } u; u.i = u32(); return u.f; }
static float *vec(int n) { float *p = al((uintptr_t)n * 4); if (p) for (int i = 0; i < n; i++) p[i] = f32(); return p; }
static int mat(Mat *M) { int n = u32(), m = u32(), bits = u32(), nb = m >> 5, z = 1 << (bits - 1); long np = (long)n * m; if (n < 1 || m < 32 || bits < 3 || bits > 6 || f_ + 4L * n + (long)n * nb + np * bits / 8 > fe) return 0; M->n = n; M->m = m; M->s = al((uintptr_t)n * nb * 4); M->q = al(np); if (!M->s || !M->q) return 0;
  const uint8_t *r0 = f_; f_ += 4L * n; const uint8_t *u = f_; f_ += (long)n * nb; const uint8_t *sv = f_; for (int i = 0; i < n; i++) { f_ = r0 + 4L * i; float r = f32(); for (int b = 0; b < nb; b++) M->s[((long)(i >> 2) * nb + b) * 4 + (i & 3)] = r * u[(long)i * nb + b]; } f_ = sv;
  uint64_t mk = (1u << bits) - 1; for (long i = 0; i < np; i += 8) { uint64_t v = 0; for (int j = 0; j < bits; j++) v |= (uint64_t)*f_++ << (8 * j); for (int j = 0; j < 8; j++) M->q[i + j] = (uint8_t)(((v >> (j * bits)) & mk) - z + 32); } return 1; }
static void rot1(float a, float *c, float *s) { /* cos e sen por redução e série (sem biblioteca) */ double x = a, tp = 6.283185307179586; x -= tp * (long)(x / tp); double q = x / 16, q2 = q * q, C = 1 - q2 / 2 * (1 - q2 / 12 * (1 - q2 / 30 * (1 - q2 / 56))), S = q * (1 - q2 / 6 * (1 - q2 / 20 * (1 - q2 / 42 * (1 - q2 / 72)))); for (int i = 0; i < 4; i++) { double c2 = C * C - S * S; S = 2 * S * C; C = c2; } *c = (float)C; *s = (float)S; }
void lm_close(void) { ok_ = 0; nc = 0; th_stop(); freeall(); }
int lm_open(const uint8_t *f, long n, int threads) {
  lm_close(); f_ = f; fe = f + n; if (n < 64 || u32() != 0x324d4c54) return -1; D = u32(); H = u32(); NL = u32(); FF = u32(); VOC = u32(); byte0 = u32(); int vb = u32(); HD = D / H; if (NL > ML || D % 32 || FF % 32 || VOC & 3 || HD % 8 || f_ + vb > fe) return -2;
  vs = al(vb); vo = al(((uintptr_t)VOC + 1) * 4); ht = al(HT * 4); bnd = al(VOC); if (!vs || !vo || !ht || !bnd) return -3; { const uint8_t *e = f_ + vb; int o = 0; for (int i = 0; i < VOC; i++) { int k = *f_++; vo[i] = o; for (int j = 0; j < k; j++) vs[o++] = *f_++; uint32_t h = hsh(vs + vo[i], k) & (HT - 1); while (ht[h]) h = (h + 1) & (HT - 1); ht[h] = i + 1; } vo[VOC] = o; f_ = e; }
  for (int i = 0; i < VOC; i++) { const uint8_t *p = vs + vo[i]; int k = vo[i + 1] - vo[i]; uint8_t c = k ? p[0] : 0; bnd[i] = i < 4 ? 1 : byte0 > 0 && i < byte0 + 256 ? i == byte0 + 10 : c == 0xe2 || !(c >= 0x80 || (c | 32) >= 'a' && (c | 32) <= 'z' || c >= '0' && c <= '9' || c == '-'); }
  float *iv = vec(HD / 2); cs = al((uintptr_t)MAXS * HD * 2); sn = al((uintptr_t)MAXS * HD * 2); if (!iv || !cs || !sn) return -3; for (int p = 0; p < MAXS; p++) for (int i = 0; i < HD / 2; i++) rot1(p * iv[i], cs + p * (HD / 2) + i, sn + p * (HD / 2) + i);
  if (!mat(&emb) || !mat(&head)) return -4; for (int l = 0; l < NL; l++) { if (!(n1[l] = vec(D))) return -3; for (int k = 0; k < 4; k++) if (!mat(&M_[l][k])) return -4; if (!(n2[l] = vec(D))) return -3; for (int k = 4; k < 7; k++) if (!mat(&M_[l][k])) return -4; } if (!(nf = vec(D))) return -3;
#define Z(p, n) if (!(p = al((uintptr_t)(n) * 4))) return -3
  Z(K, (long)NL * MAXS * D); Z(VV, (long)NL * MAXS * D); Z(X, MAXB * D); Z(Xn, MAXB * D); Z(Q, MAXB * D); Z(A, MAXB * D); Z(B1, MAXB * FF); Z(B2, MAXB * FF); Z(LG, (long)MAXB * VOC); Z(l0, VOC); Z(att, (long)MAXB * H * (MAXS + 8)); Z(xs, MAXB * FF / 32); if (!(xq = al((uintptr_t)MAXB * FF)) || !(xb = al((uintptr_t)MAXB * FF / 8))) return -3;
  th_start(threads); nc = 0; ok_ = 1; return 1; }
