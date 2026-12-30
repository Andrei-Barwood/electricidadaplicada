/* Página de los laboratorios de un pliego. Cada pliego trae su TALLER antes de este archivo (empalmes.js, tableros.js…):
     { motor, datos, escenas, laminas, clave: dónde se guarda, saludo }
   Las escenas las dibuja escenas3d.js. Las cajas se cablean en el mismo tablero 3D de los simuladores (tablero3d.js), que lee nodes, wires, components y activeLevel; el plano 2D está en
   plano-equipos.js. */
const EM = TALLER.motor, LB = TALLER.datos, TOTAL = LB.LISTA.length, H = CalculoHojas, CalculoEjecucion = { COLORES: H.COLORES }; // con ese nombre, el tablero 3D usa los aparatos y colores de una obra
const COLORS = {}, TINTES = Object.fromEntries(Object.entries(H.COLORES).map(([k, [, c]]) => [k, c])), CABLES = { L1: TINTES.azul, L2: TINTES.negro, L3: TINTES.rojo, N: TINTES.blanco, PE: TINTES.verde, M: "#8E9BB5", ...TINTES };
let nodes = [], wires = [], components = [], activeLevel = null, circuitAnalysis = { culpable: null, culpables: new Set(), vivos: new Set(), cargas: new Map() }, selectedWireType = "azul", draggingFrom = null, draggingComponent = null, dragOffset = { x: 0, y: 0 }, movido = false, historia = [];
// lab: el laboratorio abierto. est: lo elegido. ob: su hoja, si es una caja. fallo: lo último que se revisó. ayuda: la pista a la vista. tension: la caja está energizada
let lab = null, est = {}, ob = null, fallo = null, ayuda = null, tension = false, terreno3d = null, listoP5 = false;

const $ = (id) => document.getElementById(id), CLAVE = TALLER.clave, num = EM.num, crea = (t, x = {}, ...hijos) => { const o = Object.assign(document.createElement(t), x); o.append(...hijos.flat().filter((h) => h !== null && h !== undefined)); return o; };
const memoria = (() => { try { return { hechos: [], est: {}, terreno: {}, ...JSON.parse(localStorage.getItem(CLAVE)) }; } catch (e) { return { hechos: [], est: {}, terreno: {} }; } })(), guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(memoria)); } catch (e) { /* sin almacenamiento */ } };

/* ---------- Tablero de una caja ---------- */

class Borne {
  constructor(q, dueno) { Object.assign(this, { q, id: q.id, label: q.letrero, papel: q.papel, dueno, radius: 9, dx: q.dx, dy: q.dy, initialDx: q.dx, initialDy: q.dy, x: dueno.x + q.dx, y: dueno.y + q.dy }); }
  isHovered(mx, my) { return dist(mx, my, this.x, this.y) <= 17; }
}
class Wire { constructor(from, to, type = selectedWireType, m = null) { this.from = from; this.to = to; this.type = type; const x = m || materialDe(from.id, to.id); this.c = x.c; this.s = x.s; } }
class EquipoObra {
  constructor(q) { Object.assign(this, { q, id: q.id, tipo: q.tipo, o: {}, label: q.nombre, x: q.x, y: q.y, w: q.w, h: q.h, initialW: q.w, initialH: q.h, est: {}, dice: q.dice || "", potencia: q.potencia, rotulo: q.rotulo, interactive: false }); this.nodes = q.bornes.map((n) => new Borne(n, this)); this.n = Object.fromEntries(this.nodes.map((n) => [n.q.clave, n])); this.dinamico = Boolean(q.marca);
    this.nodes.forEach((n) => { if (!(n.q.clave in this)) this[n.q.clave] = n; Object.defineProperty(n, "potentials", { value: { get size() { return circuitAnalysis.tiene && circuitAnalysis.tiene(n.id) ? 1 : 0; } } }); }); } // el contactor busca sus bornes por nombre
  get active() { return Boolean(this.t1 && this.a1 && circuitAnalysis.tiene && circuitAnalysis.tiene(this.t1.id)); }
  get closed() { return !this.q.corta || (tension && !this.abrio); }
  get abrio() { const m = circuitAnalysis.medidor; return (m && m.avisos && m.avisos[this.id]) || ""; } // un diferencial que siente la fuga corta de verdad
  get on() { return tension && Boolean(this.q.luz) && this.nodes.some((n) => circuitAnalysis.tiene && circuitAnalysis.tiene(n.id)); }
  get lectura() { return tension ? circuitAnalysis.medidor : null; }
  get aviso() { if (tension && this.abrio) return this.abrio; if (ob.avisa) { const d = ob.avisa(this.q, est.ajustes); if (d !== undefined) return d; } const v = est.ajustes[this.id]; return this.q.corta && v && v.cal ? `${v.cal} A${v.curva ? `, curva ${v.curva}` : ""}` : ""; }
  onPress() {}
  move(x, y) { this.x = x; this.y = y; this.nodes.forEach((n) => { n.x = x + n.dx; n.y = y + n.dy; }); }
  contains(mx, my) { return Math.abs(mx - this.x) <= this.w / 2 && Math.abs(my - this.y) <= this.h / 2; }
}
// El tipo y la sección del conductor los pone el tramo; el color lo elige quien cablea
function materialDe(a, b) { const comp = (x) => x.split(".")[0], par = [comp(a), comp(b)].sort().join(), s = ob.sol.find((q) => [q.a, q.b].sort().join() === [a, b].sort().join()) || ob.sol.find((q) => [comp(q.a), comp(q.b)].sort().join() === par) || ob.sol.find((q) => [q.a, q.b].some((x) => x === a || x === b)) || ob.sol[0]; return H.material(ob, s); }
const recordar = () => { historia.push(cablesDe()); if (historia.length > 200) historia.shift(); }, repetido = (a, b) => wires.some((w) => (w.from === a && w.to === b) || (w.from === b && w.to === a)), cablesDe = () => wires.map((w) => ({ a: w.from.id, b: w.to.id, c: w.c, s: w.s, k: w.type })), tenderDe = (l) => l.flatMap((w) => { const [a, b] = [w.a, w.b].map((id) => nodes.find((n) => n.id === id)); return a && b && H.COLORES[w.k] ? [new Wire(a, b, w.k, w)] : []; });
const bornesGuia = () => (ayuda && ayuda.p.tipo === "cable" ? [ayuda.p.s.a, ayuda.p.s.b].map((id) => nodes.find((n) => n.id === id)) : []);

// Se llama en cada cambio del tablero. Si los cables cambiaron, corta la tensión: no se cablea con la caja viva
function analizarCircuito() {
  if (!ob) return; const antes = JSON.stringify(est.cables), ahora = cablesDe(), cambio = JSON.stringify(ahora) !== antes; est.cables = ahora; if (cambio) { const viva = tension; tension = false; alCambiar(); if (viva && lab.modo === "falla") decir("Corté la tensión antes de que metieras la mano. Cuando termines, revisa y la vuelvo a dar."); } pintarTablero();
}
function pintarTablero() {
  const o = ob, m = EM.medidor(lab, est), r = H.redes(o, est.cables, [...(o.cerrados ? o.cerrados(o, est.cables) : CalculoLaboratorios.cierra(o, Object.keys((m && m.avisos) || {}))), ...(o.puentes || [])]), fases = new Set((o.fuentes || []).map((k) => r(k))), tiene = (id) => tension && fases.has(r(id)), malos = new Set(((fallo && fallo.ve) ? fallo.obs.culpables || [] : ayuda && ayuda.p.tipo === "quita" ? [ayuda.p.i] : []).map((i) => wires[i]).filter(Boolean));
  circuitAnalysis = { tiene, medidor: m, culpables: malos, culpable: [...malos][0] || null, vivos: new Set(tension ? wires.filter((w) => fases.has(r(w.from.id))) : []), cargas: new Map() };
}
function loadLevel(id) {
  lab = LB.porId(id) || LB.LISTA[0]; const caja = EM.esCaja(lab); est = memoria.est[lab.id] ? JSON.parse(JSON.stringify(memoria.est[lab.id])) : EM.inicio(lab); fallo = ayuda = null; historia = []; draggingFrom = draggingComponent = null; ob = caja ? EM.hoja(lab) : null; tension = caja && (lab.modo === "falla" || lab.modo === "decide") && est.cables.length > 0;
  $("terreno").hidden = caja; $("simulator-canvas").hidden = !caja; $("barra-cables").hidden = !caja;
  if (caja) { components = ob.comps.map((x) => new EquipoObra(x)); nodes = components.flatMap((c) => c.nodes); activeLevel = { id: lab.id, headline: lab.t, objective: lab.objetivo }; wires = []; wires = tenderDe(est.cables); if (listoP5) { resizeCanvas(ob.ancho, ob.alto); document.querySelector("#simulator-canvas canvas").style.setProperty("aspect-ratio", `${width} / ${height}`); } trazado.clave = ""; pintarTablero(); if (terreno3d) terreno3d.ocultar(); }
  else { components = []; nodes = []; wires = []; activeLevel = { id: lab.id, headline: lab.t }; if (!terreno3d && typeof Escenas3D !== "undefined") terreno3d = Escenas3D.montar($("terreno"), { mover: (v) => elegir(v), soltar: () => guardar(), tocar: (k) => enfocar(k) }, { motor: EM, escenas: TALLER.escenas() }); if (terreno3d) terreno3d.mostrar(lab, est); else $("terreno").textContent = "Este equipo no puede mostrar 3D. Los datos y la revisión funcionan igual."; }
  escribir(); if (location.hash.slice(1) !== lab.id) history.replaceState(null, "", `#${lab.id}`);
}

/* ---------- Lo elegido ---------- */

const leer = (k) => { if (!ob) return est[k]; const [a, c] = k.split("."); return (est.ajustes[a] || {})[c]; };
function elegir(v) { // { campo: valor, … }, desde el panel o desde la escena
  const c = EM.campos(lab); let cambio = false; Object.entries(v).forEach(([k, x]) => { const q = c.find((z) => z.k === k); if (!q) return; if (q.min !== undefined) x = Math.min(q.max, Math.max(q.min, Math.round(x / q.paso) * q.paso)), x = Number(x.toFixed(3)); if (leer(k) === x) return; cambio = true; if (ob) { const [a, b] = k.split("."); est.ajustes[a] = { ...(est.ajustes[a] || {}), [b]: x }; } else est[k] = x; }); if (!cambio) return; alCambiar(); mostrarCampos(); if (ob) { pintarTablero(); refrescar(); } else if (terreno3d) terreno3d.actualizar(est);
}
function alCambiar() { fallo = ayuda = null; memoria.est[lab.id] = est; guardar(); $("resultado").replaceChildren(); $("resultado").className = "resultado"; $("pista").textContent = "Pista"; if (!ob && terreno3d) terreno3d.actualizar(est); marcar(); }
const refrescar = () => { if (typeof Tablero3D !== "undefined" && Tablero3D.vista) Tablero3D.vista.actualizar(); };
function enfocar(k) { const f = document.querySelector(`[data-campo="${k}"]`); if (!f) return; if (f.closest("details")) f.closest("details").open = true; document.querySelectorAll(".campo.foco").forEach((o) => o.classList.remove("foco")); f.classList.add("foco"); f.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); const i = f.querySelector("input:checked") || f.querySelector("input"); if (i) i.focus({ preventScroll: true }); if (terreno3d && !ob) terreno3d.enfocar(k); }

/* ---------- Panel ---------- */

const valorDe = (c, v) => `${num(+v, 2)}${c.u ? ` ${c.u}` : ""}`;
function escribirCampos() {
  const casos = lab.caso.casos; $("campos").replaceChildren(...EM.campos(lab).map((c) => {
    if (c.op || c.si) { const ops = c.op || [[true, "Sí"], [false, "No"]], f = crea("fieldset", { className: "campo" }, crea("legend", {}, casos && c.k[0] === "d" ? `${c.caso + 1}. ${c.t}` : c.t), casos && c.k[0] === "d" ? crea("ul", { className: "ve" }, casos[c.caso].ve.map((t) => crea("li", {}, t))) : null, crea("div", { className: "opciones" }, ops.map(([v, t]) => { const i = crea("input", { type: "radio", name: c.k, value: String(v) }); i.addEventListener("change", () => { elegir({ [c.k]: v }); if (terreno3d && !ob) terreno3d.enfocar(c.k); }); return crea("label", {}, i, t); }))); f.dataset.campo = c.k; return f; }
    const r = crea("input", { type: "range", id: `c-${c.k}`, min: c.min, max: c.max, step: c.paso }), salida = crea("output"), mueve = (s) => () => { const v = leer(c.k); elegir({ [c.k]: EM.puesto(v) ? +v + s * c.paso : +r.value }); }, menos = crea("button", { type: "button", ariaLabel: `Menos: ${c.t}` }, "−"), mas = crea("button", { type: "button", ariaLabel: `Más: ${c.t}` }, "+"); menos.addEventListener("click", mueve(-1)); mas.addEventListener("click", mueve(1)); r.addEventListener("input", () => elegir({ [c.k]: +r.value }));
    const d = crea("div", { className: "campo" }, crea("label", { htmlFor: r.id }, c.t, salida), crea("div", { className: "regla" }, menos, r, mas)); d.dataset.campo = c.k; return d;
  }));
  // En los de montar una caja todo viene elegido: queda plegado, y a la vista solo el resumen
  if (ob && lab.modo === "monta") { const l = [...$("campos").children], d = crea("details", { className: "elegido" }, crea("summary", {}, "Lo que ya está elegido"), l); $("campos").replaceChildren(d); }
  mostrarCampos();
}
function mostrarCampos() { EM.campos(lab).forEach((c) => { const f = document.querySelector(`[data-campo="${c.k}"]`), v = leer(c.k); if (c.op || c.si) f.querySelectorAll("input").forEach((i) => { i.checked = EM.puesto(v) && i.value === String(v); }); else { const r = f.querySelector("input"), hay = EM.puesto(v); r.value = hay ? v : (c.min + c.max) / 2; f.querySelector("output").textContent = hay ? valorDe(c, v) : "Por definir"; f.querySelector(".regla").classList.toggle("vacia", !hay); } }); }
function marcar() { const m = new Set(fallo && fallo.ve ? fallo.obs.map((q) => q.de).filter(Boolean) : ayuda && ayuda.p.k ? [ayuda.p.k] : []); document.querySelectorAll("[data-campo]").forEach((f) => f.classList.toggle("mal", m.has(f.dataset.campo))); if (!ob && terreno3d) terreno3d.actualizar(est, m); if (ob) { pintarTablero(); refrescar(); } }
const decir = (t) => { $("resultado").className = "resultado"; $("resultado").replaceChildren(crea("p", {}, t)); };

/* ---------- Revisar, pista y respuesta ---------- */

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
function revisar() {
  const obs = EM.revisar(lab, est), caja = $("resultado"); ayuda = null; $("pista").textContent = "Pista"; if (ob) { tension = Boolean(obs.anda); }
  if (!obs.length) { fallo = null; if (!memoria.hechos.includes(lab.id)) { memoria.hechos.push(lab.id); guardar(); } tension = Boolean(ob); marcar(); rotular(); caja.className = "resultado bien"; const sig = LB.LISTA[lab.n], b = sig && crea("button", { type: "button", className: "button ready" }, `Seguir con «${sig.t}»`); if (b) b.addEventListener("click", () => abrir(sig.id)); caja.replaceChildren(crea("h3", {}, "Resuelto"), crea("p", {}, lab.cierre), b || ""); $("exporta").hidden = false; return; }
  // En los de falla se cuentan los errores y sus consecuencias, sin decir cuáles son
  const errores = obs.filter((q) => q.tipo !== "falta" || q.clave === "sin-tierra"), faltan = obs.filter((q) => !errores.includes(q)), oculta = lab.modo === "falla"; fallo = { obs, ve: !oculta }; marcar(); caja.className = "resultado"; const l = [];
  if (errores.length) l.push(crea("h3", {}, oculta ? `${errores.length === 1 ? "Queda" : "Quedan"} ${plural(errores.length, "error", "errores")}` : `${plural(errores.length, "cosa por corregir", "cosas por corregir")}`), oculta ? crea("p", {}, "Esto es lo que provocan. Busca de dónde viene cada uno.") : "", crea("ol", {}, errores.map((q) => crea("li", {}, oculta ? q.pasa : [crea("b", {}, q.t), crea("span", {}, q.pasa), crea("small", {}, q.punto)]))));
  if (faltan.length) l.push(crea("h3", {}, faltan.length > 4 ? (ob ? `Faltan ${faltan.length} conexiones o datos` : `Faltan ${faltan.length} datos`) : "Todavía falta"), faltan.length > 4 ? crea("p", {}, `Sigue por aquí: ${H.minus(faltan[0].t)}`) : crea("ol", {}, faltan.map((q) => crea("li", {}, q.t)))); caja.replaceChildren(...l);
}
// Primer toque: qué está mal o qué sigue. Segundo toque: lo hace
function pista() {
  if (ayuda) { hacer(ayuda.p); return; } const p = EM.siguiente(lab, est); if (!p) { revisar(); return; } fallo = null; ayuda = { p }; marcar(); const c = p.k && EM.campos(lab).find((q) => q.k === p.k), o = p.obs, que = p.tipo === "cable" ? `Une ${H.delBorne(ob, p.s.a)} con ${H.delBorne(ob, p.s.b)}, en ${H.COLORES[p.m.k][0].toLowerCase()}. Los dos bornes están marcados.` : p.tipo === "quita" ? `Hay un cable que no va: está marcado en amarillo.` : `Mira «${c ? c.t : ""}».`;
  $("resultado").className = "resultado"; $("resultado").replaceChildren(crea("h3", {}, que), ...(o && o.tipo !== "falta" ? [crea("p", {}, o.t), crea("small", {}, o.punto)] : c && c.punto ? [crea("p", {}, `Lo define el ${c.punto}.`)] : [])); $("pista").textContent = "Hazlo por mí"; if (p.k) enfocar(p.k); if (ob) refrescar();
}
function hacer(p) {
  if (p.tipo === "campo") { const c = EM.campos(lab).find((q) => q.k === p.k), t = c.op ? (c.op.find(([v]) => String(v) === String(p.v)) || [0, ""])[1] : c.si ? (p.v ? "Sí" : "No") : valorDe(c, p.v); elegir({ [p.k]: p.v }); decir(`${c.t}: ${t}.`); return; }
  recordar(); if (p.tipo === "quita") wires = wires.filter((_, i) => i !== p.i); else if (p.tipo === "cable") { const [a, b] = [p.s.a, p.s.b].map((id) => nodes.find((n) => n.id === id)); wires.push(new Wire(a, b, p.m.k, p.m)); } trazado.clave = ""; analizarCircuito(); refrescar(); decir(p.tipo === "quita" ? "Retiré ese cable." : "Tendí ese cable.");
}
function reiniciar() { delete memoria.est[lab.id]; guardar(); abrir(lab.id); }

/* ---------- Textos de la página ---------- */

function rotular() {
  const n = memoria.hechos.length; $("avance").textContent = n ? `${n} de ${TOTAL} laboratorios resueltos` : TALLER.saludo;
  $("temas").replaceChildren(...LB.TEMAS.map((t, i) => { const b = crea("button", { type: "button" }, `${i + 1}. ${t.t}`, crea("i", { ariaHidden: "true" }, LB.deTema(i).map((l) => crea("b", { className: memoria.hechos.includes(l.id) ? "si" : "" })))); b.setAttribute("aria-pressed", String(lab.tema === i)); b.setAttribute("aria-label", `${i + 1}. ${t.t}: ${LB.deTema(i).filter((l) => memoria.hechos.includes(l.id)).length} de 3 resueltos`); b.addEventListener("click", () => { if (lab.tema !== i) abrir((LB.deTema(i).find((l) => !memoria.hechos.includes(l.id)) || LB.deTema(i)[0]).id); }); return b; }));
  $("pasos-lab").replaceChildren(...LB.deTema(lab.tema).map((l) => { const b = crea("button", { type: "button", className: memoria.hechos.includes(l.id) ? "hecho" : "" }, crea("span", {}, `${l.n}. ${LB.MODOS[l.modo]}`), crea("b", {}, l.t)); b.setAttribute("aria-pressed", String(l === lab)); b.addEventListener("click", () => { if (l !== lab) abrir(l.id); }); return b; }));
}
function escribir() {
  rotular(); const t = LB.TEMAS[lab.tema]; $("lab-lugar").textContent = `Laboratorio ${lab.n}, ${lab.lugar}`; $("lab-titulo").textContent = lab.t; $("lab-historia").textContent = lab.historia; $("lab-objetivo").textContent = lab.objetivo; escribirCampos(); $("resultado").className = "resultado"; $("resultado").replaceChildren(); $("pista").textContent = "Pista"; $("exporta").hidden = !memoria.hechos.includes(lab.id) || !EM.listo(lab, est); $("exporta").querySelector("p").textContent = "";
  const marcado = memoria.terreno[t.id] || []; $("guia").replaceChildren(crea("h2", {}, `Guía: ${t.t.toLowerCase()}`),
    crea("div", {}, crea("h3", {}, "Paso a paso"), crea("ol", {}, TALLER.laminas.pasos(lab).map((p) => crea("li", {}, p)))), crea("div", {}, crea("h3", {}, "Qué llevar"), crea("ul", {}, t.materiales.map((m) => crea("li", {}, m)))),
    crea("div", {}, crea("h3", {}, "Lo que pide la norma"), crea("dl", {}, t.norma.flatMap(([p, x]) => [crea("dt", {}, p), crea("dd", {}, x)]))), crea("div", {}, crea("h3", {}, "Para hacerlo en terreno"), crea("ul", { className: "terreno-lista" }, t.terreno.map((x, i) => { const c = crea("input", { type: "checkbox", checked: marcado.includes(i) }); c.addEventListener("change", () => { const s = new Set(memoria.terreno[t.id] || []); if (c.checked) s.add(i); else s.delete(i); memoria.terreno[t.id] = [...s]; guardar(); }); return crea("li", {}, crea("label", {}, c, x)); }))));
}
function abrir(id) { loadLevel(id); $("lab-titulo").focus({ preventScroll: true }); $("lab-titulo").closest("section").scrollIntoView({ block: "start", behavior: "auto" }); }

/* ---------- Plano 2D, con p5 ---------- */

function syncColors() { const r = getComputedStyle(document.documentElement); Object.entries({ bg: "--bg", panel: "--panel", line: "--line", text: "--text", muted: "--muted", cyan: "--cyan", amber: "--amber", red: "--red", green: "--green" }).forEach(([k, v]) => { COLORS[k] = r.getPropertyValue(v).trim(); }); }
function draw() { if (!ob) return; background(COLORS.bg); dibujarPlano(LAPIZ); bornesGuia().forEach((n) => { noFill(); stroke(COLORS.green); strokeWeight(3); circle(n.x, n.y, 30); }); if (draggingFrom) { stroke(COLORS.cyan); strokeWeight(3); line(draggingFrom.x, draggingFrom.y, mouseX, mouseY); } }
function setup() {
  syncColors(); pixelDensity(Math.min(window.devicePixelRatio || 1, 2)); createCanvas(1300, 800).parent("simulator-canvas"); textFont("IBM Plex Sans"); listoP5 = true;
  document.querySelectorAll(".wire-tool").forEach((b) => b.addEventListener("click", () => { selectedWireType = b.dataset.wireType; document.querySelectorAll(".wire-tool").forEach((q) => { q.classList.toggle("active", q === b); q.setAttribute("aria-pressed", String(q === b)); }); }));
  $("undo-wire").addEventListener("click", () => { if (!historia.length) return; wires = tenderDe(historia.pop()); trazado.clave = ""; analizarCircuito(); refrescar(); }); $("revisar").addEventListener("click", revisar); $("pista").addEventListener("click", pista); $("reiniciar").addEventListener("click", reiniciar); $("campos").addEventListener("submit", (e) => e.preventDefault()); $("campos").addEventListener("focusin", (e) => { const f = e.target.closest("[data-campo]"); if (f && terreno3d && !ob) terreno3d.enfocar(f.dataset.campo); });
  $("bajar-manual").addEventListener("click", async () => { const p = $("manual-dice"), b = $("bajar-manual"); if (b.disabled) return; b.disabled = true; p.textContent = "Escribiendo el manual."; await new Promise((r) => setTimeout(r, 30)); try { await TALLER.laminas.manual(); p.textContent = `Listo: ${TALLER.laminas.archivoManual}.`; } catch (e) { p.textContent = "No se pudo escribir el manual. Recarga la página e inténtalo otra vez."; throw e; } finally { b.disabled = false; } });
  addEventListener("hashchange", () => { const id = location.hash.slice(1); if (id !== lab.id && LB.porId(id)) loadLevel(id); }); loadLevel(location.hash.slice(1) || (LB.LISTA.find((l) => !memoria.hechos.includes(l.id)) || LB.LISTA[0]).id);
}
const fuera = () => !ob || (typeof Tablero3D !== "undefined" && Tablero3D.estado.activo) || mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height; // en 3D manda tablero3d.js
function mousePressed(e) {
  if (fuera() || (e && e.target.tagName !== "CANVAS")) return; const n = nodes.find((q) => q.isHovered(mouseX, mouseY));
  if (selectedWireType === "eraser") { const w = n ? null : cableBajo(mouseX, mouseY), q = wires.filter((x) => (n ? x.from !== n && x.to !== n : x !== w)); if (q.length !== wires.length) { recordar(); wires = q; analizarCircuito(); } return false; }
  if (n) { if (draggingFrom && draggingFrom !== n) tender(n); else draggingFrom = n; return false; } draggingFrom = null; return false;
}
function tender(n) { if (!repetido(draggingFrom, n)) { recordar(); wires.push(new Wire(draggingFrom, n)); analizarCircuito(); } draggingFrom = null; }
function mouseReleased() { if (draggingFrom && !fuera()) { const n = nodes.find((q) => q.isHovered(mouseX, mouseY)); if (n && n !== draggingFrom) tender(n); else if (!n) draggingFrom = null; } }

const exporta = Laminas.conectar($("exporta"), () => TALLER.laminas.proyecto(lab, est, { components, nodes, wires }), undefined, undefined, null);
