/* Montaje de una obra completa: qué hojas tiene, cómo se arma cada una y cuánto falta. Solo cálculo, sin página.
   Las hojas de clase "tablero" las lleva calculo-ejecucion.js; las demás, calculo-hojas.js. raiz es lo guardado de la obra:
   el estado del tablero general, más raiz.hojas = { id: estado } y raiz.partida = { circuito: tipo } */
const CalculoMontaje = (() => {
  "use strict";

  const nodo = typeof module !== "undefined", q = (n, g) => (nodo ? require(n) : g()), A = q("./calculo-alimentadores.js", () => CalculoAlimentadores), J = q("./calculo-ejecucion.js", () => CalculoEjecucion), H = q("./calculo-hojas.js", () => CalculoHojas), PT = q("./calculo-partidores.js", () => CalculoPartidores), PL = q("./calculo-paralelo.js", () => CalculoParalelo), EM = q("./calculo-emergencia.js", () => CalculoEmergencia), TR = q("./calculo-transferencia.js", () => CalculoTransferencia), SG = q("./calculo-seguridad.js", () => CalculoSeguridad), RE = q("./calculo-recintos.js", () => CalculoRecintos), SA = q("./calculo-salas.js", () => CalculoSalas), AS = q("./calculo-ascensores.js", () => CalculoAscensores), PI = q("./calculo-piscinas.js", () => CalculoPiscinas), RV = q("./calculo-recarga.js", () => CalculoRecarga), ES = q("./calculo-especiales.js", () => CalculoEspeciales), PB = q("./calculo-pruebas.js", () => CalculoPruebas);
  const motorDe = (o, x) => ({ id: x.t.id, nombre: x.t.nombre, kw: x.t.kw, i: x.t.i, cable: x.f.cable, metodo: x.f.metodo, s: x.r.s, pe: x.r.pe, habitual: o.p.alimentadores.reunion ? "H07Z1" : o.p.alimentadores.habitual === "THHN" ? "THHN" : "H07V", mojado: o.mojados.includes(x.t.id), reunion: o.reunion });
  const esMotor = (x) => x.t.tipo === "motor" && !x.t.in;

  // Un tablero no cambia mientras no cambie el reparto de fases: se arma una sola vez
  let hechos = { p0: null };
  function tablero(p0, t, fases, id = "general") { const llave = JSON.stringify(fases || {}); if (hechos.p0 !== p0 || hechos.llave !== llave) hechos = { p0, llave, m: new Map() }; if (!hechos.m.has(id)) hechos.m.set(id, J.obra(p0, t, fases, id)); return hechos.m.get(id); }

  // Alimentador con varios cables por fase. La barra general sale del mismo cálculo del tablero
  function paralelo(o) { const x = o.general, f = J.estudio(o, J.correcto(o), { filas: {}, curvas: {} }).f.filas[0], b = J.material(o, o.sol.find((s) => s.tramo === "interno" && s.b.startsWith("bg.") && s.papel === "L1")); return PL.hoja({ nombre: "Alimentador", par: x.r.par, cable: x.f.cable, s: x.r.s, neutro: x.r.neutro, pe: x.r.pe, metodo: x.f.metodo, largo: +x.f.largo, I: x.t.i, In: x.t.in, capacidad: x.r.capacidad, Ik: f && f.iFin, RX: f ? f.z.fase.r / f.z.fase.x : 0.2, barra: b.c === "CU" ? J.PLETINAS[b.s][0].split("x").map(Number) : [40, 5], reunion: o.reunion }); }

  // Emergencia: la luz de seguridad va en toda obra que la pide; la transferencia, en las que tienen grupo electrógeno
  function emergencia(p, o) {
    const e = p.emergencia; if (!e) return []; const tri = p.cargas.sistema === "tri", r = EM.evaluar(e, { tri }), l = [], z = r.zonas[0], luz = o.tramos.find((x) => x.t.tipo === "iluminacion"), reunion = Boolean(p.alimentadores.reunion), destino = EM.DESTINOS[e.destino];
    if (r.gen && r.gen.S && r.linea && !r.linea.r.error) l.push({ id: "tta", nombre: "Transferencia automática y generador", grupo: "Emergencia", clase: "transferencia", abre: () => TR.hoja({ tri, In: r.tta.In, I: r.linea.i, kva: r.gen.S, cable: "RZ1K", s: r.linea.r.s, pe: r.linea.r.pe, grupos: r.por.map((g) => g.p), ups: r.ups ? r.ups.kva || 0 : 0, litros: r.estanque.pide, reunion }) });
    if (z && z.r) l.push({ id: "seguridad", nombre: "Luz de seguridad", grupo: "Emergencia", clase: "seguridad", abre: () => SG.hoja({ zona: (z.z.nombre || "la zona").toLowerCase(), minutos: r.minLuz, motivo: `${destino ? destino[0] : "Este recinto"}${r.pisos > 5 ? ` de ${r.pisos} pisos` : ""}`, cable: luz.f.cable, s: luz.r.s, metodo: luz.f.metodo, mojado: false, cuantas: z.r.n, reunion }) });
    return l;
  }

  // Cada recinto de los grupos 1 y 2 se monta una vez, como sala tipo. Los que piden lo mismo se repiten
  function salas(p) { if (!p.medicos) return []; return RE.evaluar(p.medicos).recintos.filter((r) => r.g > 0).map((r) => ({ id: `sala-${r.id}`, nombre: `${r.nombre}${r.cantidad > 1 ? `, sala tipo de ${r.cantidad}` : ""}`, grupo: r.g === 2 ? "Salas con sistema aislado" : "Salas del grupo 1", clase: "sala", firma: `sala|${r.g === 2 ? [r.tipo, r.it.kva, r.enchufes] : [r.tipo === "dental", r.enchufes, r.camas]}`, abre: () => SA.hoja(r) })); }

  // Cada ascensor con su corte y su conductor, según el tablero de donde sale, la piscina y los cargadores de vehículos
  function especiales(p, t, fases) {
    const l = []; if (p.ascensores) { const hojas = J.tableros(p, fases).filter((h) => h.circuitos.some((id) => id.startsWith("asc-"))), tramo = new Map(hojas.flatMap((h) => tablero(p, t, fases, h.id).circuitos).map((x) => [x.t.id, x])); AS.evaluar(p.ascensores).equipos.forEach((e) => { for (let i = 1; i <= e.cantidad; i++) { const x = tramo.get(`asc-${e.id}${e.cantidad > 1 ? `-${i}` : ""}`); if (!x) return; const n = `${e.cantidad > 1 ? e.nombre.replace(/^Ascensores/, "Ascensor") : e.nombre}${e.cantidad > 1 ? ` ${i}` : ""}`; l.push({ id: `asc-${e.id}-${i}`, nombre: n, grupo: "Instalaciones especiales", clase: "ascensor", firma: `asc|${e.kw}|${x.r.s}|${e.libre}`, abre: () => ES.ascensor({ ...e, term: x.t.in || e.term }, { id: `${e.id}-${i}`, nombre: n, s: x.r.s, pe: x.r.pe, cable: x.f.cable, metodo: x.f.metodo }) }); } }); }
    if (p.piscinas) l.push({ id: "piscina", nombre: "Piscina", grupo: "Instalaciones especiales", clase: "piscina", abre: () => ES.piscina(PI.evaluar(p.piscinas)) });
    if (p.recarga) { const tramo = new Map(J.tableros(p, fases).filter((h) => h.circuitos.some((id) => id.startsWith("ve-"))).flatMap((h) => tablero(p, t, fases, h.id).circuitos).map((x) => [x.t.id, x])); RV.evaluar(p.recarga).puntos.filter((o) => o.modo === 3 && !o.tres).forEach((o) => { const x = tramo.get(`ve-${o.id}`); if (x) l.push({ id: `ve-${o.id}`, nombre: o.nombre, grupo: "Instalaciones especiales", clase: "recarga", firma: `ve|${o.In}|${x.r.s}|${x.f.cable}`, abre: () => ES.recarga(o, { id: o.id, nombre: o.nombre, s: x.r.s, pe: x.r.pe, cable: x.f.cable, metodo: x.f.metodo }) }); }); }
    return l;
  }

  // Hojas de la obra, en el orden en que se construyen
  function plan(p0, t, raiz = {}) {
    const l = []; J.tableros(p0, raiz.fases || null).forEach((h) => {
      l.push({ id: h.id, nombre: h.nombre, grupo: "Tableros", clase: "tablero", abre: () => tablero(p0, t, raiz.fases || null, h.id) }); let o = null; if (h.id === "general") { const g = tablero(p0, t, raiz.fases || null); if (g.general.r.par > 1) l.push({ id: "paralelo", nombre: `Alimentador, ${g.general.r.par} cables por fase`, grupo: "Tableros", clase: "paralelo", abre: () => paralelo(tablero(p0, t, raiz.fases || null)) }); } const ob = () => (o = o || tablero(p0, t, raiz.fases || null, h.id));
      h.circuitos.forEach((id) => { const x = ob().circuitos.find((c) => c.t.id === id); if (!x || !esMotor(x)) return; const base = PT.habitual(x.t.kw), tipo = (raiz.partida || {})[id] || base; l.push({ id: `p-${id}`, nombre: `Partidor de ${x.t.nombre}`, grupo: `Partidores del ${h.nombre[0].toLowerCase()}${h.nombre.slice(1)}`, clase: "partidor", circuito: id, tipo, firma: [tipo, x.t.kw, x.f.cable, x.f.metodo, x.r.s, ob().mojados.includes(id)].join("|"), abre: () => PT.hoja(motorDe(ob(), x), tipo) }); });
    });
    l.push(...especiales(p0, t, raiz.fases || null), ...salas(p0), ...emergencia(p0, tablero(p0, t, raiz.fases || null))); return l;
  }
  // El motor de una hoja, con sus pruebas incluidas en el avance y en la guía
  const { correcto, avance, siguiente, etapas, revisar } = PB, motor = (o) => ({ ...(o.H ? H : J), correcto, avance, siguiente, etapas, revisar }), estadoDe = (raiz, id) => (id === "general" ? raiz : (raiz.hojas || {})[id]), lista = (raiz, id) => Boolean((estadoDe(raiz, id) || {}).hecha);
  // Hojas que piden lo mismo que otra: su montaje se puede repetir
  const iguales = (l, id) => { const x = l.find((h) => h.id === id); return x && x.firma ? l.filter((h) => h.id !== id && h.firma === x.firma) : []; };
  return { plan, motor, estadoDe, lista, iguales, esMotor };
})();
if (typeof module !== "undefined") module.exports = CalculoMontaje;
