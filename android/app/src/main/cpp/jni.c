/* Ponte Kotlin (ink/Lm.kt) ↔ lm.c. Textos em bytes UTF-8 (o "modified UTF-8" do JNI estraga alguns sinais). */
#include <jni.h>
#include <stdlib.h>
#include <string.h>
#include <fcntl.h>
#include <unistd.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include "lm.h"
#define J(r, n) JNIEXPORT r JNICALL Java_io_github_vinift_traco_nativo_ink_Lm_##n
static char *txt(JNIEnv *e, jbyteArray a) { if (!a) return 0; jsize n = (*e)->GetArrayLength(e, a); char *p = malloc((size_t)n + 1); if (!p) return 0; (*e)->GetByteArrayRegion(e, a, 0, n, (jbyte *)p); p[n] = 0; return p; }
J(jint, nOpen)(JNIEnv *e, jobject t, jbyteArray path, jint th) {
  char *p = txt(e, path); if (!p) return -10; int fd = open(p, O_RDONLY | O_CLOEXEC); free(p); if (fd < 0) return -11; struct stat s; if (fstat(fd, &s) || s.st_size < 1000) { close(fd); return -12; }
  void *m = mmap(0, (size_t)s.st_size, PROT_READ, MAP_PRIVATE, fd, 0); close(fd); if (m == MAP_FAILED) return -13; int r = lm_open(m, (long)s.st_size, th); munmap(m, (size_t)s.st_size); if (r != 1) lm_close(); return r; }
J(void, nClose)(JNIEnv *e, jobject t) { lm_close(); }
J(jfloatArray, nScore)(JNIEnv *e, jobject t, jbyteArray ctx, jbyteArray cands, jfloatArray c, jfloat lam, jint top, jint max) {
  jsize n = (*e)->GetArrayLength(e, c); if (n < 1 || n > 1024) return 0; char *a = txt(e, ctx), *b = txt(e, cands); float *v = malloc(sizeof(float) * 2 * (size_t)n); jfloatArray o = 0;
  if (a && b && v) { (*e)->GetFloatArrayRegion(e, c, 0, n, v); if (lm_score(a, b, v, n, lam, top, max, v + n) >= 0 && (o = (*e)->NewFloatArray(e, n))) (*e)->SetFloatArrayRegion(e, o, 0, n, v + n); } free(a); free(b); free(v); return o; }
J(jbyteArray, nNext)(JNIEnv *e, jobject t, jbyteArray ctx, jint k, jfloatArray s) {
  if (k < 1 || k > 8 || (*e)->GetArrayLength(e, s) < k) return 0; char *a = txt(e, ctx), out[2048]; float v[8]; jbyteArray o = 0; int n = a ? lm_next(a, k, out, sizeof out, v) : -1; free(a); if (n < 0) return 0; jsize L = (jsize)strlen(out);
  if ((o = (*e)->NewByteArray(e, L))) { (*e)->SetByteArrayRegion(e, o, 0, L, (const jbyte *)out); (*e)->SetFloatArrayRegion(e, s, 0, n, v); } return o; }
