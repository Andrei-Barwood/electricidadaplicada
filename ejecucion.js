/* Página del simulador de ejecución. La obra y su revisión están en calculo-ejecucion.js; el plano 2D, en plano-equipos.js, y el tablero 3D,
   en tablero3d.js y aparatos3d.js, que leen nodes, wires, components y activeLevel. La práctica se guarda aparte del proyecto. */
const J = CalculoEjecucion, COLORS = {}, TINTES = Object.fromEntries(Object.entries(J.COLORES).map(([k, [, c]]) => [k, c])), CABLES = { L: TINTES.azul, L1: TINTES.azul, L2: TINTES.negro, L3: TINTES.rojo, N: TINTES.blanco, PE: TINTES.verde, ...TINTES };
let nodes = [], wires = [], components = [], activeLevel = null, circuitAnalysis = { culpable: null, culpables: new Set(), vivos: new Set(), cargas: new Map() };
let selectedWireType = "azul", draggingFrom = null, draggingComponent = null, dragOffset = { x: 0, y: 0 }, movido = false, historia = [], pointer = { x: 0, y: 0 };
let ob = null, est = J.nuevo(), modo = "guiado", mano = { c: "THHN", s: 3.31, k: "azul" }, revision = null, paso = null, vista = null, disparados = new Set(), evento = null;

class Borne {
  constructor(q, dueno) { Object.assign(this, { q, id: q.id, label: q.letrero, papel: q.papel, dueno, radius: 9, dx: q.dx, dy: q.dy, initialDx: q.dx, initialDy: q.dy, x: dueno.x + q.dx, y: dueno.y + q.dy }); }
  isHovered(mx, my) { return dist(mx, my, this.x, this.y) <= 17; }
}
// El cable toma el tipo, la sección y el color que se tienen en la mano
class Wire { constructor(from, to, type = mano.k, m = mano) { this.from = from; this.to = to; this.type = type; this.c = m.c; this.s = m.s; } }
class EquipoObra {
  constructor(q) { Object.assign(this, { q, id: q.id, tipo: q.tipo, o: {}, label: q.nombre, x: q.x, y: q.y, w: q.w, h: q.h, initialW: q.w, initialH: q.h, est: {}, dice: { tm1: "1 polo", tm2: "2 polos", tm3: "3 polos", tm4: "4 polos", id2: "Diferencial", id4: "Diferencial" }[q.tipo] || "" }); this.nodes = q.bornes.map((n) => new Borne(n, this)); this.n = Object.fromEntries(this.nodes.map((n) => [n.q.clave, n])); this.interactive = Boolean(q.corta) || q.tipo.startsWith("red"); }
  get closed() { return Boolean(est.cerrados[this.id]); }
  get on() { const c = circuitAnalysis.cargas.get(this.id); return Boolean(c && c.on); }
  get potencia() { return this.q.potencia; }
  get aviso() { if (disparados.has(this.id)) return "Disparó"; if (this.tipo.startsWith("red")) return this.closed ? "Con tensión" : ""; const x = ob.prots.find((p) => p.id === this.id), v = x && est.prot[x.id]; const c = circuitAnalysis.cargas.get(this.id); if (c && c.alta) return `${Math.round(c.maxima)} V`; return !x ? "" : v && v.in ? (x.clase === "tm" ? `${v.curva || "?"} ${v.in} A` : `${v.in} A, ${v.sens ? J.sens(v.sens) : "?"}`) : "Por elegir"; }
  onPress() { if (this.interactive) maniobrar(this.id); }
  move(x, y) { this.x = x; this.y = y; this.nodes.forEach((n) => { n.x = x + n.dx; n.y = y + n.dy; }); }
  contains(mx, my) { return Math.abs(mx - this.x) <= this.w / 2 && Math.abs(my - this.y) <= this.h / 2; }
}
const Component = EquipoObra; // nombre que espera plano2d.js

/* ---------- Estado ---------- */

const $ = (id) => document.getElementById(id), CLAVE = "ea-ejecucion", A = CalculoAlimentadores, escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; } };
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify({ ...leer(), modo, obras: { ...leer().obras, [ob.id]: est } })); } catch (e) { /* sin almacenamiento */ } }
const cablesDe = () => wires.map((w) => ({ a: w.from.id, b: w.to.id, c: w.c, s: w.s, k: w.type })), tenderDe = (l) => { trazado.clave = ""; return l.flatMap((w) => { const [a, b] = [w.a, w.b].map((id) => nodes.find((n) => n.id === id)); return a && b && A.CABLES[w.c] && J.COLORES[w.k] ? [new Wire(a, b, w.k, w)] : []; }); }; // son cables nuevos: el recorrido 2D se vuelve a trazar

// Antes de cualquier cambio en el montaje. Si había tensión, se corta y queda como falta grave
function tocar() { est.revisada = false; if (!est.cerrados.emp) { evento = null; return; } est.cerrados.emp = false; est.graves += 1; evento = ["grave", "Tocaste la obra con tensión. Corté el empalme: en terreno esa descarga es tuya."]; }
function recordar() { historia.push(cablesDe()); if (historia.length > 200) historia.shift(); tocar(); }
const repetido = (a, b) => wires.some((w) => (w.from === a && w.to === b) || (w.from === b && w.to === a));

function maniobrar(id) {
  const sube = !est.cerrados[id]; est.cerrados[id] = sube; disparados.delete(id); evento = null; if (id === "emp" && sube && !est.revisada) est.sinRevisar = true;
  est.cables = cablesDe(); $("lectura").textContent = ""; if (!sube) return;
  // Lo que dispara queda abajo. Se repite por si al abrir uno aparece otra falla
  for (let i = 0; i < 6; i++) { const s = J.energizar(ob, est); if (!s.abre.length) break; s.abre.forEach((d) => { est.cerrados[d] = false; disparados.add(d); }); const l = s.abre.map((d) => (d === "emp" ? "la protección del empalme" : J.quien(ob, d))), q = l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}` : l[0]; evento = evento || ["falla", s.corto ? `${s.corto.tierra ? "Fase a tierra" : "Cortocircuito"}: abrió ${q}.` : `Abrió ${q}: lo que sale por el diferencial no vuelve por él.`]; }
  if (evento) return; const q = [...J.energizar(ob, est).cargas], alta = q.filter(([, c]) => c.alta), dos = q.filter(([, c]) => c.faltan && c.maxima > 1);
  if (alta.length) evento = ["falla", `Neutro abierto: ${alta.map(([k, c]) => `${J.nombre(ob, k)} recibe ${Math.round(c.maxima)} V`).join(", ")}. Se quema, y ninguna protección abre.`]; else if (dos.length) evento = ["falla", `${dos.map(([k]) => J.nombre(ob, k)).join(", ")}: le falta una fase.`];
}

function analizarCircuito() {
  if (!ob) return; est.cables = cablesDe(); revision = J.revisar(ob, est); const a = J.avance(ob, est, revision), malos = new Set([...(modo === "guiado" || vista ? revision.culpables : [])].map((i) => wires[i])), calor = est.cerrados.emp ? revision.calor.map((i) => wires[i]) : [];
  paso = J.siguiente(ob, est, revision); circuitAnalysis = { culpable: null, culpables: new Set([...malos, ...calor]), vivos: new Set([...a.sim.vivos].map((i) => wires[i])), cargas: a.sim.cargas, avance: a, calor }; circuitAnalysis.culpable = [...circuitAnalysis.culpables][0] || null; if (a.completa && !est.hecha) { est.hecha = true; guardar(); rotularObras(); } guardar(); escribir(); mostrarGuia();
}
// En el plano deslizable, el borne donde parte el cable queda a la vista
let guiado = "";
function mostrarGuia() { const g = bornesGuia(), k = g.map((n) => n.id).join(); if (k === guiado) return; guiado = k; if (!g.length || typeof Plano2D === "undefined" || !Plano2D.activo) return; const c = $("simulator-canvas"), [a, b] = g.map((n) => n.x * Plano2D.escala), medio = Math.abs(a - b) < c.clientWidth - 90 ? (a + b) / 2 : a; c.scrollTo({ left: medio - c.clientWidth / 2, behavior: quieto.matches ? "auto" : "smooth" }); }
const bornesGuia = () => (modo === "guiado" && paso && paso.tipo === "cable" && selectedWireType !== "eraser" ? [paso.s.a, paso.s.b].map((id) => nodes.find((n) => n.id === id)) : []);

/* ---------- Textos ---------- */

const frase = (id) => J.delBorne(ob, id);
function escribirPaso() {
  const caja = $("paso"), { etapas, completa } = circuitAnalysis.avance, [n, m] = Object.values(etapas).reduce((s, [a, b]) => [s[0] + a, s[1] + b], [0, 0]); caja.dataset.tipo = completa ? "listo" : paso.tipo; $("cuenta").textContent = `${n} de ${m}`; let t = "", d = "", b = "";
  if (completa) { t = "Obra terminada"; d = "Todo tiene tensión, tierra y protección, y nada quedó por corregir."; }
  else if (modo === "libre") { t = "Monta la obra a tu manera"; d = "Cuando quieras saber cómo va, toca Revisar."; }
  else if (paso.tipo === "corregir") { t = paso.obs.t; d = `${paso.obs.pasa} ${paso.obs.punto}.`; b = paso.obs.clave === "con-tension" ? '<button type="button" class="button" data-hacer="entendido">Entendido</button>' : paso.obs.clave === "sin-revisar" ? '<button type="button" class="button" data-hacer="revisar">Revisar</button>' : paso.obs.refs.length ? '<button type="button" class="button" data-hacer="quitar">Quitar ese cable</button>' : paso.obs.clave === "equilibrio" ? '<button type="button" class="button" data-hacer="reparto">Ir al reparto</button>' : /gabinete|bandeja/.test(paso.obs.clave) ? '<button type="button" class="button" data-hacer="gabinete">Ir al gabinete</button>' : '<button type="button" class="button" data-hacer="proteccion">Ir a las protecciones</button>'; }
  else if (paso.tipo === "reparto") { const x = J.reparto(ob.p0, paso.bien); t = "Reparte los circuitos entre las tres fases"; d = `Que ninguna cargue mucho más que otra. La plantilla deja ${x.I.map((i) => num(i)).join(", ")} A. RIC N°10, 5.1.1.5.`; b = '<button type="button" class="button" data-hacer="reparto">Ir al reparto</button> <button type="button" class="button secondary" data-hacer="plantilla">Usar el de la plantilla</button>'; }
  else if (paso.tipo === "gabinete") { t = `Elige un gabinete de ${paso.bien.modulos} módulos${paso.bien.bandeja ? ", con bandejas" : ""}`; d = `Los aparatos ocupan ${ob.modulos}, y se deja un 25 % libre para ampliar: ${J.reserva(ob)} o más. RIC N°02, 6.1.16.`; b = '<button type="button" class="button" data-hacer="gabinete">Ir al gabinete</button>'; }
  else if (paso.tipo === "rotulo") { t = `Rotula ${J.quien(ob, paso.id)}`; d = "Cada automático lleva su número y lo que alimenta. RIC N°02, 5.3.7."; b = '<button type="button" class="button" data-hacer="proteccion">Ir al rótulo</button>'; }
  else if (paso.tipo === "proteccion") { t = `${paso.x.nombre}: elige ${J.textoProt(paso.x, paso.bien)}`; d = paso.x.clase === "tm" ? "La corriente cuida al cable. La curva deja pasar la partida de la carga y abre ante una falla." : "Compara lo que sale con lo que vuelve. Si falta corriente, se está yendo por tierra o por alguien."; b = '<button type="button" class="button" data-hacer="proteccion">Ir a esa protección</button>'; }
  else if (paso.tipo === "cable") { t = `Une ${frase(paso.s.a)} con ${frase(paso.s.b)}`; d = `Cable ${J.textoMaterial(paso.m)}${paso.m.ducto ? `, en ducto de ${paso.m.ducto} mm` : ""}.`; b = mano.c === paso.m.c && mano.s === paso.m.s && mano.k === paso.m.k && selectedWireType !== "eraser" ? "" : '<button type="button" class="button" data-hacer="tomar">Tomar ese cable</button>'; if (paso.replica) { d += ` Es igual a ${J.nombre(ob, paso.replica)}, que ya está listo.`; b += ` <button type="button" class="button" data-replica="${paso.replica}|${paso.s.tramo}">Replicar</button>`; } }
  else if (paso.tipo === "revisar") { t = "Revisa antes de dar tensión"; d = "Mira colores, bornes y protecciones, y compáralos con la obra. RIC N°19, 6.1."; b = '<button type="button" class="button" data-hacer="revisar">Revisar</button>'; }
  else if (paso.tipo === "subir") { t = `Sube ${J.quien(ob, paso.id)}`; d = paso.id === "emp" ? "Con todo lo demás abajo, la tensión llega solo hasta la general." : paso.id === "tmg" && ob.tri ? "Antes, comprueba el orden de las fases con el secuencímetro. RIC N°19, 7.9." : "De la llegada hacia las cargas, uno a la vez: si algo dispara, sabes cuál fue."; b = '<button type="button" class="button" data-hacer="subir">Subir</button>'; }
  $("paso-titulo").textContent = t; $("paso-detalle").textContent = d; $("paso-boton").innerHTML = b;
}
const GRUPOS = [["grave", "Falta grave"], ["mal", "Está mal"], ["norma", "Funciona, pero no cumple"], ["falta", "Falta"]];
function escribirRevision() {
  const l = vista, c = $("resultado"); if (!l) { c.innerHTML = `<p class="suave">${historia.length && modo === "libre" ? "Cambiaste el montaje. Revisa otra vez para ver cómo va." : "Aún no revisas la obra."}</p>`; return; }
  c.innerHTML = l.length ? GRUPOS.map(([k, n]) => { const q = l.filter((o) => o.tipo === k); return q.length ? `<h3 class="g-${k}">${n}: ${q.length}</h3><ul>${q.map((o) => `<li><strong>${escapar(o.t)}</strong> ${escapar(o.pasa)} <small>${o.punto}</small></li>`).join("")}</ul>` : ""; }).join("") : '<p class="bien">Sin observaciones. El montaje cumple y puedes dar tensión.</p>';
}
function escribir() {
  const { etapas } = circuitAnalysis.avance, conT = Boolean(est.cerrados.emp); $("etapas").innerHTML = J.ETAPAS.map(([k, n]) => { const [a, b] = etapas[k]; return `<li class="${a === b ? "ok" : paso.etapa === k ? "ahora" : ""}"><span>${n}</span> <b>${a} de ${b}</b></li>`; }).join("");
  escribirPaso(); escribirRevision(); escribirFases(); $("evento").textContent = evento ? evento[1] : circuitAnalysis.calor.length ? "Hay conductores calentándose: van marcados en el tablero." : ""; $("evento").dataset.tipo = evento ? evento[0] : ""; $("tension").textContent = conT ? "Cortar tensión" : "Dar tensión"; $("tension").setAttribute("aria-pressed", String(conT));
  ob.prots.forEach((x) => { const b = document.querySelector(`[data-sube="${x.id}"]`), si = Boolean(est.cerrados[x.id]); b.textContent = disparados.has(x.id) ? "Rearmar" : si ? "Bajar" : "Subir"; b.setAttribute("aria-label", `${b.textContent} ${x.nombre}`); });
  const cargas = [...circuitAnalysis.cargas]; $("cargas").innerHTML = cargas.map(([id, c]) => {
    const l = J.iguales(ob, id).filter((o) => ob.sol.some((s) => (s.tramo === o || s.b === `tm-${o}.iL`) && revision.pend.includes(s))), si = l.length && J.listo(ob, est, id, revision); return `<li class="${c.alta ? "alta" : c.on ? "on" : ""}"><span>${escapar(J.nombre(ob, id))}</span> <b>${c.carcasa && conT ? "Carcasa con tensión" : c.alta ? `${Math.round(c.maxima)} V, se quema` : c.faltan && c.maxima > 1 ? "Le falta una fase" : c.on ? (c.tierra ? "Con tensión" : "Con tensión, sin tierra") : c.maxima > 20 ? `${Math.round(c.V)} V, no alcanza` : "Sin tensión"}</b>${si ? `<button type="button" class="button secondary" data-replica="${id}|${l.join(",")}">Replicar en ${l.length === 1 ? escapar(J.nombre(ob, l[0])) : `${l.length} iguales`}</button>` : ""}</li>`; }).join("");
  $("modulos").value = String((est.gabinete || {}).modulos || ""); $("bandeja").checked = Boolean((est.gabinete || {}).bandeja);
}

/* ---------- Las tres fases ---------- */

const num = (v) => v.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), COLOR_FASE = ["azul", "negro", "rojo"];
function escribirFases() {
  $("fases").hidden = !ob.tri; if (!ob.tri) return; const x = J.reparto(ob.p0, est.fases || {}), bien = J.reparto(ob.p0, J.fasesDe(ob.p0)), s = circuitAnalysis.avance.sim, viva = est.cerrados.emp && (s.I[0] || s.I[1] || s.I[2]), I = viva ? [...s.I, s.IN] : [...x.I, x.N], tope = Math.max(...bien.I, ...I) * 1.15;
  $("reparto").innerHTML = x.sueltos.map((c) => `<li><span>${escapar(c.nombre)}${c.cuantos > 1 ? ` (${c.cuantos})` : ""} <small>${num(c.i)} A</small></span><span role="group" aria-label="Fase de ${escapar(c.nombre)}">${COLOR_FASE.map((k, i) => `<button type="button" class="wire-tool" data-fase="${c.id}|L${i + 1}" aria-pressed="${c.fase === `L${i + 1}`}"><i class="swatch" style="background:${TINTES[k]}"></i> ${i + 1}</button>`).join("")}</span></li>`).join("");
  $("medidores").innerHTML = ["Fase 1", "Fase 2", "Fase 3", "Neutro"].map((n, i) => `<div><dt>${n}</dt><dd><i style="width:${Math.min(100, (I[i] / tope) * 100).toFixed(1)}%;background:${TINTES[[...COLOR_FASE, "blanco"][i]]}"></i></dd><b>${num(I[i])} A</b></div>`).join("");
  $("desvio").textContent = `${viva ? "Medido con la obra energizada." : x.faltan ? `Faltan ${x.faltan} por repartir.` : `La fase más cargada está ${num(x.desvio * 100)} % sobre el promedio. En la plantilla, ${num(bien.desvio * 100)} %.`}`;
}
// Cambiar el reparto cambia el tablero: se conserva solo lo que no depende de las fases
function repartir(fases) {
  const l = cablesDe(), queda = l.filter((w) => [w.a, w.b].every((b) => ["emp", "ele", "tmg", "pe"].includes(b.split(".")[0]))); if (JSON.stringify(fases) === JSON.stringify(est.fases || {})) return; if (queda.length < l.length && !confirm("Cambiar el reparto borra el cableado del tablero y de los circuitos. ¿Lo cambias?")) return;
  tocar(); est.fases = fases; est.cables = queda; const guarda = evento; armarObra(); evento = guarda; historia = []; analizarCircuito();
}
function medirSecuencia() { est.cables = cablesDe(); const { orden, llegan } = J.secuencia(ob, est, $("punto").value), n = llegan.filter(Boolean).length; $("lectura").textContent = !est.cerrados.emp ? "Sin tensión: da tensión al empalme para medir." : !n ? "No llega tensión a ese punto. Sube lo que está antes." : orden === 0 ? `Lee ${llegan.map((x) => x || "–").join("-")}: ${n < 3 ? "falta una fase" : "hay una fase repetida"}.` : `Lee ${llegan.join("-")}: orden ${orden > 0 ? "directo" : "inverso. Un motor giraría al revés"}.`; }

/* ---------- Cable en la mano y protecciones ---------- */

const opcion = (v, t, x) => `<option value="${v}"${String(v) === String(x) ? " selected" : ""}>${t}</option>`;
function escribirMano() {
  const S = A.serie(mano.c).S.filter((s) => s <= 26); if (!S.includes(mano.s)) mano.s = S.reduce((m, s) => (Math.abs(s - mano.s) < Math.abs(m - mano.s) ? s : m));
  $("cable").innerHTML = Object.entries(A.CABLES).map(([k, c]) => opcion(k, c.nombre, mano.c)).join(""); $("seccion").innerHTML = S.map((s) => opcion(s, A.nombreSeccion(mano.c, s, true), mano.s)).join("");
  document.querySelectorAll("[data-color]").forEach((b) => b.setAttribute("aria-pressed", String(selectedWireType !== "eraser" && b.dataset.color === mano.k))); $("borrador").setAttribute("aria-pressed", String(selectedWireType === "eraser"));
}
function tomar(m) { mano = { ...mano, ...m }; selectedWireType = mano.k; escribirMano(); escribirPaso(); if (Tablero3D.vista) Tablero3D.vista.actualizar(); }
function escribirProtecciones() {
  $("modulos").innerHTML = opcion("", "Elige", "") + J.GABINETES.map((m) => opcion(m, `${m} módulos`, "")).join("");
  $("protecciones").innerHTML = ob.prots.map((x) => { const v = est.prot[x.id] || {}, tm = x.clase === "tm", el = (k, t, l) => `<label>${t}<select data-prot="${x.id}|${k}"><option value="">Elige</option>${l.map(([a, b]) => opcion(a, b, v[k])).join("")}</select></label>`;
    return `<li id="prot-${x.id}"><strong>${escapar(x.nombre)}</strong>${el("in", "Corriente", (tm ? J.CORRIENTES : J.NOMINALES).map((a) => [a, `${a} A`]))}${tm ? el("curva", "Curva", J.CURVAS.map((c) => [c, c])) : el("sens", "Sensibilidad", J.SENSIBLES[x.id === "idg" ? "general" : "circuito"].map((s) => [s, J.sens(s)]))}${x.tramo && x.id !== "tmg" && tm ? `<label>Rótulo<select data-rotulo="${x.id}"><option value="">Elige</option>${ob.circuitos.map((c, i) => opcion(c.t.id, `C${i + 1} ${escapar(c.t.nombre)}`, (est.rotulos || {})[x.id])).join("")}</select></label>` : "<span></span>"}<button type="button" class="button secondary" data-sube="${x.id}"></button></li>`; }).join("");
}

/* ---------- Carga y mandos ---------- */

// Repite un circuito terminado en los que piden lo mismo
function replicar(de, destinos) { if (!J.listo(ob, est, de, revision)) return; recordar(); destinos.forEach((a) => { const q = J.replicar(ob, est, de, a); wires.push(...tenderDe(q.cables)); est.prot[`tm-${a}`] = q.prot; est.cables = cablesDe(); }); vista = null; escribirProtecciones(); analizarCircuito(); }
function rotularObras() { const h = leer().obras || {}; $("obra").innerHTML = J.OBRAS.map((id) => { const t = Plantillas.LISTA.find((x) => x.id === id); return opcion(id, `${t.nombre}${(h[id] || {}).hecha ? " ✓" : ""}`, ob.id); }).join(""); }
let plantilla = null;
// Arma la obra con el reparto de fases elegido y vuelve a poner los cables guardados
function armarObra() {
  const t = plantilla, K = { C: CalculoCargas, A: CalculoAlimentadores, K: CalculoCortocircuito, T: CalculoTierra, I: CalculoIluminacion, E: CalculoEmergencia, R: CalculoRecintos, S: CalculoAscensores, W: CalculoPiscinas };
  ob = J.obra(Plantillas.armar(t, K), t, est.fases || null); components = ob.comps.map((q) => new EquipoObra(q)); nodes = components.flatMap((c) => c.nodes); activeLevel = { id: t.id, headline: ob.nombre, marco: ob.marco }; draggingFrom = draggingComponent = null; vista = null; disparados = new Set(); wires = tenderDe(est.cables || []);
  resizeCanvas(ob.ancho, ob.alto); $("defaultCanvas0").style.setProperty("aspect-ratio", `${width} / ${height}`); if (typeof windowResized === "function") windowResized(); escribirProtecciones(); if (ob.tri) $("punto").innerHTML = ob.comps.filter((c) => c.tipo === "barras" || c.tipo === "equipo3" || c.id === "tmg").map((c) => opcion(c.id, c.id === "tmg" ? "Entrada del general" : escapar(c.nombre), "bg")).join("");
}
function loadLevel(id) {
  plantilla = Plantillas.LISTA.find((x) => x.id === id && J.OBRAS.includes(id)) || Plantillas.LISTA.find((x) => x.id === J.OBRAS[0]); const g = (leer().obras || {})[plantilla.id]; est = { ...J.nuevo(), ...(g || {}) }; est.cerrados = { ...est.cerrados, emp: false }; historia = []; evento = null; // al volver, la obra está siempre sin tensión
  armarObra(); rotularObras(); history.replaceState(null, "", `#${ob.id}`); $("obra-texto").textContent = `${plantilla.texto} ${ob.kw.toLocaleString("es-CL", { maximumFractionDigits: 1 })} kW, ${ob.circuitos.length} circuitos${ob.tri ? ", trifásica" : ""}.`; $("lectura").textContent = ""; analizarCircuito();
}
function hacer(que) {
  if (que === "tomar") return tomar(paso.m); if (que === "revisar") { est.revisada = true; est.sinRevisar = false; est.cables = cablesDe(); vista = J.revisar(ob, est).obs.filter((o) => o.tipo !== "falta" || o.etapa !== "energia"); analizarCircuito(); if (vista.length || modo === "libre") $("t-revision").scrollIntoView({ block: "center" }); return; }
  if (que === "subir") { maniobrar(paso.id); return analizarCircuito(); } if (que === "entendido") { est.graves = 0; evento = null; return analizarCircuito(); }
  if (que === "quitar") { const l = new Set(paso.obs.refs.map((i) => wires[i])); recordar(); wires = wires.filter((w) => !l.has(w)); vista = null; return analizarCircuito(); }
  if (que === "plantilla") return repartir(J.fasesDe(ob.p0)); if (que === "reparto") { $("fases").scrollIntoView({ block: "center" }); const b = $("reparto").querySelector("button"); if (b) b.focus({ preventScroll: true }); return; }
  if (que === "gabinete") { $("gabinete").scrollIntoView({ block: "center" }); return $("modulos").focus({ preventScroll: true }); }
  if (que === "proteccion") { const id = paso.tipo === "rotulo" ? paso.id : paso.x ? paso.x.id : (ob.prots.find((x) => paso.obs.t.startsWith(x.nombre)) || ob.prots[0]).id, n = $(`prot-${id}`); n.scrollIntoView({ block: "center" }); n.querySelector(paso.tipo === "rotulo" ? "[data-rotulo]" : "select").focus({ preventScroll: true }); }
}
function syncColors() { const r = getComputedStyle(document.documentElement); Object.entries({ bg: "--bg", panel: "--panel", line: "--line", text: "--text", muted: "--muted", cyan: "--cyan", amber: "--amber", red: "--red", green: "--green" }).forEach(([k, v]) => { COLORS[k] = r.getPropertyValue(v).trim(); }); }
function setup() {
  syncColors(); pixelDensity(Math.min(window.devicePixelRatio || 1, 2)); createCanvas(1300, 900).parent("simulator-canvas"); textFont("IBM Plex Sans"); modo = leer().modo === "libre" ? "libre" : "guiado";
  $("colores").innerHTML = Object.entries(J.COLORES).map(([k, [n, c]]) => `<button type="button" class="wire-tool" data-color="${k}"><i class="swatch" style="background:${c}"></i> ${n}</button>`).join(""); escribirMano(); const marcarModo = () => document.querySelectorAll("[data-modo-obra]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modoObra === modo))); marcarModo();
  $("cable").addEventListener("change", (e) => tomar({ c: e.target.value })); $("seccion").addEventListener("change", (e) => tomar({ s: +e.target.value }));
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset; if (d.color) tomar({ k: d.color }); if (d.hacer) hacer(d.hacer); if (d.fase) { const [id, k] = d.fase.split("|"); repartir({ ...(est.fases || {}), [id]: k }); const v = document.querySelector(`[data-fase="${d.fase}"]`); if (v) v.focus({ preventScroll: true }); } if (d.replica) { const [de, a] = d.replica.split("|"); replicar(de, a.split(",")); } if (d.sube) { maniobrar(d.sube); analizarCircuito(); } if (d.modoObra) { modo = d.modoObra; vista = null; marcarModo(); analizarCircuito(); }
  });
  $("obra").addEventListener("change", (e) => loadLevel(e.target.value)); addEventListener("hashchange", () => { const id = location.hash.slice(1); if (id !== ob.id && J.OBRAS.includes(id)) loadLevel(id); });
  $("modulos").addEventListener("change", (e) => { tocar(); est.gabinete = { ...est.gabinete, modulos: +e.target.value || "" }; vista = null; analizarCircuito(); }); $("bandeja").addEventListener("change", (e) => { tocar(); est.gabinete = { ...est.gabinete, bandeja: e.target.checked }; vista = null; analizarCircuito(); });
  document.addEventListener("change", (e) => { const rot = e.target.dataset.rotulo; if (rot) { est.revisada = false; est.rotulos = { ...est.rotulos, [rot]: e.target.value }; vista = null; analizarCircuito(); return; } const d = e.target.dataset.prot; if (!d) return; const [id, k] = d.split("|"); tocar(); est.prot[id] = { ...est.prot[id], [k]: k === "in" ? +e.target.value || "" : e.target.value }; vista = null; analizarCircuito(); });
  $("borrador").addEventListener("click", () => { selectedWireType = selectedWireType === "eraser" ? mano.k : "eraser"; escribirMano(); escribirPaso(); }); $("undo-wire").addEventListener("click", () => { if (!historia.length) return; const l = historia.pop(); tocar(); wires = tenderDe(l); vista = null; analizarCircuito(); });
  $("medir").addEventListener("click", medirSecuencia); $("revisar").addEventListener("click", () => hacer("revisar")); $("tension").addEventListener("click", () => { maniobrar("emp"); analizarCircuito(); });
  $("nuevo").addEventListener("click", () => { if (wires.length && !confirm("¿Empezar de nuevo? Se borra el montaje de esta obra.")) return; est = J.nuevo(); historia = []; evento = null; armarObra(); analizarCircuito(); });
  $("theme-toggle").addEventListener("click", () => { const d = document.documentElement; d.setAttribute("data-theme", d.getAttribute("data-theme") === "day" ? "night" : "day"); syncColors(); }); loadLevel(location.hash.slice(1));
}

/* ---------- Mouse en el plano 2D. El dedo lo maneja plano2d.js ---------- */

function draw() {
  background(COLORS.bg); const m = ob.marco; stroke(COLORS.muted); strokeWeight(2); noFill(); rectMode(CENTER); rect(m.x, m.y, m.w, m.h, 12); dibujarPlano(LAPIZ); components.forEach((c) => { const t = c.aviso; if (!t) return; textSize(12); const w = textWidth(t) + 14, y = c.y + c.h / 2 + 24; noStroke(); fill(COLORS.line); rectMode(CENTER); rect(c.x, y, w, 19, 5); LAPIZ.texto(t, c.x, y, 12); });
  bornesGuia().forEach((n) => { noFill(); stroke(COLORS.green); strokeWeight(3); circle(n.x, n.y, 30 + (quieto.matches ? 0 : Math.sin(frameCount * 0.1) * 4)); }); if (draggingFrom) { stroke(COLORS.cyan); strokeWeight(3); line(draggingFrom.x, draggingFrom.y, mouseX, mouseY); }
}
const componentAt = (x, y) => components.find((c) => c.contains(x, y)), fuera = () => (typeof Tablero3D !== "undefined" && Tablero3D.estado.activo) || mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height;
const rememberWires = () => recordar(), quitarCables = (quedan) => { if (quedan.length === wires.length) return; recordar(); wires = quedan; vista = null; analizarCircuito(); };
function tender(n) { if (!repetido(draggingFrom, n)) { recordar(); wires.push(new Wire(draggingFrom, n)); vista = null; analizarCircuito(); } draggingFrom = null; }
function mousePressed(e) {
  if (fuera() || (e && e.target.tagName !== "CANVAS")) return; const n = nodes.find((q) => q.isHovered(mouseX, mouseY));
  if (selectedWireType === "eraser") { const w = n ? null : cableBajo(mouseX, mouseY); quitarCables(wires.filter((q) => (n ? q.from !== n && q.to !== n : q !== w))); return false; }
  if (n) { if (draggingFrom && draggingFrom !== n) tender(n); else draggingFrom = n; return false; }
  draggingFrom = null; draggingComponent = componentAt(mouseX, mouseY) || null; movido = false; if (draggingComponent) dragOffset = { x: mouseX - draggingComponent.x, y: mouseY - draggingComponent.y }; return false;
}
function mouseDragged() { if (!draggingComponent || fuera()) return; if (!movido && dist(mouseX - dragOffset.x, mouseY - dragOffset.y, draggingComponent.x, draggingComponent.y) < 5) return; movido = true; draggingComponent.move(mouseX - dragOffset.x, mouseY - dragOffset.y); return false; }
function mouseReleased() { if (draggingComponent) { if (!movido && draggingComponent.interactive) { draggingComponent.onPress(); analizarCircuito(); } draggingComponent = null; } else if (draggingFrom && !fuera()) { const n = nodes.find((q) => q.isHovered(mouseX, mouseY)); if (n && n !== draggingFrom) tender(n); } }
