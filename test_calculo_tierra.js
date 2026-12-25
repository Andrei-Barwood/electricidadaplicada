// Casos resueltos a mano y ejemplos publicados para calculo-tierra.js. Uso: node test_calculo_tierra.js
const assert = require("assert");
const T = require("./calculo-tierra.js");
const cerca = (a, b, t, m = "") => assert(Math.abs(a - b) <= t, `${m} esperado ${b}, resultó ${a}`);
const dos = (r1, r2, h) => [{ rho: r1, h }, { rho: r2, h: Infinity }], uno = (r) => [{ rho: r, h: Infinity }];

// Lectura: Schlumberger con AB/2 = 10, MN/2 = 1 y 2 ohm → π × 2 × 99 / 2 = 311; Wenner a = 5 y 4 ohm → 125,7
cerca(T.aparente("S", { s: 10, m: 1, R: 2 }), 311.0, 0.05); cerca(T.aparente("W", { s: 5, R: 4 }), 125.66, 0.01);

// Curva de dos capas contra la serie exacta de imágenes
const imagen = (s, r1, r2, h, w) => { const k = (r2 - r1) / (r2 + r1); let q = 0; for (let n = 1; n < 20000; n++) { const c = (2 * n * h) / s; q += k ** n * (w ? 2 * (1 / Math.hypot(1, c) - 1 / Math.hypot(2, c)) : (1 + c * c) ** -1.5); } return r1 * (1 + 2 * q); };
[[100, 20], [100, 1000], [50, 5000]].forEach(([a, b]) => [0.5, 2, 8, 40].forEach((s) => ["S", "W"].forEach((m) => { const x = imagen(s, a, b, 2, m === "W"); cerca(T.curva(dos(a, b, 2), s, m) / x, 1, 0.003, `${m} ${a}/${b} s=${s}`); })));
// Tres capas con las dos primeras iguales es un suelo de dos
cerca(T.curva([{ rho: 100, h: 1 }, { rho: 100, h: 1 }, { rho: 20, h: Infinity }], 5, "S"), T.curva(dos(100, 20, 2), 5, "S"), 1e-9);

// Ida y vuelta: se inventa un suelo, se mide y se recupera
const medir = (suelo, S, metodo) => S.map((s) => { const m = Math.min(s / 4, 1), k = metodo === "W" ? 2 * Math.PI * s : (Math.PI * (s * s - m * m)) / (2 * m); return { s, m, R: T.curva(suelo, s, metodo) / k }; });
const S = [1, 1.5, 2, 3, 4, 6, 8, 10, 15, 20, 30, 40, 50];
let r = T.interpretar(medir(dos(120, 30, 2.5), S, "S"), "S");
assert.strictEqual(r.suelo.length, 2); cerca(r.suelo[0].rho, 120, 2); cerca(r.suelo[0].h, 2.5, 0.08); cerca(r.suelo[1].rho, 30, 0.6);
r = T.interpretar(medir([{ rho: 200, h: 1.5 }, { rho: 40, h: 6 }, { rho: 600, h: Infinity }], S, "S"), "S");
assert.strictEqual(r.tipo, "H"); assert(r.error < 0.05);
r = T.interpretar(medir([{ rho: 200, h: 1.5 }, { rho: 40, h: 6 }, { rho: 600, h: Infinity }], S, "W"), "W", 3);
assert(r.error < 0.005); cerca(r.suelo[1].rho * 0 + r.suelo[0].rho, 200, 6);
r = T.interpretar(medir(uno(80), S, "W"), "W"); assert.strictEqual(r.suelo.length, 1); cerca(r.suelo[0].rho, 80, 0.3);
assert(T.interpretar([{ s: 1, m: 0.2, R: 3 }], "S").falta);

// Resistividad equivalente: suelo uniforme, capa muy gruesa y capa muy delgada
cerca(T.equivalenteMalla(dos(100, 100, 2), 100, 0.6), 100, 1e-9); cerca(T.equivalenteMalla(dos(100, 900, 500), 100, 0.6), 100, 0.5); cerca(T.equivalenteMalla(dos(100, 900, 0.001), 100, 0.6), 900, 2);
cerca(T.equivalenteBarra(uno(75), 1.5, 0.016), 75, 1e-9); cerca(T.equivalenteBarra(dos(100, 900, 300), 1.5, 0.016), 100, 2);
assert(T.equivalenteBarra(dos(100, 900, 3), 1.5, 0.016) > 100); assert(T.equivalenteMalla(dos(1, 2, 1), 1, 2) === null);

// Barra de 1,5 m y 16 mm en 100 ohm·m: 100 / (2π × 1,5) × (ln(8 × 1,5 / 0,016) − 1) = 59,6 ohm
cerca(T.barras(uno(100), { n: 1, L: 1.5, d: 0.016, s: 3 }).R, 59.63, 0.05);
// Dos a 3 m: 59,63/2 + 100/(2π × 3)/2 = 32,5
cerca(T.barras(uno(100), { n: 2, L: 1.5, d: 0.016, s: 3 }).R, 32.47, 0.05);

// IEEE 80, anexo B.1: malla de 70 × 70 m sin barras, 400 ohm·m, 1.908 A, 0,5 s, 70 kg y 0,102 m de ripio de 2.500 ohm·m
const M = { a: 70, b: 70, nx: 10, ny: 10, h: 0.5, d: 0.01 }, F = { Ig: 1908, t: 0.5, rhoS: 2500, hs: 0.102, peso: 70 };
let q = T.malla(uno(400), M), v = T.tensiones(q, M, F);
cerca(q.Lc, 1540, 0); cerca(q.R, 2.78, 0.01, "Rg"); cerca(v.gpr, 5304, 15); cerca(v.Cs, 0.74, 0.005); cerca(v.contactoMax, 838.2, 4); cerca(v.pasoMax, 2686.6, 15); cerca(v.Km, 0.89, 0.006); cerca(v.Ki, 2.272, 0.001); cerca(v.malla, 1002.1, 5);
// Anexo B.2: la misma malla con 20 barras de 7,5 m
const M2 = { ...M, nb: 20, Lb: 7.5 }; q = T.malla(uno(400), M2); v = T.tensiones(q, M2, F);
cerca(q.R, 2.75, 0.01); cerca(v.Km, 0.77, 0.006); cerca(v.malla, 747.4, 4); cerca(v.Ks, 0.406, 0.002); cerca(v.paso, 548.9, 3);
// Conductor: 6.814 A durante 0,5 s con unión soldada, 34 kcmil → 17,2 mm²
cerca(T.seccion(6814, 0.5), 17.2, 0.1);
// Diferencial de 30 mA con 20 ohm: 0,6 V; automático que abre con 160 A y 0,5 ohm: 80 V, no cumple
assert(T.contacto(20, 0.03, 50).ok); assert(!T.contacto(0.5, 160, 50).ok);
// Un proyecto que solo trae las barras, como el de una plantilla
{ const e = { modo: "suelo", terreno: 5, electrodo: "barras", barras: { n: 3, L: 1.5, d: 16, s: 3 } }; assert(T.resolver(e).q.R > 0); assert(T.entradaMalla(e).a === 6 && T.falla(e).t === 0.5 && T.conFalla({ ...e, electrodo: "malla", mt: true }) === false); }
console.log("Cálculo de puesta a tierra: todo correcto.");
