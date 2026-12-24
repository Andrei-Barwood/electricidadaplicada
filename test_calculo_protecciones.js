// Casos a mano para calculo-protecciones.js. Uso: node test_calculo_protecciones.js
const assert = require("assert");
const P = require("./calculo-protecciones.js"), A = require("./calculo-alimentadores.js"), C = require("./calculo-cargas.js"), K = require("./calculo-cortocircuito.js");
const cerca = (a, b, t, m = "") => assert(Math.abs(a - b) <= t, `${m} esperado ${b}, resultó ${a}`);

// Puntos de la IEC 60898-1: 1,13 no abre en 1 h; 1,45 abre en 1 h; 2,55 entre 1 y 60 s; 3, 5 y 10 no antes de 0,1 s; 5, 10 y 20 antes de 0,1 s
let b = P.banda("C", 16, 16 * 1.12); assert.strictEqual(b.min, Infinity); b = P.banda("C", 16, 16 * 1.451); assert(b.max <= 3600 && b.max > 3500);
b = P.banda("C", 16, 16 * 2.55); cerca(b.min, 1, 1e-9); cerca(b.max, 60, 1e-9); cerca(P.banda("D", 63, 63 * 2.55).max, 120, 1e-9);
b = P.banda("C", 16, 16 * 4.9999); cerca(b.min, 0.1, 1e-3); assert.strictEqual(P.banda("C", 16, 80).min, 0); assert.strictEqual(P.banda("C", 16, 160).max, 0.1);
// I²t constante desde 2,55: a 5 In quedan 60 × (2,55/5)² = 15,6 s, y a 10 In, 3,9 s
cerca(P.banda("C", 16, 80).max, 15.6, 0.01); cerca(P.banda("D", 16, 160).max, 3.9, 0.01);
// Clase 10: entre 4 y 10 s a 7,2 veces
b = P.banda("M", 10, 72); cerca(b.min, 4, 1e-9); cerca(b.max, 10, 1e-9);

// General D de 63 A y circuito C de 16 A con 2,95 kA: razón 3,94; límite 10 × 63 = 630 A → parcial
let r = P.par({ tipo: "D", In: 63 }, { tipo: "C", In: 16 }, 2950); cerca(r.razon, 3.94, 0.01); assert.strictEqual(r.Is, 630); assert.strictEqual(r.corto, "parcial"); assert.strictEqual(r.sobrecarga, "razon"); assert(r.cruce[0] > 71 && r.cruce[1] <= 160.5);
assert.strictEqual(P.par({ tipo: "D", In: 63 }, { tipo: "C", In: 16 }, 600).corto, "total");
// General C de 20 A y circuito C de 16 A: razón 1,25 y zonas magnéticas traslapadas (100 A contra 160 A)
r = P.par({ tipo: "C", In: 20 }, { tipo: "C", In: 16 }, 1500); assert.strictEqual(r.sobrecarga, "no"); assert.strictEqual(r.corto, "limitada");
// Muy separadas: las bandas no se tocan
assert.strictEqual(P.par({ tipo: "D", In: 250 }, { tipo: "B", In: 10 }, 2000).sobrecarga, "segura");

// Motor de 15,6 A que parte con 7 In durante 2 s: 109,2 A; el guardamotor espera algo más de 4 s
let m = P.motor(15.6, 7, 2, { tipo: "D", In: 63 }, 46.9); cerca(m.Ia, 109.2, 1e-9); assert(m.tpMax > 4 && m.tpMax < 5 && m.okPropia); cerca(m.total, 140.5, 0.1); assert(m.okCabecera);
assert(!P.motor(15.6, 7, 6, { tipo: "D", In: 63 }, 46.9).okPropia); assert(!P.motor(15.6, 7, 2, { tipo: "B", In: 25 }, 20).okCabecera);

// Diferenciales: S de 300 mA sobre 30 mA. A 0,3 A abajo abre en 0,04 s y arriba espera 0,13 s
let v = P.vertical(300, 30, true); assert(v.ok); assert.deepStrictEqual(v.filas.map((f) => [f.abajo, f.arriba]), [[0.04, 0.13], [0.04, 0.06], [0.04, 0.05]]); assert(!P.vertical(300, 30, false).ok); assert(!P.vertical(300, 300, true).ok);
const c = (id, fase, i, x = {}) => ({ id, nombre: id, origen: "TG", inArriba: 63, in: i, fase, sens: 30, ...x });
let g = P.agrupar([c("a", "L1", 10), c("b", "L1", 16), c("c", "L1", 16), c("d", "L1", 10), c("e", "L2", 16), c("m", "3F", 15.6, { tres: true, motor: true })], 3);
assert.deepStrictEqual(g.map((q) => [q.circuitos.length, q.In, q.polos]), [[3, 63, 2], [1, 25, 2], [1, 25, 2], [1, 25, 4]]); assert(g.every((q) => q.ok));
g = P.agrupar([c("a", "L1", 10), c("b", "L1", 16)], 3); assert.deepStrictEqual(g.map((q) => q.circuitos.length), [1, 1]); assert.strictEqual(P.agrupar([c("a", "L1", 10), c("b", "L1", 16)], 1).length, 2);

// Proyecto: subir la general a mano cambia la sección y se respeta
const e = { sistema: "tri", consumidor: "otro", viviendas: 1, fp: 0.93, alumbrado: [{ id: "a", enchufes: 8, fase: "L1" }], fuerza: [{ id: "m", clase: "motor", kw: 7.5, rpm: 1500, cantidad: 1 }], clima: [] };
const base = A.desdeCargas(e, C.evaluar(e)), todo = (filas) => { const t = A.arbol(base, { ...A.NUEVO, filas: { general: { largo: 20 }, a: { largo: 25 }, m: { largo: 30 }, ...filas } }, e); return P.evaluar(K.evaluar(t, { tipo: "dato", ka: 6 }, {}, true), {}, {}); };
const x = todo({}), y = todo({ general: { largo: 20, in: 80 } }); assert.strictEqual(y.general.In, 80); assert(y.peor > x.peor); assert(todo({ a: { largo: 25, in: 6 } }).avisos.some(([t]) => /menor que/.test(t))); assert.strictEqual(x.motores.length, 1); assert.strictEqual(x.grupos.length, 2);
assert.strictEqual(P.cabecera(x.filas, "general", A.PROTECCIONES), 30); assert.strictEqual(P.cabecera(x.filas, "general", A.PROTECCIONES, 50.8), 63);
console.log("Coordinación de protecciones: todo correcto.");
