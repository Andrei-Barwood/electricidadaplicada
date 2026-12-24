// Prueba el sistema de emergencia con casos resueltos a mano. Uso: node test_calculo_emergencia.js
const assert = require("assert"), E = require("./calculo-emergencia.js"), igual = assert.strictEqual, cerca = (a, b, t, m) => assert(Math.abs(a - b) <= t, `${m}: ${a} y se esperaba ${b}`);
const c = (kw, fp, arr = "no", grupo = 0) => ({ id: `${kw}`, nombre: `C${kw}`, kw, fp, arr, grupo, serv: "otra" });
// 3 + j4 más 3 − suma vectorial: 6 kW y 4 kvar son 7,21 kVA
cerca(E.sumar([c(3, 0.6), c(3, 1)]).s, Math.hypot(6, 4), 1e-9, "suma de potencias");
// Solo resistencias: 8 kW a 80 % piden 10 kVA
{ const g = E.generador([c(8, 1)]); cerca(g.pide, 10, 1e-9, "régimen"); igual(g.S, 10); igual(g.manda, "regimen"); igual(g.m, null); }
// Motor de 10 kW, fp 0,8, partida directa: 75 kVA al partir; con 20 % de hundimiento pide 0,2 · 4 · 75 = 60 kVA
{ const g = E.generador([c(10, 0.8, "directo")]); cerca(g.m.s, 75, 1e-9, "partida"); cerca(g.hunde, 60, 1e-9, "hundimiento"); cerca(g.activa, (75 * 0.35) / 0.8, 1e-9, "potencia activa"); igual(g.S, 60); igual(g.manda, "hunde"); cerca(g.dip, 20, 1e-9, "con 60 kVA el hundimiento es 20 %"); assert(E.generador([c(10, 0.8, "variador")]).S <= 20); assert(E.generador([c(10, 0.8, "directo")], { caida: 30 }).hunde < 36); cerca(E.generador([c(8, 1)], { altitud: 2500 }).factor, 0.85, 1e-9, "altura"); }
// Banco: 1 kW, 60 min, 48 V. I = 1000/(0,9 · 0,85 · 48) = 27,2 A; C = 27,2/(0,58 · 0,8) = 58,7 Ah
{ const b = E.bateria(1, 60, 48); cerca(b.I, 1000 / (0.9 * 0.85 * 48), 1e-9, "corriente"); cerca(b.C, b.I / 0.464, 1e-9, "capacidad"); igual(b.Ah, 65); igual(b.n, 4); assert(E.entrega(1.5) > 0.58 && E.entrega(1.5) < 0.72); igual(E.entrega(20), 1); }
// Luz: emisor de Lambert de 314,16 lm da 100 cd; a 2 m, 25 lux por 0,8 de mantención
{ const f = E.intensidad(100 * Math.PI, 120); cerca(f.m, 1, 1e-6, "Lambert"); cerca(E.lux(f, 2, 0), 20, 1e-6, "bajo la luminaria"); cerca(E.lux(f, 2, 2), 20 / 4, 1e-6, "a 45°"); cerca(E.alcance(100 * Math.PI, 120, 2, 5), 2, 1e-6, "alcance de 5 lux"); }
{ const z = { tipo: "evacuacion", a: 20, b: 2, h: 2.5, lm: 200, ang: 120 }, r = E.zona(z); assert(r.ok && r.n >= 2 && r.min >= 1 && r.lado >= 0.5 && r.razon <= 40, JSON.stringify(r)); assert(!E.zona({ ...z, n: r.n - 1 }).ok, "una menos no alcanza"); assert(!E.zona({ ...z, n: 1, a: 2 }).ok, "una sola no se admite"); igual(E.zona({ ...z, a: 0 }), null); assert(E.zona({ ...z, lm: 5000, h: 2.2 }).deslumbra); }
{ const r = E.zona({ tipo: "antipanico", a: 12, b: 8, h: 3, lm: 200, ang: 120 }); assert(r.ok && r.min >= 0.5); const s = E.zona({ tipo: "riesgo", a: 5, b: 4, h: 3, lm: 800, ang: 120, normal: 300 }); igual(s.pide, 30); assert(s.ok && s.razon <= 10); }
// Obligación, autonomías y grupos
const ev = (x, d) => E.evaluar({ ...E.NUEVO, ...x }, d), hay = (r, t) => r.avisos.some((a) => t.test(a[0]));
assert(!ev({}).obligado && !ev({}).avisos.length && !ev({}).hay); assert(ev({ pisos: 5 }).obligado && ev({ pisos: 5 }).inerte && !ev({ pisos: 4 }).inerte); assert(ev({ estacionamiento: 6 }).obligado && !ev({ estacionamiento: 5 }).obligado); igual(ev({ destino: "hotel" }).minLuz, 60); igual(ev({ destino: "educacional" }).minLuz, 120); igual(ev({ pisos: 5 }).minBat, 60); igual(ev({ pisos: 6 }).minBat, 120);
const l = [c(5, 0.85, "directo", 0), c(2, 0.9, "no", 1), c(1, 0.9, "no", 2)], r = ev({ cargas: l }); assert(r.gen.S && r.tta.auto && r.ups && r.ups.kva === 2, JSON.stringify(r.ups)); cerca(r.estanque.pide, r.gen.S * 0.8 * 0.27 * 2, 1e-9, "estanque de 120 min"); assert(!ev({ cargas: [l[0]] }).tta.auto && !ev({ cargas: [l[0]] }).ups); assert(hay(ev({ cargas: l, fuente: "empalme" }), /segundo empalme/) && !hay(ev({ cargas: [l[0]], fuente: "empalme" }), /segundo empalme/));
assert(hay(ev({ cargas: l, minutos: 60 }), /120 minutos/)); assert(hay(ev({ cargas: l, estanque: 3 }), /litros dura/)); assert(hay(ev({ cargas: [c(1, 0.9)], fuente: "bateria", minBat: 30 }), /60 minutos/)); assert(hay(ev({ destino: "hotel" }), /cargas/) && hay(ev({ destino: "hotel" }), /vías de evacuación/));
// Red inerte: 5 kW son 22,7 A, 4 mm² o más, un enchufe por piso
{ const q = ev({ pisos: 10 }).inerte; cerca(q.i, 22.727, 0.001, "red inerte"); assert(q.r.s >= 4 && q.r.ok && q.n === 10 && q.r.pct <= 3, JSON.stringify(q.r)); cerca(q.largo, 10 + 9 * 2.8, 1e-9, "largo"); }
igual(ev({ letrero: 20 }).letrero.p, 0.1); console.log("Sistemas de emergencia: todo correcto.");
