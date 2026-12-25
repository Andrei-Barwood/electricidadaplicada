// Prueba el simulador de ejecución con la cabaña: la obra bien hecha y cada error posible. Uso: node test_calculo_ejecucion.js
const assert = require("assert"), P = require("./plantillas.js"), J = require("./calculo-ejecucion.js"), q = (n) => require(`./calculo-${n}.js`), K = { C: q("cargas"), A: q("alimentadores"), K: q("cortocircuito"), T: q("tierra"), I: q("iluminacion"), E: q("emergencia"), R: q("recintos"), S: q("ascensores"), W: q("piscinas") };
const t = P.LISTA.find((x) => x.id === "cabana"), ob = J.obra(P.armar(t, K), t), igual = assert.strictEqual;
// La obra sale de la plantilla: 3 circuitos, 7 protecciones y 27 conductores
igual(ob.circuitos.length, 3); igual(ob.prots.length, 7); igual(ob.sol.length, 27); assert(ob.sol.every((s) => ob.bornes.has(s.a) && ob.bornes.has(s.b))); igual(new Set(ob.sol.flatMap((s) => (s.papel === "UN" ? [s.a] : [s.a, s.b]))).size, 53);
// Los aparatos no se tocan entre sí y caben en el plano
ob.comps.forEach((a, i) => { assert(a.x - a.w / 2 >= 30 && a.x + a.w / 2 <= J.ANCHO - 30, a.id); ob.comps.slice(i + 1).forEach((b) => assert(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + 20 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 + 40, `${a.id} ${b.id}`)); });
const bien = () => J.correcto(ob), claves = (e) => J.revisar(ob, e).obs.map((o) => o.clave);
{ const e = bien(), a = J.avance(ob, e); assert.deepStrictEqual(claves(e), []); assert(a.completa); assert([...a.sim.cargas.values()].every((c) => c.on && c.tierra && c.difs.length === 2 && c.tms.length === 2)); igual(a.sim.corto, null); igual(a.sim.abre.length, 0); }
// La guía lleva de la obra vacía a la terminada sin una sola observación en el camino
{ const e = J.nuevo(); let n = 0; for (; n < 99; n++) { const s = J.siguiente(ob, e); if (s.tipo === "listo") break; assert.notStrictEqual(s.tipo, "corregir", JSON.stringify(s)); if (s.tipo === "proteccion") e.prot[s.x.id] = { ...s.bien }; if (s.tipo === "cable") e.cables.push({ a: s.s.a, b: s.s.b, ...s.m }); if (s.tipo === "revisar") e.revisada = true; if (s.tipo === "subir") e.cerrados[s.id] = true; } igual(n, 27 + 7 + 1 + 8); assert(J.avance(ob, e).completa); }

/* Un error a la vez sobre la obra bien hecha: [clave, cambio, otras claves que lo acompañan] */
const cable = (e, a, b) => { const w = e.cables.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)); assert(w, `${a} ${b}`); return w; }, saca = (e, a, b) => { e.cables.splice(e.cables.indexOf(cable(e, a, b)), 1); }, pone = (e, a, b, k = "azul", c = "THHN", s = 3.31) => e.cables.push({ a, b, c, s, k }), tramo = (e, a, cambio) => ob.sol.forEach((s, i) => { if (s.tramo === a) cambio(e.cables[i], s); });
const CASOS = [
  ["cable", (e) => saca(e, "emp.L", "tmg.iL")], ["cable", (e) => saca(e, "ele.ts", "emp.ts")], ["cable", (e) => saca(e, "ele.tp", "pe.t1")], ["cable", (e) => saca(e, "pe.t2", "tmg.oN")],
  ["sin-tierra", (e) => saca(e, "pe.t4", "a2.pe")], ["proteccion", (e) => { delete e.prot["tm-a1"]; }], ["proteccion", (e) => { delete e.prot.id1.sens; }],
  ["polaridad", (e) => { Object.assign(cable(e, "tm-a2.oL", "a2.L"), { b: "a2.N" }); Object.assign(cable(e, "b1.N3", "a2.N"), { b: "a2.L" }); }],
  ["carcasa", (e) => { saca(e, "pe.t4", "a2.pe"); pone(e, "tm-a2.oL", "a2.pe"); }, ["corto-tierra", "sin-tierra"]],
  ["sin-diferencial", (e) => { saca(e, "id2.oL", "tm-a3.iL"); saca(e, "id2.oN", "a3.N"); pone(e, "bg.L4", "tm-a3.iL"); pone(e, "bg.N4", "a3.N", "blanco"); }, ["mezcla", "cable"]],
  ["sin-termomagnetico", (e) => { saca(e, "tm-a1.oL", "a1.L"); pone(e, "b1.L4", "a1.L"); }, ["salta", "cable"]], ["salta", (e) => pone(e, "b1.L4", "a1.L"), ["sin-termomagnetico"]],
  ["corto", (e) => pone(e, "tm-a2.oL", "a2.N")], ["corto", (e) => pone(e, "bg.L4", "bg.N4")], ["corto-tierra", (e) => pone(e, "tm-a3.oL", "pe.t6")],
  ["union-abajo", (e) => { saca(e, "pe.t2", "tmg.oN"); pone(e, "pe.t2", "bg.N4", "blanco"); }, ["cable"]], ["union-abajo", (e) => pone(e, "a3.pe", "a3.N", "blanco")],
  ["mezcla", (e) => { saca(e, "id2.oN", "a3.N"); pone(e, "b1.N4", "a3.N", "blanco"); }, ["cable"]], ["salta", (e) => pone(e, "emp.N", "tmg.oN", "blanco")], ["corto", (e) => pone(e, "a1.L", "a1.N")],
  ["sobra", (e) => pone(e, "b1.N4", "a1.N", "blanco")], ["sobra", (e) => pone(e, "pe.t6", "emp.N", "verde", "RVK", 6)], ["recorrido", (e) => { saca(e, "pe.t2", "tmg.oN"); pone(e, "tmg.oN", "a1.pe", "blanco", "THHN", 5.26); }], ["puente", (e) => { saca(e, "b1.L3", "tm-a2.iL"); pone(e, "tm-a1.iL", "tm-a2.iL"); }], ["recorrido", (e) => { saca(e, "pe.t4", "a2.pe"); pone(e, "a1.pe", "a2.pe", "verde"); }],
  ["cable-lugar", (e) => tramo(e, "general", (w) => Object.assign(w, { c: "THHN", s: 5.26 })), ["tierra-menor"]], ["cable-lugar", (e) => Object.assign(cable(e, "ele.tp", "pe.t1"), { c: "THHN", s: 5.26 })],
  ["color", (e) => { cable(e, "b1.N2", "a1.N").k = "azul"; }], ["color", (e) => { cable(e, "pe.t3", "a1.pe").k = "blanco"; }], ["color", (e) => { cable(e, "tm-a1.oL", "a1.L").k = "verde"; }], ["color-fase", (e) => { cable(e, "tm-a1.oL", "a1.L").k = "rojo"; }],
  ["neutro-menor", (e) => { cable(e, "b1.N3", "a2.N").s = 2.08; }], ["neutro-menor", (e) => { cable(e, "emp.N", "tmg.iN").s = 2.5; }],
  ["tierra-menor", (e) => { cable(e, "pe.t4", "a2.pe").s = 2.08; }], ["tierra-menor", (e) => { cable(e, "ele.tp", "pe.t1").s = 2.5; }], ["tierra-menor", (e) => { cable(e, "ele.ts", "emp.ts").s = 2.5; }], ["tierra-menor", (e) => { cable(e, "pe.t2", "tmg.oN").s = 3.31; }],
  ["interno", (e) => { cable(e, "bg.L2", "id1.iL").s = 2.08; }], ["capacidad", (e) => { tramo(e, "a2", (w) => { w.s = 2.08; }); e.prot["tm-a2"].in = 25; }, ["seccion-minima", "enchufe", "selectividad", "nominal-id", "curva"]],
  ["seccion-minima", (e) => tramo(e, "a2", (w) => { w.s = 2.08; })], ["caida", (e) => tramo(e, "general", (w) => { w.s = 1.5; }), ["capacidad", "seccion-minima", "tierra-menor", "curva"]],
  ["in-menor", (e) => { e.prot["tm-a3"].in = 6; }, ["cocina"]], ["curva", (e) => { e.prot["tm-a3"] = { in: 25, curva: "D" }; }, ["selectividad", "enchufe", "nominal-id"]], ["selectividad", (e) => { e.prot["tm-a2"].in = 20; }, ["enchufe", "nominal-id"]],
  ["general-selectivo", (e) => { e.prot.idg.sens = "300"; }], ["general-selectivo", (e) => { e.prot.idg.sens = "30"; }], ["general-empalme", (e) => { e.prot.tmg.in = 40; }, ["interno", "capacidad", "nominal-id", "curva"]],
  ["cocina", (e) => { e.prot["tm-a3"].in = 10; }], ["enchufe", (e) => { e.prot["tm-a2"].in = 20; }, ["selectividad", "nominal-id"]], ["sensibilidad", (e) => { e.prot.id1.sens = "300"; }],
  ["nominal-id", (e) => { e.prot.tmg.in = 32; }, ["general-empalme", "interno", "curva"]], ["sin-revisar", (e) => { e.sinRevisar = true; }], ["con-tension", (e) => { e.graves = 1; }],
];
CASOS.forEach(([clave, cambia, otras = []], i) => { const e = bien(); cambia(e); const l = J.revisar(ob, e).obs, k = l.map((o) => o.clave); assert(k.includes(clave), `caso ${i}, ${clave}: ${k}`); assert(k.every((x) => x === clave || otras.includes(x)), `caso ${i}, ${clave} trae además ${k}`); l.forEach((o) => { assert(/^RIC N°\d\d, /.test(o.punto) && o.pasa && /[.]$/.test(o.t) && !/undefined|NaN/.test(o.t + o.pasa), JSON.stringify(o)); }); assert(!J.avance(ob, e).completa, `caso ${i}`); });
assert.deepStrictEqual(J.CLAVES.filter((k) => !CASOS.some(([c]) => c === k)), [], "errores sin prueba");

/* Qué se ve al dar tensión */
const con = (f) => { const e = bien(); f(e); return J.energizar(ob, e); };
{ const s = con((e) => pone(e, "tm-a2.oL", "a2.N")); assert.deepStrictEqual(s.abre, ["tm-a2"]); igual(s.corto.tierra, false); } // corto en un circuito: abre el suyo y no el general
{ const s = con((e) => pone(e, "bg.L4", "bg.N4")); assert.deepStrictEqual(s.abre, ["tmg"]); } { const s = con((e) => pone(e, "emp.L", "emp.N")); assert.deepStrictEqual(s.abre, ["emp"]); }
{ const s = con((e) => pone(e, "tm-a3.oL", "a3.pe")); assert.deepStrictEqual(s.abre, ["tm-a3"]); assert(s.corto.tierra); }
{ const e = bien(); saca(e, "id2.oN", "a3.N"); pone(e, "b1.N4", "a3.N", "blanco"); assert.deepStrictEqual(J.energizar(ob, e).abre.sort(), ["id1", "id2"]); e.cerrados["tm-a3"] = false; igual(J.energizar(ob, e).abre.length, 0); } // neutro mezclado: dispara solo con carga
{ const s = con((e) => { saca(e, "pe.t4", "a2.pe"); }); assert(s.cargas.get("a2").on && !s.cargas.get("a2").tierra); }
{ const s = con((e) => { saca(e, "pe.t4", "a2.pe"); pone(e, "tm-a2.oL", "a2.pe"); }); assert(s.cargas.get("a2").carcasa && !s.abre.length); } // carcasa viva y nada abre
{ const s = con((e) => { e.cerrados.id1 = false; }); assert(!s.cargas.get("a1").on && !s.cargas.get("a2").on && s.cargas.get("a3").on); } { const s = con((e) => { e.cerrados.emp = false; }); igual(s.vivos.size, 0); assert([...s.cargas.values()].every((c) => !c.on)); }
// Un cable de más entre dos bornes cualesquiera: siempre se avisa, y se marca como mal conectado si y solo si algo dispara o queda sin protección
{ const b = [...ob.bornes.keys()]; b.forEach((x, i) => b.slice(i + 1).forEach((y) => { const e = bien(), l = [x, y].map((k) => ob.bornes.get(k).papel); e.cables.push({ a: x, b: y, c: "RVK", s: 6, k: l.includes("PE") ? "verde" : l.includes("N") ? "blanco" : "azul" }); const o = J.revisar(ob, e).obs, s = J.energizar(ob, e), dispara = Boolean(s.corto || s.abre.length); assert(o.length, `${x} ${y} sin aviso`); igual(dispara, o.some((k) => /^(corto|corto-tierra|mezcla|union-abajo)$/.test(k.clave)), `${x} ${y}: ${o.map((k) => k.clave)}`); assert(!o.some((k) => k.clave === "ajeno")); })); }
// Se acepta lo que cumple aunque no sea igual a la plantilla
[(e) => tramo(e, "a2", (w) => { w.c = "H07V"; w.s = 2.5; }), (e) => tramo(e, "general", (w) => { w.c = "RZ1K"; w.s = 6; }) || Object.assign(cable(e, "ele.tp", "pe.t1"), { s: 6 }), (e) => e.cables.forEach((w) => { if (w.k === "azul") w.k = "rojo"; }), (e) => { e.prot["tm-a1"].in = 10; }, (e) => { saca(e, "pe.t2", "tmg.oN"); pone(e, "pe.t2", "tmg.iN", "blanco", "THHN", 5.26); }, (e) => { saca(e, "bg.L2", "id1.iL"); pone(e, "bg.L4", "id1.iL"); }].forEach((f, i) => { const e = bien(); f(e); assert.deepStrictEqual(claves(e), [], `alternativa ${i}`); });
console.log(`Ejecución: todo correcto (${CASOS.length} errores provocados, ${J.CLAVES.length} tipos).`);
