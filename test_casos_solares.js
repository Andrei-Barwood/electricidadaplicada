// Prueba los 24 casos del simulador solar. Uso: node test_casos_solares.js
const assert = require("assert");
const q2 = (e) => (e.n.p1 && e.n.m1 ? [e.n.p1, e.n.m1] : [e.n.bp, e.n.bn]);
// Sirve también para los casos eólicos
function probar(K) {
assert.strictEqual(K.CASOS.length, 24); let pruebas = 0; const malos = [];
K.CASOS.forEach((c) => {
  const a = K.armar(c), w = K.cablesDe(c, a), r = K.analizar(c, a.comps, w), n = `${c.n}. ${c.t}`;
  if (!r.completo) { malos.push(`${n}: la solución no completa → ${[...r.faltas.map((f) => f.t), ...r.revision.filter((x) => !x.ok).map((x) => `${x.t} (${x.d})`)].join(" | ")}`); return; }
  if (K.analizar(c, a.comps, []).completo) malos.push(`${n}: completo sin cables`);
  // Quitar cualquier cable lo deja incompleto
  w.forEach((x, i) => { pruebas++; if (K.analizar(c, a.comps, w.filter((_, k) => k !== i)).completo) malos.push(`${n}: sobra ${x[0].id} – ${x[1].id}`); });
  // Dar vuelta la polaridad de la primera entrada se detecta
  const e = a.comps.find((q) => (q.n.p1 && q.n.m1) || q.n.bp); if (e) { const [mas, menos] = q2(e), giro = w.map(([p, q]) => { const t = (z) => (z === mas ? menos : z === menos ? mas : z); return [t(p), t(q)]; }); const g = K.analizar(c, a.comps, giro); if (!g.faltas.some((f) => /invertida/.test(f.t))) malos.push(`${n}: no detecta polaridad invertida`); }
  // Abrir una protección detiene algo
  a.comps.filter((q) => q.corta).forEach((q) => { q.abierto = true; if (K.analizar(c, a.comps, w).completo) malos.push(`${n}: ${q.nombre} abierto y completo`); q.abierto = false; });
  // Sin red, un inversor conectado a red se detiene (anti-isla)
  const red = a.comps.find((q) => q.tipo.startsWith("red")), inv = a.comps.filter((q) => ["inversor", "inversor3", "micro"].includes(q.tipo)); if (red && inv.length) { red.abierto = true; const z = K.analizar(c, a.comps, w); if (inv.some((q) => z.est.get(q).marcha)) malos.push(`${n}: genera sin red`); red.abierto = false; }
  assert(K.cableado(c).length > 0 && K.cableado(c).every((x) => x.cable && x.prot), n);
  // Los equipos de una fila no se montan entre sí ni salen del tablero
  c.filas.forEach((f) => { const q = f.map(([id]) => a.comps.find((k) => k.id === id)); q.slice(1).forEach((k, i) => assert(k.x - k.w / 2 >= q[i].x + q[i].w / 2 + 20, `${n}: ${k.id} encima`)); assert(q[0].x - q[0].w / 2 >= 28 && q[q.length - 1].x + q[q.length - 1].w / 2 <= K.ANCHO - 28, `${n}: fila fuera del tablero`); });
});
console.log(malos.join("\n")); assert.strictEqual(malos.length, 0);
return pruebas;
}
module.exports = probar;
if (require.main === module) {
const K = require("./casos-solares.js"), pruebas = probar(K);
// Respaldo: sin red, las luces críticas siguen. Fallas típicas
let c = K.CASOS[15], a = K.armar(c), w = K.cablesDe(c, a); a.comps.find((q) => q.tipo === "red").abierto = true; assert(K.analizar(c, a.comps, w).est.get(a.comps.find((q) => q.tipo === "luz")).marcha);
const falla = (n, extra, texto) => { const k = K.CASOS[n - 1], b = K.armar(k), r = K.analizar(k, b.comps, [...K.cablesDe(k, b), extra.split(" ").map(b.nodo)]); assert(r.faltas.some((f) => texto.test(f.t)), `caso ${n}: ${texto} → ${JSON.stringify(r.faltas)}`); assert(r.culpable, `caso ${n}: sin cable culpable`); };
falla(1, "inv.L inv.N", /Cortocircuito en alterna/); falla(1, "m1.neg m4.pos", /cortocircuito|distinta tensión/); falla(8, "luz.L tie.t9", /fase quedó unida a tierra/); falla(8, "luz.N luz.pe", /neutro y la tierra/); falla(8, "sec.op tie.t1", /polo de continua/); falla(1, "inv.p1 inv.L", /continua y uno de alterna/); falla(23, "con.sL con.rL", /dos fuentes/);
console.log(`Casos solares: todo correcto (24 casos, ${pruebas} cables probados uno por uno).`);
}
