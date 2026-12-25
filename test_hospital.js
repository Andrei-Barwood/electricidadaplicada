// Prueba el motor hospitalario y los 89 casos. Uso: node test_hospital.js
const assert = require("assert"), H = require("./calculo-hospital.js"), K = require("./casos-hospital.js"), igual = assert.strictEqual, cerca = (a, b, t = 1e-6) => assert(Math.abs(a - b) <= t, `${a} ≠ ${b}`), M = H.MECANICAS;
// A mano: 100 ∥ 100 = 50 kΩ; 0,0178·20/4 + 0,08 = 0,169 Ω; 0,2·100·0,1/4 = 0,5 µT; 96·100·0,9/2000·60 = 259,2 min
cerca(H.paralelo([100, 100]), 50); cerca(M.equipotencial.prueba({ L: 20, Rc: 80, If: 1 }, 2).valor, 0.169); cerca(M.campo.B({ I: 100, s: 10 }, 2), 0.5); cerca(M.autonomia.minutos({ V: 96, Ah: 100, salud: 1, kw: 2 }, 1), 259.2);
igual(M.falla.prueba({ eq: [["a", 100], ["b", 100], ["c", 40]] }, 2).ok, true); igual(M.falla.prueba({ eq: [["a", 100], ["b", 100], ["c", 40]] }, 3).ok, false);
cerca(M.trafo.potencia({ cargas: [["a", 1000], ["b", 5000], ["c", 900, true], ["d", 500]], k: 0.8 }), 1.2); igual(H.logica("A&(B|!C)", { A: true, B: false, C: false }), true); igual(H.logica("A|B&C", { A: true, B: false, C: false }), true); assert.throws(() => H.logica("A&X", { A: true })); assert.throws(() => H.logica("A)", { A: true }));
cerca(M.diferencial.reparto({ eq: [["a", 6], ["b", 5], ["c", 4]] }, 2), 9);
igual(K.TODOS.length, 89); igual(K.AVENTURAS[0].casos.length, 48); igual(K.AVENTURAS[1].casos.length, 41); igual(new Set(K.TODOS.map((c) => c.id)).size, 89); K.AVENTURAS[0].casos.forEach((c, i) => igual(c.id, `EP${String(i + 1).padStart(2, "0")}`));
const uso = {}; K.TODOS.forEach((c) => {
  uso[c.m] = (uso[c.m] || 0) + 1; assert(M[c.m], c.id); const op = H.opciones(c), r = op.map((_, i) => H.evaluar(c, i)), bien = r.filter((x) => x.ok).length;
  assert(op.length >= 3 && new Set(op).size === op.length, `${c.id}: opciones`); assert(bien >= 1 && bien < op.length, `${c.id}: ${bien} de ${op.length} cumplen`); if (["falla", "distancia", "logica", "grupo"].includes(c.m)) igual(bien, 1, c.id);
  r.forEach((x) => assert(x.texto && !/NaN|undefined|Infinity/.test(x.texto) && !Number.isNaN(x.valor), `${c.id}: ${x.texto}`)); assert(M[c.m].pregunta(c.d) && M[c.m].datos(c.d).every(([a, b]) => a && b)); assert(c.refs.length && c.refs.every((n) => n >= 1 && n <= 26), c.id);
  if (c.m === "falla") assert(H.paralelo(c.d.eq.map((q) => q[1])) < 50, `${c.id}: sin alarma`);
});
igual(Object.keys(uso).length, 13); const B = require("./biblioteca-hospital.js"); igual(B.REFS.length, 26); B.REFS.forEach((r, i) => { igual(r.n, i + 1); assert(!r.url || /^https:\/\//.test(r.url)); }); const citadas = new Set(K.TODOS.flatMap((c) => B.deCaso(c).map((r) => r.n))); assert(citadas.size >= 25, [...citadas].join());
console.log("Hospital: todo correcto (89 casos).", JSON.stringify(uso));
