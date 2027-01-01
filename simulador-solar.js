/* Simuladores solar y eólico domiciliarios: mandos, lámina en PDF y láminas A1. El plano 2D está en plano-equipos.js. La parte eléctrica y los casos están en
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
  escribirEstado(); exporta.mostrar(a.completo, wires.length > 0);
}
function escribirEstado() {
  const { faltas, revision, completo, kw } = circuitAnalysis, tarjeta = $("circuit-status").closest(".status-card"), abiertos = components.filter((c) => c.interactive && !c.closed), suelta = abiertos.length && components.some((c) => c.est.suelta), listos = revision.filter((r) => r.ok).length, mal = revision.find((r) => r.mal);
  const [titulo, clase] = faltas.length ? ["Hay una falla", "falla"] : completo ? ["Caso completo", "listo"] : mal ? ["Hay una conexión equivocada", "falla"] : [`${listos} de ${revision.length} puntos listos`, ""];
  $("circuit-status").textContent = titulo; tarjeta.dataset.estado = clase;
  $("circuit-help").textContent = faltas.length ? faltas.map((f) => f.t).join(" ") + (circuitAnalysis.culpable ? " El cable que la causa queda marcado en amarillo." : "") : completo ? (kw ? `${kw.toLocaleString("es-CL", { maximumFractionDigits: 2 })} kW en marcha. Prueba abrir una protección o cortar la red.` : "Todo conectado y en marcha.") : mal ? `${mal.t.split(":")[0]}: ${mal.d[0].toLowerCase()}${mal.d.slice(1)}.` : suelta ? "La turbina quedó sin carga y se embala. Pon el freno antes de abrir su circuito." : abiertos.length ? `En reposo: ${lista(abiertos.map((c) => c.label))}. Tócalo de nuevo para volver.` : "Une los bornes. El color del cable lo pone el borne donde partes.";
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
function mouseDragged() { if (!draggingComponent || fuera()) return; if (!movido && dist(mouseX - dragOffset.x, mouseY - dragOffset.y, draggingComponent.x, draggingComponent.y) < 5) return; movido = true; draggingComponent.move(mouseX - dragOffset.x, mouseY - dragOffset.y); return false; }
// Soltar en otro borne tiende el cable; soltar en el mismo lo deja tomado, para elegir el otro con un segundo toque
function mouseReleased() { if (draggingComponent) { if (!movido) { draggingComponent.onPress(); analizarCircuito(); } draggingComponent = null; } else if (draggingFrom && !fuera()) { const n = nodes.find((q) => q.isHovered(mouseX, mouseY)); if (n && n !== draggingFrom) tender(n); else if (!n) draggingFrom = null; } }

/* ---------- Láminas A1 en DXF y PDF, al completar el caso ---------- */

const CAPA_CABLE = { pos: "COND_POSITIVO", neg: "COND_NEGATIVO", L1: "COND_FASE_1", L2: "COND_FASE_2", L3: "COND_FASE_3", N: "COND_NEUTRO", PE: "COND_TIERRA", dato: "COND_DATOS" };
// Lo tendido contra la solución del caso
function conexionado() {
  const pasa = ([a, b, t]) => ({ a: a.id, b: b.id, papel: PAPELES[t], mat: PAPELES[t] }), une = (c, r) => { const l = c.nodes.filter((n) => r.test(n.q.clave)); return l.slice(1).map((n) => [l[0].id, n.id]); }, porId = new Map(nodes.map((n) => [n.id, n]));
  const nombre = (n) => (n.label === "+" ? "Positivo" : n.label === "−" ? "Negativo" : n.papel === "PE" ? (n.dueno.tipo === "tierra" ? `Tornillo ${n.q.clave.slice(1)}` : "Tierra") : n.label), op = { borne: (id) => { const n = porId.get(id); return [n.dueno.label, `${nombre(n)}${n.dueno.q.corta && /^[io]/.test(n.q.clave) ? (n.q.clave[0] === "i" ? " entrada" : " salida") : ""}`]; }, papel: (p) => p };
  const internos = components.flatMap((c) => (c.tipo === "tierra" ? une(c, /./) : c.tipo === "tablero" ? [...une(c, /^L/), ...une(c, /^N/)] : c.tipo === "repartidor" ? [...une(c, /^p/), ...une(c, /^n/)] : []));
  return { r: Conexionado.comparar({ plan: solucion().map(([a, b]) => pasa([a, b, new Wire(a, b).type])), real: wires.map((w) => pasa([w.from, w.to, w.type])), internos }), op };
}
function avanceA1() { if (!wires.length) return { falta: "Todavía no hay cables que comparar." }; const c = conexionado(), caso = activeLevel.caso; return { proyecto: `Conexionado. Caso ${caso.n}: ${caso.t}`, archivo: caso.id, planilla: [Conexionado.hoja(c.r, c.op)] }; }
function unilinealA1(tablas) {
  const U = Unilineal, num = (v) => String(v).replace(".", ","), P = { tm2: 2, tm3: 3, tm4: 4, id2: 2, id4: 4 }, caso = activeLevel.caso, tierra = components.some((c) => c.tipo === "tierra"), red = components.find((c) => c.tipo.startsWith("red"));
  const aparatos = components.map((c) => ({ id: c.id, tipo: c.tipo, nombre: c.label, x: c.x, bornes: c.nodes.map((n) => ({ id: n.id, clave: n.q.clave, papel: n.papel })) })), CARGA = ["luz", "luzcc", "enchufe", "auto", "bomba"], de = new Map(components.map((c) => [c.id, c]));
  const datos = (a) => { const { o, tipo, label } = de.get(a.id); return tipo.startsWith("red") ? {} : tipo === "tablero" || tipo === "repartidor" ? { t: [label] } : CARGA.includes(tipo) ? { pie: [label] } : tipo.startsWith("panel") ? { t: ["Módulo de " + num(o.pmod || 550) + " W"] } : { t: [/^(Termomagnético|Diferencial) \dP$/.test(label) ? "" : label, tipo.startsWith("tm") && o.a ? `${P[tipo]}x${num(o.a)} A` : tipo.startsWith("id") && o.ma ? `${P[tipo]}P, ${o.ma} mA, tipo A` : ""].filter(Boolean) }; };
  const arboles = U.arbol({ aparatos, cables: wires.map((w) => ({ a: w.from.id, b: w.to.id })) }, datos); if (!arboles.length) return [];
  const bloque = U.bloque({ arboles, cabeza: red ? { empresa: "EMPRESA DISTRIBUIDORA", polos: red.tipo === "red3" ? 4 : 2, empalme: [`Empalme ${red.tipo === "red3" ? "trifásico, 380/220 V" : "monofásico, 220 V"}, 50 Hz`, caso.controla ? "Medidor bidireccional, sin inyección" : "Medidor bidireccional", "Acometida: la define la distribuidora"], tierra: ["TP y TS: electrodo de la instalación", tierra ? "Marcos y equipos, a la barra de tierra" : "El caso no cablea la tierra. En obra va a marcos y equipos", "Su valor se mide con telurímetro"] } : {} });
  return U.laminas([bloque], "Diagrama unilineal", "RIC N°18, punto 6.3.15 y anexo 18.5", { tablas: [...tablas, { ...U.simbologia([bloque]), cols: [["Símbolo", 24], ["Designación", 76], ["Características", 104]] }] });
}
// Los aparatos se dibujan en reposo, con las protecciones abiertas, aunque en pantalla estén en marcha
function planoEnReposo(L) { const antes = components; components = antes.map((c) => Object.create(c, { closed: { value: c.tipo.startsWith("red") }, on: { value: false } })); try { dibujarPlano(L); } finally { components = antes; } }
function proyectoA1() {
  if (!circuitAnalysis.completo) return { falta: "Completa el caso para exportarlo." };
  const caso = activeLevel.caso, c = conexionado(), resta = SIM.faltaEnObra(caso), tablas = [
    { titulo: "Equipos", cols: [["Equipo", 176], ["Cantidad", 28, true]], filas: SIM.equipos(caso) },
    { titulo: "Conductores y protecciones", cols: [["Tramo", 46], ["Diseño", 20, true], ["Conductor", 46], ["Protección", 48], ["Norma", 44]], filas: SIM.cableado(caso).map((f) => [f.tramo, f.i || "No aplica", f.cable, f.prot, f.punto]) },
    ...(resta.length ? [{ titulo: "Falta en obra", cols: [["El caso aísla una parte. La instalación debe incorporar además", 204]], filas: resta.map((t) => [t[0].toUpperCase() + t.slice(1)]) }] : []),
  ];
  return { proyecto: `${SIM.TEMA.titulo}. Caso ${caso.n}: ${caso.t}`, archivo: caso.id, fecha: Laminas.hoy(), capas: Object.fromEntries(Object.entries(CAPA_CABLE).map(([k, n]) => [n, [k === "N" ? "#8E9BB5" : ["neg", "L2"].includes(k) ? "#000000" : CABLES[k], 0.5]])), planilla: [Conexionado.hoja(c.r, c.op)], hojas: [...unilinealA1(tablas), { nombre: "Diagrama de conexiones", sub: caso.t, todo: true, dibujar: planoEnReposo, capa: (w) => CAPA_CABLE[w.type] }, { nombre: "Tabla de conexionado", sub: "Lo tendido contra la solución del caso", flujo: [Conexionado.tabla(c.r, c.op)] }] };
}
const exporta = Laminas.conectar($("exporta"), proyectoA1, undefined, undefined, avanceA1);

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
