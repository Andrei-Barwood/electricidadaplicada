// Conexiones equivocadas en los simuladores solar y eólico: cada una se detecta y se explica, y ningún montaje correcto se rechaza.
// Sobre la solución de los 48 casos quita, mueve y agrega cables. Uso: node test_errores_solares.js [parte/partes]
const assert = require("assert"), [parte, partes] = (process.argv[2] || "1/1").split("/").map(Number);
const SOL = require("./casos-solares.js"), EOL = require("./casos-eolicos.js"), todos = [SOL, EOL].flatMap((K) => K.CASOS.map((caso) => ({ K, caso })));
const arma = (K, caso) => { const a = K.armar(caso); return { a, sol: K.cablesDe(caso, a) }; }, dice = (r) => [...r.faltas.map((f) => f.t), ...r.revision.filter((x) => !x.ok).map((x) => `${x.t}: ${x.d}`)].join(" | ");

/* ---------- Errores típicos: caso, cables que se cambian ("viejo" por "nuevo"), se agregan o se quitan, y qué debe decir ---------- */

const TIPICOS = [
  // El neutro cambiado por otra fase, y sus parientes
  [SOL, 8, { "tab.N2 luz.N": "tab.L3 luz.N" }, /Luces: con energía: La fase llegó a sus dos bornes/], [SOL, 8, { "tab.L2 luz.L": "tab.N3 luz.L" }, /El neutro llegó a sus dos bornes/], [SOL, 8, { "tab.L2 luz.L": "tab.N3 luz.L", "tab.N2 luz.N": "tab.L2 luz.N" }, /Luces: con energía: Fase y neutro cambiados/], [SOL, 1, { "inv.L red.L": "inv.L red.N", "inv.N red.N": "inv.N red.L" }, /conectado a la red: Fase y neutro cambiados/], [SOL, 8, { "tab.N2 luz.N": null }, /Luces: con energía: Falta el neutro/], [SOL, 8, { "tab.N2 luz.N": "luz.N tie.t9" }, /Falta el neutro/],
  // Carcasas con tensión, aunque el caso no traiga barra de tierra
  [SOL, 1, ["red.L m1.pe"], /Una fase quedó en la carcasa de Módulo 1: quien la toque/], [SOL, 2, ["m1.neg m1.pe"], /Un polo de continua quedó en la carcasa de Módulo 1/], [EOL, 2, ["aero.U rect.pe"], /carcasa de Rectificador eólico/], [SOL, 4, { "m2.pe tie.t2": "m2.pe m1.pe" }, /propio conductor de tierra: Módulo 2 cuelga de otro/],
  // Protecciones que no cortan lo suyo
  [SOL, 3, { "inv.N dif.iN": "inv.N red.N" }, /Diferencial 2P: corta todos sus polos: No corta Inversor 2 kW/], [SOL, 3, ["inv.L red.L"], /No corta Inversor/], [SOL, 2, ["m4.pos inv.p1"], /Seccionador CC: corta todos sus polos: No corta Inversor/], [SOL, 11, { "u1.L u2.L": "u1.L red.L", "u1.N u2.N": "u1.N red.N" }, /No corta Micro 1/], [EOL, 3, { "aero.U fre.iU": "aero.U rect.U" }, /Freno de la turbina: detiene la turbina: (No corta|Pendiente)/], [EOL, 13, { "bat.pos fl.ip": "bat.pos luz.p" }, /Fusible de la luz/], [EOL, 13, { "bat.pos fl.ip": "aero.pos fl.ip" }, /Fusible de banco: corta todos sus polos: También afecta a Luz de 12 V/],
  [SOL, 7, { "rep.p2 inv.p1": "m3.pos inv.p1" }, /Cada polo corta un circuito distinto/], [SOL, 5, { "sec.op dps.p": "m4.pos dps.p" }, /DPS CC tipo 2: entre polos y a tierra: Un polo quedó antes y otro después de Seccionador CC/], [EOL, 6, { "fre.oU dps3.U": "aero.U dps3.U" }, /Un polo quedó antes y otro después de Freno de la turbina/],
  // Circuitos de continua que van separados
  [SOL, 6, ["m3.pos inv.p2"], /la entrada 1 de Inversor 3 kW y la entrada 2|distinta tensión/], [SOL, 20, ["m1.pos fb.ip", "m1.neg fb.in"], /nadie regula la carga|distinta tensión|pide/], [SOL, 18, ["hib.p1 hib.m1"], /Se unieron el positivo y el negativo en la entrada de módulos de Híbrido/], [SOL, 18, ["m1.pe hib.p1"], /La tierra llegó a un borne de continua de Híbrido/], [EOL, 2, ["rect.dp rect.pos"], /La salida de descarga de Rectificador eólico quedó unida a la continua/], [EOL, 10, ["r1.dp r2.dp"], /Se unieron las salidas de descarga/],
  // Dos fuentes, medidor y datos
  [SOL, 23, ["con.sN con.rN"], /El neutro del inversor quedó unido con el de la red/], [SOL, 23, ["con.sL con.rL"], /dos fuentes sin sincronizar/], [EOL, 18, ["con.oL con.rL"], /Conmutador: la casa funciona con el viento \(2\): La salida del inversor quedó unida a la red/], [SOL, 13, { "tab.L4 med.oL": "tab.L4 med.iL", "tab.N4 med.oN": "tab.N4 med.iN", "med.iL red.L": "med.oL red.L", "med.iN red.N": "med.oN red.N" }, /Medidor de inyección: corta todos sus polos: Está al revés/], [SOL, 13, ["red.L med.com"], /Un conductor de alterna llegó al puerto de comunicación de (Medidor|Inversor)/], [SOL, 13, ["m1.pe inv.com"], /Un conductor de tierra llegó al puerto de comunicación/], [EOL, 11, ["rect.pos med.com"], /Un conductor de continua llegó al puerto de comunicación/],
];
const mismo = (w, t) => { const [x, y] = t.split(" "); return (w[0].id === x && w[1].id === y) || (w[0].id === y && w[1].id === x); };
if (parte === 1) TIPICOS.forEach(([K, n, cambio, texto]) => {
  const caso = K.CASOS[n - 1], { a, sol } = arma(K, caso), par = (t) => t.split(" ").map(a.nodo); let w = [...sol]; if (Array.isArray(cambio)) w.push(...cambio.map(par)); else Object.entries(cambio).forEach(([v, x]) => { const i = w.findIndex((q) => mismo(q, v)); assert(i >= 0, `caso ${n}: no existe ${v}`); w.splice(i, 1, ...(x ? [par(x)] : [])); });
  const r = K.analizar(caso, a.comps, w), q = `${K.TEMA.titulo}, caso ${n}: ${JSON.stringify(cambio)}`; assert(!r.completo, `${q} sale completo`); assert(texto.test(dice(r)), `${q} dice «${dice(r)}»`);
});

/* ---------- Juez aparte: las redes de la solución, sin mirar tensiones. Solo se admite unir carcasas entre sí ---------- */

function redes(a, cables) { const p = new Map(a.comps.flatMap((c) => c.nodos).map((n) => [n, n])), r = (n) => { while (p.get(n) !== n) n = p.get(n); return n; }, une = (x, y) => p.set(r(x), r(y)); cables.forEach(([x, y]) => une(x, y)); a.comps.forEach((c) => { if (c.tipo === "tierra") c.nodos.slice(1).forEach((n) => une(c.nodos[0], n)); if (c.une && !c.corta) c.une.forEach(([x, y]) => une(c.n[x], c.n[y])); }); const g = new Map(); p.forEach((_, n) => { const k = r(n); if (!g.has(k)) g.set(k, []); g.get(k).push(n); }); return g; }
const iguales = (a, base, cables) => { const de = new Map(), tam = new Map(); base.forEach((l, k) => { l.forEach((n) => de.set(n, k)); tam.set(k, l.length); }); return [...redes(a, cables).values()].every((l) => { const ks = new Set(l.map((n) => de.get(n))), cabe = [...ks].reduce((s, k) => s + tam.get(k), 0) === l.length; return cabe && (ks.size === 1 || l.every((n) => n.papel === "PE")); }); };

let semilla = 7, n = 0, buenos = 0; const azar = (k) => { semilla = (semilla * 16807) % 2147483647; return semilla % k; }, mezcla = (l) => l.map((x) => [azar(9999), x]).sort((x, y) => x[0] - y[0]).map(([, x]) => x);
todos.forEach(({ K, caso }, k) => {
  if (k % partes !== parte - 1) return; const { a, sol } = arma(K, caso), nodos = a.comps.flatMap((c) => c.nodos), base = redes(a, sol), q = `${K.TEMA.titulo}, caso ${caso.n}`;
  const prueba = (w, que) => { n++; if (K.analizar(caso, a.comps, w).completo) assert(iguales(a, base, w), `${q}: ${que()} sale completo`); }, paso = nodos.length > 60 ? 4 : nodos.length > 40 ? 2 : 1;
  sol.forEach((w, i) => { prueba(sol.filter((_, j) => j !== i), () => `quitar ${w[0].id}–${w[1].id}`); [0, 1].forEach((lado) => nodos.forEach((x, j) => { if ((i + j) % paso || w.includes(x)) return; prueba([...sol.slice(0, i), [w[lado], x], ...sol.slice(i + 1)], () => `mover ${w[0].id}–${w[1].id} a ${w[lado].id}–${x.id}`); })); });
  nodos.forEach((x, i) => nodos.slice(i + 1).forEach((y, j) => { if ((i + j) % paso) return; prueba([...sol, [x, y]], () => `agregar ${x.id}–${y.id}`); }));

  // Montar bien, en cualquier orden, no acusa falla ni termina antes de tiempo
  for (let v = 0; v < 4; v++) { const o = mezcla(sol); o.forEach((_, i) => { buenos++; const r = K.analizar(caso, a.comps, o.slice(0, i)); assert(!r.faltas.length && !r.completo && !r.revision.some((z) => z.mal), `${q}: a medio montar dice «${dice(r)}»`); }); }
  // Las mismas redes con otros puentes valen igual
  const grupos = []; sol.forEach((w) => { const u = new Set(w); grupos.filter((g) => [...g].some((x) => u.has(x))).forEach((g) => { g.forEach((x) => u.add(x)); grupos.splice(grupos.indexOf(g), 1); }); grupos.push(u); });
  for (let v = 0; v < 8; v++) { const w = grupos.flatMap((g) => { const l = mezcla([...g]); return l.slice(1).map((x, i) => (azar(2) ? [x, l[azar(i + 1)]] : [l[azar(i + 1)], x])); }), r = K.analizar(caso, a.comps, w); buenos++; assert(r.completo, `${q}: rechaza un montaje equivalente: ${dice(r)}`); }
  // Permutar dos equipos iguales también, salvo que su nombre diga a quién protegen
  const firma = (c) => { const { nombre: _, ...o } = c.o; return c.tipo + JSON.stringify(o); }; a.comps.forEach((c, i) => a.comps.slice(i + 1).forEach((d) => { if (firma(c) !== firma(d) || /^(TM|Fusible de) /.test(c.nombre)) return; const t = (z) => (z.comp === c ? d.n[z.clave] : z.comp === d ? c.n[z.clave] : z), r = K.analizar(caso, a.comps, sol.map((w) => w.map(t))); buenos++; assert(r.completo, `${q}: rechaza ${c.nombre} en lugar de ${d.nombre}: ${dice(r)}`); }));
});
console.log(`Errores en Solar y Eólico: ${parte === 1 ? `${TIPICOS.length} conexiones típicas explicadas, ` : ""}${n.toLocaleString("es-CL")} cambios revisados y ${buenos.toLocaleString("es-CL")} montajes correctos aceptados.`);
