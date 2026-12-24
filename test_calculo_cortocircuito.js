// Casos resueltos a mano para calculo-cortocircuito.js. Uso: node test_calculo_cortocircuito.js
const assert = require("assert");
const K = require("./calculo-cortocircuito.js"), A = require("./calculo-alimentadores.js"), C = require("./calculo-cargas.js");
const cerca = (a, b, t, m = "") => assert(Math.abs(a - b) <= t, `${m} esperado ${b}, resultó ${a}`);

// Transformador de 100 kVA y 4 %: Z = 0,04 × 380² / 100.000 = 0,05776 ohm; Ik3 = 1,05 × 380 / (√3 × 0,05776) = 3.988 A
let z = K.red({ tipo: "trafo", kva: 100, ucc: 4 }, true);
cerca(K.modulo(z.fase), 0.05776, 1e-5);
const una = (t, f, fuente, tri, curvas = {}) => K.evaluar([{ t, f, r: A.dimensionar({ temp: 30, circuitos: 1, neutro: "lineal", fp: 1, ...t, ...f }) }], fuente, curvas, tri);
const ali = { id: "general", tipo: "alimentador", i: 50, idis: 50, in: 63, tres: true }, cab = { cable: "RVK", metodo: "B1", largo: 20 };
let r = una(ali, cab, { tipo: "trafo", kva: 100, ucc: 4 }, true);
cerca(r.iEmpalme, 3988, 1, "Ik3 en bornes");
// Dato de la distribuidora: 6 kA en el empalme piden 1,2 × 6 = 7,2 kA → 10 kA
r = una(ali, cab, { tipo: "dato", ka: 6 }, true);
cerca(r.iEmpalme, 6000, 1); cerca(r.filas[0].pide, 7.2, 0.001); assert.strictEqual(r.filas[0].poder, 10);
// 20 m de 10 mm² flexible: R = 1,91 × 0,02 = 0,0382. Z red = 0,03839 → r 0,007678, x 0,037625
{ const zr = 1.05 * 380 / Math.sqrt(3) / 6000, m = Math.hypot(0.2 * zr + 0.0382, Math.sqrt(0.96) * zr + 0.0016); cerca(r.filas[0].iFin, 1.05 * 380 / Math.sqrt(3) / m, 1, "al final"); }
// Térmico: (143 × 10)² = 2.044.900 A²s; a 6 kA aguanta 0,0568 s → hay que mirar la ficha
cerca(r.filas[0].aguanta, 2044900 / 36e6, 2e-3); assert.strictEqual(r.filas[0].termico, "ficha");
r = una(ali, cab, { tipo: "dato", ka: 3 }, true); assert.strictEqual(r.filas[0].termico, "bien");

// Monofásico: 3 kA en el empalme y un circuito de 1,5 mm² con curva B de 10 A (abre con 50 A) y curva D (200 A)
const luz = { id: "general", tipo: "iluminacion", i: 6, idis: 6, in: 10, tres: false }, fino = { cable: "H07V", metodo: "A1", largo: 30 };
r = una(luz, fino, { tipo: "dato", ka: 3 }, false);
{ const lz = 1.05 * 220 / 3000, rh = 13.3 * 1.1965 * 0.03, m = Math.hypot(0.2 * lz + 2 * rh, Math.sqrt(0.96) * lz + 2 * 0.0024); cerca(r.filas[0].iMin, 0.95 * 220 / m, 0.5, "mínima"); }
assert.strictEqual(r.filas[0].dispara, true); cerca(r.filas[0].umbral, 50, 1e-9);
// Curva D de 10 A abre con 200 A: a 30 m hay unos 215 A y alcanza; a 40 m, con la misma sección, unos 162 A y no
r = una(luz, fino, { tipo: "dato", ka: 3 }, false, { general: "D" }); cerca(r.filas[0].iMin, 215, 1); assert.strictEqual(r.filas[0].dispara, true);
r = una(luz, { ...fino, largo: 40, forzada: 1.5 }, { tipo: "dato", ka: 3 }, false, { general: "D" }); cerca(r.filas[0].iMin, 162, 1.5); assert.strictEqual(r.filas[0].dispara, false); assert.strictEqual(r.filas[0].avisos.length, 1);
// Sin largo no se inventa la corriente mínima
r = una(luz, { ...fino, largo: 0 }, { tipo: "dato", ka: 3 }, false); assert.strictEqual(r.filas[0].dispara, null);
assert.strictEqual(K.red({ tipo: "dato", ka: 0 }, true), null); assert.strictEqual(K.red({ tipo: "trafo", kva: 0, ucc: 4 }, true), null);

// Árbol completo: la corriente baja al alejarse del empalme
const e = { sistema: "tri", consumidor: "otro", viviendas: 1, fp: 0.93, alumbrado: [{ id: "a", enchufes: 6, fase: "L1" }], fuerza: [{ id: "m", clase: "motor", kw: 7.5, rpm: 1500, cantidad: 1 }], clima: [] };
const base = A.desdeCargas(e, C.evaluar(e)), al = { ...A.NUEVO, filas: { general: { largo: 20 }, S1: { largo: 15 }, a: { largo: 25 }, m: { largo: 30, desde: "S1" } }, subs: [{ id: "S1", nombre: "TDF" }] };
const tr = A.arbol(base, al, e); r = K.evaluar(tr, { tipo: "dato", ka: 6 }, {}, true);
const de = (id) => r.filas.find((f) => f.q.t.id === id);
assert.deepStrictEqual(tr.map((q) => q.t.id), ["general", "S1", "m", "a"]);
cerca(de("S1").iMax, de("general").iFin, 1e-6); cerca(de("m").iMax, de("S1").iFin, 1e-6); cerca(de("a").iMax, de("general").iFin, 1e-6);
assert(de("general").iMax > de("S1").iMax && de("S1").iMax > de("m").iMax && de("m").iMax > de("m").iFin); assert.strictEqual(de("m").umbral, 13 * 15.6);
console.log("Cálculo de cortocircuito: todo correcto.");
