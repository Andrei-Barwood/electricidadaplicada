// Casos resueltos a mano para calculo-cargas.js. Uso: node test_calculo_cargas.js
const assert = require("assert");
const C = require("./calculo-cargas.js");
const cerca = (a, b, t = 0.01, m = "") => assert(Math.abs(a - b) <= t, `${m} esperado ${b}, resultó ${a}`);
const base = { sistema: "mono", consumidor: "casa", viviendas: 1, superficie: 60, fp: 0.93, alumbrado: [], fuerza: [], clima: [] };

// Tabla 3.1, a ambos lados de cada tramo
cerca(C.demandaAlumbrado(2, "casa"), 2);
cerca(C.demandaAlumbrado(3, "casa"), 3);
cerca(C.demandaAlumbrado(10, "casa"), 3 + 7 * 0.35);
cerca(C.demandaAlumbrado(200, "casa"), 3 + 117 * 0.35 + 80 * 0.25);
cerca(C.demandaAlumbrado(60, "comercio"), 50 + 10 * 0.8);
cerca(C.demandaAlumbrado(120, "hotel"), 10 + 80 * 0.4 + 20 * 0.3);
cerca(C.demandaAlumbrado(80, "hospital"), 20 + 30 * 0.2);
cerca(C.demandaAlumbrado(20, "bodega"), 12.5 + 7.5 * 0.5);
cerca(C.demandaAlumbrado(300, "otro"), 300);
// Tabla 3.2
cerca(C.simultaneidad(1), 1); cerca(C.simultaneidad(4), 0.95); cerca(C.simultaneidad(21), 0.73); cerca(C.simultaneidad(31), 20.3 / 31, 1e-6);
// 90 % de la protección: 9 A justos caben en 10 A; 9,1 A no
assert.strictEqual(C.proteccion(9), 10); assert.strictEqual(C.proteccion(9.1), 16); assert.strictEqual(C.proteccion(0), null);

// Casa: 10 luces de 100 W, 8 enchufes, y 6 de cocina = 1.000 + 2.000 + 1.500 W
let r = C.evaluar({ ...base, alumbrado: [{ luces: 10, wluz: 100 }, { enchufes: 8 }, { enchufes: 6, cocina: true }] });
cerca(r.instalada, 4.5); cerca(r.demanda, 3 + 1.5 * 0.35); cerca(r.alumbrado[1].i, 2000 / (220 * 0.93));
assert.deepStrictEqual(r.alumbrado.map((c) => c.disyuntor), [6, 16, 16]);
assert.deepStrictEqual([r.empalme.estado, r.empalme.fila[0]], ["bien", 25], "el mínimo de vivienda es 25 A");
assert.strictEqual(r.avisos.length, 0);
r = C.evaluar({ ...base, alumbrado: [{ luces: 10, wluz: 100 }] });
assert.strictEqual(r.avisos.length, 2, "faltan circuitos y el de cocina");

// Conjunto de 10 casas iguales con un empalme
r = C.evaluar({ ...base, sistema: "tri", viviendas: 10, alumbrado: [{ enchufes: 12, fase: "L1" }, { enchufes: 12, fase: "L2" }, { enchufes: 12, fase: "L3" }] });
cerca(r.instalada, 90); cerca(r.demanda, (3 + 6 * 0.35) * 10 * 0.85); cerca(r.desequilibrio, 0, 1e-9);

// Comercio con factor 1: el normalizado que cubre supera lo declarado
r = C.evaluar({ ...base, consumidor: "comercio", alumbrado: [{ otros: 12500 }] });
assert.deepStrictEqual([r.empalme.estado, r.empalme.fila[1], r.empalme.tope[1]], ["supera", 13, 10]);
r = C.evaluar({ ...base, consumidor: "otro", alumbrado: [{ otros: 20000 }] });
assert.strictEqual(r.empalme.estado, "trifasico");
r = C.evaluar({ ...base, sistema: "tri", consumidor: "otro", alumbrado: [{ otros: 700000, fase: "3F" }] });
assert.strictEqual(r.empalme.estado, "media");

// Taller: motor de 7,5 kW a 1.500 rpm toma su corriente de la tabla 7.1
r = C.evaluar({ ...base, sistema: "tri", consumidor: "otro", fuerza: [{ clase: "motor", kw: 7.5, rpm: 1500, cantidad: 1 }] });
cerca(r.instalada, 7.5); cerca(r.iMax, 15.6, 0.01, "motor solo"); assert.strictEqual(r.fuerza[0].i, 15.6);
// Coherencia de la tabla de motores: rendimiento y corriente dan un factor de potencia posible
C.MOTORES.forEach((m, kw) => C.RPM.forEach((v) => { const [e, i] = m[v], fp = (kw * 1000) / (e / 100) / (Math.sqrt(3) * 380 * i); assert(fp > 0.6 && fp <= 1, `motor ${kw} kW ${v} rpm: fp ${fp.toFixed(2)}`); }));
assert.deepStrictEqual([C.enCV(7.5), C.enCV(4), C.enCV(132)], [10, 5.5, 180]);
// Coherencia de los empalmes: siempre crecen
Object.values(C.EMPALMES).forEach((l) => l.slice(1).forEach(([a, kw], i) => assert(a > l[i][0] && kw > l[i][1])));

// Reparto de fases
const p = { ...base, sistema: "tri", consumidor: "comercio", alumbrado: [3000, 2000, 2000, 1000, 1000].map((otros) => ({ otros, fase: "L1" })) };
assert(C.evaluar(p).desequilibrio > 1.9); C.equilibrar(p); cerca(C.evaluar(p).desequilibrio, 0, 1e-9, "3-2-2-1-1 reparte 3-3-3");
// Factor de demanda de fuerza y climatización, solo con estudio (RIC N°03, 6.3)
{ const p = { sistema: "tri", consumidor: "otro", viviendas: 1, fp: 0.93, alumbrado: [], fuerza: [{ clase: "motor", kw: "15", rpm: "1500", cantidad: 2 }], clima: [{ cantidad: 1, w: 10000, fase: "3F" }] }, u = C.evaluar(p), h = C.evaluar({ ...p, fd: 0.5 });
  assert(Math.abs(u.demanda - 40) < 1e-9 && u.fd === 1 && !u.avisos.length); assert(Math.abs(h.demanda - 20) < 1e-9 && Math.abs(h.iMax - u.iMax / 2) < 1e-9 && h.instalada === u.instalada); assert.strictEqual(h.avisos.length, 1); assert.strictEqual(C.evaluar({ ...p, fd: 0.5, estudio: "Alternan" }).avisos.length, 0); assert.strictEqual(C.evaluar({ ...p, fd: 3 }).fd, 1); assert.strictEqual(C.evaluar({ ...p, fd: "" }).fd, 1); }
// Ascensores: tabla 11.1 del RIC N°11, aparte del factor de los demás motores
{ const m = (clase, cantidad) => ({ clase, kw: "15", rpm: "1500", cantidad }), p = { sistema: "tri", consumidor: "otro", viviendas: 1, fp: 0.93, alumbrado: [], clima: [], fuerza: [m("ascensor", 3)] }, u = C.evaluar(p); assert.strictEqual(u.fa, 0.9); assert(Math.abs(u.demanda - 40.5) < 1e-9 && Math.abs(u.iMax - 0.9 * 3 * 29) < 0.05 && u.instalada === 45, JSON.stringify([u.demanda, u.iMax]));
  const h = C.evaluar({ ...p, fuerza: [m("ascensor", 2), m("motor", 2)], fd: 0.5, estudio: "x" }); assert(Math.abs(h.demanda - (28.5 + 15)) < 1e-9); assert.strictEqual(C.factorAscensores(1), 1); assert.strictEqual(C.factorAscensores(25), 0.72); assert.strictEqual(C.evaluar({ ...p, fd: 0.5 }).demanda, u.demanda); assert.strictEqual(C.evaluar({ ...p, fd: 0.5 }).avisos.length, 0); }
console.log("Cálculo de cargas: todo correcto.");
