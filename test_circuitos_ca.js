// Los 3800 circuitos de la esfera: que sean 3800 distintos, que su cálculo sea correcto y que el dibujo una lo que dice unir.
const assert = require("assert"), Q = require("./circuitos-ca.js"), cerca = (a, b, t = 1e-6, m = "") => assert(Math.abs(a - b) <= t, `${m} ${a} ≠ ${b}`);

// ---------- Cuenta
const clave = (r) => (typeof r === "string" ? r : `${r.t}(${r.h.map(clave).sort().join(",")})`), N = Q.REDES.length;
assert.deepStrictEqual([2, 3, 4].map((n) => Q.REDES.filter((r) => Q.elementos(r).length === n).length), [12, 56, 312]);
assert.strictEqual(new Set(Q.REDES.map(clave)).size, 380); assert.strictEqual(Q.TOTAL, 3800);
assert.strictEqual(new Set(Q.REDES.map((r) => Q.formula(r))).size, 380);
// Ninguna red está escrita de dos maneras: una serie dentro de otra serie sería la misma
const plana = (r) => typeof r === "string" || r.h.every((h) => h.t !== r.t && plana(h)); assert(Q.REDES.every(plana));

// El recorrido pasa por los 3800 sin repetir, cambia de geometría en cada paso y las redes crecen
const todos = Array.from({ length: 3800 }, (_, k) => Q.circuito(k + 1)); assert.strictEqual(new Set(todos.map((c) => `${c.con.id} ${clave(c.red)}`)).size, 3800);
todos.forEach((c, k) => { assert.strictEqual(c.con, Q.CONEXIONES[k % 10]); if (k) assert(Q.elementos(c.red).length >= Q.elementos(todos[k - 1].red).length && c.red !== todos[k - 1].red, k); });

// ---------- Paleta: los 34 colores de la ficha, cada uno en una sola familia
const FICHA = "FFFFFF BCC5D9 C3CEDE EAEEF4 99ABC7 ADBAD1 A7B7CF CEB143 E3CA75 EBF8FF 0ED1FF A5E1FA FFFFB8 FFFF99 F3DD88 DEDDFA C2C0E3 A6A4D7 63627C 485199 5A64BF CCB244 303030 4F4F4F D7E0EC CA1312 ED4329 BA0F0E 275629 92C21D 6A882F AB1611 DD100F CA0F0E".split(" ").map((c) => `#${c}`);
assert.deepStrictEqual([...Q.COLORES].sort(), FICHA.sort()); assert.strictEqual(new Set(Q.COLORES).size, 34);

// ---------- Impedancia: ninguna red ideal hace cortocircuito ni queda abierta a 50 Hz
const z = Q.REDES.map((r) => Q.modulo(Q.impedancia(r))); assert(Math.min(...z) > 15, `mínima ${Math.min(...z)}`); assert(Math.max(...z) < 1300, `máxima ${Math.max(...z)}`);
cerca(Q.modulo(Q.impedancia({ t: "s", h: ["R", "L"] })), Math.hypot(100, 2 * Math.PI * 50)); cerca(Q.modulo(Q.impedancia({ t: "p", h: ["R", "R"] })), 50);

// ---------- Conexiones, con la red R + R (200 Ω) para verlo a mano
const RR = Q.REDES.findIndex((r) => clave(r) === "s(R,R)"), en = (id, ab) => { let n = 1; while (Q.circuito(n).con.id !== id || Q.circuito(n).red !== Q.REDES[RR]) n++; return Q.calcular(Q.circuito(n), ab); };
const v = (id, ab) => en(id, ab).cargas.map((c) => Math.round(c.volts)), I = (x) => Q.modulo(x);
assert.deepStrictEqual(v("fase-neutro"), [220]); assert.deepStrictEqual(v("fase-fase"), [380]); assert.deepStrictEqual(v("triangulo"), [380, 380, 380]); assert.deepStrictEqual(v("seis-rayos"), Array(6).fill(220)); assert.deepStrictEqual(v("hexagono"), Array(6).fill(220)); assert.deepStrictEqual(v("hexagrama"), Array(6).fill(380));
cerca(en("fase-neutro").p, 220 * 220 / 200); cerca(en("triangulo").p / en("estrella").p, 3, 0.03, "el triángulo toma el triple"); cerca(I(en("triangulo").linea.L1), 1.9 * Math.sqrt(3));
cerca(I(en("estrella-neutro").linea.N), 0); cerca(I(en("dos-fases").linea.N), 1.1, 1e-6, "el neutro lleva lo mismo que una fase"); cerca(I(en("triangulo-abierto").linea.L2), 1.9 * Math.sqrt(3)); cerca(I(en("triangulo-abierto").linea.L1), 1.9);
// Con una línea abierta
assert.deepStrictEqual(v("estrella", ["L1"]), [0, 190, 190]); assert.deepStrictEqual(v("estrella-neutro", ["L1"]), [0, 220, 220]); assert.deepStrictEqual(v("estrella-neutro", ["N"]), [220, 220, 220]); assert.deepStrictEqual(v("estrella-neutro", ["L1", "N"]), [0, 190, 190]);
assert.deepStrictEqual(v("triangulo", ["L1"]), [190, 380, 190]); assert.deepStrictEqual(v("dos-fases", ["N"]), [190, 190]); assert.deepStrictEqual(v("hexagrama", ["F1"]), [190, 380, 380, 380, 190, 380]);
Q.CONEXIONES.forEach((c) => { const r = en(c.id, c.lineas); assert(r.s === 0, c.id); c.lineas.forEach((l) => cerca(I(en(c.id, [l]).linea[l]), 0, 1e-6, `${c.id} ${l}`)); });

// ---------- Dibujo: se reconstruye el circuito desde sus hilos
const llave = (p) => p.map((x) => Math.round(x * 1e4)).join(), [n0, de] = (process.argv[2] || "1/1").split("/").map(Number); let vistos = 0;
function distancia(a, b, c, d) { // entre dos tramos en la lámina; cero si se cruzan
  const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (s(a, b, c) * s(a, b, d) < -1e-12 && s(c, d, a) * s(c, d, b) < -1e-12) return 0;
  const pt = (p, q, r) => { const l = (r[0] - q[0]) ** 2 + (r[1] - q[1]) ** 2, t = l ? Math.max(0, Math.min(1, ((p[0] - q[0]) * (r[0] - q[0]) + (p[1] - q[1]) * (r[1] - q[1])) / l)) : 0; return Math.hypot(p[0] - q[0] - t * (r[0] - q[0]), p[1] - q[1] - t * (r[1] - q[1])); }; return Math.min(pt(a, c, d), pt(b, c, d), pt(c, a, b), pt(d, a, b));
}
for (let n = n0; n <= Q.TOTAL; n += de) {
  const c = Q.circuito(n), f = Q.figura(c), t = Q.tramos(f, 1620), donde = `${n} ${c.con.id} ${c.formula}`; vistos++;
  assert(f.nudos.length <= 60, `${donde}: ${f.nudos.length} nudos`); assert(t.a.every(Number.isFinite) && t.b.every(Number.isFinite), donde);
  // Cada elemento muestra todos los colores de su familia, y el dibujo se arma completo entre 0 y 1
  const usa = new Set([...t.color].map((k) => Q.COLORES[k])); [...new Set(Q.elementos(c.red))].concat("hilo").forEach((e) => Q.PALETA[e].forEach((x) => assert(usa.has(x), `${donde}: falta ${x} de ${e}`)));
  assert(t.cuando.every((x) => x >= 0 && x <= 1) && Math.max(...t.cuando) > 0.8, donde);
  // Cada carga mide lo que su tensión
  const r = Q.calcular(c), ext = c.con.cargas.map((_, k) => { const h = f.hilos.filter((x) => x.carga === k); return Math.hypot(h[0].pts[0][0] - h[1].pts[1][0], h[0].pts[0][1] - h[1].pts[1][1]); }); ext.forEach((l, k) => cerca(l / Q.RADIO * 220, r.cargas[k].volts, 1.1, donde));
  // Las cargas no se tocan entre sí, salvo en los puntos que comparten; tampoco con las llegadas
  const zona = (k) => f.hilos.filter((h) => h.carga === k).slice(2);
  if (n % N < 400) for (let i = 0; i < c.con.cargas.length; i++) for (let j = 0; j < i; j++) { const A = zona(i), B = zona(j); if (A[0].pts[0][2] !== B[0].pts[0][2] && c.con.id === "hexagrama") continue; for (const x of A) for (const y of B) for (let p = 0; p + 1 < x.pts.length; p++) for (let q = 0; q + 1 < y.pts.length; q++) assert(distancia(x.pts[p], x.pts[p + 1], y.pts[q], y.pts[q + 1]) > 0.05, `${donde}: se tocan las cargas ${i} y ${j}`); }
  f.hilos.filter((h) => h.linea).forEach((h) => c.con.cargas.forEach((_, k) => zona(k).forEach((x) => { for (let p = 0; p + 1 < x.pts.length; p++) if (Math.abs(x.pts[p][2] - h.pts[0][2]) < 0.5) assert(distancia(x.pts[p], x.pts[p + 1], h.pts[0], h.pts[1]) > 0.05, `${donde}: la llegada ${h.linea} toca una carga`); })));
  // Red de la primera carga: se vuelve a calcular la impedancia desde los extremos de los hilos y tiene que dar lo mismo
  const hs = f.hilos.filter((h) => h.carga === 0), p = new Map(), raiz = (x) => { while (p.has(x) && p.get(x) !== x) x = p.get(x); return x; }, une = (a, b) => { a = raiz(a); b = raiz(b); if (a !== b) p.set(a, b); }, comp = [];
  const sobre = (q, a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / l; return x > -1e-4 && x < l + 1e-4 && Math.hypot(q[0] - a[0] - (x * (b[0] - a[0])) / l, q[1] - a[1] - (x * (b[1] - a[1])) / l) < 1e-4; };
  hs.forEach((h) => { if (!h.tipo) une(llave(h.pts[0]), llave(h.pts[h.pts.length - 1])); }); // hilo
  const placas = hs.filter((h) => h.placa), fin = (h) => [h.pts[0], h.pts[h.pts.length - 1]];
  hs.filter((h) => !h.placa).forEach((h) => { if (h.tipo === "C") une(llave(h.pts[0]), llave(h.pts[h.pts.length - 1])); });
  hs.forEach((b) => { if (b.barra || b.placa) hs.forEach((h) => { if (h !== b) fin(h).forEach((q) => { if (sobre(q, b.pts[0], b.pts[1])) une(llave(q), llave(b.pts[0])); }); }); if (b.placa) une(llave(b.pts[0]), llave(b.pts[1])); });
  hs.forEach((h) => { if (h.tipo === "R" || h.tipo === "L") comp.push([h.tipo, ...fin(h).map(llave)]); }); for (let k = 0; k < placas.length; k += 2) comp.push(["C", llave(placas[k].pts[0]), llave(placas[k + 1].pts[0])]);
  assert.strictEqual(comp.map((x) => x[0]).sort().join(""), Q.elementos(c.red).sort().join(""), donde);
  const A = raiz(llave(hs[0].pts[0])), B = raiz(llave(hs[1].pts[1])), nodos = [...new Set(comp.flatMap((x) => [raiz(x[1]), raiz(x[2])]))].filter((x) => x !== B), M = nodos.map(() => nodos.map(() => [0, 0]).concat([[0, 0]])); assert(nodos.includes(A), donde);
  const neg = (x) => [-x[0], -x[1]], inv = (x) => { const d = x[0] ** 2 + x[1] ** 2; return [x[0] / d, -x[1] / d]; };
  comp.forEach(([e, a, b]) => { const y = inv(Q.impedancia(e)), i = nodos.indexOf(raiz(a)), j = nodos.indexOf(raiz(b)); if (i >= 0) M[i][i] = Q.mas(M[i][i], y); if (j >= 0) M[j][j] = Q.mas(M[j][j], y); if (i >= 0 && j >= 0) { M[i][j] = Q.mas(M[i][j], neg(y)); M[j][i] = Q.mas(M[j][i], neg(y)); } });
  M[nodos.indexOf(A)][nodos.length] = [1, 0];
  for (let k = 0; k < nodos.length; k++) { let m = k; for (let q = k; q < nodos.length; q++) if (Q.modulo(M[q][k]) > Q.modulo(M[m][k])) m = q; [M[k], M[m]] = [M[m], M[k]]; const d = inv(M[k][k]); M[k] = M[k].map((x) => Q.por(x, d)); for (let q = 0; q < nodos.length; q++) if (q !== k) { const g = neg(M[q][k]); M[q] = M[q].map((x, w) => Q.mas(x, Q.por(g, M[k][w]))); } }
  const zd = M[nodos.indexOf(A)][nodos.length], ze = Q.impedancia(c.red); assert(Math.hypot(zd[0] - ze[0], zd[1] - ze[1]) < 1e-3 * Q.modulo(ze), `${donde}: el dibujo da ${zd} y la red ${ze}`);
}
console.log(`Circuitos en alterna: ${vistos} dibujados y calculados, de ${Q.TOTAL}. Correcto.`);
