/* Traço: modelo de linguagem das sugestões (v2.48). Uma chamada por vez (quem usa garante). */
#pragma once
#include <stdint.h>
int lm_open(const uint8_t *f, long n, int threads);                       /* arquivo TLM2 na memória (pode ser solto depois); 1 = pronto, < 0 = erro */
void lm_close(void);
/* candidatas separadas por \n, c = nota da leitura de cada uma. s[i] = c + lam·lnP(candidata | ctx), só das que foram decididas; as outras −1e9 */
int lm_score(const char *ctx, const char *cands, const float *c, int n, float lam, int top, int max, float *s);
int lm_next(const char *ctx, int k, char *out, int cap, float *s);        /* as k palavras mais prováveis depois do contexto, separadas por \n */
