/* v2.76.2 — estudar uma aula pelas questões: separa as que faltam dela num caderno só, e o "Estudar" da matéria abre nele até acabar (S.estNote, Tec.estOf).
   Uso: copie, preencha P com os ids lidos no tablet (Store.folders / Store.heads; nunca commitar ids) e rode com o cdp.py, sem nota aberta.
   Desfazer antes do fim: apague a pasta-matéria de Store.settings.estNote + Store.saveSettings(). */
const P = { f: 'ID_DA_PASTA_MATERIA', les: 'ID_DA_NOTA_DA_AULA', title: 'Questões da aula 08', hid: 'Cadernos concluídos' };
if (Editor.note || Tec._bg || Tec._mounting || (StudyTimer.st.running && !P.force)) return { parei: 'em uso' };
const S = Store.settings, F = Store.folders.find((x) => x.id === P.f), Q = await Store.getNote(F.qNote), T = Q.tec; if ((S.estNote || {})[F.id]) return { parei: 'já existe' };
const si = T.srcs.findIndex((s) => s.kind === 'estr' && s.note === P.les), nums = Object.keys(T.q).sort((a, b) => a - b), so = Tec.srcOfQ(T), fs = new Set((T.fst && T.fst.note === P.les && T.fst.ids) || []);
const A = nums.filter((n) => !T.ans[n] && (so[n] === si || fs.has(T.q[n].id))), idA = new Set(A.map((n) => T.q[n].id)), R0 = nums.filter((n) => !idA.has(T.q[n].id)); if (si < 0 || !A.length || !R0.length) return { parei: 'nada', si, a: A.length };
const pk = Tec.inkPack(Q), ink = A.filter((n) => pk.byId[T.q[n].id]).length; if (ink) return { parei: 'tem escrita', ink };
const rec = JSON.stringify(S.recent || []), vw = JSON.stringify((await DB.get('meta', 'views')) || {}), keep = {}; R0.forEach((n, i) => { keep[T.q[n].id] = i + 1; });
const B = await Tec.build([T.srcs[si], ...[...new Set(A.map((n) => so[n]))].filter((i) => i !== si).map((i) => T.srcs[i])], { only: idA, order: 'seq', sp: Tec.spOf(T), group: Tec.grpOf(T), cur: idA });
if (!B || B.empty || B.n !== A.length) return { parei: 'montagem', n: B && B.n, a: A.length };
const N = await Tec.makeNote(B, P.title, F.id); N.tec.ord = 'seq'; N.tec.hd = 1; N.tec.dv = Tec.DV; await Store.putNote(N);
await Tec._reorder(Q, Tec.ordOf(T), false, null, false, { only: new Set(Object.keys(keep)), keep, first: null, msg: 'Separando a aula…', done: () => '' });
if (Editor.note) await App.closeNote(); const Q2 = await Store.getNote(Q.id), q2 = new Set(Object.values(Q2.tec.q).map((q) => q.id));
const bad = [...idA].filter((i) => q2.has(i)).length + Object.keys(keep).filter((i) => !q2.has(i)).length; if (bad) return { parei: 'conferência', bad, novo: N.id };
let H = Store.folders.find((x) => x.parentId === F.id && x.hid === 1); if (!H) { H = { id: uid(), name: P.hid, parentId: F.id, hid: 1, created: Date.now() }; Store.folders.push(H); await Store.saveFolders(); }
S.estNote = { ...(S.estNote || {}), [F.id]: { n: N.id, to: H.id } }; S.recent = JSON.parse(rec); Store.saveSettings(); { const V = (await DB.get('meta', 'views')) || {}, W = JSON.parse(vw); if (W[Q.id]) V[Q.id] = W[Q.id]; await DB.put('meta', V, 'views'); } Library.render(); if (typeof Drive !== 'undefined') Drive.schedule();
return { separadas: A.length, novo: N.id, noCaderno: q2.size, semGab: Object.keys(N.tec.q).filter((n) => !N.tec.gab[n]).length, fst: Q2.tec.fst || null, ordem: TecUI.nums(N.tec).map((n) => N.tec.q[n].ass).filter((x, i, L) => x !== L[i - 1]) };
