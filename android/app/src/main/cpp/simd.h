/* As poucas operações de vetor que o motor usa, em NEON (tablet) e em WebAssembly (testes no computador): o mesmo lm.c roda nos dois. */
#pragma once
#include <stdint.h>
#ifdef LM_SIMD_PC /* conferência de memória e de linhas de execução no PC (gcc -fsanitize) */
#include LM_SIMD_PC
#elif defined(__wasm__)
#include <wasm_simd128.h>
typedef v128_t F; typedef v128_t N; typedef v128_t B;
#define SI static inline
SI F ld(const float *p) { return wasm_v128_load(p); }
SI void st(float *p, F a) { wasm_v128_store(p, a); }
SI F f1(float a) { return wasm_f32x4_splat(a); }
SI F add(F a, F b) { return wasm_f32x4_add(a, b); }
SI F sub(F a, F b) { return wasm_f32x4_sub(a, b); }
SI F mul(F a, F b) { return wasm_f32x4_mul(a, b); }
SI F dvd(F a, F b) { return wasm_f32x4_div(a, b); }
SI F mla(F a, F b, F c) { return wasm_f32x4_add(a, wasm_f32x4_mul(b, c)); }
SI F mx(F a, F b) { return wasm_f32x4_max(a, b); }
SI F mn(F a, F b) { return wasm_f32x4_min(a, b); }
SI F ab(F a) { return wasm_f32x4_abs(a); }
SI F rnd(F a) { return wasm_f32x4_nearest(a); }
SI N toi(F a) { return wasm_i32x4_trunc_sat_f32x4(a); }
SI F tof(N a) { return wasm_f32x4_convert_i32x4(a); }
SI N i1(int a) { return wasm_i32x4_splat(a); }
SI N iadd(N a, N b) { return wasm_i32x4_add(a, b); }
SI F p2(N n) { return wasm_i32x4_shl(wasm_i32x4_add(n, wasm_i32x4_splat(127)), 23); } /* 2^n */
SI float hs(F a) { a = wasm_f32x4_add(a, wasm_i32x4_shuffle(a, a, 2, 3, 0, 1)); return wasm_f32x4_extract_lane(a, 0) + wasm_f32x4_extract_lane(a, 1); }
SI float hm(F a) { a = wasm_f32x4_max(a, wasm_i32x4_shuffle(a, a, 2, 3, 0, 1)); a = wasm_f32x4_max(a, wasm_i32x4_shuffle(a, a, 1, 0, 3, 2)); return wasm_f32x4_extract_lane(a, 0); }
SI int hi(N a) { return wasm_i32x4_extract_lane(a, 0) + wasm_i32x4_extract_lane(a, 1) + wasm_i32x4_extract_lane(a, 2) + wasm_i32x4_extract_lane(a, 3); }
SI void pk(int8_t *o, N a, N b, N c, N d) { wasm_v128_store(o, wasm_i8x16_narrow_i16x8(wasm_i16x8_narrow_i32x4(a, b), wasm_i16x8_narrow_i32x4(c, d))); }
SI N dot(N s, const int8_t *x, const uint8_t *w) { return wasm_i32x4_relaxed_dot_i8x16_i7x16_add(wasm_v128_load32_splat(x), wasm_v128_load(w), s); } /* 4 linhas × 4 colunas; w em 0..127 */
#else
#include <arm_neon.h>
typedef float32x4_t F; typedef int32x4_t N;
#define SI static inline __attribute__((always_inline))
SI F ld(const float *p) { return vld1q_f32(p); }
SI void st(float *p, F a) { vst1q_f32(p, a); }
SI F f1(float a) { return vdupq_n_f32(a); }
SI F add(F a, F b) { return vaddq_f32(a, b); }
SI F sub(F a, F b) { return vsubq_f32(a, b); }
SI F mul(F a, F b) { return vmulq_f32(a, b); }
SI F dvd(F a, F b) { return vdivq_f32(a, b); }
SI F mla(F a, F b, F c) { return vfmaq_f32(a, b, c); }
SI F mx(F a, F b) { return vmaxq_f32(a, b); }
SI F mn(F a, F b) { return vminq_f32(a, b); }
SI F ab(F a) { return vabsq_f32(a); }
SI F rnd(F a) { return vrndnq_f32(a); }
SI N toi(F a) { return vcvtq_s32_f32(a); }
SI F tof(N a) { return vcvtq_f32_s32(a); }
SI N i1(int a) { return vdupq_n_s32(a); }
SI N iadd(N a, N b) { return vaddq_s32(a, b); }
SI F p2(N n) { return vreinterpretq_f32_s32(vshlq_n_s32(vaddq_s32(n, vdupq_n_s32(127)), 23)); }
SI float hs(F a) { return vaddvq_f32(a); }
SI float hm(F a) { return vmaxvq_f32(a); }
SI int hi(N a) { return vaddvq_s32(a); }
SI void pk(int8_t *o, N a, N b, N c, N d) { vst1q_s8(o, vcombine_s8(vqmovn_s16(vcombine_s16(vqmovn_s32(a), vqmovn_s32(b))), vqmovn_s16(vcombine_s16(vqmovn_s32(c), vqmovn_s32(d))))); }
SI N dot(N s, const int8_t *x, const uint8_t *w) { return vdotq_s32(s, vreinterpretq_s8_u8(vld1q_u8(w)), vreinterpretq_s8_s32(vld1q_dup_s32((const int32_t *)x))); }
#endif
/* exp com erro relativo ~1e-7 */
SI F vexp(F x) {
  x = mx(mn(x, f1(88.f)), f1(-87.f)); F n = rnd(mul(x, f1(1.44269504f))), r = sub(sub(x, mul(n, f1(0.693359375f))), mul(n, f1(-2.12194440e-4f))), p = f1(1.f / 720);
  p = mla(f1(1.f / 120), p, r); p = mla(f1(1.f / 24), p, r); p = mla(f1(1.f / 6), p, r); p = mla(f1(.5f), p, r); p = mla(f1(1.f), p, r); p = mla(f1(1.f), p, r); return mul(p, p2(toi(n)));
}
