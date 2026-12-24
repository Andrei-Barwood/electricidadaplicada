// Prueba el cálculo eólico con casos resueltos a mano. Uso: node test_calculo_eolica.js
const assert = require("assert"), E = require("./calculo-eolica.js"), S = require("./calculo-solar.js");
const cerca = (a, b, t, m) => assert(Math.abs(a - b) <= t, `${m}: ${a} y se esperaba ${b}`);
cerca(E.gamma(5), 24, 1e-9, "gamma(5)"); cerca(E.gamma(0.5), Math.sqrt(Math.PI), 1e-9, "gamma(1/2)"); cerca(E.area(2), Math.PI, 1e-12, "círculo de radio 1");
cerca(E.perfil(6, 10, 80, 1 / 7), 6 * 8 ** (1 / 7), 1e-9, "perfil"); cerca(E.densidad(0, 15), 1.225, 0.001, "aire normal"); cerca(E.densidad(2260, 14), 0.934, 0.012, "Calama: aire más liviano");
assert.deepStrictEqual(Object.keys(E.VIENTO), Object.keys(S.CIUDADES));
// Rayleigh y potencia cúbica sin tope: la media del cubo es 6/π por el cubo de la media
const libre = { kw: 1000, vin: 0, vr: 100, vout: 1000 }; cerca(E.media(libre, 6, 2, 1.225) / (1000 / 1e6), (6 / Math.PI) * 216, 0.5, "cubo medio de Rayleigh");
// Doble de viento, ocho veces la potencia; sobre la nominal no crece, y al corte se detiene
const t = E.TURBINAS.T5; cerca(E.potencia(t, 8) / E.potencia(t, 4), 8, 1e-9, "cubo"); assert.strictEqual(E.potencia(t, 15), 5.5); assert.strictEqual(E.potencia(t, 26), 0); assert.strictEqual(E.potencia(t, 2.9), 0);
// Contraste: Skystream 3.7, de 3,7 m y 2,1 kW a 11 m/s, certificado por SWCC en 3.420 kWh al año a 5 m/s
const razon = (E.media({ ...E.TURBINAS.T2, kw: 2.1 }, 5, 2, 1.225) * 8766) / 3420; assert(razon > 0.8 && razon < 1.05, `energía a 5 m/s: razón ${razon}`);
Object.values(E.TURBINAS).forEach((q) => assert(E.cp(q) > 0.18 && E.cp(q) < 0.35, q.nombre)); cerca(E.cp({ kw: 1, d: 2.5, vr: 11 }), 1000 / (0.5 * 1.225 * 4.9087 * 1331), 1e-4, "Cp");
// Circuito del generador: 2,4 kW a 120 V con fp 0,9 son 12,83 A
const c = E.circuitoTurbina(E.TURBINAS.T2, 48); cerca(c.imax, 2400 / (1.7320508 * 120 * 0.9), 1e-6, "corriente del generador"); cerca(c.pide, 1.25 * c.imax, 1e-9, "125 %"); assert(c.pct < 3 && c.iz >= c.term && c.term === 20); Object.values(E.TURBINAS).forEach((q) => { const x = E.circuitoTurbina(q, 25); assert(x.iz >= x.term && x.term >= x.pide, q.nombre); }); cerca(c.v, (1.7320508 * c.imax * 0.9 * c.r * 48) / 1000, 1e-6, "caída");
const ev = (x, d) => E.evaluar({ ...E.NUEVO, ...x }, d), hay = (r, q) => r.avisos.some((a) => q.test(a[0]));
const p = ev({}), m = ev({ ciudad: "Punta Arenas" }); assert(p.v < 4 && hay(p, /rara vez/)); assert(m.v > 7 && !m.avisos.length, JSON.stringify(m.avisos)); assert(m.kwh > 6 * p.kwh);
cerca(p.v, p.meses.reduce((s, q, i) => s + q.v * S.DIAS[i], 0) / 365.25, 1e-9, "media anual"); cerca(ev({ medida: 6, hmedida: 18 }).v, 6, 1e-9, "medición propia a la altura del buje"); cerca(ev({ medida: 6, hmedida: 10, terreno: "pasto", torre: 20 }).v, 6 * 2 ** 0.15, 1e-9, "medición llevada al buje");
assert(ev({ torre: 30 }).kwh > ev({ torre: 12 }).kwh); assert.strictEqual(m.sens, 30); assert.strictEqual(ev({ turbina: "T9" }).sens, 300); assert(!m.parada && ev({ turbina: "T15" }).parada);
assert(hay(ev({ turbina: "T5" }, { tri: true }), /desbalance/)); assert(hay(ev({ turbina: "T5", empalme: 4 }), /supera/)); assert(hay(ev({ obstaculo: 8, distancia: 40 }), /19 m/)); assert(!hay(ev({ obstaculo: 8, distancia: 200 }), /punta baja/));
assert(hay(ev({ turbina: "otro", propia: { ...E.TURBINAS.T1, kw: 3, d: 2 } }), /Betz/)); assert(hay(ev({ turbina: "otro", propia: { ...E.TURBINAS.T1, kw: 2 } }), /pide el ensayo/)); assert.strictEqual(ev({ turbina: "otro", propia: { ...E.TURBINAS.T1, d: 0 } }), null);
const s = ev({ empalme: 6, conSolar: "si" }, { solar: { kw: 5, tres: false, meses: [] } }); assert(hay(s, /suman 7,5 kW/)); assert.strictEqual(ev({ conSolar: "si" }, { solar: { kw: 8, tres: false, meses: [] } }).sens, 300);
assert(hay(ev({ conSolar: "si" }, { solar: { kw: 3, ciudad: "Osorno", tres: false, meses: [] } }), /Osorno/));
cerca(ev({ turbina: "otro", propia: { ...E.TURBINAS.T5, aep: 9920 }, ciudad: "Valparaíso" }).ficha, 9920 / (E.media(t, 5, 2, 1.225) * 8766), 1e-9, "energía de la ficha");
cerca(E.horas(m).reduce((q, x) => q + x.h, 0), 8766, 12, "horas del año");
Object.keys(E.VIENTO).forEach((k) => { const r = ev({ ciudad: k }); console.log(`  ${k.padEnd(13)} ${r.v.toFixed(1)} m/s  ${Math.round(r.kwh)} kWh  FC ${(r.factor * 100).toFixed(0)} %  = ${r.modulos.toFixed(1)} módulos`); });
console.log("Cálculo eólico: todo correcto.");
