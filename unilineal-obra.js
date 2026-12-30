/* Unilineal, cuadros del RIC N°18 y tabla de conexionado de una obra de Ejecución. Lee lo que calculó cada motor y lo que montó la persona: las protecciones y los cables
   son los del montaje, y el plano contra el que se comparan es la solución de cada hoja. Solo cálculo, sin página. */
const UnilinealObra = (() => {
  "use strict";

  const nodo = typeof module !== "undefined", q = (n, g) => (nodo ? require(n) : g()), A = q("./calculo-alimentadores.js", () => CalculoAlimentadores), C = q("./calculo-cargas.js", () => CalculoCargas), T = q("./calculo-tierra.js", () => CalculoTierra), J = q("./calculo-ejecucion.js", () => CalculoEjecucion), H = q("./calculo-hojas.js", () => CalculoHojas), MO = q("./calculo-montaje.js", () => CalculoMontaje), PT = q("./calculo-partidores.js", () => CalculoPartidores), U = q("./unilineal.js", () => Unilineal), X = q("./conexionado.js", () => Conexionado);
  const num = (v, d = 1) => Number(v || 0).toLocaleString("es-CL", { maximumFractionDigits: d }), FASES = { L1: "R", L2: "S", L3: "T", "3F": "RST" }, POLOS = { tm1: 1, tm2: 2, tm3: 3, tm4: 4, sec4: 4, id2: 2, id4: 4 }, sinArticulo = (t) => J.mayus(String(t || "").replace(/^(el|la|los|las) /, ""));
  const PARTIDAS = { directa: "Directa", yd: "Estrella-triángulo", variador: "Variador" };

  // Conductores de un tramo: "3 x 25 + 25 N + 25 TP mm² RZ1-K"
  const seccion = (cable, s) => (s ? A.nombreSeccion(cable, s, false).replace(" mm²", "") : "");
  function juego(x, corto = false) { const { r, f, t } = x, n = t.tres ? 3 : 1, u = /AWG|kcmil/.test(A.nombreSeccion(f.cable, r.s, false)) ? "" : " mm²", par = r.par > 1 ? `${r.par} x ` : ""; return `${par}(${n} x ${seccion(f.cable, r.s)}${r.neutro || !t.tres ? ` + ${seccion(f.cable, r.neutro || r.s)} N` : ""} + ${seccion(f.cable, r.pe)} TP)${u}${corto ? "" : ` ${A.CABLES[f.cable].nombre}`}`.replace(/^\(([^)]*)\)( mm²)?/, par ? "($1)$2" : "$1$2"); }
  const ducto = (x) => { const m = A.METODOS[x.f.metodo] || ""; return `${x.r.ducto ? `Ø${x.r.ducto} mm, ` : ""}${m[0].toLowerCase()}${m.slice(1)}`; };

  /* ---------- Un tablero ---------- */

  const siglas = (hojas) => { let n = 0; const m = new Map(); hojas.filter((h) => h.clase === "tablero").forEach((h) => { const id = h.id.split("~")[0]; if (!m.has(id)) m.set(id, id === "general" ? "T.G." : `T.D.${++n}`); }); return m; };
  const aparatosDe = (ob) => ob.comps.map((c) => ({ id: c.id, tipo: c.tipo, nombre: c.nombre, x: c.x, bornes: c.bornes.map((b) => ({ id: b.id, clave: b.clave, papel: b.papel })) }));
  const textoTM = (p, v, ka) => [`${p}x${num(v.in)} A${v.curva ? `, ${v.curva}` : ""}`, ka ? `${num(ka)} kA` : ""], textoID = (p, v) => [`${p}x${v.in} A`, v.sens === "300S" ? "300 mA, S" : `${v.sens} mA`, v.tipo ? `Tipo ${v.tipo}` : ""];

  function deTablero(h, ob, est, ctx) {
    const { sigla, p, partidas } = ctx, est0 = J.estudio(ob, est, { filas: {}, curvas: {} }), ka = new Map(est0.f.filas.map((f) => [f.q.t.id, f.poder])), prots = new Map(ob.prots.map((x) => [x.id, x])), por = new Map(ob.circuitos.map((x) => [x.t.id, x])), S = sigla.get(h.id.split("~")[0]);
    const barra = (id) => { const w = est.cables.find((c) => c.b.startsWith(`${id}.`) && /^(L|N)/.test(c.b.split(".")[1])); return w ? [w.c === "CU" ? `Barra de cobre ${J.PLETINAS[w.s][0].replace("x", " x ")} mm, ${J.PLETINAS[w.s][1]} A` : `Barra, alimentada con ${A.nombreSeccion(w.c, w.s, false)}`] : []; };
    const datos = (c) => {
      if (/^b(g|\d+)$/.test(c.id)) return { t: barra(c.id) }; const x = prots.get(c.id), v = est.prot[c.id] || (x && x.bien);
      if (x && x.clase === "id") return { t: textoID(POLOS[c.tipo], v) }; if (x && x.clase === "gm") return { t: [`${POLOS[c.tipo]}x${num(v.in)} A`, "Guardamotor"] }; if (x) return { t: x.clase === "sec" ? [`${POLOS[c.tipo]}x${v.in} A`] : textoTM(POLOS[c.tipo], v, ka.get(x.tramo)) };
      const z = por.get(c.id); if (!z) return {}; const motor = MO.esMotor(z), tipo = motor ? partidas[z.t.id] || PT.habitual(z.t.kw) : "", sub = z.t.tipo === "sub"; return {
        dentro: false, n: ctx.numeros.get(c.id), s: sub ? "subtablero" : motor ? "motor" : c.tipo, antes: motor ? [{ s: tipo === "variador" ? "variador" : "partidor", t: [PARTIDAS[tipo]] }] : [], pie: [`${z.t.nombre}${sub ? ` (${sigla.get(z.t.id) || ""})` : ""}`, `${num(z.t.kw, 2)} kW, ${num(z.t.i)} A, ${FASES[z.fs && z.fs.length === 3 ? "3F" : (z.fs || [])[0]] || "R"}`, juego(z), ducto(z), `L = ${num(z.f.largo)} m, Vp\u00a0=\u00a0${num(z.r.pct, 2)}\u00a0%`] };
    };
    const arboles = U.arbol({ aparatos: aparatosDe(ob), cables: est.cables }, datos, { raiz: "emp" }), g = ob.general, polos = ob.tri ? 4 : 2, gab = est.gabinete || {}, r = T.resolver(p.tierra), b = p.tierra.barras, emp = C.evaluar(p.cargas).empalme.fila, k = p.cortocircuito;
    const alimentador = [juego(g), ducto(g), `L = ${num(g.f.largo)} m, Vp = ${num(g.r.volts, 2)} V (${num(g.r.pct, 2)} %)`, `Transporta ${num(g.r.capacidad, 0)} A`];
    const cabeza = ob.principal ? {
      empresa: "EMPRESA DISTRIBUIDORA", polos, empalme: [`Empalme ${ob.tri ? "trifásico, 380/220 V" : "monofásico, 220 V"}, 50 Hz`, emp ? `${num(emp[0])} A, ${num(emp[1])} kW` : "", `Acometida: la define la distribuidora${k && k.tipo === "trafo" ? `. Red de ${num(k.kva)} kVA a ${num(k.largo)} m` : ""}`, `Interruptor ${polos}x${num(emp ? emp[0] : g.t.in)} A, ${num(ka.get("general") || 6)} kA, curva D`].filter(Boolean),
      tierra: [p.tierra.electrodo === "malla" ? "TP y TS: malla de cobre" : `TP y TS: ${b.n} ${b.n > 1 ? "barras" : "barra"} Ø${b.d} mm x ${num(b.L)} m${b.n > 1 ? `, cada ${num(b.s)} m` : ""}`, `Conductor TP de ${A.nombreSeccion(g.f.cable, g.r.pe, false)}`, r.q ? `R calculada: ${num(r.q.R, 1)} Ω` : "", "R medida: por caída de potencial, con telurímetro. Se anota en la verificación inicial"].filter(Boolean), alimentador,
    } : h.id.includes("~") ? { viene: `De las barras del cuerpo 1 de ${S}` } : { viene: `Viene de T.G., circuito ${ctx.numeros.get(h.id) || ""}`, alimentador };
    return U.bloque({ cabeza, arboles, marco: { sigla: `${S}${h.id.includes("~") ? ` cuerpo ${h.id.split("~")[1]}` : ""}`, nombre: h.nombre.toUpperCase(), detalle: gab.modulos ? `Gabinete de ${gab.modulos} módulos, con cubierta cubre equipos` : "" } });
  }

  /* ---------- Partidores, salas y transferencias ---------- */

  function deHoja(h, ob, est, iguales) {
    const mat = (w) => { const t = J.textoMaterial({ c: w.c, s: w.s, k: w.k, n: w.n }); return t.replace(/ de /, " ").replace(/, \w+$/, ""); }, cable = (c) => { const ids = new Set(U.lados({ ...c, bornes: c.bornes }).flat()), w = est.cables.find((z) => ids.has(z.a) || ids.has(z.b)); return w ? mat(w) : ""; };
    const ajustes = new Map((ob.ajustes || []).map((x) => [x.id, x.campos.filter((c) => c.numero || (c.opciones && !c.si)).map((c) => { const v = (est.ajustes[x.id] || {})[c.k]; return c.numero ? `${num(+v, 2)} ${c.unidad || ""}`.trim() : ((c.opciones || []).find(([o]) => String(o) === String(v)) || [])[1]; }).filter(Boolean).slice(0, 3)]));
    const CARGA = ["motor", "maquina", "luz", "toma", "tomaIT", "foco", "grupo2", "destino"], datos = (c) => (CARGA.includes(c.tipo) ? { pie: [c.nombre, cable(c)].filter(Boolean) } : /^red/.test(c.tipo) ? {} : { s: /^Seccionador/.test(c.nombre) ? "sec" : c.tipo === "tm1" && /^Interruptor/.test(c.nombre) ? "int1" : c.tipo, t: [c.nombre, ob.tipo === "yd" && { k1: "De línea", k2: "Cierra el triángulo", k3: "Cierra la estrella" }[c.id], ...(ajustes.get(c.id) || [])].filter(Boolean) });
    const arboles = U.arbol({ aparatos: aparatosDe(ob), cables: est.cables }, datos), otros = arboles.slice(1); if (!arboles.length) return null; otros.forEach((a) => { if (a.s === "generador" || a.s === "bateria") a.t = [a.nombre]; });
    return U.bloque({ titulo: `${h.nombre}${iguales ? ` (y ${iguales} ${iguales > 1 ? "iguales" : "igual"})` : ""}`, cabeza: /^red/.test(arboles[0].s) ? { viene: arboles[0].nombre } : {}, arboles });
  }

  /* ---------- Cuadros del anexo 18.4 ---------- */

  function cuadros(hojas, ctx) {
    const { sigla, estados, partidas } = ctx, res = C.evaluar(ctx.unidades.cargas), lista = ctx.unidades.cargas, cl = [["alumbrado", res.alumbrado], ["fuerza", res.fuerza], ["clima", res.clima]], dato = new Map(cl.flatMap(([k, r]) => lista[k].map((c, i) => [c.id, { k, c, r: r[i] }]))), filas = { alumbrado: [], fuerza: [], clima: [] }, tot = { al: [0, 0, 0, 0, 0], fu: 0, cl: 0 }, porTablero = new Map(), alim = [];
    hojas.filter((h) => h.clase === "tablero").forEach((h) => {
      const ob = h.abre(), est = estados(h), S = sigla.get(h.id.split("~")[0]); if (!h.id.includes("~")) { const g = ob.general; alim.push([g.t.nombre, ob.principal ? "Empalme" : "T.G.", `${S} ${ob.principal ? "Tablero general" : g.t.nombre}`, `${g.r.par > 1 ? `${g.r.par} x ` : ""}${ob.tri ? "3 x " : ""}${seccion(g.f.cable, g.r.s)}`, seccion(g.f.cable, g.r.neutro || g.r.s), seccion(g.f.cable, g.r.pe), A.CABLES[g.f.cable].nombre, num(g.f.largo), num(g.t.kw, 2), `${ob.tri ? 3 : 1}x${num(g.t.in)}`, num(g.r.volts, 2), num(g.r.pct, 2), ducto(g), num(g.r.capacidad, 0)]); }
      ob.circuitos.forEach((x) => {
        const z = dato.get(x.t.id); if (!z) return; const pr = est.prot[`tm-${x.t.id}`] || ob.prots.find((q) => q.id === `tm-${x.t.id}`).bien, id = ob.prots.find((q) => q.clase === "id" && (q.circuitos || []).includes(x.t.id)), vi = id && (est.prot[id.id] || id.bien), fs = x.fs || [], F = fs.length === 3 ? "RST" : FASES[fs[0]] || "R", n = fs.length === 3 ? 3 : 1, dif = vi ? `${n === 3 ? 4 : 2}x${vi.in} A ${vi.sens === "300S" ? "300 mA S" : `${vi.sens} mA`}` : "En el general", disy = `${n}x${num(pr.in)} A${pr.curva ? ` ${pr.curva}` : ""}`, cond = juego(x, true).replace(" mm²", ""), du = x.r.ducto ? `${x.r.ducto} mm` : "Bandeja", w = z.r.w || x.t.kw * 1000, t = porTablero.get(S) || { a: [0, 0], f: [0, 0], c: [0, 0] }; porTablero.set(S, t);
        if (z.k === "alumbrado") { const { c, r } = z, o = Math.max(0, (r.centros || 0) - (+c.luces || 0) - (+c.enchufes || 0)); filas.alumbrado.push([S, ctx.numeros.get(x.t.id), +c.luces || "", +c.enchufes || "", o || "", r.centros || "", num(w, 0), F, dif, disy, cond, du, x.t.nombre]); [+c.luces || 0, +c.enchufes || 0, o, r.centros || 0, w].forEach((v, k) => { tot.al[k] += v; }); t.a[0] += 1; t.a[1] += w; }
        else if (z.k === "fuerza") { const motor = MO.esMotor(x), tipo = motor ? partidas[x.t.id] || PT.habitual(x.t.kw) : ""; filas.fuerza.push([S, ctx.numeros.get(x.t.id), cond, du, dif, motor ? "" : disy, motor ? `${num(pr.in)} A` : "", motor ? filas.fuerza.filter((f) => f[7]).length + 1 : "", num(x.t.i), F, motor ? num(x.t.kw / 0.7457, 1) : "", num(x.t.kw, 2), tipo === "directa" ? "X" : "", tipo && tipo !== "directa" ? PARTIDAS[tipo] : "", num(w / 1000, 2), x.t.nombre]); tot.fu += w / 1000; t.f[0] += 1; t.f[1] += w; }
        else { filas.clima.push([S, ctx.numeros.get(x.t.id), z.c.arranca ? "Equipo con motor" : "Equipo de clima", "", 1, num(w, 0), F, dif, disy, cond, du, x.t.nombre]); tot.cl += w; t.c[0] += 1; t.c[1] += w; }
      });
    });
    const Q = U.cuadros, suma = [...porTablero.values()].reduce((s, t) => ["a", "f", "c"].forEach((k) => { s[k][0] += t[k][0]; s[k][1] += t[k][1]; }) || s, { a: [0, 0], f: [0, 0], c: [0, 0] }), par = (S, [n, w]) => (n ? [S, n, num(w / 1000, 2)] : ["", "", ""]), kw = (l) => (l[0] ? ["", l[0], num(l[1] / 1000, 2)] : ["", "", ""]);
    return [Q.alimentadores(alim), Q.resumen([...porTablero].map(([S, t]) => [...par(S, t.a), ...par(S, t.f), ...par(S, t.c), ""]), [...kw(suma.a).slice(1), ...kw(suma.f), ...kw(suma.c), `${num((suma.a[1] + suma.f[1] + suma.c[1]) / 1000, 2)} kW`]), ...(filas.alumbrado.length ? [Q.alumbrado(filas.alumbrado, [...tot.al.slice(0, 4).map((v) => v || ""), num(tot.al[4], 0)])] : []), ...(filas.fuerza.length ? [Q.fuerza(filas.fuerza, num(tot.fu, 2))] : []), ...(filas.clima.length ? [Q.clima(filas.clima, num(tot.cl, 0))] : [])];
  }

  /* ---------- Conexionado ---------- */

  const PAPELES = { L1: "Fase R", L2: "Fase S", L3: "Fase T", L: "Fase", N: "Neutro", PE: "Tierra", UN: "Unión N-TP", M: "Mando" };
  function conexionado(ob, est) {
    const motor = MO.motor(ob), sol = motor.correcto(ob).cables, mat = (w) => J.textoMaterial({ c: w.c, s: w.s, k: w.k, n: w.n }).replace(" de ", " ").replace("Pletina cobre", "Pletina"), papelDe = new Map(ob.sol.map((s) => [[s.a, s.b].sort().join(" "), s.papel])), del = (w) => PAPELES[papelDe.get([w.a, w.b].sort().join(" "))] || PAPELES[(ob.bornes.get(w.a) || {}).papel] || "", l = (cables) => cables.map((w) => ({ a: w.a, b: w.b, papel: del(w), mat: mat(w) }));
    const internos = ob.comps.flatMap((c) => { const une = (r) => { const z = c.bornes.filter((b) => r.test(b.clave)); return z.slice(1).map((b) => [z[0].id, b.id]); }; return c.tipo === "tablero" ? [...une(/^L/), ...une(/^N/)] : c.tipo === "barras" ? [/^L1-/, /^L2-/, /^L3-/, /^N-/].flatMap(une) : ["tierra", "equi"].includes(c.tipo) ? une(/./) : c.tipo === "barraE" ? ["L1", "L2", "L3", "N", "PE"].flatMap((k) => une(new RegExp(`^${k}b?$`))) : []; });
    const nombre = (id) => { const [c, k] = id.split("."), b = ob.bornes.get(id) || {}, a = ob.porId ? ob.porId.get(c) : ob.comps.find((x) => x.id === c); return [`${c.startsWith("tm-") ? "Automático: " : ""}${sinArticulo((a || {}).nombre || c)}`, a && a.corta && /^[io]/.test(k) ? `${b.letrero || k.slice(1)} ${k[0] === "i" ? "entrada" : "salida"}` : /^[tLN]/.test(k) && /\d/.test(k) && ["tierra", "barras", "tablero", "equi"].includes((a || {}).tipo) ? `${(b.letrero || (b.papel === "PE" ? "TP" : b.papel)) || ""} ${k.replace(/^.*?(\d+)$/, "$1")}` : b.letrero || k]; };
    return { r: X.comparar({ plan: l(sol), real: l(est.cables), internos }), op: { borne: nombre, papel: (k) => k } };
  }

  /* ---------- El proyecto ---------- */

  // estados(hoja) devuelve lo montado en ella. Una hoja igual a otra se dibuja una vez y se cuenta
  function proyecto({ p0, plan, estados, partidas = {}, fases = null }) {
    // Cada tablero numera sus circuitos de corrido, aunque ocupe varios cuerpos
    const sigla = siglas(plan), numeros = new Map(), cuenta = new Map(); plan.filter((h) => h.clase === "tablero").forEach((h) => { const S = h.id.split("~")[0]; h.abre().circuitos.forEach((x) => { cuenta.set(S, (cuenta.get(S) || 0) + 1); numeros.set(x.t.id, cuenta.get(S)); }); });
    const general = plan[0].abre(), ctx = { sigla, p: p0, unidades: general.p, estados, partidas, numeros, fases }, tableros = [], detalles = [], vistos = new Map();
    plan.forEach((h) => { if (h.clase === "tablero") { tableros.push(deTablero(h, h.abre(), estados(h), ctx)); return; } if (h.clase === "paralelo") return; const k = h.firma || h.id; if (vistos.has(k)) { vistos.get(k).n += 1; return; } vistos.set(k, { h, n: 0 }); });
    vistos.forEach(({ h, n }) => { const b = deHoja(h, h.abre(), estados(h), n); if (b) detalles.push(b); });
    const bloques = [...tableros, ...detalles], lam = U.laminas, tablas = cuadros(plan, ctx);
    return { unilineales: [...lam(tableros, "Diagrama unilineal", "RIC N°18, punto 6.3.15 y anexo 18.5"), ...(detalles.length ? lam(detalles, "Unilineal de partidores, salas y respaldos", "Detalle de lo que sale de cada circuito") : [])], simbologia: U.simbologia(bloques), cuadros: tablas, conexionado: (h) => conexionado(h.abre(), estados(h)) };
  }
  return { proyecto, conexionado, juego, ducto };
})();
if (typeof module !== "undefined") module.exports = UnilinealObra;
