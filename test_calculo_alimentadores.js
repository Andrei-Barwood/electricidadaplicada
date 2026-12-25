// Casos resueltos a mano para calculo-alimentadores.js. Uso: node test_calculo_alimentadores.js
const assert = require("assert");
const A = require("./calculo-alimentadores.js"), C = require("./calculo-cargas.js");
const cerca = (a, b, t = 0.01, m = "") => assert(Math.abs(a - b) <= t, `${m} esperado ${b}, resultó ${a}`);
const base = { tipo: "enchufes", i: 10, in: 16, tres: false, largo: 0, cable: "H07V", metodo: "A1", temp: 30, circuitos: 1, neutro: "lineal", fp: 1 };

// Tablas completas y crecientes
Object.values(A.CAPACIDAD).forEach((m) => Object.entries(m).forEach(([n, l]) => { assert.strictEqual(l.length, 16, n); l.reduce((a, b) => { assert(b === null || a === null || b > a, `${n}: ${a} → ${b}`); return b; }); }));
Object.values(A.DUCTOS).forEach((t) => { assert.strictEqual(t.length, 15); t.forEach((f, i) => { f.reduce((a, b) => { assert(b >= a); return b; }); if (i) f.forEach((v, j) => assert(v >= t[i - 1][j])); }); });
Object.values(A.R20).forEach((l) => { assert.strictEqual(l.length, 16); l.reduce((a, b) => { assert(b <= a); return b; }); });
// Factores
assert.deepStrictEqual([3, 4, 6, 7, 24, 25, 42, 43].map(A.factorAgrupacion), [1, 0.8, 0.8, 0.7, 0.7, 0.6, 0.6, 0.5]);
assert.deepStrictEqual([A.factorTemperatura(30, 70), A.factorTemperatura(31, 70), A.factorTemperatura(40, 90), A.factorTemperatura(20, 90, true), A.factorTemperatura(61, 90)], [1, 0.94, 0.91, 1, null]);
assert.deepStrictEqual([2.5, 25, 35, 50, 70, 95, 120, 240].map((s) => A.proteccionPE(s)), [2.5, 25, 25, 25, 35, 50, 70, 120]);

// 16 A en ducto embutido: 1,5 mm² da 14 A; 2,5 mm² da 18 A
let r = A.dimensionar(base);
assert.deepStrictEqual([r.s, r.neutro, r.pe, r.ducto, r.ok], [2.5, 2.5, 2.5, 20, true]);
// Iluminación de 10 A: basta 1,5 mm² y 3 conductores caben en 16 mm
r = A.dimensionar({ ...base, tipo: "iluminacion", in: 10, i: 6 }); assert.deepStrictEqual([r.s, r.ducto], [1.5, 16]);
// Alimentador: mínimo 4 mm² aunque la corriente pida menos
r = A.dimensionar({ ...base, tipo: "alimentador", in: 10, i: 6 }); assert.deepStrictEqual([r.s, r.porque], [4, "minima"]);
// Caída a mano: 2,5 mm² flexible a 70 °C = 7,98 × 1,1965 = 9,548 ohm/km. 2 × 10 A × 9,548 × 0,03 km = 5,73 V = 2,60 %
r = A.dimensionar({ ...base, largo: 30 }); cerca(r.volts, 5.729, 0.005); cerca(r.pct, 2.604, 0.005); assert.strictEqual(r.s, 2.5);
// A 40 m serían 3,47 %: sube a 4 mm² por caída
r = A.dimensionar({ ...base, largo: 40 }); assert.deepStrictEqual([r.s, r.porque], [4, "caida"]);
// Con 2,5 % aguas arriba, a 30 m el total pasaría de 5 %
r = A.dimensionar({ ...base, largo: 30, previa: 2.5 }); assert.strictEqual(r.s, 4); assert(r.total <= 5);
r = A.dimensionar({ ...base, largo: 30, previa: 2.5, forzada: 2.5 }); assert(!r.ok && r.avisos.some(([t]) => /5 %/.test(t)));
// Trifásico: caída entre fases sobre 380 V igual que por fase sobre 220 V, salvo redondeo de tensión
r = A.caida({ i: 50, largo: 50, tres: true, fp: 0.93, cable: "RVK", k: A.S.indexOf(16) }); cerca(r.pct, (50 * (1.21 * 1.2751 * 0.93 + 0.08 * Math.sqrt(1 - 0.93 ** 2)) * 0.05) / 220 * 100, 0.001); cerca(r.volts / 380 * 100, r.pct, 0.02);
// Trifásico de 63 A, RV-K en ducto a la vista: 10 mm² da 66 A. Neutro reforzado: 16 mm²
r = A.dimensionar({ ...base, tipo: "alimentador", tres: true, i: 55, in: 63, cable: "RVK", metodo: "B1", neutro: "nolineal" }); assert.deepStrictEqual([r.s, r.neutro, r.pe, r.ducto], [10, 16, 10, 50]);
// Tres circuitos juntos: 6 activos, factor 0,8; 16 A piden 20 A de tabla → 4 mm²
r = A.dimensionar({ ...base, circuitos: 3 }); assert.deepStrictEqual([r.s, r.fn, r.ducto, r.sinTabla], [4, 0.8, null, true]);
// Avisos por tipo de cable
assert(A.dimensionar({ ...base, tipo: "alimentador", cable: "H07Z1" }).avisos.length === 1); assert(A.dimensionar({ ...base, reunion: true }).avisos.length === 1); assert(A.dimensionar({ ...base, reunion: true, cable: "H07Z1" }).ok);
assert(A.dimensionar({ ...base, i: 900, in: 900 }).error); assert(A.dimensionar({ ...base, temp: 70 }).error);

// Desde el análisis de cargas: taller con motor de 7,5 kW (15,6 A)
const e = { sistema: "tri", consumidor: "otro", viviendas: 1, fp: 0.93, alumbrado: [{ luces: 10, wluz: 100, fase: "L1" }, { enchufes: 4, fase: "L2" }, { otros: 1000, fase: "L3" }], fuerza: [{ clase: "motor", kw: 7.5, rpm: 1500, cantidad: 1 }], clima: [] };
const c = C.evaluar(e), t = A.desdeCargas(e, c);
assert.deepStrictEqual(t.map((q) => [q.id, q.tipo]), [["general", "alimentador"], ["L1", "iluminacion"], ["L2", "enchufes"], ["L3", "enchufes"], ["F1", "motor"]]);
cerca(t[0].idis, c.iMax + 0.25 * 15.6); cerca(t[4].idis, 19.5); assert(t[0].in >= t[0].idis);
// Subalimentador con dos circuitos en fases distintas y un motor: 10 + 15,6 en la fase mayor, más 25 % del motor
r = A.cargaDe([{ i: 10, idis: 10, fase: "L1", kw: 2, tipo: "enchufes" }, { i: 6, idis: 6, fase: "L2", kw: 1, tipo: "enchufes" }, { i: 15.6, idis: 19.5, tres: true, kw: 7.5, tipo: "motor", cuantos: 1 }], true);
cerca(r.i, 25.6); cerca(r.idis, 29.5); assert.strictEqual(r.in, 30); cerca(r.kw, 10.5);
// THHN: 16 A en ducto embutido y 30 °C → 14 AWG admite 21 A, pero en enchufes el mínimo de 2,5 mm² lleva a 12 AWG (28 A)
r = A.dimensionar({ tipo: "enchufes", i: 9.8, idis: 9.8, in: 16, tres: false, largo: 0, cable: "THHN", metodo: "A1", temp: 30, circuitos: 1, neutro: "lineal", fp: 0.93 });
assert.strictEqual(A.nombreSeccion("THHN", r.s), "12 AWG"); assert.strictEqual(r.capacidad, 28); assert.strictEqual(r.ducto, 20); assert.strictEqual(r.pe, 3.31); assert.strictEqual(r.porque, "minima");
assert.strictEqual(A.dimensionar({ tipo: "iluminacion", i: 8.8, idis: 8.8, in: 10, tres: false, largo: 0, cable: "THHN", metodo: "A1", temp: 30, circuitos: 1, neutro: "lineal", fp: 0.93 }).s, 2.08);
// Caída: 2 × 9,8 A × 40 m con 5,43 × (1 + 0,00393 × 70) = 6,924 ohm/km → 5,07 V, 2,3 %
r = A.dimensionar({ tipo: "enchufes", i: 9.8, idis: 9.8, in: 16, tres: false, largo: 40, cable: "THHN", metodo: "A1", temp: 30, circuitos: 1, neutro: "lineal", fp: 0.93 }); cerca(r.volts, 5.07, 0.01);
// Alimentador trifásico de 63 A en ducto a la vista: 8 AWG admite 59 y 6 AWG admite 79. El neutro no lineal, 1,5 × 13,3 = 19,95 → 4 AWG
r = A.dimensionar({ tipo: "alimentador", i: 47, idis: 51, in: 63, tres: true, largo: 18, cable: "THHN", metodo: "B1", temp: 30, circuitos: 1, neutro: "nolineal", fp: 0.93 });
assert.strictEqual(A.nombreSeccion("THHN", r.s, true), "6 AWG (13,3 mm²)"); assert.strictEqual(A.nombreSeccion("THHN", r.neutro), "4 AWG"); assert.strictEqual(A.nombreSeccion("THHN", 126.7), "250 kcmil");
assert.strictEqual(A.serie("THHN").S.length, A.CALIBRES.length); assert(["A1", "B1"].every((m) => A.serie("THHN").CAPACIDAD[90][m].length === 17) && A.serie("THHN").DUCTOS.thhn.length === 17 && A.serie("THHN").R20.concentrico.length === 17);
// Conductores en paralelo, RIC N°04, 5.28. 750 A en RV-K, tipo D1, 40 m
{ const t = { tipo: "alimentador", i: 700, idis: 750, in: 800, tres: true, fp: 0.93, largo: 40, cable: "RVK", metodo: "D1", temp: 30, circuitos: 1, neutro: "lineal" }, r = A.dimensionar(t), f = A.factorTemperatura(30, 90, true);
  assert(!r.error && r.par >= 2 && r.s >= 50 && r.capacidad >= 800, JSON.stringify(r)); assert(Math.abs(r.capacidad - A.CAPACIDAD[90].D1[r.k] * A.factorAgrupacion(3 * r.par) * f * r.par) < 1e-6); assert(A.dimensionar({ ...t, par: 1 }).error); if (r.par > 2) assert(A.dimensionar({ ...t, par: r.par - 1 }).error);
  const uno = A.caida({ ...t, k: 10 }).pct, dos = A.caida({ ...t, k: 10, par: 2 }).pct; assert(Math.abs(uno / dos - 2) < 1e-9);
  assert(A.dimensionar({ ...t, i: 60, idis: 60, in: 63, par: 2 }).s === 50); assert(A.dimensionar({ ...t, i: 60, idis: 60, in: 63, par: 2, forzada: 25 }).avisos.some(([, p]) => p === "RIC N°04, 5.28")); assert(A.dimensionar({ ...t, tipo: "motor" }).error); assert(A.dimensionar({ ...t, i: 60, idis: 60, in: 63 }).par === 1); assert(A.nombreJuego("RVK", 120, 2) === "2 × 120 mm²"); }
console.log("Cálculo de alimentadores: todo correcto.");
