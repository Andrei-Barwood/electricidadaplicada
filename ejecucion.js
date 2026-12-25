/* Página del simulador de ejecución. Una obra tiene varias hojas: los tableros, en calculo-ejecucion.js, y lo que se monta aparte, en calculo-hojas.js y
   los motores que lo usan. calculo-montaje.js dice cuáles son. raiz es lo guardado de la obra y est, lo de la hoja abierta; el plano 2D, en plano-equipos.js, y el tablero 3D,
   en tablero3d.js y aparatos3d.js, que leen nodes, wires, components y activeLevel. La práctica se guarda aparte del proyecto. */
const J = CalculoEjecucion, H = CalculoHojas, MO = CalculoMontaje, COLORS = {}, TINTES = Object.fromEntries(Object.entries(J.COLORES).map(([k, [, c]]) => [k, c])), CABLES = { L: TINTES.azul, L1: TINTES.azul, L2: TINTES.negro, L3: TINTES.rojo, N: TINTES.blanco, PE: TINTES.verde, M: "#8E9BB5", ...TINTES };
let nodes = [], wires = [], components = [], activeLevel = null, circuitAnalysis = { culpable: null, culpables: new Set(), vivos: new Set(), cargas: new Map() };
let selectedWireType = "azul", draggingFrom = null, draggingComponent = null, dragOffset = { x: 0, y: 0 }, movido = false, historia = [], pointer = { x: 0, y: 0 };
let ob = null, X = J, raiz = J.nuevo(), est = raiz, plan = [], hoja = "general", din = null, leido = null, reloj = null, modo = "guiado", mano = { c: "THHN", s: 3.31, k: "azul" }, revision = null, paso = null, vista = null, disparados = new Set(), evento = null;

class Borne {
  constructor(q, dueno) { Object.assign(this, { q, id: q.id, label: q.letrero, papel: q.papel, dueno, radius: 9, dx: q.dx, dy: q.dy, initialDx: q.dx, initialDy: q.dy, x: dueno.x + q.dx, y: dueno.y + q.dy }); }
  isHovered(mx, my) { return dist(mx, my, this.x, this.y) <= 17; }
}
// El cable toma el tipo, la sección y el color que se tienen en la mano
class Wire { constructor(from, to, type = mano.k, m = mano) { this.from = from; this.to = to; this.type = type; this.c = m.c; this.s = m.s; if (m.n > 1) this.n = m.n; } }
class EquipoObra {
  constructor(q) { Object.assign(this, { q, id: q.id, tipo: q.tipo, o: {}, label: q.nombre, x: q.x, y: q.y, w: q.w, h: q.h, initialW: q.w, initialH: q.h, est: {}, dice: { tm1: "1 polo", tm2: "2 polos", tm3: "3 polos", tm4: "4 polos", id2: "Diferencial", id4: "Diferencial" }[q.tipo] || "" }); this.nodes = q.bornes.map((n) => new Borne(n, this)); this.n = Object.fromEntries(this.nodes.map((n) => [n.q.clave, n])); this.interactive = Boolean(q.corta) || q.tipo.startsWith("red"); if (q.dice) this.dice = q.dice; if (ob.H) { this.momentaneo = Boolean(q.momentaneo); this.btnType = q.nc ? "NC" : "NO"; this.nodes.forEach((n) => { if (!(n.q.clave in this)) this[n.q.clave] = n; Object.defineProperty(n, "potentials", { value: { get size() { return circuitAnalysis.tiene && circuitAnalysis.tiene(n.id) ? 1 : 0; } } }); }); if (["pulsador"].includes(q.tipo)) this.pressed = false; if (["contactor", "contactor4", "rele", "temporizador", "piloto", "motor", "variador"].includes(q.tipo)) Object.assign(this, { dinamico: true, active: false, tripped: false, coilEnergized: false, contactsActive: false, lit: false, running: false, powered: false, direction: 0, frequency: 0, targetFreq: 0 }); if (q.tipo === "temporizador") this.delayMs = 1000 * ((est.ajustes.kt || {}).t || 0); Object.assign(this, q.inicial || {}); } }
  get closed() { return Boolean(est.cerrados[this.id]); }
  get on() { const c = circuitAnalysis.cargas.get(this.id); return Boolean(c && c.on); }
  get potencia() { return this.q.potencia; }
  get aviso() { if (this.estado) return this.estado; if (disparados.has(this.id)) return "Disparó"; if (this.tipo.startsWith("red")) return this.closed ? "Con tensión" : ""; const x = ob.prots.find((p) => p.id === this.id), v = x && est.prot[x.id]; const c = circuitAnalysis.cargas.get(this.id); if (c && c.alta) return `${Math.round(c.maxima)} V`; return !x ? "" : v && v.in ? (x.clase === "tm" ? `${v.curva || "?"} ${v.in} A` : x.clase === "id" ? `${v.in} A, ${v.sens ? J.sens(v.sens) : "?"}` : `${num(v.in)} A`) : "Por elegir"; }
  disparar(v) { if (din && Boolean(din.trip) !== v) mandar("trip"); }
  onPress() { if (this.momentaneo) pulsar(this.id, true); else if (this.interactive) maniobrar(this.id); }
  move(x, y) { this.x = x; this.y = y; this.nodes.forEach((n) => { n.x = x + n.dx; n.y = y + n.dy; }); }
  contains(mx, my) { return Math.abs(mx - this.x) <= this.w / 2 && Math.abs(my - this.y) <= this.h / 2; }
}
const Component = EquipoObra; // nombre que espera plano2d.js

/* ---------- Estado ---------- */

const $ = (id) => document.getElementById(id), CLAVE = "ea-ejecucion", A = CalculoAlimentadores, escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; } };
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify({ ...leer(), modo, obras: { ...leer().obras, [plantilla.id]: raiz } })); } catch (e) { /* sin almacenamiento */ } }
const cablesDe = () => wires.map((w) => ({ a: w.from.id, b: w.to.id, c: w.c, s: w.s, k: w.type, ...(w.n ? { n: w.n } : {}) })), tenderDe = (l) => { trazado.clave = ""; return l.flatMap((w) => { const [a, b] = [w.a, w.b].map((id) => nodes.find((n) => n.id === id)); return a && b && J.tipoDe(w.c) && J.COLORES[w.k] ? [new Wire(a, b, w.k, w)] : []; }); }; // son cables nuevos: el recorrido 2D se vuelve a trazar

// Antes de cualquier cambio en el montaje. Si había tensión, se corta y queda como falta grave
function tocar() { est.revisada = false; if (!est.cerrados.emp) { evento = null; return; } est.cerrados.emp = false; est.graves += 1; evento = ["grave", "Tocaste la obra con tensión. Corté el empalme: en terreno esa descarga es tuya."]; }
function recordar() { historia.push(cablesDe()); if (historia.length > 200) historia.shift(); tocar(); }
const repetido = (a, b) => wires.some((w) => (w.from === a && w.to === b) || (w.from === b && w.to === a));

function maniobrar(id) {
  const V = ob.H && ob.vivo && ob.vivo(), traba = V && V.traba && din && !est.cerrados[id] && V.traba(din, id); if (traba) { evento = ["falla", traba]; return; }
  const sube = !est.cerrados[id]; est.cerrados[id] = sube; disparados.delete(id); evento = null; if (id === "emp" && sube && !est.revisada) est.sinRevisar = true;
  est.cables = cablesDe(); $("lectura").textContent = ""; if (ob.H) return mover(); if (!sube) return;
  // Lo que dispara queda abajo. Se repite por si al abrir uno aparece otra falla
  for (let i = 0; i < 6; i++) { const s = J.energizar(ob, est); if (!s.abre.length) break; s.abre.forEach((d) => { est.cerrados[d] = false; disparados.add(d); }); const l = s.abre.map((d) => (d === "emp" ? J.cabecera(ob) : J.quien(ob, d))), q = l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}` : l[0]; evento = evento || ["falla", s.corto ? `${s.corto.tierra ? "Fase a tierra" : "Cortocircuito"}: abrió ${q}.` : `Abrió ${q}: lo que sale por el diferencial no vuelve por él.`]; }
  if (evento) return; const q = [...J.energizar(ob, est).cargas], alta = q.filter(([, c]) => c.alta), dos = q.filter(([, c]) => c.faltan && c.maxima > 1);
  if (alta.length) evento = ["falla", `Neutro abierto: ${alta.map(([k, c]) => `${J.nombre(ob, k)} recibe ${Math.round(c.maxima)} V`).join(", ")}. Se quema, y ninguna protección abre.`]; else if (dos.length) evento = ["falla", `${dos.map(([k]) => J.nombre(ob, k)).join(", ")}: le falta una fase.`];
}

function analizarCircuito() {
  if (!ob) return; est.cables = cablesDe(); revision = X.revisar(ob, est); const a = X.avance(ob, est, revision); if (ob.H) { a.sim = simHoja(); } const malos = new Set([...(modo === "guiado" || vista ? revision.culpables : [])].map((i) => wires[i])), calor = est.cerrados.emp ? revision.calor.map((i) => wires[i]) : [];
  paso = X.siguiente(ob, est, revision); circuitAnalysis = { tiene: a.sim.tiene, culpable: null, culpables: new Set([...malos, ...calor]), vivos: new Set([...a.sim.vivos].map((i) => wires[i])), cargas: a.sim.cargas, avance: a, calor }; circuitAnalysis.culpable = [...circuitAnalysis.culpables][0] || null; if (a.completa && !est.hecha) { est.hecha = true; guardar(); rotularObras(); rotularHojas(); } est.avance = Object.values(a.etapas).reduce((s, [n, m]) => [s[0] + n, s[1] + m], [0, 0]); guardar(); escribir(); escribirMapa(); mostrarGuia();
}
// En el plano deslizable, el borne donde parte el cable queda a la vista
let guiado = "";
function mostrarGuia() { const g = bornesGuia(), k = g.map((n) => n.id).join(); if (k === guiado) return; guiado = k; if (!g.length || typeof Plano2D === "undefined" || !Plano2D.activo) return; const c = $("simulator-canvas"), [a, b] = g.map((n) => n.x * Plano2D.escala), medio = Math.abs(a - b) < c.clientWidth - 90 ? (a + b) / 2 : a; c.scrollTo({ left: medio - c.clientWidth / 2, behavior: quieto.matches ? "auto" : "smooth" }); }
const bornesGuia = () => (modo === "guiado" && paso && paso.tipo === "cable" && selectedWireType !== "eraser" ? [paso.s.a, paso.s.b].map((id) => nodes.find((n) => n.id === id)).filter(Boolean) : []);

/* ---------- Textos ---------- */

const frase = (id) => X.delBorne(ob, id);
function escribirPaso() {
  const caja = $("paso"), { etapas, completa } = circuitAnalysis.avance, [n, m] = Object.values(etapas).reduce((s, [a, b]) => [s[0] + a, s[1] + b], [0, 0]); caja.dataset.tipo = completa ? "listo" : paso.tipo; $("cuenta").textContent = `${n} de ${m}`; let t = "", d = "", b = "";
  if (completa) { const s = plan.find((h) => !MO.lista(raiz, h.id)), l = MO.iguales(plan, hoja).filter((h) => !MO.lista(raiz, h.id)); t = s ? `${ob.H ? ob.nombre : plan.length > 1 ? plan.find((h) => h.id === hoja).nombre : "Obra"}: listo` : "Obra terminada"; d = s ? `Queda por montar: ${plan.filter((h) => !MO.lista(raiz, h.id)).length} de ${plan.length} partes de la obra.` : "Todo tiene tensión, tierra y protección, y nada quedó por corregir."; b = `${l.length ? `<button type="button" class="button" data-hacer="iguales">Repetir en ${l.length === 1 ? escapar(l[0].nombre) : `las ${l.length} iguales`}</button> ` : ""}${s ? `<button type="button" class="button${l.length ? " secondary" : ""}" data-hoja="${s.id}">Seguir con ${escapar(H.minus(s.nombre))}</button>` : ""}`; }
  else if (modo === "libre") { t = ob.H ? "Móntalo a tu manera" : "Monta la obra a tu manera"; d = "Cuando quieras saber cómo va, toca Revisar."; }
  else if (paso.tipo === "corregir") { t = paso.obs.t; d = `${paso.obs.pasa} ${paso.obs.punto}.`; b = paso.obs.clave === "con-tension" ? '<button type="button" class="button" data-hacer="entendido">Entendido</button>' : paso.obs.clave === "sin-revisar" ? '<button type="button" class="button" data-hacer="revisar">Revisar</button>' : paso.obs.refs.length ? '<button type="button" class="button" data-hacer="quitar">Quitar ese cable</button>' : paso.obs.clave === "equilibrio" ? '<button type="button" class="button" data-hacer="reparto">Ir al reparto</button>' : /^canal|ducto/.test(paso.obs.clave) ? '<button type="button" class="button" data-hacer="canal">Ir a la canalización</button>' : /gabinete|bandeja|medida|cuadro/.test(paso.obs.clave) ? '<button type="button" class="button" data-hacer="gabinete">Ir al gabinete</button>' : `<button type="button" class="button" data-hacer="${ob.H ? "ajuste" : "proteccion"}">Ir a ${ob.H ? "los ajustes" : "las protecciones"}</button>`; if (ob.H && !paso.obs.refs.length && !(ob.ajustes || []).some((x) => paso.obs.t.startsWith(x.nombre) || x.campos.some((c) => c.valida))) b = ""; }
  else if (paso.tipo === "ajuste") { t = `${paso.x.nombre}: ${paso.x.campos.map((c) => (c.numero ? `anota ${H.minus(c.t)}` : c.si ? H.minus(c.t) : `${H.minus(c.t)}, ${(c.opciones.find(([v]) => String(v) === String(paso.bien[c.k])) || [])[1]}`)).join("; ")}`; d = paso.x.d || "Compara el valor con la placa y con lo que va a circular."; b = '<button type="button" class="button" data-hacer="ajuste">Ir a ese ajuste</button>'; }
  else if (paso.tipo === "probar") { t = paso.p.t; d = paso.p.d; b = paso.p.boton ? `<button type="button" class="button" data-prueba="${paso.p.id}">${paso.p.boton}</button>` : ""; }
  else if (paso.tipo === "reparto") { const x = J.reparto(ob.p0, paso.bien); t = "Reparte los circuitos entre las tres fases"; d = `Que ninguna cargue mucho más que otra. La plantilla deja ${x.I.map((i) => num(i)).join(", ")} A. RIC N°10, 5.1.1.5.`; b = '<button type="button" class="button" data-hacer="reparto">Ir al reparto</button> <button type="button" class="button secondary" data-hacer="plantilla">Usar el de la plantilla</button>'; }
  else if (paso.tipo === "canal") { t = `Lleva el subalimentador ${H.minus(A.METODOS[paso.bien.metodo])}${paso.bien.ducto ? `, de ${paso.bien.ducto} mm` : ""}`; d = "El método decide cuánta corriente soporta el cable, y el ducto, si cabe sin dañarse. RIC N°04, 7.16."; b = '<button type="button" class="button" data-hacer="canal">Ir a la canalización</button>'; }
  else if (paso.tipo === "gabinete") { t = `Elige un gabinete de ${paso.bien.modulos} módulos${paso.bien.bandeja ? ", con bandejas" : ""}${paso.bien.medida ? " e instrumentos de medida" : ""}${paso.bien.cuadro ? ", y su cuadro indicador en la puerta" : ""}`; d = `Los aparatos ocupan ${ob.modulos}, y se deja un 25 % libre para ampliar: ${J.reserva(ob)} o más. RIC N°02, 6.1.16.`; b = '<button type="button" class="button" data-hacer="gabinete">Ir al gabinete</button>'; }
  else if (paso.tipo === "rotulo") { t = `Rotula ${J.quien(ob, paso.id)}`; d = "Cada automático lleva su número y lo que alimenta. RIC N°02, 5.3.7."; b = '<button type="button" class="button" data-hacer="proteccion">Ir al rótulo</button>'; }
  else if (paso.tipo === "proteccion") { t = `${paso.x.nombre}: elige ${J.textoProt(paso.x, paso.bien)}`; d = paso.x.clase === "gm" ? "Se regula a la corriente de placa. La zona magnética deja pasar la partida." : paso.x.clase === "sec" ? "Corta todo este tablero. Su corriente es igual o mayor que la de la protección que lo alimenta." : paso.x.clase === "tm" ? "La corriente cuida al cable. La curva deja pasar la partida de la carga y abre ante una falla." : "Compara lo que sale con lo que vuelve. Si falta corriente, se está yendo por tierra o por alguien."; b = '<button type="button" class="button" data-hacer="proteccion">Ir a esa protección</button>'; }
  else if (paso.tipo === "cable") { t = `Une ${frase(paso.s.a)} con ${frase(paso.s.b)}`; d = `Cable ${J.textoMaterial(paso.m)}${paso.m.ducto ? `, en ducto de ${paso.m.ducto} mm` : ""}.`; b = mano.c === paso.m.c && mano.s === paso.m.s && mano.k === paso.m.k && (mano.n || 1) === (paso.m.n || 1) && selectedWireType !== "eraser" ? "" : '<button type="button" class="button" data-hacer="tomar">Tomar ese cable</button>'; if (paso.replica) { d += ` Es igual a ${J.nombre(ob, paso.replica)}, que ya está listo.`; b += ` <button type="button" class="button" data-replica="${paso.replica}|${paso.s.tramo}">Replicar</button>`; } }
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
  const { etapas } = circuitAnalysis.avance, conT = Boolean(est.cerrados.emp); $("etapas").innerHTML = ob.etapas.map(([k, n]) => { const [a, b] = etapas[k]; return `<li class="${a === b ? "ok" : paso.etapa === k ? "ahora" : ""}"><span>${n}</span> <b>${a} de ${b}</b></li>`; }).join("");
  escribirPaso(); escribirRevision(); escribirFases(); $("evento").textContent = evento ? evento[1] : circuitAnalysis.calor.length ? "Hay conductores calentándose: van marcados en el tablero." : ""; $("evento").dataset.tipo = evento ? evento[0] : ""; $("tension").textContent = conT ? "Cortar tensión" : "Dar tensión"; $("tension").setAttribute("aria-pressed", String(conT));
  if (ob.H) { $("canal").hidden = $("falla").hidden = true; escribirVivo(); return; }
  ob.prots.forEach((x) => { const b = document.querySelector(`[data-sube="${x.id}"]`), si = Boolean(est.cerrados[x.id]); b.textContent = disparados.has(x.id) ? "Rearmar" : si ? "Bajar" : "Subir"; b.setAttribute("aria-label", `${b.textContent} ${x.nombre}`); });
  const cargas = [...circuitAnalysis.cargas]; $("cargas").innerHTML = cargas.map(([id, c]) => {
    const l = J.iguales(ob, id).filter((o) => ob.sol.some((s) => (s.tramo === o || s.b === `tm-${o}.iL`) && revision.pend.includes(s))), si = l.length && J.listo(ob, est, id, revision); return `<li class="${c.alta ? "alta" : c.on ? "on" : ""}"><span>${escapar(J.nombre(ob, id))}</span> <b>${c.carcasa && conT ? "Carcasa con tensión" : c.alta ? `${Math.round(c.maxima)} V, se quema` : c.faltan && c.maxima > 1 ? "Le falta una fase" : c.on ? (c.tierra ? "Con tensión" : "Con tensión, sin tierra") : c.maxima > 20 ? `${Math.round(c.V)} V, no alcanza` : "Sin tensión"}</b>${si ? `<button type="button" class="button secondary" data-replica="${id}|${l.join(",")}">Replicar en ${l.length === 1 ? escapar(J.nombre(ob, l[0])) : `${l.length} iguales`}</button>` : ""}</li>`; }).join("");
  $("modulos").value = String((est.gabinete || {}).modulos || ""); $("bandeja").checked = Boolean((est.gabinete || {}).bandeja); $("medida").checked = Boolean((est.gabinete || {}).medida); $("medida").parentElement.hidden = !J.pideMedida(ob); $("cuadro").checked = Boolean((est.gabinete || {}).cuadro); $("cuadro").parentElement.hidden = !J.pideCuadro(ob); escribirCanal(); escribirFalla();
}

/* ---------- Subalimentador y falla provocada ---------- */

function escribirCanal() {
  $("canal").hidden = !ob.canal; if (!ob.canal) return; const v = est.canal || {}, x = J.caidaHasta(ob, revision); $("metodo").innerHTML = opcion("", "Elige", v.metodo) + Object.entries(A.METODOS).map(([k, n]) => opcion(k, n, v.metodo)).join(""); $("ducto").innerHTML = opcion("", "Elige", v.ducto) + J.DIAMETROS.map((d) => opcion(d, `${d} mm`, v.ducto)).join(""); $("ducto").parentElement.hidden = !ob.canal.ducto || (v.metodo && !J.enDucto(v.metodo));
  $("caida").textContent = x ? `Caída de tensión hasta este tablero: ${num(x.total)} %, de los que ${num(x.tramo)} % son de este tramo. Desde el empalme hasta la última carga se admite 5 %.` : "";
}
let ultimaFalla = null;
function escribirFalla() {
  const lista = Boolean(est.cerrados.emp) && !circuitAnalysis.avance.sim.abre.length && !revision.errores.length && !revision.sinElegir.length && ob.circuitos.length > 0; $("falla").hidden = !lista && !ultimaFalla; if ($("falla").hidden) return; const k = $("falla-en").value; $("falla-en").innerHTML = ob.circuitos.map((x) => opcion(x.t.id, escapar(x.t.nombre), k)).join(""); if (!$("falla-tipo").options.length) $("falla-tipo").innerHTML = Object.entries(J.LUGARES).map(([a, n]) => opcion(a, n, "final")).join(""); $("provocar").disabled = !lista;
}
function provocar() {
  const id = $("falla-en").value, x = J.provoca(ob, est, id, $("falla-tipo").value, raiz, revision); if (!x) return; const { D, juntas, quiza } = x; [D, ...juntas].forEach((p) => { if (ob.porId.has(p.aparato)) { est.cerrados[p.aparato] = false; disparados.add(p.aparato); } });
  const lee = (l) => l.map((p) => (p.id === "general" ? "la general" : `la de ${p.nombre}`)).join(" y "), dura = (t) => (t >= 90 ? `${num(t / 60).replace(",0", "")} minutos` : `${num(t).replace(",0", "")} segundos`), tarda = x.instante ? "al instante" : D.min > 0.98 * D.max ? `en ${dura(D.max)} o menos` : `entre ${dura(D.min)} y ${dura(D.max)} después`, quienes = quiza.map((p) => (p.id === "general" ? "la general" : p.nombre)).join(" y "); ultimaFalla = x; analizarCircuito(); dibujarFalla(x);
  $("falla-lee").replaceChildren(...[`${num(x.I)} A en ${D.nombre}. Su protección abre ${tarda}.`, juntas.length ? `También abre ${lee(juntas)}: sus zonas se traslapan, y se apaga todo lo que cuelga de ella.` : quiza.length ? `La falla pasa del límite de selectividad con ${quienes}. Las curvas de la norma no aseguran que aguante${quiza.length > 1 ? "n" : ""}: confírmalo en la tabla de selectividad del fabricante. RIC N°10, 5.1.4.2.` : "Las de arriba no la ven: el resto de la obra sigue con tensión.", "Rearma el circuito para dejar la obra como estaba."].map((t) => Object.assign(document.createElement("p"), { textContent: t })));
}
// Las curvas de la cadena, de la carga hacia el empalme, como bandas entre lo más rápido y lo más lento de la norma
function dibujarFalla(x) {
  const P = x.P, a = P[0].In * 0.8, b = Math.max(x.I * 2, P[P.length - 1].In * 25), T0 = 0.01, T1 = 7200, W = 470, Al = 300, X = (i) => 46 + (W * Math.log(i / a)) / Math.log(b / a), Y = (t) => 12 + (Al * Math.log(T1 / Math.min(T1, Math.max(T0, t)))) / Math.log(T1 / T0), f = (n) => n.toFixed(1); let s = "";
  [[0.01, "0,01 s"], [0.1, "0,1 s"], [1, "1 s"], [10, "10 s"], [60, "1 min"], [600, "10 min"], [3600, "1 h"]].forEach(([t, n]) => { s += `<line class="reja" x1="46" x2="${46 + W}" y1="${f(Y(t))}" y2="${f(Y(t))}"/><text x="41" y="${f(Y(t) + 4)}" text-anchor="end">${n}</text>`; }); for (let p = 0; p < 6; p++) [1, 2, 5].forEach((m) => { const i = m * 10 ** p; if (i > a && i < b) s += `<line class="reja" x1="${f(X(i))}" x2="${f(X(i))}" y1="12" y2="${12 + Al}"/>${m !== 2 ? `<text x="${f(X(i))}" y="${Al + 28}" text-anchor="middle">${i >= 1000 ? `${i / 1000}k` : i}</text>` : ""}`; });
  P.slice().reverse().forEach((p) => { const k = P.indexOf(p), l = CalculoProtecciones.serie(p, a, b, 240).filter((q) => q.min !== Infinity || q.max !== Infinity); if (l.length) s += `<path class="banda b${k}" d="M${l.map((q) => `${f(X(q.I))} ${f(Y(q.max))}`).join("L")}L${l.reverse().map((q) => `${f(X(q.I))} ${f(Y(q.min))}`).join("L")}Z"/>`; });
  s += `<line class="falla" x1="${f(X(x.I))}" x2="${f(X(x.I))}" y1="12" y2="${12 + Al}"/><text class="falla-t" x="${f(X(x.I) - 6)}" y="28" text-anchor="end">Falla ${num(x.I)} A</text>`; $("falla-dibujo").innerHTML = `<svg viewBox="0 0 524 344" role="img" aria-label="Curvas de las protecciones y corriente de falla">${s}</svg>`; $("falla-clave").innerHTML = P.map((p, k) => `<li><i class="b${k}"></i>${escapar(p.nombre)}, ${p.tipo === "M" ? "guardamotor" : `curva ${p.tipo}`} ${num(p.In)} A</li>`).join("");
}

/* ---------- La obra completa ---------- */

function escribirMapa() {
  $("mapa").hidden = plan.length < 2; if (plan.length < 2) return; const g = new Map(); plan.forEach((h) => { if (!g.has(h.grupo)) g.set(h.grupo, []); g.get(h.grupo).push(h); }); $("mapa-cuenta").textContent = `${plan.filter((h) => MO.lista(raiz, h.id)).length} de ${plan.length} partes listas`;
  $("mapa-lista").innerHTML = [...g].map(([n, l]) => `<li><h3>${escapar(n)}</h3><ul>${l.map((h) => { const x = MO.estadoDe(raiz, h.id) || {}, a = x.avance || [0, 1], p = MO.lista(raiz, h.id) ? 100 : Math.min(99, Math.round((a[0] / a[1]) * 100)); return `<li><button type="button" data-hoja="${h.id}"${h.id === hoja ? ' aria-current="true"' : ""}><span>${escapar(h.nombre)}</span> <b class="${p === 100 ? "si" : ""}">${p === 100 ? "Listo" : p ? `${p} %` : "Sin empezar"}</b></button></li>`; }).join("")}</ul></li>`).join("");
}

/* ---------- Las tres fases ---------- */

const num = (v) => v.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), COLOR_FASE = ["azul", "negro", "rojo"];
function escribirFases() {
  $("fases").hidden = ob.H || !ob.tri; if (ob.H || !ob.tri) return; $("reparto").parentElement.hidden = !ob.principal; const x = J.reparto(ob.p0, raiz.fases || {}), bien = J.reparto(ob.p0, J.fasesDe(ob.p0)), s = circuitAnalysis.avance.sim, viva = est.cerrados.emp && (s.I[0] || s.I[1] || s.I[2]), I = viva ? [...s.I, s.IN] : [...x.I, x.N], tope = Math.max(...bien.I, ...I) * 1.15;
  $("reparto").innerHTML = x.sueltos.map((c) => `<li><span>${escapar(c.nombre)}${c.cuantos > 1 ? ` (${c.cuantos})` : ""} <small>${num(c.i)} A</small></span><span role="group" aria-label="Fase de ${escapar(c.nombre)}">${COLOR_FASE.map((k, i) => `<button type="button" class="wire-tool" data-fase="${c.id}|L${i + 1}" aria-pressed="${c.fase === `L${i + 1}`}"><i class="swatch" style="background:${TINTES[k]}"></i> ${i + 1}</button>`).join("")}</span></li>`).join("");
  $("medidores").innerHTML = ["Fase 1", "Fase 2", "Fase 3", "Neutro"].map((n, i) => `<div><dt>${n}</dt><dd><i style="width:${Math.min(100, (I[i] / tope) * 100).toFixed(1)}%;background:${TINTES[[...COLOR_FASE, "blanco"][i]]}"></i></dd><b>${num(I[i])} A</b></div>`).join("");
  $("desvio").textContent = `${viva ? "Medido con la obra energizada." : x.faltan ? `Faltan ${x.faltan} por repartir.` : `La fase más cargada está ${num(x.desvio * 100)} % sobre el promedio. En la plantilla, ${num(bien.desvio * 100)} %.`}`;
}
// Cambiar el reparto cambia el tablero: se conserva solo lo que no depende de las fases
function repartir(fases) {
  const l = cablesDe(), queda = l.filter((w) => [w.a, w.b].every((b) => ["emp", "ele", "tmg", "pe"].includes(b.split(".")[0]))); if (JSON.stringify(fases) === JSON.stringify(raiz.fases || {})) return; const otras = plan.filter((h) => h.clase === "tablero" && h.id !== "general" && MO.estadoDe(raiz, h.id)); if ((queda.length < l.length || otras.length) && !confirm(`Cambiar el reparto borra el cableado ${otras.length ? "de todos los tableros" : "del tablero y de los circuitos"}. ¿Lo cambias?`)) return; otras.forEach((h) => { delete raiz.hojas[h.id]; });
  tocar(); raiz.fases = fases; delete raiz.hecha; est.cables = queda; const guarda = evento; armarObra(); evento = guarda; historia = []; analizarCircuito();
}
function medirSecuencia() { est.cables = cablesDe(); const { orden, llegan } = J.secuencia(ob, est, $("punto").value), n = llegan.filter(Boolean).length; $("lectura").textContent = !est.cerrados.emp ? "Sin tensión: da tensión al empalme para medir." : !n ? "No llega tensión a ese punto. Sube lo que está antes." : orden === 0 ? `Lee ${llegan.map((x) => x || "–").join("-")}: ${n < 3 ? "falta una fase" : "hay una fase repetida"}.` : `Lee ${llegan.join("-")}: orden ${orden > 0 ? "directo" : "inverso. Un motor giraría al revés"}.`; }

/* ---------- Cable en la mano y protecciones ---------- */

const opcion = (v, t, x) => `<option value="${v}"${String(v) === String(x) ? " selected" : ""}>${t}</option>`;
function escribirMano() {
  const S = J.seccionesDe(mano.c), par = ob ? Math.max(1, ...(ob.tramos.length ? ob.tramos.map((x) => x.r.par || 1) : [1])) : 1; $("juego").parentElement.hidden = par < 2; $("juego").innerHTML = [1, 2, 3, 4, 5, 6].map((n) => opcion(n, n, mano.n || 1)).join(""); if (!S.includes(mano.s)) mano.s = S.reduce((m, s) => (Math.abs(s - mano.s) < Math.abs(m - mano.s) ? s : m));
  $("cable").innerHTML = Object.entries(A.CABLES).map(([k, c]) => opcion(k, c.nombre, mano.c)).join("") + opcion("CU", "Pletina de cobre", mano.c); $("seccion").innerHTML = S.map((s) => opcion(s, J.rotuloSeccion(mano.c, s), mano.s)).join("");
  document.querySelectorAll("[data-color]").forEach((b) => b.setAttribute("aria-pressed", String(selectedWireType !== "eraser" && b.dataset.color === mano.k))); $("borrador").setAttribute("aria-pressed", String(selectedWireType === "eraser"));
}
function tomar(m) { mano = { ...mano, ...(m.a || m.c && m.s && m.k ? { n: 1 } : {}), ...m }; selectedWireType = mano.k; escribirMano(); escribirPaso(); if (Tablero3D.vista) Tablero3D.vista.actualizar(); }
function escribirProtecciones() {
  $("modulos").innerHTML = opcion("", "Elige", "") + J.GABINETES.map((m) => opcion(m, `${m} módulos`, "")).join("");
  if (ob.H) return escribirAjustes(); $("protecciones").innerHTML = ob.prots.map((x) => { const v = est.prot[x.id] || {}, tm = x.clase === "tm", tope = Math.max(63, 2.5 * x.bien.in), serie = x.clase === "gm" ? x.regula : (x.clase === "id" ? J.NOMINALES : J.CORRIENTES).filter((a) => a <= tope), el = (k, t, l) => `<label>${t}<select data-prot="${x.id}|${k}"><option value="">Elige</option>${l.map(([a, b]) => opcion(a, b, v[k])).join("")}</select></label>`;
    return `<li id="prot-${x.id}"><strong>${escapar(x.nombre)}</strong>${el("in", x.clase === "gm" ? "Regulación" : "Corriente", serie.map((a) => [a, `${String(a).replace(".", ",")} A`]))}${tm ? el("curva", "Curva", (x.bien.curva === "R" ? ["C", "D", "R"] : J.CURVAS).map((c) => [c, c === "R" ? "R, regulada" : c])) : x.clase !== "id" ? "<span></span>" : el("sens", "Sensibilidad", J.SENSIBLES[x.id === "idg" ? "general" : "circuito"].map((s) => [s, J.sens(s)]))}${x.bien.tipo ? el("tipo", "Tipo", [["AC", "AC"], ["A", "A, inmunizado"]]) : ""}${x.tramo && x.id !== "tmg" && x.clase !== "id" ? `<label>Rótulo<select data-rotulo="${x.id}"><option value="">Elige</option>${ob.circuitos.map((c, i) => opcion(c.t.id, `C${i + 1} ${escapar(c.t.nombre)}`, (est.rotulos || {})[x.id])).join("")}</select></label>` : x.bien.tipo ? "" : "<span></span>"}<button type="button" class="button secondary" data-sube="${x.id}"></button></li>`; }).join("");
}

/* ---------- Carga y mandos ---------- */

/* ---------- Hojas: partidores y otras partes que se montan aparte ---------- */

// Mueve lo que cambia solo: bobinas, contactos, temporizador y rampas. dt en segundos
function mover(dt = 0) {
  const V = ob.vivo && ob.vivo(); if (!V) return; est.cables = cablesDe(); din = din || V.nuevo(ob, est); leido = dt ? V.tiempo(ob, est.cables, est, din, dt) : V.asienta(ob, est.cables, est, din); const f = V.falla(ob, leido, din);
  if (f) { evento = ["falla", f]; est.cerrados.emp = false; din = V.nuevo(ob, est); leido = V.asienta(ob, est.cables, est, din); } V.hitos(ob, est, din, leido).forEach((k) => { est.hechos = { ...est.hechos, [k]: true }; });
}
function simHoja() { if (!leido) mover(); const V = ob.vivo && ob.vivo(), viva = (id) => Boolean(V && leido && V.viva(ob, leido, id, din)); return { vivos: new Set(wires.flatMap((w, i) => (viva(w.from.id) ? [i] : []))), cargas: V && V.cargas && leido ? V.cargas(ob, est, din, leido) : new Map(), tiene: viva }; }
function pulsar(id, v) { if (!ob.H || !din) return; ob.vivo().pulsa(din, id, v); mover(); analizarCircuito(); }
const soltarTodo = () => components.forEach((c) => { if (c.momentaneo && c.pressed) pulsar(c.id, false); });
function latir() { if (!ob || !ob.H || !din || !est.cerrados.emp) return; const antes = JSON.stringify([est.hechos, est.cerrados.emp]); mover(0.25); if (JSON.stringify([est.hechos, est.cerrados.emp]) !== antes) analizarCircuito(); else escribirVivo(); }
let vivoAntes = "";
function escribirVivo() {
  const V = ob.vivo && ob.vivo(); if (!V || !leido) return; const a = V.aparatos(ob, est, din, leido); if (V.cargas) circuitAnalysis.cargas = V.cargas(ob, est, din, leido); components.forEach((c) => { if (a[c.id]) Object.assign(c, a[c.id]); });
  const l = V.lineas(ob, est, din, leido), m = V.mandos(ob, din, est), t = JSON.stringify([l, m, hoja]); if (t === vivoAntes) return; vivoAntes = t;
  $("cargas").innerHTML = l.map(([n, x, k]) => `<li class="${k || ""}"><span>${escapar(n)}</span> <b>${escapar(x)}</b></li>`).join("") + (m.length ? `<li class="mandos">${m.map((q) => `<button type="button" class="button secondary" data-manda="${q.id}">${escapar(q.t)}</button>`).join("")}</li>` : "");
}
function escribirPlanta() { const s = ob.H && ob.planta ? ob.planta(est) : ""; $("planta").hidden = !s; $("planta").innerHTML = s; }
function escribirAjustes() {
  escribirPlanta();
  $("ajustes").innerHTML = ob.ajustes.map((x) => { const v = est.ajustes[x.id] || {}; return `<li id="ajuste-${x.id}"><strong>${escapar(x.nombre)}</strong><div>${x.campos.map((c) => (c.si ? `<label class="casilla"><input type="checkbox" data-ajuste="${x.id}|${c.k}"${v[c.k] ? " checked" : ""} /><span>${escapar(c.t)}</span></label>` : c.numero ? `<label>${escapar(c.t)}<input type="number" min="0" step="any" inputmode="decimal" data-ajuste="${x.id}|${c.k}" value="${v[c.k] || ""}" /></label>` : `<label>${escapar(c.t)}<select data-ajuste="${x.id}|${c.k}"><option value="">Elige</option>${c.opciones.map(([a, b]) => opcion(a, escapar(b), v[c.k])).join("")}</select></label>`)).join("")}</div></li>`; }).join("");
  const h = plan.find((q) => q.id === hoja); $("partida").parentElement.hidden = h.clase !== "partidor"; if (h.clase === "partidor") $("partida").innerHTML = Object.entries(CalculoPartidores.TIPOS).map(([k, n]) => opcion(k, n, h.tipo)).join("");
}
function rotularHojas() {
  const g = new Map(); plan.forEach((h) => { if (!g.has(h.grupo)) g.set(h.grupo, []); g.get(h.grupo).push(h); }); $("hoja").parentElement.hidden = plan.length < 2; $("hoja").innerHTML = [...g].map(([n, l]) => `<optgroup label="${escapar(n)}">${l.map((h) => opcion(h.id, `${escapar(h.nombre)}${MO.lista(raiz, h.id) ? " ✓" : ""}`, hoja)).join("")}</optgroup>`).join("");
}
function abrirHoja(id) { if (ob) est.cables = cablesDe(); est.cerrados.emp = false; evento = null; historia = []; hoja = plan.some((h) => h.id === id) ? id : "general"; armarObra(); history.replaceState(null, "", `#${plantilla.id}${hoja === "general" ? "" : `/${hoja}`}`); analizarCircuito(); if (selectedWireType !== "eraser") escribirMano(); }
// Repite el montaje de esta hoja en las que piden lo mismo. La prueba se hace en cada una
function repetirIguales() { MO.iguales(plan, hoja).filter((h) => !MO.lista(raiz, h.id)).forEach((h) => { raiz.hojas[h.id] = JSON.parse(JSON.stringify({ ...est, cerrados: {}, hechos: {}, hecha: false })); }); const s = plan.find((h) => h.id !== hoja && !MO.lista(raiz, h.id) && MO.iguales(plan, hoja).includes(h)); if (s) abrirHoja(s.id); }
function probar(id) {
  const p = ob.pasos.find((x) => x.id === id); if (p && p.maniobra) { maniobrar(p.maniobra); return analizarCircuito(); }
  if (id === "emp" || ob.dispositivos.includes(id)) { if (!est.cerrados[id]) maniobrar(id); return analizarCircuito(); } const g = { marcha: "s1", parada: "s0" }[id]; if (g) { pulsar(g, true); return setTimeout(() => pulsar(g, false), 350); }
  if (id === "termico" && !din.anduvo) { pulsar("s1", true); setTimeout(() => pulsar("s1", false), 350); let n = 0; const aqui = hoja, espera = setInterval(() => { n += 1; if (aqui !== hoja || n > 240 || !est.cerrados.emp) return clearInterval(espera); if (din.anduvo) { clearInterval(espera); mandar("trip"); } }, 250); return; } mandar({ termico: "trip" }[id] || id);
}
function mandar(id) { evento = null; const V = ob.vivo(); V.manda(din, id, ob, est); mover(); const a = V.aviso && V.aviso(din); if (a) evento = ["grave", a]; analizarCircuito(); }

// Repite un circuito terminado en los que piden lo mismo
function replicar(de, destinos) { if (!J.listo(ob, est, de, revision)) return; recordar(); destinos.forEach((a) => { const q = J.replicar(ob, est, de, a); wires.push(...tenderDe(q.cables)); est.prot[`tm-${a}`] = q.prot; est.cables = cablesDe(); }); vista = null; escribirProtecciones(); analizarCircuito(); }
function rotularObras() { const h = leer().obras || {}; if (plan.length && raiz.toda !== plan.every((x) => MO.lista(raiz, x.id))) { raiz.toda = !raiz.toda; h[plantilla.id] = raiz; guardar(); } const op = (t) => opcion(t.id, `${t.nombre}${(h[t.id] || {}).toda ? " ✓" : ""}`, plantilla.id); $("obra").innerHTML = [["Obras comunes", Plantillas.LISTA], ["Salud", PlantillasSalud.LISTA]].map(([n, l]) => { const q = l.filter((t) => J.OBRAS.includes(t.id)); return q.length ? `<optgroup label="${n}">${q.map(op).join("")}</optgroup>` : ""; }).join(""); }
let plantilla = null;
// Arma la obra con el reparto de fases elegido y vuelve a poner los cables guardados
function armarObra() {
  const t = plantilla, K = { C: CalculoCargas, A: CalculoAlimentadores, K: CalculoCortocircuito, T: CalculoTierra, I: CalculoIluminacion, E: CalculoEmergencia, R: CalculoRecintos, S: CalculoAscensores, W: CalculoPiscinas };
  if (!raiz.p0 || raiz.p0.t !== t.id) Object.defineProperty(raiz, "p0", { value: { t: t.id, p: Plantillas.armar(t, K) }, enumerable: false, configurable: true });
  plan = MO.plan(raiz.p0.p, t, raiz); const h = plan.find((x) => x.id === hoja) || plan[0]; hoja = h.id; ob = h.abre(); X = MO.motor(ob); raiz.hojas = raiz.hojas || {}; est = hoja === "general" ? raiz : (raiz.hojas[hoja] = { ...X.nuevo(), ...(raiz.hojas[hoja] || {}) }); est.cerrados = { ...est.cerrados, emp: false }; din = leido = null; vivoAntes = ""; ultimaFalla = null; $("falla-dibujo").innerHTML = $("falla-clave").innerHTML = $("falla-lee").innerHTML = ""; document.body.dataset.hoja = ob.H ? "hoja" : "tablero"; rotularHojas(); components = ob.comps.map((q) => new EquipoObra(q)); nodes = components.flatMap((c) => c.nodes); activeLevel = { id: `${t.id}/${hoja}`, headline: ob.nombre, marco: ob.marco }; draggingFrom = draggingComponent = null; vista = null; disparados = new Set(); wires = tenderDe(est.cables || []);
  resizeCanvas(ob.ancho, ob.alto); $("defaultCanvas0").style.setProperty("aspect-ratio", `${width} / ${height}`); if (typeof windowResized === "function") windowResized(); escribirProtecciones(); $("t-tablero").textContent = ob.H ? "Ajustes" : "El tablero"; $("t-cargas").textContent = ob.H ? "Lo que pasa" : "Las cargas"; if (ob.tri) $("punto").innerHTML = ob.comps.filter((c) => c.tipo === "barras" || c.tipo === "equipo3" || c.id === "tmg").map((c) => opcion(c.id, c.id === "tmg" ? "Entrada del general" : escapar(c.nombre), "bg")).join("");
}
function loadLevel(todo) {
  const [id, parte] = String(todo || "").split("/"); if (ob && raiz) est.cables = cablesDe(); clearInterval(reloj); reloj = setInterval(latir, 250);
  plantilla = [...Plantillas.LISTA, ...PlantillasSalud.LISTA].find((x) => x.id === id && J.OBRAS.includes(id)) || Plantillas.LISTA.find((x) => x.id === J.OBRAS[0]); const g = (leer().obras || {})[plantilla.id]; raiz = est = { ...J.nuevo(), ...(g || {}) }; hoja = parte || "general"; historia = []; evento = null; // al volver, la obra está siempre sin tensión
  armarObra(); rotularObras(); escribirMano(); history.replaceState(null, "", `#${plantilla.id}${hoja === "general" ? "" : `/${hoja}`}`); const nc = raiz.p0.p.cargas, total = J.tableros(raiz.p0.p, null).flatMap((h) => h.circuitos).length, kw = CalculoCargas.evaluar(nc).instalada; $("obra-texto").textContent = `${plantilla.texto} ${kw.toLocaleString("es-CL", { maximumFractionDigits: 1 })} kW, ${total} circuitos${nc.sistema === "tri" ? ", trifásica" : ""}.${plan.length > 1 ? ` Se monta en ${plan.length} partes.` : ""}`; $("lectura").textContent = ""; analizarCircuito();
}
function hacer(que) {
  if (que === "tomar") return tomar(paso.m); if (que === "revisar") { est.revisada = true; est.sinRevisar = false; est.cables = cablesDe(); vista = X.revisar(ob, est).obs.filter((o) => o.tipo !== "falta" || !["energia", "prueba"].includes(o.etapa)); analizarCircuito(); if (vista.length || modo === "libre") $("t-revision").scrollIntoView({ block: "center" }); return; }
  if (que === "subir") { maniobrar(paso.id); return analizarCircuito(); } if (que === "entendido") { est.graves = 0; evento = null; return analizarCircuito(); }
  if (que === "quitar") { const l = new Set(paso.obs.refs.map((i) => wires[i])); recordar(); wires = wires.filter((w) => !l.has(w)); vista = null; return analizarCircuito(); }
  if (que === "plantilla") return repartir(J.fasesDe(ob.p0)); if (que === "reparto") { $("fases").scrollIntoView({ block: "center" }); const b = $("reparto").querySelector("button"); if (b) b.focus({ preventScroll: true }); return; }
  if (que === "canal") { $("canal").scrollIntoView({ block: "center" }); return $("metodo").focus({ preventScroll: true }); } if (que === "iguales") return repetirIguales(); if (que === "ajuste") { const x = paso.x || ob.ajustes.find((q) => paso.obs && paso.obs.t.startsWith(q.nombre)) || ob.ajustes[0], n = x && $(`ajuste-${x.id}`); if (n) { n.scrollIntoView({ block: "center" }); n.querySelector("select, input").focus({ preventScroll: true }); } return; }
  if (que === "gabinete") { $("gabinete").scrollIntoView({ block: "center" }); return $("modulos").focus({ preventScroll: true }); }
  if (que === "proteccion") { const id = paso.tipo === "rotulo" ? paso.id : paso.x ? paso.x.id : (ob.prots.find((x) => paso.obs.t.startsWith(x.nombre)) || ob.prots[0]).id, n = $(`prot-${id}`); n.scrollIntoView({ block: "center" }); n.querySelector(paso.tipo === "rotulo" ? "[data-rotulo]" : "select").focus({ preventScroll: true }); }
}
function syncColors() { const r = getComputedStyle(document.documentElement); Object.entries({ bg: "--bg", panel: "--panel", line: "--line", text: "--text", muted: "--muted", cyan: "--cyan", amber: "--amber", red: "--red", green: "--green" }).forEach(([k, v]) => { COLORS[k] = r.getPropertyValue(v).trim(); }); }
function setup() {
  syncColors(); pixelDensity(Math.min(window.devicePixelRatio || 1, 2)); createCanvas(1300, 900).parent("simulator-canvas"); textFont("IBM Plex Sans"); modo = leer().modo === "libre" ? "libre" : "guiado";
  $("colores").innerHTML = Object.entries(J.COLORES).map(([k, [n, c]]) => `<button type="button" class="wire-tool" data-color="${k}"><i class="swatch" style="background:${c}"></i> ${n}</button>`).join(""); escribirMano(); const marcarModo = () => document.querySelectorAll("[data-modo-obra]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modoObra === modo))); marcarModo();
  $("cable").addEventListener("change", (e) => tomar({ c: e.target.value })); $("seccion").addEventListener("change", (e) => tomar({ s: +e.target.value }));
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset; if (d.color) tomar({ k: d.color }); if (d.hoja) abrirHoja(d.hoja); if (d.manda) mandar(d.manda); if (d.prueba) probar(d.prueba); if (d.hacer) hacer(d.hacer); if (d.fase) { const [id, k] = d.fase.split("|"); repartir({ ...(raiz.fases || {}), [id]: k }); const v = document.querySelector(`[data-fase="${d.fase}"]`); if (v) v.focus({ preventScroll: true }); } if (d.replica) { const [de, a] = d.replica.split("|"); replicar(de, a.split(",")); } if (d.sube) { maniobrar(d.sube); analizarCircuito(); } if (d.modoObra) { modo = d.modoObra; vista = null; marcarModo(); analizarCircuito(); }
  });
  $("obra").addEventListener("change", (e) => loadLevel(e.target.value)); addEventListener("hashchange", () => { const [id, p = "general"] = location.hash.slice(1).split("/"); if (!J.OBRAS.includes(id)) return; if (id !== plantilla.id) loadLevel(location.hash.slice(1)); else if (p !== hoja) abrirHoja(p); });
  $("hoja").addEventListener("change", (e) => abrirHoja(e.target.value)); $("juego").addEventListener("change", (e) => tomar({ n: +e.target.value })); $("medida").addEventListener("change", (e) => { tocar(); est.gabinete = { ...est.gabinete, medida: e.target.checked }; vista = null; analizarCircuito(); });
  $("partida").addEventListener("change", (e) => { const h = plan.find((x) => x.id === hoja); if (est.cables.length && !confirm("Cambiar la partida borra el montaje de este motor. ¿La cambias?")) { e.target.value = h.tipo; return; } raiz.partida = { ...raiz.partida, [h.circuito]: e.target.value }; delete raiz.hojas[hoja]; wires = []; armarObra(); analizarCircuito(); });
  ["mouseup", "touchend", "touchcancel", "blur"].forEach((t) => addEventListener(t, soltarTodo));
  $("modulos").addEventListener("change", (e) => { tocar(); est.gabinete = { ...est.gabinete, modulos: +e.target.value || "" }; vista = null; analizarCircuito(); }); $("bandeja").addEventListener("change", (e) => { tocar(); est.gabinete = { ...est.gabinete, bandeja: e.target.checked }; vista = null; analizarCircuito(); });
  document.addEventListener("change", (e) => { const aj = e.target.dataset.ajuste; if (aj) { const [id, k] = aj.split("|"); tocar(); est.ajustes[id] = { ...est.ajustes[id], [k]: e.target.type === "checkbox" ? e.target.checked : isNaN(+e.target.value) || e.target.value === "" ? e.target.value : +e.target.value }; din = leido = null; vista = null; escribirPlanta(); analizarCircuito(); return; } const rot = e.target.dataset.rotulo; if (rot) { est.revisada = false; est.rotulos = { ...est.rotulos, [rot]: e.target.value }; vista = null; analizarCircuito(); return; } const d = e.target.dataset.prot; if (!d) return; const [id, k] = d.split("|"); tocar(); est.prot[id] = { ...est.prot[id], [k]: k === "in" ? +e.target.value || "" : e.target.value }; vista = null; analizarCircuito(); });
  $("borrador").addEventListener("click", () => { selectedWireType = selectedWireType === "eraser" ? mano.k : "eraser"; escribirMano(); escribirPaso(); }); $("undo-wire").addEventListener("click", () => { if (!historia.length) return; const l = historia.pop(); tocar(); wires = tenderDe(l); vista = null; analizarCircuito(); });
  $("medir").addEventListener("click", medirSecuencia); $("provocar").addEventListener("click", provocar); $("cuadro").addEventListener("change", (e) => { tocar(); est.gabinete = { ...est.gabinete, cuadro: e.target.checked }; vista = null; analizarCircuito(); }); ["metodo", "ducto"].forEach((k) => $(k).addEventListener("change", (e) => { tocar(); est.canal = { ...est.canal, [k]: k === "ducto" ? +e.target.value || "" : e.target.value }; vista = null; analizarCircuito(); })); $("revisar").addEventListener("click", () => hacer("revisar")); $("tension").addEventListener("click", () => { maniobrar("emp"); analizarCircuito(); });
  $("nuevo").addEventListener("click", () => { if (wires.length && !confirm(plan.length > 1 ? "¿Empezar de nuevo? Se borra el montaje de esta parte." : "¿Empezar de nuevo? Se borra el montaje de esta obra.")) return; const limpio = X.nuevo(); if (hoja === "general") { Object.keys(raiz).forEach((k) => { if (!["hojas", "partida"].includes(k)) delete raiz[k]; }); Object.assign(raiz, limpio); } else raiz.hojas[hoja] = limpio; historia = []; evento = null; wires = []; armarObra(); analizarCircuito(); });
  $("theme-toggle").addEventListener("click", () => { const d = document.documentElement; d.setAttribute("data-theme", d.getAttribute("data-theme") === "day" ? "night" : "day"); syncColors(); }); loadLevel(location.hash.slice(1));
}

/* ---------- Mouse en el plano 2D. El dedo lo maneja plano2d.js ---------- */

function draw() {
  background(COLORS.bg); const m = ob.marco; if (m) { stroke(COLORS.muted); strokeWeight(2); noFill(); rectMode(CENTER); rect(m.x, m.y, m.w, m.h, 12); } dibujarPlano(LAPIZ); components.forEach((c) => { const t = c.aviso; if (!t) return; textSize(12); const w = textWidth(t) + 14, y = c.y + c.h / 2 + 24; noStroke(); fill(COLORS.line); rectMode(CENTER); rect(c.x, y, w, 19, 5); LAPIZ.texto(t, c.x, y, 12); });
  bornesGuia().forEach((n) => { noFill(); stroke(COLORS.green); strokeWeight(3); circle(n.x, n.y, 30 + (quieto.matches ? 0 : Math.sin(frameCount * 0.1) * 4)); }); if (draggingFrom) { stroke(COLORS.cyan); strokeWeight(3); line(draggingFrom.x, draggingFrom.y, mouseX, mouseY); }
}
const componentAt = (x, y) => components.find((c) => c.contains(x, y)), fuera = () => (typeof Tablero3D !== "undefined" && Tablero3D.estado.activo) || mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height;
const rememberWires = () => recordar(), quitarCables = (quedan) => { if (quedan.length === wires.length) return; recordar(); wires = quedan; vista = null; analizarCircuito(); };
function tender(n) { if (!repetido(draggingFrom, n)) { recordar(); wires.push(new Wire(draggingFrom, n)); vista = null; analizarCircuito(); } draggingFrom = null; }
function mousePressed(e) {
  if (fuera() || (e && e.target.tagName !== "CANVAS")) return; const n = nodes.find((q) => q.isHovered(mouseX, mouseY));
  if (selectedWireType === "eraser") { const w = n ? null : cableBajo(mouseX, mouseY); quitarCables(wires.filter((q) => (n ? q.from !== n && q.to !== n : q !== w))); return false; }
  if (n) { if (draggingFrom && draggingFrom !== n) tender(n); else draggingFrom = n; return false; }
  draggingFrom = null; const toca = componentAt(mouseX, mouseY); if (toca && toca.momentaneo) { pulsar(toca.id, true); return false; } draggingComponent = toca || null; movido = false; if (draggingComponent) dragOffset = { x: mouseX - draggingComponent.x, y: mouseY - draggingComponent.y }; return false;
}
function mouseDragged() { if (!draggingComponent || fuera()) return; if (!movido && dist(mouseX - dragOffset.x, mouseY - dragOffset.y, draggingComponent.x, draggingComponent.y) < 5) return; movido = true; draggingComponent.move(mouseX - dragOffset.x, mouseY - dragOffset.y); return false; }
function mouseReleased() { if (draggingComponent) { if (!movido && draggingComponent.interactive) { draggingComponent.onPress(); analizarCircuito(); } draggingComponent = null; } else if (draggingFrom && !fuera()) { const n = nodes.find((q) => q.isHovered(mouseX, mouseY)); if (n && n !== draggingFrom) tender(n); } }
