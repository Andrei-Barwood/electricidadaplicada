// Conexiones equivocadas en el simulador de hogar: cada una se detecta y se explica, y ningún cableado equivalente se rechaza.
// Sobre la solución de las 72 plantillas mueve, agrega, quita, cruza y repinta cables, y compara el veredicto con un juez aparte,
// que recorre todas las posiciones de los mandos. Uso: node test_errores_hogar.js [parte/partes]
const assert = require("assert"), fs = require("fs"), [parte, partes] = (process.argv[2] || "1/1").split("/").map(Number);

const nada = () => {}, hoja = { textContent: "", style: {}, dataset: {}, classList: { toggle: nada }, options: [], value: "dormitorio-912", selectedOptions: [{ dataset: {} }], setAttribute: nada, appendChild: nada, closest: () => hoja, addEventListener: nada };
Object.assign(global, { dist: (a, b, c, d) => Math.hypot(c - a, d - b), random: () => 0.5, sin: Math.sin, TWO_PI: 2 * Math.PI, frameCount: 0, mouseX: 0, mouseY: 0, width: 1340, height: 680, pixelDensity: nada, textFont: nada, createCanvas: () => ({ parent: nada, elt: hoja }), getComputedStyle: () => ({ getPropertyValue: (k) => k }), window: { addEventListener: nada }, document: { querySelector: () => hoja, querySelectorAll: () => [], getElementById: () => hoja, documentElement: { getAttribute: () => "night" }, createElement: () => hoja, createTextNode: nada, addEventListener: nada } });
const error = console.error; console.error = nada;
(0, eval)(`${fs.readFileSync("sketch.js", "utf8")}\nwindow.__t = { setup, Wire, Switch, Push, Breaker, Gang, Commutator, Crossover, Bipolar, wires: () => wires, pone: (w) => { wires = w; }, comps: () => components, nodes: () => nodes, level: () => activeLevel, possibleReach };`);
const sim = window.__sim, t = window.__t, { Wire, Switch, Push, Breaker, Gang, Commutator, Crossover, Bipolar } = t; t.setup(); console.error = error;
const nodo = (id) => t.nodes().find((n) => n.id === id), analiza = () => sim.analizarCircuito();

/* ---------- Errores típicos: qué se tiende, qué se cierra y qué debe decir ---------- */

const F = "fase", N = "neutro", PE = "tierra", luz = (retorno, tipo) => [["phase", "sw-a", F], ["sw-b", "lamp-in", F], ["lamp-out", retorno, tipo]];
const CASOS = [
  // El caso que abrió esta prueba: la ampolleta con fase y neutro, y el neutro cambiado por otra fase
  ["el neutro con cable de fase", "dormitorio-912", luz("neutral", F), ["sw"], /Color/, /neutro va en blanco \(RIC N°04, 5\.32\)/], ["la otra punta también a la fase", "dormitorio-912", luz("phase", F), ["sw"], /Dos Fases/, /misma fase en sus dos bornes/], ["lo mismo, con el interruptor abierto", "dormitorio-912", luz("phase", F), [], /Dos Fases/, /220 V contra tierra/],
  ["la fase con cable blanco", "dormitorio-912", [["phase", "sw-a", N], ...luz("neutral", N).slice(1)], ["sw"], /Color/, /La fase entre la barra de fase y 9\/12 \(entrada\) va por un cable blanco/], ["la fase con cable verde", "dormitorio-912", [["phase", "sw-a", PE], ...luz("neutral", N).slice(1)], ["sw"], /Color/, /El verde es solo para la tierra de protección \(RIC N°04, 5\.33\)/], ["un color malo, aun sin terminar", "dormitorio-912", [["neutral", "lamp-out", F]], [], /Color/, /barra de neutro/],
  ["la tierra con cable de fase", "enchufe-10", [["phase", "sock-in", F], ["sock-out", "neutral", N], ["tda-bar-pe1", "sock-pe", F]], [], /Color/, /tierra de protección .* va por un cable de fase/], ["el tablero con el neutro en rojo", "dormitorio-912", [...luz("neutral", N)], ["sw"], /Color/, /Red N/, (w) => { w.find((x) => x.from.id === "tda-red-n").type = F; }],
  ["el neutro tomado de la tierra", "dormitorio-912", luz("tda-bar-pe1", PE), ["sw"], /Retorno por la Tierra/, /El diferencial lo ve como una fuga/], ["lo mismo, antes de cerrar el interruptor", "dormitorio-912", luz("tda-bar-pe1", PE), [], /Retorno por la Tierra/, /barra de neutro/], ["dos neutros", "enchufe-10", [["neutral", "sock-in", N], ["sock-out", "neutral", N]], [], /Dos Neutros/, /le corresponde la fase/],
  ["dos luces en serie", "dos-luces", [["phase", "sw-a", F], ["sw-b", "l1-in", F], ["l1-out", "l2-in", F], ["l2-out", "neutral", N]], ["sw"], /Serie/, /se reparten los 220 V/], ["la fase en el casquillo", "dormitorio-912", [["phase", "sw-a", F], ["sw-b", "lamp-out", F], ["lamp-in", "neutral", N]], ["sw"], /Control/, /la fase quedó en el casquillo/], ["un extractor no tiene casquillo", "basico-extractor", [["phase", "sw-a", F], ["sw-b", "ext-out", F], ["ext-in", "neutral", N]], ["sw"], /Control/, /^Polaridad invertida: la fase va en el borne L y el neutro en el borne N\.$/],
  ["un mando colgado de otro", "dos-dormitorios", [["phase", "sw1-a", F], ["sw1-b", "l1-in", F], ["l1-out", "neutral", N], ["sw1-b", "sw2-a", F], ["sw2-b", "l2-in", F], ["l2-out", "neutral", N]], ["sw1", "sw2"], /1 de 2/, /La pieza 2 también depende de «Pieza 1»/], ["la tecla de reserva unida a otra", "medio-932-parcial", [["phase", "tri-c", F], ["tri-1", "l1-in", F], ["tri-3", "l2-in", F], ["l1-out", "neutral", N], ["l2-out", "neutral", N], ["tri-1", "tri-2", F]], [["tri", "1"], ["tri", "3"]], /1 de 2/, /recibe tensión por la tecla L2 de «9\/32»/],
  ["fase y neutro a los dos conmutadores", "escalera-924", [["phase", "s1-a", F], ["phase", "s2-a", F], ["neutral", "s1-b", N], ["neutral", "s2-b", N], ["s1-c", "lamp-in", F], ["s2-c", "lamp-out", F]], [], /./, /reciben fase y neutro a la vez/], ["un corto que espera al interruptor", "dormitorio-912", [["phase", "sw-a", F], ["sw-b", "neutral", N]], [], /Latente/, /./],
];
if (parte === 1) CASOS.forEach(([que, id, cables, cierra, titulo, ayuda, cambia]) => {
  sim.loadLevel(id); cables.forEach((c) => sim.connect(...c)); if (cambia) cambia(t.wires()); cierra.forEach((c) => (Array.isArray(c) ? sim.setKey(...c, true) : sim.setClosed(c, true))); const r = analiza();
  assert(!r.complete, `${que}: sale conforme`); assert(titulo.test(r.title), `${que}: «${r.title}»`); assert(ayuda.test(r.help), `${que}: «${r.help}»`); if (/Color|Dos Fases/.test(r.title)) assert(r.marked.size > 0 && r.alert, `${que}: no marca el cable`);
});

/* ---------- Juez aparte: une bornes por cables y contactos, en todas las posiciones de los mandos ---------- */

function redes() {
  const p = new Map(t.nodes().map((n) => [n, n])), raiz = (n) => { while (p.get(n) !== n) n = p.get(n); return n; }, une = (a, b) => p.set(raiz(a), raiz(b));
  t.wires().forEach((w) => une(w.from, w.to)); t.comps().forEach((c) => c.internalEdges().forEach(([a, b]) => une(a, b))); une(nodo("tda-bar-pe1"), nodo("tda-bar-pe2")); return raiz;
}
function falla() {
  const L = t.level(), mandos = t.comps().filter((c) => !c.isBoard).flatMap((c) => (c instanceof Gang ? c.keyList.map((k) => [k, (v) => { k.closed = v; }]) : c instanceof Commutator ? [[c, (v) => { c.selected = v ? "b" : "a"; }]] : c instanceof Crossover ? [[c, (v) => { c.straight = !v; }]] : "closed" in c ? [[c, (v) => { c.closed = v; }]] : [])), giro = new Map(), inversor = (q) => q instanceof Commutator || q instanceof Crossover;
  for (let m = 0; m < 1 << mandos.length; m++) {
    const est = new Map(mandos.map(([q, pon], i) => { const v = Boolean(m & (1 << i)); pon(v); return [q, v]; })), r = redes(), [f, n, pe] = [L.phase, L.neutral, nodo("tda-bar-pe1")].map(r); if (new Set([f, n, pe]).size < 3) return "se unen dos conductores";
    for (const it of L.rules) {
      const c = it.ref, a = r(c.input), b = r(c.output), on = (a === f && b === n) || (a === n && b === f), fijos = it.controls.filter((q) => !inversor(q)), mov = it.controls.filter(inversor);
      let quiere = it.kind === "hot" ? true : it.kind === "parallel" ? it.controls.some((q) => est.get(q)) : it.kind === "bipolar" ? (it.allowDirect ? null : est.get(it.controls[0])) : fijos.every((q) => est.get(q));
      if (quiere && mov.length) { const par = mov.reduce((x, q) => x ^ est.get(q), 0); if (!giro.has(it)) giro.set(it, on ? par : 1 - par); quiere = par === giro.get(it); }
      if (quiere !== null && on !== quiere) return `${it.name} ${on ? "enciende cuando no debe" : "no enciende cuando debe"}`; if (!on && !quiere && it.kind !== "bipolar" && (a === f || b === f)) return `${it.name} queda con fase al apagarla`; if (on && c.kind !== "bell" && a !== f) return `${it.name}: polaridad`; if (c.earth && r(c.earth) !== pe) return `${it.name}: la tierra se corta`;
    }
  } return "";
}
// Pinta cada cable según lo que lleva, para juzgar la conexión y no el color
function pinta() { const q = t.possibleReach(); t.wires().forEach((w) => { const l = [F, N, PE].filter((k) => q[k].has(w.from)); if (l.length === 1) w.type = l[0]; }); }

let semilla = 3, n = 0, iguales = 0; const azar = (k) => { semilla = (semilla * 16807) % 2147483647; return semilla % k; }, TABLERO = /^tda-(red|tm|dif)/;
sim.LEVELS.forEach((nivel, k) => {
  if (k % partes !== parte - 1) return; sim.loadLevel(nivel.id); sim.autoWireBoard(true); const base = t.wires().slice(), fotos = t.comps().map((c) => c.snapshot()), nodos = t.nodes(); assert(analiza().complete, nivel.id);
  const prueba = (cables, dice) => { n++; t.pone(cables); t.comps().forEach((c, i) => c.restoreSnap(fotos[i])); pinta(); if (!analiza().complete) return; const f = falla(); assert(!f, `${nivel.id}: ${dice()} sale conforme, pero ${f}`); }, cambia = (i, a, b) => base.map((w, j) => new Wire(j === i ? a : w.from, j === i ? b : w.to, w.type));
  base.forEach((w, i) => { prueba(base.filter((_, j) => j !== i), () => `quitar ${w.from.id}–${w.to.id}`); nodos.forEach((x) => { if (x === w.from || x === w.to) return; prueba(cambia(i, w.from, x), () => `mover ${w.from.id}–${w.to.id} a ${x.id}`); prueba(cambia(i, x, w.to), () => `mover ${w.from.id}–${w.to.id} a ${x.id}`); }); });
  nodos.forEach((a, i) => nodos.slice(i + 1).forEach((b) => prueba([...base, new Wire(a, b, F)], () => `agregar ${a.id}–${b.id}`)));
  t.comps().forEach((c) => c.nodes.forEach((a, i) => c.nodes.slice(i + 1).forEach((b) => { const f = (x) => (x === a ? b : x === b ? a : x); prueba(base.map((w) => new Wire(f(w.from), f(w.to), w.type)), () => `cruzar ${a.id} y ${b.id}`); })));
  // Un solo cable de otro color basta para no quedar conforme
  base.forEach((w, i) => [F, N, PE].forEach((tipo) => { if (tipo === w.type) return; t.pone(base.map((x, j) => new Wire(x.from, x.to, j === i ? tipo : x.type))); t.comps().forEach((c, j) => c.restoreSnap(fotos[j])); const r = analiza(); assert(!r.complete && r.marked.size === 1, `${nivel.id}: ${w.from.id}–${w.to.id} con cable de ${tipo}: ${r.title}`); }));

  // Cableados equivalentes: las mismas redes con otros puentes, otros bornes de la barra, interruptores y viajeros al revés
  for (let v = 0; v < 12; v++) {
    const de = new Map(), troca = (...l) => l.forEach(([a, b]) => { de.set(a, b); de.set(b, a); }); t.pone([]); t.comps().forEach((c, i) => c.restoreSnap(fotos[i]));
    t.comps().forEach((c) => { if (c.isBoard || azar(2)) return; if (c instanceof Switch || c instanceof Push || c instanceof Breaker || c instanceof Commutator) troca([c.a, c.b]); else if (c instanceof Crossover) troca(...(azar(2) ? [[c.a1, c.a2]] : [[c.a1, c.b1], [c.a2, c.b2]])); else if (c instanceof Bipolar) troca(...(azar(2) ? [[c.fi, c.fo], [c.ni, c.no]] : [[c.fi, c.ni], [c.fo, c.no]])); });
    const tda = base.filter((w) => TABLERO.test(w.from.id) || TABLERO.test(w.to.id)), BARRA = { phase: ["tda-bar-l-1", "phase", "tda-bar-l-3"], neutral: ["tda-bar-n-1", "neutral", "tda-bar-n-3"], "tda-bar-pe1": ["tda-bar-pe1", "tda-bar-pe2"] }, lugar = (x) => (BARRA[x.id] ? nodo(BARRA[x.id][azar(BARRA[x.id].length)]) : x), nets = [];
    base.filter((w) => !tda.includes(w)).forEach((w) => { const u = new Set([w.from, w.to].map((x) => de.get(x) || x)); nets.filter((q) => [...q].some((x) => u.has(x))).forEach((q) => { q.forEach((x) => u.add(x)); nets.splice(nets.indexOf(q), 1); }); nets.push(u); });
    const nuevos = nets.flatMap((q) => { const l = [...q].map((x) => [azar(9999), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x); return l.slice(1).map((x, i) => (azar(2) ? new Wire(lugar(l[azar(i + 1)]), lugar(x), F) : new Wire(lugar(x), lugar(l[azar(i + 1)]), F))); });
    t.pone([...tda, ...nuevos]); pinta(); const mov = t.comps().filter((c) => c instanceof Commutator); let r = analiza(); for (let m = 1; m < 1 << mov.length && !r.complete; m++) { mov.forEach((c, i) => { c.selected = m & (1 << i) ? "b" : "a"; }); r = analiza(); } iguales++; assert(r.complete, `${nivel.id}: rechaza un cableado equivalente. ${r.title}: ${r.help} ${nuevos.map((w) => `${w.from.id}–${w.to.id}`).join(", ")}`);
  }

  // Montar bien, en cualquier orden, nunca acusa un error de conexión
  const tda = base.slice(0, 5), orden = base.slice(5).map((w) => [azar(9999), w]).sort((a, b) => a[0] - b[0]).map(([, w]) => w); orden.forEach((_, i) => { t.pone([...tda, ...orden.slice(0, i)]); t.comps().forEach((c) => c.reset()); const r = analiza(); assert(!r.short && !/Color|Dos Fases|Dos Neutros|Serie|Retorno|Latente/.test(r.title), `${nivel.id}: a medio montar dice «${r.title}»: ${r.help}`); });
});
console.log(`Errores en Hogar: ${parte === 1 ? `${CASOS.length} conexiones típicas explicadas, ` : ""}${n.toLocaleString("es-CL")} cambios revisados y ${iguales} cableados equivalentes aceptados.`);
