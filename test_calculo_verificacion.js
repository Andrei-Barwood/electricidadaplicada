// Prueba la verificación inicial con casos resueltos a mano. Uso: node test_calculo_verificacion.js
const assert = require("assert"), V = require("./calculo-verificacion.js"), igual = assert.strictEqual;
// La tabla 19.2.1 es 220 V sobre la corriente de disparo, redondeada
Object.entries(V.TABLA).forEach(([In, l]) => ["B", "C", "D"].forEach((c, k) => assert(Math.abs(l[k] - 220 / (V.VECES[c] * In)) <= 0.06, `${c}${In}`)));
igual(V.zMax("C", 16), 1.4); igual(V.zMax("B", 10), 4.4); igual(V.zMax("C", 80), 0.27); igual(V.zMax("M", 10), 1.69);
const c = { In: 16, curva: "C", dif: "30", doble: false };
assert(V.lazo(c, 1.4, "TN").ok && !V.lazo(c, 1.41, "TN").ok); assert(V.lazo({ ...c, doble: true }, 40, "TN").ok && !V.lazo({ ...c, doble: true }, 81, "TN").ok); assert(V.lazo(c, 79, "TT").ok && !V.lazo(c, 80, "TT").ok);
const si = Object.fromEntries(V.INSPECCION.map(([p]) => [p, { v: "si" }])); igual(V.INSPECCION.length, 21);
const d = { tri: false, esquema: "TN", circuitos: [{ id: "a", nombre: "Enchufes", tablero: "TG", ...c, peCalc: 0.15, zCalc: 0.6, caida: 1.2, poder: 6 }], difs: [{ id: "d1", nombre: "ID 1", In: 25, sens: 30 }, { id: "g", nombre: "General", In: 40, sens: 300, tipoS: true }], tierra: { max: 20, punto: "6.1" }, recintos: [{ id: "r", nombre: "Cocina", em: 150 }], fotos: ["tableros", "protecciones", "canalizaciones", "continuidad", "aislamiento", "diferencial", "tierra", "iluminacion"] };
const bueno = () => ({ ...structuredClone(V.NUEVO), inst: { nombre: "A", clase: "B", licencia: "1", fecha: "2026-01-02", equipo: "X" }, insp: structuredClone(si), circ: { a: { pe: 0.2, ais: 200, pol: "si" } }, dif: { d1: { i: 22, t: 28 }, g: { i: 210, t: 180 } }, gen: { ra: 12, func: "si", disp: "si" }, ilum: { r: 180 } });
let r = V.evaluar(bueno(), d); assert(r.conforme, JSON.stringify([r.fallas, r.faltan])); assert(r.circuitos[0].v.zs.calc, "lazo por cálculo"); igual(r.hechos, r.total);
const mal = (cambia, texto) => { const e = bueno(); cambia(e); const q = V.evaluar(e, d); assert(!q.conforme && q.fallas.some((f) => texto.test(f[0])), `${texto}: ${JSON.stringify(q.fallas)}`); };
mal((e) => { e.circ.a.ais = 0.4; }, /aislamiento de 0,4/); mal((e) => { e.dps = "si"; e.circ.a.ais = 0.8; }, /bajo 1 MΩ/); mal((e) => { e.circ.a.zs = 1.5; }, /lazo de 1,5 Ω/); mal((e) => { e.circ.a.caida = 3.4; }, /caída/); mal((e) => { e.circ.a.pol = "no"; }, /polaridad/); mal((e) => { e.dif.d1.i = 35; }, /sobre los 30/); mal((e) => { e.dif.d1.i = 14; }, /mitad/); mal((e) => { e.dif.d1.t = 320; }, /320 ms/); mal((e) => { e.dif.g.t = 90; }, /entre 130 y 500/); mal((e) => { e.gen.ra = 25; }, /25 Ω/); mal((e) => { e.insp["6.3.7"] = { v: "no", n: "Falta marcar" }; }, /Falta marcar/); mal((e) => { e.ilum.r = 90; }, /90 lux/); mal((e) => { e.circ.a.zs = 0.03; }, /poder de corte/);
// Ipcc = 1,06 · 220 / Zs
{ const e = bueno(); e.circ.a.zs = 0.5; assert(Math.abs(V.evaluar(e, { ...d, fotos: [...d.fotos, "lazo"] }).circuitos[0].v.zs.ipcc - 466.4) < 1e-9); }
// Lo que falta no es una falla, pero tampoco deja el informe conforme
{ const q = V.evaluar(structuredClone(V.NUEVO), d); assert(!q.conforme && !q.fallas.length && q.faltan.length > 5 && q.hechos === 4 /* tres fotos de obra y la caída por cálculo */, JSON.stringify([q.hechos, q.fallas])); }
{ const e = bueno(); delete e.insp["6.2.1"]; const q = V.evaluar(e, d); assert(!q.conforme && !q.fallas.length && /un punto/.test(q.faltan[0][0])); }
{ const e = bueno(); e.circ.a.pe = 0.9; const q = V.evaluar(e, d); assert(q.circuitos[0].v.pe.ojo && q.circuitos[0].v.zs.estado === "pend", "unión floja: no vale el cálculo"); }
{ const e = bueno(); e.esquema = "TT"; igual(V.evaluar(e, d).circuitos[0].v.zs.estado, "pend"); }
console.log("Verificación inicial: todo correcto.");
