// Prueba los 24 casos del simulador eólico. Uso: node test_casos_eolicos.js
const assert = require("assert"), K = require("./casos-eolicos.js"), cables = require("./test_casos_solares.js")(K);
const caso = (n) => { const c = K.CASOS[n - 1], a = K.armar(c); return { c, a, w: K.cablesDe(c, a), de: (id) => a.comps.find((q) => q.id === id) }; };
const falla = (n, extra, texto) => { const { c, a, w } = caso(n), r = K.analizar(c, a.comps, [...w, extra.split(" ").map(a.nodo)]); assert(r.faltas.some((f) => texto.test(f.t)), `caso ${n}: ${texto} → ${JSON.stringify(r.faltas)}`); assert(r.culpable, `caso ${n}: sin cable culpable`); };
falla(2, "aero.U aero.V", /dos fases/); falla(10, "a1.U a2.U", /frecuencias no coinciden/); falla(2, "aero.U inv.p1", /sin rectificar/); falla(2, "aero.W red.L", /sin rectificar/); falla(5, "aero.U tie.t1", /unida a tierra/); falla(2, "rect.dp rect.dn", /descarga/); falla(2, "inv.L inv.N", /Cortocircuito/);
// El orden de las fases no importa
{ const { c, a, w } = caso(2), t = (z) => ({ "rect.U": a.nodo("rect.V"), "rect.V": a.nodo("rect.U") }[z.id] || z); assert(K.analizar(c, a.comps, w.map(([p, q]) => [t(p), t(q)])).completo, "fases cruzadas"); }
// Con el freno puesto se detiene; con el circuito abierto y sin freno, queda suelta
{ const { c, a, w, de } = caso(4), est = () => K.analizar(c, a.comps, w).est.get(de("aero")); assert(est().marcha && !est().suelta); de("t3").abierto = true; assert(!est().marcha && est().suelta); de("fre").abierto = true; assert(est().frenada && !est().suelta); }
// Al abrir el seccionador la turbina sigue cargada por la resistencia
{ const { c, a, w, de } = caso(7); de("sec").abierto = true; const r = K.analizar(c, a.comps, w); assert(r.est.get(de("aero")).marcha && !r.est.get(de("inv")).marcha); }
// Respaldo sin red
{ const { c, a, w, de } = caso(21); de("red").abierto = true; assert(K.analizar(c, a.comps, w).est.get(de("luz")).marcha); }
// El termomagnético y el diferencial de cada caso coinciden con el cuadro de protecciones
K.CASOS.forEach((c) => { const t = K.cableado(c), q = c.filas.flat(), tm3 = q.find(([, x]) => x === "tm3"), tm = q.find(([id, x]) => id === "tm" && /tm[24]/.test(x)), fila = t.find((f) => /a tablero|a cargas/.test(f.tramo)); if (tm3) assert(t[0].prot.includes(`${tm3[2].a} A`), `${c.n}: ${t[0].prot}`); if (tm && !tm[2].nombre) assert(fila.prot.includes(`TM de ${tm[2].a} A`), `${c.n}: ${tm[2].a} y ${fila.prot}`); assert(t.every((f) => !/undefined|NaN/.test(Object.values(f).join())), `${c.n}`); });
console.log(`Casos eólicos: todo correcto (24 casos, ${cables} cables probados uno por uno).`);
