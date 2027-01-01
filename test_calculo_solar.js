// Casos a mano y contrastes para calculo-solar.js. Uso: node test_calculo_solar.js
const assert = require("assert");
const S = require("./calculo-solar.js");
const cerca = (a, b, t, m = "") => assert(Math.abs(a - b) <= t, `${m} esperado ${b}, resultó ${a}`);

// Sol: a mediodía del equinoccio en Paillaco la altura es 90 − 40,07 = 49,9°, hacia el norte. En diciembre, 73,4°
let s = S.sol(-40.07, 0, 12); cerca(Math.asin(s[2]) * 57.2958, 49.93, 0.01); assert(s[1] > 0 && Math.abs(s[0]) < 1e-9); assert(S.sol(-40.07, 0, 9)[0] > 0, "en la mañana el sol está al este");
cerca(Math.asin(S.sol(-40.07, S.declinacion(355), 12)[2]) * 57.2958, 73.4, 0.1);
// Plano horizontal: recupera la radiación de entrada. En invierno, inclinar al norte gana y al sur pierde
for (let m = 0; m < 12; m++) cerca(S.plano(-40.07, S.CIUDADES.Paillaco[1][m], m, 0, 0), S.CIUDADES.Paillaco[1][m], 0.02);
const h = S.CIUDADES.Santiago[1]; // Contraste con el factor geométrico diario de Liu y Jordan, plano inclinado 40° al norte en junio: 2,81 kWh/m²
{ const q = Math.PI / 180, la = -33.45 * q, dd = S.declinacion(162) * q, B = 40 * q, ws = Math.acos(-Math.tan(la) * Math.tan(dd)), wp = Math.min(ws, Math.acos(-Math.tan(la + B) * Math.tan(dd))), Hh = Math.cos(la) * Math.cos(dd) * Math.sin(ws) + ws * Math.sin(la) * Math.sin(dd), Rb = (Math.cos(la + B) * Math.cos(dd) * Math.sin(wp) + wp * Math.sin(la + B) * Math.sin(dd)) / Hh, k = h[5] / ((24 / Math.PI) * 1.367 * (1 + 0.033 * Math.cos((2 * Math.PI * 162) / 365)) * Hh), fd = 1 - 0.2727 * k + 2.4495 * k * k - 11.9514 * k ** 3 + 9.3879 * k ** 4; cerca(S.plano(-33.45, h[5], 5, 40, 0) / (h[5] * ((1 - fd) * Rb + (fd * (1 + Math.cos(B))) / 2 + 0.1 * (1 - Math.cos(B)))), 1, 0.05, "Liu y Jordan"); }
 assert(S.plano(-33.45, h[5], 5, 40, 180) < 0.6 * h[5]); { const q = (c, z) => S.anual(S.produccion(1, c, 30, z)) / S.anual(S.produccion(1, c, 30, 0)); assert(q("Paillaco", 180) > q("Calama", 180) && q("Paillaco", 180) < q("Paillaco", 90) && q("Paillaco", 90) < 1); } // con más luz difusa, orientar mal castiga menos
cerca(S.plano(-33.45, h[5], 5, 30, 90), S.plano(-33.45, h[5], 5, 30, -90), 1e-6);
// Frente a un cuadro basado en el Explorador Solar: 1.630, 1.490 y 2.080 kWh/kWp al año
[["Antofagasta", 1630], ["Santiago", 1490], ["Calama", 2080]].forEach(([c, r]) => assert(Math.abs(S.mejor(c, {}).kwh / r - 1) < 0.09, c));

// Serie: módulo de 550 W a −6 °C: 49,9 × (1 + 0,00275 × 31) = 54,15 V; en 600 V caben 11
const m = S.MODULOS.M550, i5 = S.INVERSORES.I5; let a = S.arreglo(10, m, i5, -6, 38); cerca(a.voc, 54.15, 0.01); assert.deepStrictEqual([a.max, a.strings, a.largo], [11, 1, 10]);
assert.strictEqual(S.arreglo(16, m, i5, -6, 38).strings, 2); assert.strictEqual(S.arreglo(23, m, i5, -6, 38).strings, 0);
// Conductor CC: 1,25 × 14 = 17,5 A y 1,25 × 17,5 = 21,9 A. Con 60 °C, 4 mm² admite 37 × 0,71 = 26,3 A. Caída: 2 × 15 × 13,11 × 6,312 / 1000 = 2,48 V sobre 419,6
let c = S.conductorCC(m, a, 15, 60); cerca(c.imax, 17.5, 1e-9); cerca(c.pide, 21.875, 1e-9); assert.strictEqual(c.s, 4); cerca(c.iz, 26.27, 0.01); cerca(c.v, 2.48, 0.01); cerca(c.pct, 0.59, 0.01);
assert(S.conductorCC(m, a, 60, 60).s > 4); assert(S.conductorCC(m, a, 60, 60).pct < 1.5);
// CA de 5 kW: 22,7 A; 1,25 veces, 28,4 A → 32 A
c = S.conductorCA(i5, 12, "H07V", "B1", 30); cerca(c.i, 22.73, 0.01); assert.strictEqual(c.term, 32); assert(c.r.capacidad >= 32);

const n = S.NUEVO, casa = { empalmeKw: 9, tri: false }, ev = (x, d = casa) => S.evaluar({ ...n, ...x }, d);
assert.strictEqual(ev({}).avisos.length, 0); assert.deepStrictEqual([ev({ inversor: "I5" }).sens, ev({ inversor: "I8" }).sens, ev({ inversor: "I20" }).sens], [30, 100, 300]); // 14.16
assert(ev({ n: 23 }).avisos.some(([t]) => /no se reparten/.test(t))); assert(ev({ inversor: "I10", n: 18 }).avisos.some(([t]) => /empalme/.test(t))); assert(ev({ inversor: "I8" }, { empalmeKw: 15, tri: true }).avisos.some(([t]) => /desbalance/.test(t))); assert(ev({ lcc: 90 }).avisos.some(([t]) => /80 m/.test(t)));
// Sin inyección, RIC N°09: hasta 10 kW de empalme y 30 % no lleva protección de potencia inversa
assert.strictEqual(ev({ modo: "sin", inversor: "I3", n: 5 }, { empalmeKw: 10, tri: false }).inversa, false); assert.strictEqual(ev({ modo: "sin", inversor: "I5" }, { empalmeKw: 10, tri: false }).inversa, true); assert.strictEqual(ev({ modo: "sin" }).inyectado, 0);
// Balance: lo autoconsumido más lo inyectado es lo generado. El valor del Explorador manda si se escribe
let r = ev({ consumo: 300 }); cerca(r.auto + r.inyectado, r.kwh, 1e-6); r = ev({ explorador: 1200 }); cerca(r.kwh, 6600, 1e-6); cerca(S.anual(r.meses), 6600, 1e-6);
// Fusibles de string: 1,25 veces la corriente máxima del string, que ya es 1,25 Isc (10.1 y 14.5). Con dos por entrada se omiten solo si su suma no pasa lo que soporta el módulo (9.8)
const { M550, M440 } = S.MODULOS, chico = { isc: 9.5, fusible: 25 }; assert.deepStrictEqual([S.fusible(M550, 1), S.fusible(M550, 2), S.fusible(M440, 3)], [null, 25, 25]); assert.deepStrictEqual([S.fusible(chico, 2), S.fusible(chico, 3), S.fusible({ isc: 13, fusible: 20 }, 3)], [null, 15, 0]);
Object.values(S.MODULOS).forEach((m) => { const f = S.fusible(m, 2); assert(f >= 1.25 * 1.25 * m.isc && f <= m.fusible, `fusible de ${m.nombre}: ${f}`); });
r = ev({ inversor: "I20", n: 44 }, { empalmeKw: 30, tri: true }); assert.deepStrictEqual([r.a.por, r.fusible], [2, 25]); assert.strictEqual(ev({}).fusible, null);
const p = S.proponer({ ...n, consumo: 300 }, casa); assert(p.n >= 5 && p.n <= 6); assert(S.proponer({ ...n, consumo: 2000 }, casa).n > p.n);
console.log("Cálculo solar: todo correcto.");
