// Conexiones equivocadas en los 27 simuladores de la guía: cada una se detecta y se explica, y ningún montaje correcto se rechaza.
// Sobre la solución de cada caso mueve, agrega y cruza cables, y compara con un juez aparte. Uso: node test_errores_guia.js [parte/partes]
const assert = require("assert"), G = require("./casos-guia.js"), E = require("./equipos-guia.js"), [parte, partes] = (process.argv[2] || "1/1").split("/").map(Number);
const caso = (id) => G.CASOS.find((c) => c.id === id), dice = (r) => [...r.faltas.values()].join(" | ");

/* ---------- Errores típicos: caso, cables que se cambian ("viejo": "nuevo"), se agregan o se quitan, y qué debe decir ---------- */

const TIPICOS = [
  // El neutro cambiado por otra fase, y sus parientes
  ["estudio", { "rac.N red.N2": "rac.N con.2" }, /Rack de amplificadores, 1200 W: recibe la fase en sus dos bornes\. Falta el neutro\./], ["estudio", { "con.A2 red.N": "con.A2 dis.2" }, /Contactor de 9 A: la bobina recibe la fase en sus dos bornes/], ["cerveceria", { "cal.N red.N": "cal.N red.L" }, /recibe la fase en sus dos bornes/], ["estudio", { "con.2 rac.L": "con.2 rac.N", "rac.N red.N2": "rac.L red.N2" }, /Rack de amplificadores, 1200 W: fase y neutro cambiados\. La fase va en L y el neutro en N\./], ["foodtruck", { "inv.L dif.L1": "inv.N dif.L1", "inv.N dif.N1": "inv.L dif.N1" }, /Refrigerador, 180 W y otros 2 aparatos: fase y neutro cambiados/],
  ["escenario", { "red.N dif.N1": "red.PE dif.N1" }, /la corriente vuelve por la tierra de protección/], ["escenario", { "red.PE tra.c1": "red.N tra.c1" }, /su carcasa quedó en el neutro/], ["faros", { "fI.- mas.3": "fI.- fus.2" }, /Faro izquierdo, 36 W: recibe el positivo en sus dos bornes/],
  // Contactos que no cortan
  ["estudio", ["con.1 con.2"], /Un cable puentea «Contactor de 9 A»/], ["compresor", { "red.L plc.C1": "red.N plc.C1", "con.A2 red.N": "con.A2 red.L" }, /Contactor de 18 A: sigue con fase aunque la salida Q1 de «PLC» abra/], ["recital", ["red.L rel.14"], /Un cable puentea «Relé de corte, 480 Ω»/], ["recital", { "plc.Q1 rel.A1": "f.+2 rel.A1" }, /Relé de corte, 480 Ω: sigue con energía aunque la salida Q1 de «Limitador» abra/], ["compresor", { "plc.Q1 con.A1": "plc.Q1 con.1", "red.L2 con.1": "red.L2 con.A1" }, /Contactor de 18 A: sigue con fase aunque la salida Q1/], ["piscicultura", { "bp.3 tt.+": "val.+ tt.+" }, /quedó después de la salida Q1 de «PLC» y se apaga con él/], ["piscicultura", ["plc.C2 plc.Q2"], /Un cable puentea la salida Q2 de «PLC»/], ["carrera", { "fus.2 mp.B+": "sos.2 mp.B+" }, /«Interruptor de emergencia»/],
  // Protecciones que no protegen
  ["faros", { "fus.2 sw.1": "bat.+ sw.1" }, /Relé automotriz, 160 Ω: se salta «Fusible de 15 A»/], ["faros", ["fus.1 fus.2"], /Un cable puentea «Fusible de 15 A»/], ["faros", { "bat.+ fus.1": "bat.+ rel.30", "fus.2 rel.30": "bat.- fus.1", "fus.2 sw.1": "bat.+ sw.1", "bat.- mas.1": "fus.2 mas.1" }, /se salta «Fusible de 15 A»/], ["escenario", { "dif.N2 tra.b1": "red.N tra.b1" }, /se salta «Diferencial de 30 mA»/], ["velero", { "plo.+ bp.4": "plo.+ bat.+" }, /Radar y plóter, 60 W: se salta «Fusible de 40 A»/], ["abs", { "ecu.5V sen.+": "fus.1 sen.+" }, /se salta «Fusible de 5 A»/], ["electrolinera", { "p5.+ cj.p3": "p5.+ p1.+" }, /sus cadenas comparten el fusible 1/], ["electrolinera", { "p3.+ cj.p2": "p3.+ cj.+" }, /Panel 3: su cadena llega al controlador sin un fusible propio/],
  // Circuitos separados que se tocan
  ["lavado", ["sen.s dis.2"], /El cable entre Sensor inductivo de presencia \(negro\) y Disyuntor C16 \(2\) une el circuito de 24 V con el de 220 V: lo que se toca con la mano queda con tensión de red/], ["foodtruck", ["bat.- inv.N"], /une el circuito de 24 V con el de 220 V/], ["mina", ["f.+ tx.+"], /une el lado de campo con el lado seguro sin pasar por la barrera/], ["mina", { "f.+ bar.S+": "f.+ bar.H+", "bar.H+ tra.a1": "bar.S+ tra.a1" }, /une el lado de campo con el lado seguro/], ["mina", { "tx.- tra.b2": "tx.- bar.H-" }, /Transmisor de metano, 0 a 5 %: se conecta sin pasar por «Cable de 1200 m»/], ["escenario", { "tra.a2 pa.L": "tra.a1 pa.L" }, /Amplificadores, 10 A: se conecta sin pasar por «Extensión de 60 m»/],
  // Señales, medición y continua
  ["caraudio", { "rad.REM amp.REM": "fus.2 amp.REM" }, /Amplificador de 800 W: el encendido remoto quedó unido al positivo/], ["caraudio", ["mas.3 sub.-"], /el negativo del parlante quedó unido a la masa\. Vuelve a su propia salida/], ["arco", ["par.+ par.-"], /Se unieron el cable/], ["arco", ["o1.L1 o1.L2"], /sus dos cables de la bobina quedaron unidos entre sí/], ["repetidor", ["rou.LAN bp.3"], /Router, 6 W: el cable de red quedó unido al positivo/], ["velero", { "mon.S1 sh.s1": "mon.S1 sh.B" }, /Los cables de medición van a los tornillos chicos S1 y S2/], ["volcan", { "pan.- mp.P-": "pan.- bp.3" }, /Panel de 100 W: su negativo quedó en el positivo de la batería/], ["latas", { "f.- sen.-": "val.+ sen.-" }, /Sensor inductivo M18, 8 mm: recibe el positivo en sus dos bornes/], ["oxigeno", { "ind.2 f.-": "ind.2 sir.+" }, /Indicador con alarma, 50 Ω: el positivo llegó a su borne negativo/], ["abs", { "pul.2 ecu.5V": "pul.2 fus.2" }, /la entrada IN recibe .* V y admite 5 V/], ["abs", { "ecu.5V sen.+": "fus.2 sen.+" }, /recibió 1\d V y soporta 6 V/], ["abs", ["fus.2 ecu.5V"], /a la salida de 5 V le llega tensión de afuera/],
];
const mismo = (w, t) => { const [x, y] = t.split(" "); return (w[0] === x && w[1] === y) || (w[0] === y && w[1] === x); }, par = (t) => t.split(" ");
if (parte === 1) TIPICOS.forEach(([id, cambio, texto]) => {
  const c = caso(id); let w = E.cablesDe(c); if (Array.isArray(cambio)) w.push(...cambio.map(par)); else Object.entries(cambio).forEach(([v, x]) => { const i = w.findIndex((q) => mismo(q, v)); assert(i >= 0, `${id}: no existe ${v}`); w.splice(i, 1, ...(x ? [par(x)] : [])); });
  const r = E.probar(c, w, E.mandosDe(c, true)), q = `${c.n}. ${c.t}, ${JSON.stringify(cambio)}`; if (process.env.VER) console.log(`${id}: ${dice(r)}`); assert(!r.completo, `${q}: sale completo`); assert(texto.test(dice(r)), `${q} dice «${dice(r)}»`);
});

/* ---------- Juez aparte: las mismas redes que la solución, contando lo que cada aparato ya trae unido por dentro ---------- */

const DENTRO = { mppt: [["P-", "B-"]], ecu: [["-", "GND"]], combinador: [["n1", "-"], ["n2", "-"], ["n3", "-"]] };
// Dan lo mismo: los dos extremos de un fusible, un contacto, una resistencia o una bobina
const SIMETRICOS = { fusible: [["1", "2"]], disyuntor: [["1", "2"]], interruptor: [["1", "2"]], flotador: [["1", "2"]], contactor: [["A1", "A2"], ["1", "2"]], resistencia: [["1", "2"]], bobina: [["1", "2"]], rele: [["11", "14"], ["30", "87"], ["86", "85"]], indicador: [["C", "NA"]], mezclador: [["A", "B"]], plc: [["C1", "Q1"], ["C2", "Q2"]] };
function grupos(c, cables, eq) {
  const todos = eq.flatMap((q) => q.bornes.map((b) => b.id)), p = new Map(todos.map((k) => [k, k])), r = (k) => { while (p.get(k) !== k) k = p.get(k); return k; }, une = (a, b) => p.set(r(a), r(b)); cables.forEach(([a, b]) => une(a, b));
  eq.forEach((q) => { const l = q.bornes.map((b) => b.clave); (DENTRO[q.tipo] || []).forEach(([a, b]) => une(`${q.id}.${a}`, `${q.id}.${b}`)); if (q.tipo === "barra") l.slice(1).forEach((k) => une(`${q.id}.${l[0]}`, `${q.id}.${k}`)); if (["fuente", "red"].includes(q.tipo)) l.filter((k) => /\d$/.test(k)).forEach((k) => une(`${q.id}.${k}`, `${q.id}.${k.replace(/\d+$/, "")}`)); });
  const g = new Map(); todos.forEach((k) => { const x = r(k); if (!g.has(x)) g.set(x, []); g.get(x).push(k); }); return g;
}
// Puntos intermedios de cadenas iguales en paralelo, y contactos que el caso no usa: unirlos no cambia nada
const VALIDOS = { caraudio: ["rad.+"] }; // la radio puede tomar su positivo al final del cable de 5 m
const libre = (c, sol, k) => { if ((VALIDOS[c.id] || []).includes(k)) return true; const [id] = k.split("."), t = c.eq.find((q) => q[0] === id)[1]; return ["bateria", "panel"].includes(t) || !sol.flat().includes(k); };
function iguales(c, sol, cables, eq) { const base = grupos(c, sol, eq), de = new Map(); base.forEach((l, k) => l.forEach((b) => de.set(b, k))); return [...grupos(c, cables, eq).values()].every((l) => new Set(l.filter((b) => !libre(c, sol, b)).map((b) => de.get(b))).size <= 1); }

let semilla = 11, n = 0, acusados = 0, buenos = 0; const azar = (k) => { semilla = (semilla * 16807) % 2147483647; return semilla % k; }, mezcla = (l) => l.map((x) => [azar(99999), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
G.CASOS.forEach((c, k) => {
  if (k % partes !== parte - 1) return; const sol = E.cablesDe(c), m = E.mandosDe(c, true), eq = E.armar(c), ids = eq.flatMap((q) => q.bornes.map((b) => b.id)), q = `${c.n}. ${c.t}`, l = [];
  sol.forEach((w, i) => ids.forEach((b) => { if (w.includes(b)) return; [0, 1].forEach((lado) => l.push([[...sol.slice(0, i), [w[lado], b], ...sol.slice(i + 1)], `mover ${w.join("–")} a ${w[lado]}–${b}`])); })); ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => l.push([[...sol, [a, b]], `agregar ${a}–${b}`])));
  let simula = 45; mezcla(l).forEach(([w, que]) => { n++; if (E.revisarCableado(c, w).length) { acusados++; return; } if (iguales(c, sol, w, eq) || simula-- <= 0) return; assert(!E.probar(c, w, m, true).completo, `${q}: ${que} sale completo`); });

  // Montar bien, en cualquier orden, no acusa error
  for (let v = 0; v < 20; v++) { const o = mezcla(sol); o.forEach((_, i) => { buenos++; const r = E.revisarCableado(c, o.slice(0, i)); assert(!r.length, `${q}: a medio montar dice «${r[0] && r[0].t}»`); }); }
  // Otros puentes y aparatos simétricos dados vuelta valen igual
  for (let v = 0; v < 12; v++) {
    const de = new Map(); c.eq.forEach(([id, t, , , o = {}]) => (SIMETRICOS[t] || []).concat(t === "carga" && o.libre ? [["+", "-"]] : []).forEach(([a, b]) => { if (!azar(2) || (o.diodo || c.id === "estudio") && /^(A1|86)$/.test(a) && t === "rele") return; de.set(`${id}.${a}`, `${id}.${b}`); de.set(`${id}.${b}`, `${id}.${a}`); }));
    const redes = []; sol.forEach((w) => { const u = new Set(w.map((x) => de.get(x) || x)); redes.filter((g) => [...g].some((x) => u.has(x))).forEach((g) => { g.forEach((x) => u.add(x)); redes.splice(redes.indexOf(g), 1); }); redes.push(u); });
    const w = redes.flatMap((g) => { const t = mezcla([...g]); return t.slice(1).map((x, i) => [x, t[azar(i + 1)]]); }); buenos++; const r = E.revisarCableado(c, w); assert(!r.length, `${q}: acusa un montaje equivalente: ${r[0] && r[0].t}`); if (v < 2) { const p = E.probar(c, w, m, true); assert(p.completo, `${q}: rechaza un montaje equivalente: ${dice(p)} ${p.pruebas.filter((x) => !x.ok).map((x) => x.t)[0]}`); }
  }
});
console.log(`Errores en la guía: ${parte === 1 ? `${TIPICOS.length} conexiones típicas explicadas, ` : ""}${n.toLocaleString("es-CL")} cambios revisados (${acusados.toLocaleString("es-CL")} acusados sin simular) y ${buenos.toLocaleString("es-CL")} montajes correctos aceptados.`);
