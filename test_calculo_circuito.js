// Prueba el solucionador de circuitos contra resultados de la guía de ejercicios. Uso: node test_calculo_circuito.js
const assert = require("assert"), { resolver, ohm, corrientePanel } = require("./calculo-circuito.js");
const cerca = (a, b, tol, t) => assert(Math.abs(a - b) <= Math.abs(b) * tol + 1e-9, `${t}: ${a}, se esperaba ${b}`);
const F = (a, b, v, r = 0.001, lim) => ({ k: "v", a, b, v, r, lim }), R = (a, b, r) => ({ k: "r", a, b, r });

// 2.1 Bobina de 480 Ω a 24 V: 50 mA
cerca(resolver(2, [F(0, 1, 24), R(0, 1, 480)]).I[1], 0.05, 0.001, "bobina");
// 2.5 La misma bobina por un sensor PNP con 2 V de caída: 45,83 mA
cerca(resolver(3, [F(0, 2, 24), { k: "d", a: 0, b: 1, vf: 2, r: 0.01 }, R(1, 2, 480)]).I[2], 0.04583, 0.001, "sensor PNP");
// Diodo al revés: no conduce
assert(Math.abs(resolver(3, [F(0, 2, 24), { k: "d", a: 1, b: 0, vf: 2, r: 0.01 }, R(1, 2, 480)]).I[2]) < 1e-6);
// 4.3 Lazo a 20 mA con 24 V, 250 Ω y 12 Ω de cable: quedan 18,76 V
let s = resolver(3, [F(0, 2, 24), { k: "tx", a: 0, b: 1, i: 0.02, vm: 12 }, R(1, 2, 262)]);
cerca(s.I[1], 0.02, 0.001, "lazo"); cerca(s.V[0] - s.V[1], 18.76, 0.001, "tensión del transmisor");
// 4.3 Con 630 Ω no alcanza: la corriente se queda en 19,0 mA
s = resolver(3, [F(0, 2, 24), { k: "tx", a: 0, b: 1, i: 0.02, vm: 12 }, R(1, 2, 630)]);
assert(s.I[1] < 0.0197 && s.I[1] > 0.0185, `lazo saturado: ${s.I[1]}`);
// 3.6 Inversor de 800 W con rendimiento 0,92 a 24 V: 36,23 A
cerca(resolver(2, [F(0, 1, 24, 0.0001), { k: "p", a: 0, b: 1, p: 800 / 0.92, vm: 10 }]).I[1], 36.23, 0.003, "inversor");
// Panel: pasa por su punto de máxima potencia, y dos en serie suman tensión
const panel = { k: "pv", voc: 49.8, isc: 11.4, vmp: 41.7, imp: 10.8 };
cerca(corrientePanel({ ...panel }, 41.7), 10.8, 0.005, "Imp"); cerca(corrientePanel({ ...panel }, 0), 11.4, 0.001, "Isc");
s = resolver(3, [{ ...panel, a: 0, b: 1 }, { ...panel, a: 1, b: 2 }, R(0, 2, 83.4 / 10.8)]);
cerca(s.V[0] - s.V[2], 83.4, 0.005, "dos paneles en serie");
s = resolver(2, [{ ...panel, a: 0, b: 1 }, R(0, 1, 1e6)]); cerca(s.V[0] - s.V[1], 49.8, 0.01, "Voc");
// Fuente con límite: en cortocircuito entrega su corriente máxima
cerca(-resolver(2, [F(0, 1, 24, 0.05, 2.5), R(0, 1, 0.01)]).I[0], 2.5, 0.01, "límite de corriente");
// Óhmetro: dos de 480 Ω en paralelo
cerca(ohm(2, [F(0, 1, 24), R(0, 1, 480), R(0, 1, 480)], 0, 1), 240, 0.001, "óhmetro");
console.log("Solucionador de circuitos: todo correcto.");
