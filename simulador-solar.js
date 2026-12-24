/* Simuladores solar y eólico domiciliarios: plano 2D, mandos y lámina en PDF. La parte eléctrica y los casos están en
   casos-solares.js y casos-eolicos.js; la vista 3D, en tablero3d.js y aparatos3d.js, que leen nodes, wires, components y activeLevel. */
const COLORS = {}, SIM = typeof CasosEolicos !== "undefined" ? CasosEolicos : CasosSolares;
// Continua: rojo y negro (RGR N°02/2024). Alterna: azul, negro y rojo, neutro blanco y tierra verde (RIC N°04)
const CABLES = { pos: "#ED4329", neg: "#15151d", L1: "#5A64BF", L2: "#15151d", L3: "#ED4329", N: "#F4F6FA", PE: "#3E9B4F", dato: "#CEB143" };
const PAPELES = { pos: "Positivo", neg: "Negativo", L1: "Fase", L2: "Fase 2", L3: "Fase 3", N: "Neutro", PE: "Tierra", dato: "Datos" };
let nodes = [], wires = [], components = [], activeLevel = null, circuitAnalysis = { culpable: null, vivos: new Set(), faltas: [], revision: [], completo: false };
let selectedWireType = "auto", draggingFrom = null, draggingComponent = null, dragOffset = { x: 0, y: 0 }, movido = false, historia = [];

class Borne {
  constructor(q, dueno) { Object.assign(this, { q, id: q.id, label: q.letrero || PAPELES[q.papel], papel: q.papel, dueno, dx: q.dx, dy: q.dy, initialDx: q.dx, initialDy: q.dy, x: dueno.x + q.dx, y: dueno.y + q.dy }); }
  isHovered(mx, my) { return dist(mx, my, this.x, this.y) <= 17; }
}
class Wire {
  // El color lo pone el borne donde parte el cable
  constructor(from, to, type = "auto") { this.from = from; this.to = to; this.type = type === "auto" ? (from.papel === "PE" || to.papel === "PE" ? "PE" : from.papel) : type; }
}
class EquipoSolar {
  constructor(q) {
    Object.assign(this, { q, id: q.id, tipo: q.tipo, o: q.o, label: q.nombre, x: q.x, y: q.y, w: q.w, h: q.h, initialW: q.w, initialH: q.h, est: {} });
    this.nodes = q.nodos.map((n) => new Borne(n, this)); this.n = Object.fromEntries(this.nodes.map((n) => [n.q.clave, n]));
    this.interactive = Boolean(q.corta && q.tipo !== "medidor") || ["red", "red3", "conmutador"].includes(q.tipo); this.vuelta = 2;
  }
  get closed() { return !this.q.abierto; }
  set closed(v) { this.q.abierto = !v; }
  get on() { return Boolean(this.est.marcha) && !circuitAnalysis.faltas.length; }
  // El conmutador pasa siempre por cero: 2, 0, 1, 0
  onPress() { if (!this.interactive) return; if (this.tipo === "conmutador") { this.vuelta = (this.vuelta + 1) % 4; this.q.pos = [1, 0, 2, 0][this.vuelta]; } else this.q.abierto = !this.q.abierto; }
  move(x, y) { this.x = x; this.y = y; this.nodes.forEach((n) => { n.x = x + n.dx; n.y = y + n.dy; }); }
  contains(mx, my) { return Math.abs(mx - this.x) <= this.w / 2 && Math.abs(my - this.y) <= this.h / 2; }
}

/* ---------- Análisis y textos ---------- */

const $ = (id) => document.getElementById(id);
function analizarCircuito() {
  if (!activeLevel) return;
  const pares = wires.map((w) => [w.from.q, w.to.q]), a = SIM.analizar(activeLevel.caso, components.map((c) => c.q), pares), cable = (p) => wires[pares.indexOf(p)];
  circuitAnalysis = { faltas: a.faltas, revision: a.revision, completo: a.completo, culpable: a.culpable ? cable(a.culpable) : null, vivos: new Set([...a.vivos].map(cable)), kw: a.kw };
  components.forEach((c) => { c.est = a.est.get(c.q); });
  if (a.completo) marcarHecho(activeLevel.id);
  escribirEstado();
}
function escribirEstado() {
  const { faltas, revision, completo, kw } = circuitAnalysis, tarjeta = $("circuit-status").closest(".status-card"), abiertos = components.filter((c) => c.interactive && !c.closed), suelta = abiertos.length && components.some((c) => c.est.suelta), listos = revision.filter((r) => r.ok).length;
  const [titulo, clase] = faltas.length ? ["Hay una falla", "falla"] : completo ? ["Caso completo", "listo"] : [`${listos} de ${revision.length} puntos listos`, ""];
  $("circuit-status").textContent = titulo; tarjeta.dataset.estado = clase;
  $("circuit-help").textContent = faltas.length ? faltas.map((f) => f.t).join(" ") + (circuitAnalysis.culpable ? " El cable que la causa queda marcado en amarillo." : "") : completo ? (kw ? `${kw.toLocaleString("es-CL", { maximumFractionDigits: 2 })} kW en marcha. Prueba abrir una protección o cortar la red.` : "Todo conectado y en marcha.") : suelta ? "La turbina quedó sin carga y se embala. Pon el freno antes de abrir su circuito." : abiertos.length ? `En reposo: ${lista(abiertos.map((c) => c.label))}. Tócalo de nuevo para volver.` : "Une los bornes. El color del cable lo pone el borne donde partes.";
  $("revision").replaceChildren(...revision.map((r) => { const li = document.createElement("li"); li.className = r.ok ? "ok" : ""; li.textContent = r.t; const s = document.createElement("span"); s.textContent = r.ok ? (r.d ? `${r.d}, listo` : "Listo") : r.d || "Pendiente"; li.append(s); return li; }));
}
const hechos = () => { try { return JSON.parse(localStorage.getItem(SIM.TEMA.clave)) || []; } catch (e) { return []; } };
function marcarHecho(id) { const l = hechos(); if (l.includes(id)) return; try { localStorage.setItem(SIM.TEMA.clave, JSON.stringify([...l, id])); } catch (e) { /* sin almacenamiento */ } rotularCasos(); }
function rotularCasos() { const l = hechos(); document.querySelectorAll("#level-select option").forEach((o) => { const c = SIM.CASOS.find((x) => x.id === o.value); o.textContent = `${c.n}. ${c.t}${l.includes(c.id) ? " ✓" : ""}`; }); $("avance").textContent = `${l.length} de 24 casos completos`; }

const lista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}` : l[0]);
function loadLevel(id) {
  const caso = SIM.CASOS.find((c) => c.id === id) || SIM.CASOS[0], a = SIM.armar(caso), g = SIM.GRUPOS.find(([k]) => k === caso.g);
  components = a.comps.map((q) => new EquipoSolar(q)); nodes = components.flatMap((c) => c.nodes); wires = []; historia = []; draggingFrom = draggingComponent = null;
  activeLevel = { id: caso.id, headline: caso.t, objective: caso.o, caso };
  resizeCanvas(SIM.ANCHO, a.alto); document.querySelector("#simulator-canvas canvas").style.setProperty("aspect-ratio", `${width} / ${height}`);
  $("level-select").value = caso.id; $("level-title").textContent = `${caso.n}. ${caso.t}`; $("level-objective").textContent = caso.o; $("tier-blurb").textContent = g[2];
  const resta = SIM.faltaEnObra(caso); $("en-obra").hidden = !resta.length; $("en-obra").textContent = `Este ejercicio aísla una parte. En obra agrega ${lista(resta)}.`;
  document.querySelectorAll(".tier-tabs button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tier === caso.g)));
  $("equipos").replaceChildren(...SIM.equipos(caso).map(([n, k]) => { const li = document.createElement("li"); li.textContent = k > 1 ? `${k} × ${n}` : n; return li; }));
  $("cableado").replaceChildren(...SIM.cableado(caso).map((f) => { const tr = document.createElement("tr"); [f.tramo, f.i, f.cable, f.prot, f.punto].forEach((t) => { const td = document.createElement("td"); td.textContent = t; tr.append(td); }); return tr; }));
  history.replaceState(null, "", `#${caso.id}`);
  analizarCircuito();
}

/* ---------- Cables ---------- */

const recordar = () => { historia.push(wires.slice()); if (historia.length > 200) historia.shift(); };
const repetido = (a, b) => wires.some((w) => (w.from === a && w.to === b) || (w.from === b && w.to === a));
const solucion = () => activeLevel.caso.sol.map((s) => s.split(" ").map((id) => nodes.find((n) => n.id === id)));
const quitar = (quedan) => { if (quedan.length === wires.length) return; recordar(); wires = quedan; analizarCircuito(); };
function siguienteCable() { const par = solucion().find(([a, b]) => !repetido(a, b)); if (!par) return; recordar(); wires.push(new Wire(...par)); analizarCircuito(); }
function resolver() { recordar(); components.forEach((c) => { c.closed = true; c.vuelta = 2; c.q.pos = 2; }); wires = solucion().map((p) => new Wire(...p)); analizarCircuito(); }

/* ---------- Símbolos: los mismos trazos sirven para la pantalla (p5) y para el PDF ---------- */

function simbolo(c, L) {
  const { x, y, w, h, tipo } = c, igual = (px, py) => { L.linea(px - 9, py - 3, px + 9, py - 3); L.linea(px - 9, py + 3, px + 9, py + 3); }, onda = (px, py) => L.curva([px - 10, py], [px - 4, py - 13], [px + 4, py + 13], [px + 10, py]);
  if (tipo.startsWith("panel")) { L.caja(x, y + 6, w - 44, h - 62); for (let i = 1; i < 6; i++) L.linea(x - (w - 44) / 2 + (i * (w - 44)) / 6, y + 6 - (h - 62) / 2, x - (w - 44) / 2 + (i * (w - 44)) / 6, y + 6 + (h - 62) / 2); L.linea(x - (w - 44) / 2, y + 6, x + (w - 44) / 2, y + 6); return; }
  if (["seccionador", "fusibles", "tm2", "tm3", "tm4", "id2", "id4", "freno"].includes(tipo)) {
    const xs = c.nodes.filter((n) => n.dy < 0).map((n) => n.x);
    xs.forEach((px) => { L.linea(px, y - h / 2 + 34, px, y - 22); L.linea(px, y + 22, px, y + h / 2 - 52); L.linea(c.closed ? px : px - 13, y - 20, px, y + 22); if (tipo.startsWith("tm")) { L.linea(px - 4, y - 26, px + 4, y - 18); L.linea(px + 4, y - 26, px - 4, y - 18); } if (tipo === "fusibles") L.caja(px, y, 11, 26); });
    if (tipo === "freno") L.linea(xs[0], y - 30, xs[2], y - 30);
    if (tipo.startsWith("id")) L.elipse((xs[0] + xs[xs.length - 1]) / 2, y + 25, xs[xs.length - 1] - xs[0] + 18, 9); return;
  }
  if (tipo === "dpscc") { L.linea(c.n.p.x, y - h / 2 + 34, x, y - 8); L.linea(c.n.n.x, y - h / 2 + 34, x, y - 8); L.caja(x, y + 6, 18, 28); L.linea(x - 13, y + 18, x + 13, y - 6); L.linea(x, y + 20, x, y + h / 2 - 52); return; }
  if (["repartidor", "tablero"].includes(tipo)) { [-9, 9].forEach((d) => L.linea(x - w / 2 + 16, y + d, x + w / 2 - 16, y + d, 4)); return; }
  if (["inversor", "inversor3", "micro", "aislado", "hibrido", "regulador"].includes(tipo)) { const a = tipo === "micro" ? 34 : 46; L.caja(x, y, a, a); L.linea(x - a / 2, y + a / 2, x + a / 2, y - a / 2); igual(x - a / 5, y - a / 4); if (tipo === "regulador") igual(x + a / 5, y + a / 4); else onda(x + a / 5, y + a / 4); return; }
  if (tipo.startsWith("aero")) { const cy = y - 24, R = 56; L.elipse(x, cy, R * 2, R * 2); [0, 120, 240].forEach((a) => { const q = ((a - 90) * Math.PI) / 180; L.linea(x, cy, x + R * Math.cos(q), cy + R * Math.sin(q), 5); }); L.linea(x, cy, x, y + 46, 3); return; }
  if (["rect", "ctrl", "ctrlhib"].includes(tipo)) { L.caja(x, y - 4, 46, 46); L.linea(x - 23, y + 19, x + 23, y - 27); onda(x - 9, y - 15); igual(x + 9, y + 8); return; }
  if (tipo === "resistencia") { L.caja(x, y + 4, 70, 20); return; }
  if (tipo === "dps3") { c.nodes.filter((n) => n.dy < 0).forEach((n) => L.linea(n.x, y - h / 2 + 34, x, y - 8)); L.caja(x, y + 6, 18, 28); L.linea(x - 13, y + 18, x + 13, y - 6); L.linea(x, y + 20, x, y + h / 2 - 52); return; }
  if (tipo === "bomba") { L.elipse(x, y + 12, 42, 42, c.on); L.texto("M", x, y + 12, 16); return; }
  if (tipo === "bateria") { [-24, 0].forEach((d) => { L.linea(x + d, y - 8, x + d, y + 28); L.linea(x + d + 12, y + 2, x + d + 12, y + 18, 4); }); return; }
  if (["luz", "luzcc"].includes(tipo)) { L.elipse(x, y + 6, 34, 34, c.on); L.linea(x - 12, y - 6, x + 12, y + 18); L.linea(x + 12, y - 6, x - 12, y + 18); return; }
  if (tipo === "enchufe") { L.elipse(x, y + 6, 38, 38, c.on); [-9, 0, 9].forEach((d) => L.elipse(x + d, y + 6, 4, 4)); return; }
  if (tipo === "auto") { L.caja(x, y + 14, 60, 18); L.caja(x - 2, y - 1, 32, 14); [-17, 17].forEach((d) => L.elipse(x + d, y + 25, 12, 12, c.on)); return; }
  if (tipo === "medidor") { L.elipse(x, y - 4, 44, 44); L.texto("kWh", x, y - 4, 12); return; }
  if (tipo === "conmutador") { L.texto(["0", "1  Red", c.o.otra ? "2  Viento" : "2  Sol"][c.q.pos], x, y, 15); return; }
  if (tipo.startsWith("red")) { L.elipse(x, y - 14, 32, 32); onda(x, y - 14); if (!c.closed) L.linea(x - 18, y + 4, x + 18, y - 32, 3); }
}
// Recorrido ortogonal de cada cable, con el mismo trazador del tablero 3D. Se rehace solo si algo cambió.
let trazado = { clave: "", mapa: new Map() }, ruteador = null;
function rutas() {
  if (movido && draggingComponent) return new Map(wires.map((w) => [w, [[w.from.x, w.from.y], [w.to.x, w.to.y]]]));
  const clave = `${activeLevel.id}|${components.map((c) => `${Math.round(c.x)},${Math.round(c.y)}`).join(";")}|${wires.map((w) => `${w.from.id}>${w.to.id}`).join(";")}`; if (clave === trazado.clave) return trazado.mapa;
  const { PX } = Aparatos3D, u = (x, y) => [(x - width / 2) / PX, (height / 2 - y) / PX], p = ([x, y]) => [x * PX + width / 2, height / 2 - y * PX], mapa = new Map(), lejos = (w) => Math.hypot(w.from.x - w.to.x, w.from.y - w.to.y);
  ruteador = ruteador || Tablero3D.crearRuteador(); ruteador.preparar(width / PX, height / PX, components.map((c) => [...u(c.x, c.y), c.w / PX + 0.4, c.h / PX + 0.4]));
  const sale = (n) => { const s = n.dy < 0 ? 1 : -1, [x, y] = u(n.x, n.y); return [[x, y + s * 0.8], [0, s]]; };
  [...wires].sort((a, b) => lejos(a) - lejos(b)).forEach((w) => {
    const [a, da] = sale(w.from), [b, db] = sale(w.to), r = ruteador.trazar(a, da, b, db), l = [[w.from.x, w.from.y]]; const pasa = (q) => { const o = l[l.length - 1]; if (Math.abs(o[0] - q[0]) > 0.5 && Math.abs(o[1] - q[1]) > 0.5) l.push([o[0], q[1]]); l.push(q); };
    if (r && r.length > 1) { r.map(p).forEach(pasa); const o = l[l.length - 1]; if (Math.abs(o[0] - w.to.x) > 0.5) l.push([w.to.x, o[1]]); } l.push([w.to.x, w.to.y]); mapa.set(w, l);
  });
  trazado = { clave, mapa }; return mapa;
}
const largo = (l) => l.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]), 0);
function enRuta(l, d) { for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], t = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= t) return [a[0] + ((b[0] - a[0]) * d) / (t || 1), a[1] + ((b[1] - a[1]) * d) / (t || 1)]; d -= t; } return l[l.length - 1]; }
function dibujarPlano(L) {
  components.forEach((c) => {
    L.cuerpo(c.x, c.y, c.w, c.h, c.on ? "vivo" : c.interactive && !c.closed ? "abierto" : ""); simbolo(c, L);
    const lados = c.tipo === "tierra" || c.tipo.startsWith("red") ? 0 : 1; L.texto(c.label, c.x, c.tipo.startsWith("panel") || !c.nodes.some((n) => n.dy > 0) ? c.y + c.h / 2 - 11 : c.tipo.startsWith("red") ? c.y - c.h / 2 + 11 : ["repartidor", "tablero"].includes(c.tipo) ? c.y : c.y + c.h / 2 - (lados ? 40 : 24), 11, c.w - 8);
  });
  const r = rutas(); wires.forEach((w) => L.cable(w, r.get(w)));
  nodes.forEach((n) => { L.borne(n); if (n.q.letrero) L.texto(n.label, n.x, n.y + (n.dy < 0 ? 20 : -20), 10); });
}

const quieto = matchMedia("(prefers-reduced-motion: reduce)");
const LAPIZ = {
  trazo(g = 1.5) { stroke(COLORS.text); strokeWeight(g); noFill(); },
  linea(a, b, c, d, g) { this.trazo(g); line(a, b, c, d); },
  caja(x, y, w, h) { this.trazo(); rectMode(CENTER); rect(x, y, w, h, 2); },
  elipse(x, y, w, h, lleno) { this.trazo(); if (lleno) fill(COLORS.amber); ellipse(x, y, w, h); },
  curva(a, b, c, d) { this.trazo(); bezier(...a, ...b, ...c, ...d); },
  texto(t, x, y, s, ancho) { noStroke(); fill(COLORS.text); textAlign(CENTER, CENTER); textSize(s); if (ancho && textWidth(t) > ancho) textSize((s * ancho) / textWidth(t)); text(t, x, y); },
  cuerpo(x, y, w, h, modo) { stroke(modo === "vivo" ? COLORS.green : modo === "abierto" ? COLORS.red : COLORS.line); strokeWeight(modo ? 2.5 : 1.5); fill(COLORS.panel); rectMode(CENTER); rect(x, y, w, h, 8); },
  cable(w, l) {
    const pasa = (c, g) => { noFill(); stroke(c); strokeWeight(g); strokeJoin(ROUND); beginShape(); l.forEach((q) => vertex(...q)); endShape(); };
    if (w === circuitAnalysis.culpable) pasa(COLORS.amber, 10); pasa(COLORS.muted, 5); pasa(CABLES[w.type], 3.2);
    if (circuitAnalysis.vivos.has(w)) { noStroke(); fill(COLORS.cyan); const t = largo(l); for (let d = (quieto.matches ? 0 : frameCount * 1.2) % 90; d < t; d += 90) circle(...enRuta(l, d), 6); }
  },
  borne(n) { const s = n.isHovered(mouseX, mouseY) || n === draggingFrom; stroke(s ? COLORS.cyan : COLORS.muted); strokeWeight(s ? 4 : 2); fill(CABLES[n.papel]); circle(n.x, n.y, 18); },
};
function draw() {
  background(COLORS.bg); dibujarPlano(LAPIZ);
  if (draggingFrom) { stroke(COLORS.cyan); strokeWeight(3); line(draggingFrom.x, draggingFrom.y, mouseX, mouseY); }
}

/* ---------- Mandos ---------- */

function syncColors() { const r = getComputedStyle(document.documentElement); Object.entries({ bg: "--bg", panel: "--panel", line: "--line", text: "--text", muted: "--muted", cyan: "--cyan", amber: "--amber", red: "--red", green: "--green" }).forEach(([k, v]) => { COLORS[k] = r.getPropertyValue(v).trim(); }); }
function setup() {
  syncColors(); pixelDensity(Math.min(window.devicePixelRatio || 1, 2)); createCanvas(SIM.ANCHO, 700).parent("simulator-canvas"); textFont("IBM Plex Sans");
  const select = $("level-select"), pestanas = document.querySelector(".tier-tabs");
  SIM.GRUPOS.forEach(([k, nombre]) => {
    const l = SIM.CASOS.filter((c) => c.g === k), og = document.createElement("optgroup"), b = document.createElement("button"), chico = document.createElement("small"); og.label = nombre;
    l.forEach((c) => { const o = document.createElement("option"); o.value = c.id; og.append(o); }); select.append(og);
    b.type = "button"; b.dataset.tier = k; b.textContent = nombre; chico.textContent = l.length === 1 ? "1 caso" : `${l.length} casos`; b.append(chico); b.addEventListener("click", () => { if (activeLevel.caso.g !== k) loadLevel(l[0].id); }); pestanas.append(b);
  });
  rotularCasos(); select.addEventListener("change", () => loadLevel(select.value)); addEventListener("hashchange", () => { if (activeLevel.id !== location.hash.slice(1)) loadLevel(location.hash.slice(1)); });
  document.querySelectorAll(".wire-tool").forEach((b) => b.addEventListener("click", () => { selectedWireType = b.dataset.wireType; document.querySelectorAll(".wire-tool").forEach((q) => { q.classList.toggle("active", q === b); q.setAttribute("aria-pressed", String(q === b)); }); }));
  $("undo-wire").addEventListener("click", () => { if (historia.length) { wires = historia.pop(); analizarCircuito(); } });
  $("clear-wires").addEventListener("click", () => quitar([]));
  $("btn-siguiente").addEventListener("click", () => siguienteCable()); $("btn-autocomplete").addEventListener("click", () => resolver());
  $("next-level").addEventListener("click", () => loadLevel(SIM.CASOS[activeLevel.caso.n % 24].id));
  $("btn-export-pdf").addEventListener("click", () => lamina()); $("theme-toggle").addEventListener("click", () => { const d = document.documentElement; d.setAttribute("data-theme", d.getAttribute("data-theme") === "day" ? "night" : "day"); syncColors(); });
  loadLevel(location.hash.slice(1));
}
const fuera = () => (typeof Tablero3D !== "undefined" && Tablero3D.estado.activo) || mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height; // en 3D manda tablero3d.js
function mousePressed(e) {
  if (fuera() || (e && e.target.tagName !== "CANVAS")) return;
  const n = nodes.find((q) => q.isHovered(mouseX, mouseY));
  if (selectedWireType === "eraser") { const w = n ? null : cableBajo(mouseX, mouseY); quitar(wires.filter((q) => (n ? q.from !== n && q.to !== n : q !== w))); return false; }
  if (n) { if (draggingFrom && draggingFrom !== n) tender(n); else draggingFrom = n; return false; }
  draggingFrom = null; draggingComponent = components.find((c) => c.contains(mouseX, mouseY)) || null; movido = false;
  if (draggingComponent) dragOffset = { x: mouseX - draggingComponent.x, y: mouseY - draggingComponent.y }; return false;
}
function tender(n) { if (!repetido(draggingFrom, n)) { recordar(); wires.push(new Wire(draggingFrom, n)); analizarCircuito(); } draggingFrom = null; }
function cableBajo(x, y) { const r = rutas(); return [...wires].reverse().find((w) => { const l = r.get(w), t = largo(l); for (let d = 0; d <= t; d += 5) if (dist(x, y, ...enRuta(l, d)) < 9) return true; return false; }); }
function mouseDragged() { if (!draggingComponent || fuera()) return; if (!movido && dist(mouseX - dragOffset.x, mouseY - dragOffset.y, draggingComponent.x, draggingComponent.y) < 5) return; movido = true; draggingComponent.move(mouseX - dragOffset.x, mouseY - dragOffset.y); return false; }
// Soltar en otro borne tiende el cable; soltar en el mismo lo deja tomado, para elegir el otro con un segundo toque
function mouseReleased() { if (draggingComponent) { if (!movido) { draggingComponent.onPress(); analizarCircuito(); } draggingComponent = null; } else if (draggingFrom && !fuera()) { const n = nodes.find((q) => q.isHovered(mouseX, mouseY)); if (n && n !== draggingFrom) tender(n); else if (!n) draggingFrom = null; } }

/* ---------- Lámina en PDF ---------- */

function lamina() {
  const caso = activeLevel.caso, d = Memoria.documento("Lámina de cableado", `${SIM.TEMA.titulo}. Caso ${caso.n}: ${caso.t}`), nombre = (n) => `${n.dueno.label}, ${n.label === "+" ? "positivo" : n.label === "−" ? "negativo" : n.papel === "PE" ? (n.dueno.tipo === "tierra" ? `tornillo ${n.q.clave.slice(1)}` : "tierra") : n.label.replace("−", "-")}`;
  d.seccion("Objeto"); d.texto(caso.o); const resta = SIM.faltaEnObra(caso); if (resta.length) d.texto(`El caso aísla una parte de la instalación. La obra debe incorporar además ${lista(resta)}.`);
  d.seccion("Diagrama de conexiones"); d.figura((170 * height) / width + 2, (doc, X, Y, ANCHO) => dibujarPlano(lapizPDF(doc, X, Y, ANCHO / width)), wires.length ? "Conexiones tendidas en el simulador. Rojo y negro en continua; azul, negro y rojo para las fases; el neutro se dibuja en gris, y la tierra, en verde." : "Equipos del caso, sin cablear.");
  d.seccion("Equipos"); d.tabla("Equipos del caso", [["Equipo", 130], ["Cantidad", 40, true]], SIM.equipos(caso).map(([n, k]) => [n, String(k)]));
  d.seccion("Conductores y protecciones"); d.texto("Corrientes de diseño con el factor 1,25 que exigen las instrucciones técnicas. En alterna se considera instalación embutida a 30 °C; confirma la sección con la longitud y el agrupamiento reales.");
  d.tabla("Conductores y protecciones", [["Tramo", 42], ["Diseño", 18, true], ["Conductor", 37], ["Protección", 38], ["Norma", 35]], SIM.cableado(caso).map((f) => [f.tramo, f.i || "No aplica", f.cable, f.prot, f.punto]));
  if (wires.length) { d.seccion("Lista de conexiones"); d.tabla("Conexiones, de borne a borne", [["N°", 12, true], ["Desde", 64], ["Hasta", 64], ["Conductor", 30]], wires.map((w, i) => [String(i + 1), nombre(w.from), nombre(w.to), PAPELES[w.type]])); }
  d.seccion("Revisión"); if (circuitAnalysis.faltas.length) d.texto(`Fallas detectadas: ${circuitAnalysis.faltas.map((f) => f.t).join(" ")}`); d.tabla("Revisión del cableado", [["Punto", 138], ["Estado", 32]], circuitAnalysis.revision.map((r) => [r.d ? `${r.t} (${r.d.replace("−", "-")})` : r.t, r.ok ? "Listo" : "Pendiente"]));
  d.bajar(`${SIM.TEMA.archivo}-${caso.n}.pdf`);
}
function lapizPDF(doc, X, Y, k) {
  const px = (x) => X + x * k, py = (y) => Y + y * k, tinta = (c, g) => { doc.setDrawColor(c); doc.setLineWidth(g * k); }, bez = (a, b, c, d) => doc.lines([[(b[0] - a[0]) * k, (b[1] - a[1]) * k, (c[0] - a[0]) * k, (c[1] - a[1]) * k, (d[0] - a[0]) * k, (d[1] - a[1]) * k]], px(a[0]), py(a[1])), tono = (t) => (t === "N" ? "#8E9BB5" : CABLES[t]);
  return {
    linea(a, b, c, d, g = 1.5) { tinta("#303030", g); doc.line(px(a), py(b), px(c), py(d)); }, caja(x, y, w, h) { tinta("#303030", 1.5); doc.rect(px(x - w / 2), py(y - h / 2), w * k, h * k); }, elipse(x, y, w, h) { tinta("#303030", 1.5); doc.ellipse(px(x), py(y), (w / 2) * k, (h / 2) * k); }, curva(...p) { tinta("#303030", 1.5); bez(...p); },
    texto(t, x, y, s, ancho) { doc.setFont("helvetica", "normal"); doc.setTextColor(48); let pt = Math.max(4.6, (s * k) / 0.3528); doc.setFontSize(pt); const w = doc.getTextWidth(t); if (ancho && w > ancho * k) { pt *= (ancho * k) / w; doc.setFontSize(pt); } doc.text(t.replace(/−/g, "-"), px(x), py(y) + pt * 0.12, { align: "center" }); },
    cuerpo(x, y, w, h) { doc.setDrawColor("#8E9BB5"); doc.setLineWidth(0.2); doc.setFillColor("#ffffff"); doc.roundedRect(px(x - w / 2), py(y - h / 2), w * k, h * k, 0.8, 0.8, "FD"); }, cable(w, l) { tinta(tono(w.type), 2.6); l.slice(1).forEach((q, i) => doc.line(px(l[i][0]), py(l[i][1]), px(q[0]), py(q[1]))); }, borne(n) { doc.setFillColor(tono(n.papel)); doc.circle(px(n.x), py(n.y), 7 * k, "F"); },
  };
}
