/* Láminas A1 de los casos hospitalarios: la solución de cada caso como instalación, con su unilineal, su diagrama de conexiones y la tabla de conexionado para marcar en terreno.
   La respuesta correcta sale de calculo-hospital.js. Lo que el caso no fija queda dicho en la lámina, sin inventarlo. Solo cálculo, sin página. */
const LaminasHospital = (() => {
  "use strict";

  const nodo = typeof module !== "undefined", q = (n, g) => (nodo ? require(n) : g()), A = q("./calculo-alimentadores.js", () => CalculoAlimentadores), M = q("./calculo-hospital.js", () => CalculoHospital), H = q("./calculo-hojas.js", () => CalculoHojas), S = q("./calculo-salas.js", () => CalculoSalas), TR = q("./calculo-transferencia.js", () => CalculoTransferencia), U = q("./unilineal.js", () => Unilineal), X = q("./conexionado.js", () => Conexionado), simbolos = () => (nodo ? require("./simbolos.js") : Simbolos);
  const { num, FA } = H, TERMICOS = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 320, 400, 500, 630], GRUPOS = [10, 15, 20, 30, 45, 60, 80, 100, 150, 200, 250, 300, 400, 500], b = H.b;
  const protege = (I) => TERMICOS.find((x) => x >= I - 1e-9), seccion = (I) => A.S.find((s, k) => s >= 2.5 && A.CAPACIDAD[90].B1[k] >= I), limpia = (t) => String(t).replace(/\.$/, ""), corriente = (kw, tri) => (kw * 1000) / (tri ? Math.sqrt(3) * 380 : 220) / 0.93;
  const TIPOS = { equipo: () => ({ w: 150, h: 120, b: [b("L", -40, 1, "L1", "L"), b("N", 0, 1, "N", "N"), b("PE", 40, 1, "PE", "PE")] }), equipo3: () => ({ w: 250, h: 120, b: [...FA, "N", "PE"].map((k, i) => b(k, -88 + i * 44, 1, k, k)) }), dif4: () => ({ ...H.TIPOS.corte4(), tipo: "id4" }) }, propio = (x = {}) => ({ tipos: { ...H.TIPOS, ...S.TIPOS, ...TIPOS }, ...x });
  // Un tramo sin sección es uno que el caso no define
  const tramos = (l) => Object.fromEntries(Object.entries(l).map(([k, t]) => [k, { nombre: k, c: "RZ1K", metodo: "B1", smin: 0, ...t }]));

  /* ---------- Instalaciones ---------- */

  // Sala con sistema IT: { equipos: [[nombre, dato]], fuera: [nombres], kva, eq: mm² de la equipotencial, datoTrafo }
  function salaIT({ equipos, fuera = [], kva = 0, eq = 4, datoTrafo = [] }) {
    const sol = [], une = (tramo, papel, a, c) => sol.push({ etapa: "fuerza", tramo, papel, a, b: c }), T = kva ? protege((kva * 1000) / 220) : 0, s = kva ? seccion(T) : 0, e = equipos.map((_, i) => i + 1), f = fuera.map((_, i) => i + 1), masas = ["ca", "ga"], n = 3 + e.length + f.length + masas.length; let k = 0; const barra = () => `beq.t${(k += 1)}`;
    une("primario", "L1", "emp.L", "qp.iL"); une("primario", "N", "emp.N", "qp.iN"); une("primario", "L1", "qp.oL", "tr.p1"); une("primario", "N", "qp.oN", "tr.p2");
    e.forEach((i) => { une("secundario", "L1", "tr.s1", `q${i}.iL`); une("secundario", "L2", "tr.s2", `q${i}.iN`); une("secundario", "L1", `q${i}.oL`, `en${i}.L1`); une("secundario", "L2", `q${i}.oN`, `en${i}.L2`); });
    une("secundario", "L1", "tr.s1", "va.a"); une("secundario", "L2", "tr.s2", "va.b"); ["am", "ve", "co"].forEach((c) => une("mando", "M", `va.${c}`, `pa.${c}`));
    f.forEach((i) => { une("aparte", "L1", "emp.L", `qf${i}.iL`); une("aparte", "N", "emp.N", `qf${i}.iN`); une("aparte", "L1", `qf${i}.oL`, `fu${i}.L`); une("aparte", "N", `qf${i}.oN`, `fu${i}.N`); });
    ["emp.PE", "tr.e", "va.e", ...e.map((i) => `en${i}.PE`), ...f.map((i) => `fu${i}.PE`), ...masas.map((m) => `${m}.PE`)].forEach((x) => une("equi", "PE", x, barra()));
    const filas = [[["emp", "llegada1", "Llegada con respaldo"], ["qp", "corte2", "Protección Q1"], ["tr", "trafo", "Transformador", propio({ potencia: kva ? `${num(kva, 2)} kVA` : "" })], ["va", "vigilante", "Vigilante", propio()], ["pa", "alarma", "Panel de alarma", propio()]], [...e.map((i) => [`q${i}`, "corteIT", `Protección Q${i + 1}`, propio()]), ...f.map((i) => [`qf${i}`, "dif2", `Diferencial ${i}`])], [...e.map((i) => [`en${i}`, "tomaIT", equipos[i - 1][0], propio({ w: 170 })]), ...f.map((i) => [`fu${i}`, "equipo", fuera[i - 1], propio({ w: 170, potencia: "Fuera del IT" })])], [["ca", "masa", "Cama o mesa", propio()], ["beq", "equi", "Barra equipotencial", propio({ n })], ["ga", "masa", "Cañería de gases", propio()]]];
    return { o: H.arma({ id: "sala", nombre: "Sala con sistema IT", filas, sol, tramos: tramos({ primario: { s }, secundario: { s }, aparte: { s: 0 }, mando: { c: "H07Z1", s: 1.5 }, equi: { c: "H07Z1", s: eq } }), fijas: Array.from({ length: n - 1 }, (_, i) => ["beq.t1", `beq.t${i + 2}`]) }),
      t: { qp: [T ? `2x${T} A` : "2 polos, según el transformador"], tr: [kva ? `${num(kva, 2)} kVA` : "De 0,5 a 10 kVA, uso médico", ...datoTrafo], va: ["50 kΩ"], ...Object.fromEntries([...e.map((i) => [`q${i}`, ["2 polos"]]), ...f.map((i) => [`qf${i}`, ["30 mA, tipo A"]]), ...e.map((i) => [`en${i}`, equipos[i - 1].slice(1)])]) } };
  }

  // Circuitos desde un tablero. rama: { tipo, nombre, t, tramo, hijos }; las cargas no tienen hijos
  function circuitos(ramas, { tri = false, llegada = "Llegada del tablero", tramos: tr = {} } = {}) {
    const P = tri ? [...FA, "N"] : ["L", "N"], papel = (k) => (k === "L" ? "L1" : k), sol = [], filas = [[["emp", tri ? "llegada" : "llegada1", llegada]]], t = {}; let n = 0, tierra = "emp.PE";
    const cuelga = (r, sale, nivel, tramo) => { const id = `x${(n += 1)}`, u = r.tramo || tramo; (filas[nivel] = filas[nivel] || []).push([id, r.tipo, r.nombre, propio({ potencia: r.potencia || "", ...(r.w ? { w: r.w } : {}) })]); t[id] = r.t || []; const carga = !r.hijos; P.forEach((k) => sol.push({ etapa: "fuerza", tramo: u, papel: papel(k), a: sale(k), b: `${id}.${carga ? k : `i${k}`}` })); if (carga) { sol.push({ etapa: "fuerza", tramo: u, papel: "PE", a: tierra, b: `${id}.PE` }); tierra = `${id}.PE`; } else r.hijos.forEach((h) => cuelga(h, (k) => `${id}.o${k}`, nivel + 1, u)); };
    ramas.forEach((r) => cuelga(r, (k) => `emp.${k}`, 1, "circuito")); return { o: H.arma({ id: "circuitos", nombre: "Circuitos", filas, sol, tramos: tramos({ circuito: { s: 0 }, ...tr }) }), t };
  }

  function respaldo({ g, nombre, kw, ramas }) {
    const tri = kw >= 10, I = corriente(kw, tri), In = protege(I), s = seccion(In), kva = GRUPOS.find((x) => x >= (kw / 0.8) * 1.1), ups = g === 2 ? [1, 2, 3, 5, 6, 10, 15, 20, 30, 40, 60, 80, 100, 120, 160, 200].find((x) => x >= kw / 0.9) : 0, o = TR.hoja({ tri, In, I, kva, cable: "RZ1K", s, pe: s, grupos: [0, g === 1 ? kw : 0, g === 2 ? kw : 0], ups, litros: 1, reunion: true, directa: ups ? "" : nombre });
    o.porId.get("cg").nombre = nombre; if (g === 0) { o.porId.get("ctl").nombre = "Mando de partida manual"; }
    return { o, t: { gen: [`${num(kva)} kVA`, g === 0 ? "Partida manual, hasta 15 min" : "Toma la carga en 15 s o menos"], kn: [`${In} A`, "Enclavado con K2"], kg: [`${In} A`, "Enclavado con K1"], ups: [`${ups} kVA, en línea`, ...(ramas || ["Autonomía según la sala"])], cg: [`${num(kw)} kW, ${num(I)} A`], be: ["Barra de emergencia"] } };
  }

  // Lógica de contactos: Y en serie, O en paralelo, NO con contacto NC. Los paréntesis negados se abren con De Morgan
  function leer(e) {
    const t = e.replace(/\s/g, ""); let i = 0; const o = (no) => { let a = [y(no)]; while (t[i] === "|") { i += 1; a.push(y(no)); } return a.length > 1 ? { op: no ? "y" : "o", l: a } : a[0]; }, y = (no) => { const a = [n(no)]; while (t[i] === "&") { i += 1; a.push(n(no)); } return a.length > 1 ? { op: no ? "o" : "y", l: a } : a[0]; };
    const n = (no) => { if (t[i] === "!") { i += 1; return n(!no); } if (t[i] === "(") { i += 1; const a = o(no); i += 1; return a; } const k = t[i]; i += 1; return { v: k, no: Boolean(no) }; }; return o(false);
  }
  function mando(d) {
    const sol = [], une = (papel, a, c, tramo = "mando") => sol.push({ etapa: "mando", tramo, papel, a, b: c }), contactos = []; const arma = (z) => {
      if (z.v) { const id = `p${contactos.length + 1}`; contactos.push([id, "pulsador", d.v[z.v], propio({ nc: z.no, w: 170 })]); return [`${id}.n1`, `${id}.n2`]; } const l = z.l.map(arma);
      if (z.op === "y") { l.slice(1).forEach((p, i) => une("M", l[i][1], p[0])); return [l[0][0], l[l.length - 1][1]]; } l.slice(1).forEach((p) => { une("M", l[0][0], p[0]); une("M", l[0][1], p[1]); }); return l[0];
    }, [entra, sale] = arma(leer(d.debe)); une("M", "emp.L", entra); une("M", sale, "k1.a1"); une("N", "k1.a2", "emp.N"); une("L1", "emp.L", "k1.l1", "fuerza"); une("L1", "k1.t1", "sal.L", "fuerza"); une("N", "emp.N", "sal.N", "fuerza"); une("PE", "emp.PE", "sal.PE", "fuerza");
    const palabras = d.debe.replace(/!/g, "NO ").replace(/&/g, " Y ").replace(/\|/g, " O "); return { o: H.arma({ id: "mando", nombre: "Mando", filas: [[["emp", "llegada1", "Alimentación del mando"]], contactos, [["k1", "contactor", "Relé K1"], ["sal", "equipo", "Salida que se manda", propio({ w: 190 })]]], sol, tramos: tramos({ mando: { c: "H07Z1", s: 1.5 }, fuerza: { s: 0 } }) }), t: { k1: [`Cierra con: ${palabras}`, ...Object.entries(d.v).map(([k, v]) => `${k}: ${v}`)] } };
  }

  /* ---------- De cada caso a su instalación ---------- */

  // La respuesta justa: la menor que cumple. Las fuentes de respaldo van de la más rápida a la más lenta, así que ahí es la última
  const correcta = (caso) => { const l = M.opciones(caso).map((_, i) => M.evaluar(caso, i).ok); return caso.m === "respaldo" ? l.lastIndexOf(true) : l.indexOf(true); }, grupoIT = (equipos, x = {}) => salaIT({ equipos, ...x }), TOMA = (nombre, t) => ({ tipo: "equipo", nombre, t, w: 170 });
  const CASOS = {
    falla: (d, i) => grupoIT(d.eq.map(([n, r], k) => [n, `${num(r, 0)} kΩ a tierra`, ...(k === i ? ["Con falla: se desconecta"] : [])])),
    trafo: (d) => { const kva = M.KVA.find((x) => x >= M.MECANICAS.trafo.potencia(d)), dentro = ([, s, f]) => !f && s < 5000; return grupoIT(d.cargas.filter(dentro).map(([n, s]) => [n, `${num(s, 0)} VA`]), { kva, fuera: d.cargas.filter((c) => !dentro(c)).map(([n, s]) => `${n}, ${num(s, 0)} VA`) }); },
    equipotencial: (d, i) => grupoIT([["Equipo del caso", `A ${num(d.L)} m de la barra`], ["Otros equipos"]], { eq: M.MECANICAS.equipotencial.S[i] }),
    distancia: (d, i) => grupoIT([["Equipos A"], ["Equipos B"]], { datoTrafo: [d.lugares[i][0], `A ${num(d.lugares[i][1], 0)} m del equipo más lejano`] }),
    enchufes: (d, i) => { const n = M.MECANICAS.enchufes.N[i], m = Math.ceil(n / 2), l = [`Enchufes 1 a ${m}`, m + 1 === n ? `Enchufe ${n}` : `Enchufes ${m + 1} a ${n}`]; return d.critica ? grupoIT(l.map((x) => [x])) : circuitos(l.map((x, k) => ({ tipo: "dif2", nombre: `Diferencial ${k + 1}`, t: ["30 mA, tipo A"], hijos: [TOMA(x)] }))); },
    grupo: (d, g) => (g === 2 ? grupoIT([["Equipos A"], ["Equipos B"]]) : circuitos([{ tipo: "corte2", nombre: "Automático", t: ["2 polos"], hijos: [{ tipo: "dif2", nombre: "Diferencial", t: [g ? "30 mA, tipo A" : "30 mA"], hijos: [TOMA(M.RECINTOS[d.r][0])] }] }], { llegada: g ? "Llegada con respaldo en 15 s" : "Llegada con respaldo en 15 min" })),
    diferencial: (d, i) => { const c = Array.from({ length: i + 1 }, () => ({ s: 0, l: [] })); [...d.eq].sort((a, z) => z[1] - a[1]).forEach((e) => { const m = c.reduce((p, x) => (x.s < p.s ? x : p)); m.s += e[1]; m.l.push(e); }); return circuitos(c.map((x, k) => ({ tipo: "dif2", nombre: `Diferencial ${k + 1}`, t: ["30 mA, tipo A", `Fuga normal: ${num(x.s)} mA`], hijos: x.l.map(([n, f]) => TOMA(n, [`${num(f)} mA de fuga`])) }))); },
    selectividad: (d, i) => circuitos([{ tipo: "corte2", nombre: "Protección aguas arriba", t: [`2x${d.op[i]} A`, `Su cable soporta ${d.iz} A`], hijos: [{ tipo: "corte2", nombre: "Protección del circuito final", t: [`2x${d.abajo} A`, `Razón: ${num(d.op[i] / d.abajo, 2)}`], hijos: [TOMA("Circuito final")] }] }]),
    caida: (d, i) => { const s = M.MECANICAS.caida.serie(d)[i], v = M.MECANICAS.caida.evaluar(d, s), In = protege(d.i), n = d.tres ? 4 : 2; return circuitos([{ tipo: d.tres ? "corte4" : "corte2", nombre: "Automático", t: [In <= v.iz ? `${n}x${In} A` : `${n} polos`, `Alimentador de ${num(d.L, 0)} m`], hijos: [{ tipo: d.tres ? "equipo3" : "equipo", nombre: "Carga del alimentador", t: [`${num(d.i)} A, cos φ ${num(d.fp, 2)}`, `Vp = ${num(v.pct, 2)} %`], w: d.tres ? 250 : 190 }] }], { tri: d.tres, tramos: { circuito: { s } } }); },
    campo: (d, i) => circuitos([{ tipo: "corte2", nombre: "Automático", t: [`2x${protege(d.I)} A`, `Conductores a ${num(d.s, 0)} cm entre sí`, `Pasa a ${num(d.ds[i])} m del equipo`], hijos: [{ tipo: "equipo", nombre: "Carga del alimentador", t: [`${num(d.I, 0)} A`], w: 190 }] }], { tramos: { circuito: { s: seccion(protege(d.I)) } } }),
    respaldo: (d) => respaldo({ g: M.RECINTOS[d.r][1], nombre: M.RECINTOS[d.r][0], kw: d.kw }),
    autonomia: (d, i) => respaldo({ g: 2, nombre: "Carga crítica", kw: d.kw, ramas: [`${i + 1} ${i ? "ramas" : "rama"} de ${num(d.V, 0)} V, ${num(d.Ah, 0)} Ah`, `${num(M.MECANICAS.autonomia.minutos(d, i + 1), 0)} minutos medidos`] }),
    logica: (d) => mando(d),
  };
  const instalacion = (caso) => CASOS[caso.m](caso.d, correcta(caso));

  /* ---------- Láminas ---------- */

  const material = (o, w) => { const m = H.material(o, w), t = A.CABLES[m.c].nombre; return `${t}${m.s ? ` ${A.nombreSeccion(m.c, m.s, false)}` : ""}, ${H.COLORES[m.k][0].toLowerCase()}`; }, CAPA = Object.fromEntries(Object.entries(H.COLORES).map(([k, [, c]]) => [`COND_${k.toUpperCase()}`, [k === "blanco" ? "#8E9BB5" : k === "negro" ? "#000000" : c, 0.5]])), PAPEL = { L1: "Fase", L2: "Fase", L3: "Fase", N: "Neutro", PE: "Tierra", M: "Mando" };
  function conexiones(o) {
    const lista = o.comps.map((c) => { const z = { ...c, label: c.nombre, on: false, closed: c.tipo.startsWith("red"), active: false, pressed: false, btnType: c.nc ? "NC" : "NO", o: {} }; z.nodes = c.bornes.map((n) => ({ ...n, label: n.letrero, x: c.x + n.dx, y: c.y + n.dy, dueno: z })); z.n = Object.fromEntries(z.nodes.map((n) => [n.clave, n])); Object.assign(z, z.n); return z; }), porId = new Map(lista.flatMap((z) => z.nodes.map((n) => [n.id, n]))), cables = o.sol.map((w) => ({ from: porId.get(w.a), to: porId.get(w.b), type: H.material(o, w).k }));
    return { nombre: "Diagrama de conexiones", sub: "La solución del caso, de borne a borne", todo: true, capa: (w) => `COND_${w.type.toUpperCase()}`, dibujar: (L) => { const Y = simbolos(); lista.forEach((z) => Y.equipo(z, L)); const r = Y.trazar(lista, cables, o.ancho, o.alto); cables.forEach((w) => L.cable(w, r.get(w))); lista.forEach((z) => z.nodes.forEach((n) => { L.borne(n); if (n.label) L.texto(n.label, n.x, n.y + (n.dy < 0 ? 20 : -20), 10); })); } };
  }
  const CARGAS = ["equipo", "equipo3", "tomaIT", "toma", "grupo2"];
  function unilineal(o, t) {
    const aparatos = o.comps.map((c) => ({ id: c.id, tipo: c.tipo, nombre: c.nombre, x: c.x, bornes: c.bornes.map((n) => ({ id: n.id, clave: n.clave, papel: n.papel })) })), datos = (c) => { const x = (t[c.id] || []).filter(Boolean); return c.tipo.startsWith("red") ? {} : CARGAS.includes(c.tipo) ? { pie: [c.nombre, ...x] } : { t: c.tipo === "barraE" ? x : [c.nombre, ...x] }; };
    const arboles = U.arbol({ aparatos, cables: o.sol }, datos); return U.bloque({ arboles, cabeza: { viene: o.porId.get("emp").nombre } });
  }
  function proyecto(caso, fecha) {
    const Q = M.MECANICAS[caso.m], i = correcta(caso), r = M.evaluar(caso, i), { o, t } = instalacion(caso), bloque = unilineal(o, t), ancho = [["Dato", 84], ["Valor", 120]], nombre = (id) => { const [c, k] = id.split("."), n = o.bornes.get(id), a = o.porId.get(c); return [a.nombre, a.tipo === "equi" ? `Tornillo ${k.slice(1)}` : `${n.letrero || k}${a.corta && /^[io]/.test(k) ? (k[0] === "i" ? " entrada" : " salida") : ""}`]; };
    const tablas = [{ titulo: "El caso", cols: ancho, filas: Q.datos(caso.d) }, { titulo: "La solución", cols: [["Criterio", 44], ["Detalle", 160]], filas: [["Se elige", M.opciones(caso)[i]], ["Por qué", limpia(r.texto)], ["Norma", Q.punto], ["Alcance", "Es el detalle de un circuito. El unilineal completo de un hospital, desde el empalme, sale de las obras de salud del simulador de ejecución. Lo que el caso no fija se calcula en el proyecto"]] }, { ...U.simbologia([bloque]), cols: [["Símbolo", 24], ["Designación", 76], ["Características", 104]] }];
    const c = X.comparar({ plan: o.sol.map((w) => ({ a: w.a, b: w.b, papel: PAPEL[w.papel], mat: material(o, w) })), real: null }), op = { borne: nombre, papel: (p) => p };
    return { proyecto: `${Q.nombre}. ${caso.titulo}`, destino: "Uso médico", archivo: `hospital-${caso.id.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, fecha, capas: CAPA, planilla: [X.hoja(c, op)], hojas: [...U.laminas([bloque], "Diagrama unilineal", "RIC N°18, punto 6.3.15 y anexo 18.5", { tablas }), conexiones(o), { nombre: "Tabla de conexionado", sub: "Para marcar cada conexión en terreno", flujo: [X.tabla(c, op)] }] };
  }
  return { proyecto, instalacion, correcta, leer };
})();
if (typeof module !== "undefined") module.exports = LaminasHospital;
