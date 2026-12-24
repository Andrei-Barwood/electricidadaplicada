// Casos a mano y propiedades para calculo-iluminacion.js. Uso: node test_calculo_iluminacion.js
const assert = require("assert");
const I = require("./calculo-iluminacion.js");
const cerca = (a, b, t, m = "") => assert(Math.abs(a - b) <= t, `${m} esperado ${b}, resultó ${a}`);
const base = { a: 8, b: 6, alto: 2.8, plano: 0.8, cuelga: 0, rt: 0, rp: 0, rs: 0, fm: 1, lm: 4000, w: 40, angulo: 120, area: 0.36 };

cerca(I.exponente(120), 1, 1e-9); cerca(I.exponente(90), 2, 1e-9);
// Factor de forma de dos cuadrados iguales separados por su lado: 0,1998 (tablas de transferencia radiante)
cerca(I.forma(1, 1, 1), 0.1998, 1e-4); cerca(I.forma(1000, 1000, 1), 1, 0.005);

// Una luminaria difusa a 2 m: bajo ella E = Φ/(π h²) = 4000/(π × 4) = 318,3 lux
let q = I.evaluar({ ...base, a: 1.9, b: 1.9 }, 1, 1); cerca(I.mapa({ ...base, a: 1.9, b: 1.9 }, q, 1, 1)[0], 318.3, 0.1);
// Sin reflexiones y con el techo cubierto de luminarias difusas, la utilización tiende al factor de forma
q = I.evaluar(base, 24, 18); cerca(q.cu, I.forma(8, 6, 2), 0.01);
// Con paredes y techo reflectantes sube, y nunca supera lo que permite el balance de energía
const pintado = { ...base, rt: 0.7, rp: 0.5, rs: 0.2 }; assert(I.evaluar(pintado, 4, 3).cu > I.evaluar(base, 4, 3).cu);
{ const x = I.evaluar(pintado, 4, 3), S = 48, Aw = 2 * 14 * 2, absorbe = 0.3 * x.Ec * S + 0.8 * x.Ep * S + 0.5 * x.Ew * Aw; cerca(absorbe / (12 * 4000), 1, 0.002, "balance de energía"); }
// Método de los lúmenes: Em = N Φ CU fm / S, y VEEI = 100 P / (S Em)
q = I.evaluar({ ...pintado, fm: 0.8 }, 5, 2); cerca(q.em, (10 * 4000 * q.cu * 0.8) / 48, 1e-6); cerca(q.veei, (100 * 400) / (48 * q.em), 1e-9);
// Panel difuso de 3.600 lm en sala de 4H × 8H: los catálogos dan UGR cercano a 21
cerca(I.evaluar({ ...pintado, a: 8, b: 16, alto: 3.2, lm: 3600, fm: 0.8 }, 5, 10).ugr, 21, 1.5);

// Propuesta: cumple nivel y uniformidad, y con menos luminarias en la misma forma no alcanza
let r = I.resolver({ ...I.NUEVO, a: 8, b: 6, alto: 2.8 }); assert(r.q.em >= 500 && r.q.u0 >= 0.6); assert(I.evaluar(r.r, r.q.nx - 1, r.q.ny).em < 500);
r = I.resolver({ ...I.NUEVO, act: "Vivienda, nivel sugerido/Dormitorio", a: 4, b: 3, ...I.deLuminaria(4) }); assert.strictEqual(r.minimo, 2); assert(r.q.N >= 2);
r = I.resolver({ ...I.NUEVO, act: "Áreas comunes/Circulación y pasillos", a: 12, b: 1.6 }); assert.strictEqual(r.r.plano, 0); assert(r.q.em >= 100);
r = I.resolver({ ...I.NUEVO, act: "Salud/Sala de examen" }); assert(r.avisos.some(([t]) => /Ra 80/.test(t)));
assert.strictEqual(I.resolver({ ...I.NUEVO, alto: 0.9 }).q, null);
Object.entries(I.ACTIVIDADES).forEach(([g, l]) => l.forEach(([n]) => assert(I.actividad(`${g}/${n}`))));
console.log("Cálculo de iluminación: todo correcto.");
