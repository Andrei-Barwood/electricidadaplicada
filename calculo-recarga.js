/* Recarga de vehículos eléctricos según el RIC N°15, versión 2024 (Resolución Exenta 23.900), y la Instrucción Técnica RIC N°15.1/2026 del trámite TE6. Solo cálculo, sin página.
   Potencias en kW, corrientes en A, largos en m. SAVE es el cargador; PCS, el enchufe fijo para un cable con control; IRVE, toda la instalación de recarga.
   Donde el pliego se contradice se toma lo más exigente:
   - 12.6.3 ajusta la protección a la capacidad del PCS y 12.6.7 pide 16 A o más: un enchufe de 10 A lleva 16 A, como en la figura 15.4.1 b).
   - 14.1.4 deja conectar un SAVE directo al empalme hasta 3 m, y la figura 15.4.1 e) dice 5 m para el modo 4: aquí siempre se pide tablero, que cumple en los dos casos. */
const CalculoRecarga = (() => {
  "use strict";

  const nodo = typeof module !== "undefined", A = nodo ? require("./calculo-alimentadores.js") : CalculoAlimentadores, C = nodo ? require("./calculo-cargas.js") : CalculoCargas, P = "RIC N°15", TE = "Instrucción TE6 2026", R3 = Math.sqrt(3);
  const num = (v) => { const x = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(x) ? x : 0; }, es = (v, d = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: d }), entero = (v, min = 1, max = 200) => Math.min(max, Math.max(min, Math.round(num(v)) || min));
  const TERMICOS = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 320, 400, 500, 630, 800, 1000], DIFERENCIALES = [25, 40, 63, 80, 100, 125, 160, 200, 250, 400, 630, 800, 1000], BARRAS = [63, 100, 125, 160, 250, 400, 630, 800, 1000, 1250], arriba = (l, v) => l.find((x) => x >= v - 1e-6) || null;

  const SERVICIOS = { individual: "Una casa, oficina o taller", edificio: "Un edificio o condominio", publico: "Abierta al público", flota: "Una flota o transporte" };
  // Tabla 15.1: factor de demanda mínimo con gestión de carga, por tramos [hasta kW, factor]
  const TRAMOS = { privado: [[10, 1], [120, 0.5], [Infinity, 0.3]], publico: [[20, 1], [150, 0.6], [Infinity, 0.5]], flota: [[20, 1], [150, 1], [Infinity, 0.5]] };
  const CONEXIONES = { propio: "Con un empalme solo para la recarga", tablero: "Desde un tablero que ya existe", nuevo: "Con un tablero general nuevo, sin tocar el que existe" };
  const MODOS = { 1: "Modo 1, enchufe para bicicletas", 2: "Modo 2, enchufe fijo y cable con control", 3: "Modo 3, cargador en alterna", 4: "Modo 4, cargador rápido en continua" };
  // [nombre, corriente nominal, redes]
  const ENCHUFES = { L10: ["Enchufe tipo L", 10, ["220"]], F16: ["Enchufe tipo F", 16, ["220"]], I16: ["Industrial de 16 A", 16, ["220", "380"]], I32: ["Industrial de 32 A", 32, ["220", "380"]] };
  // [nombre, modo, corriente máxima, redes], 4.13 y figura 15.1.2
  const CONECTORES = { t2: ["Tipo 2 sin cable", 3, 63, ["220", "380"]], t2c: ["Tipo 2 con cable", 3, 63, ["220", "380"]], t1: ["Tipo 1 con cable", 3, 32, ["220"]], gb: ["GB/T AC con cable", 3, 63, ["220", "380"]], ff: ["CCS Tipo 2 (FF)", 4, 400], aa: ["CHAdeMO (AA)", 4, 400], bb: ["GB/T DC (BB)", 4, 250], ee: ["CCS Tipo 1 (EE)", 4, 400] };
  const DIF = { A6: "Tipo A más detector de 6 mA en continua", B: "Tipo B", interno: "Tipo A, y el cargador trae el resto adentro" };
  const CABLES = { RZ1K: "RZ1-K, 0,6/1 kV", RVK: "RV-K, 0,6/1 kV", H07Z1: "H07Z1-K, 450/750 V", H07V: "H07V-K, 450/750 V" };

  const TIPICO = { 1: { red: "220", kw: 2.2, amp: 10 }, 2: { red: "220", pcs: "F16" }, 3: { red: "220", kw: 7, amp: 32, conector: "t2", dif: "A6" }, 4: { red: "380", kw: 50, amp: "", conector: "ff", dif: "A6" } };
  const nuevo = (modo = "3") => ({ nombre: "", modo: String(modo), red: "220", kw: 7, amp: 32, pcs: "F16", conector: "t2", tomas: 1, dif: "A6", cantidad: 1, L: 15, cable: "RZ1K", metodo: "B1", circuitos: 1, ...TIPICO[modo] });
  const NUEVO = { servicio: "individual", sistema: "mono", conexion: "nuevo", vereda: false, techado: false, otras: "", emp: "", La: 5, propio: false, Ls: 15, cable: "RZ1K", metodo: "B1", temp: 30, previa: 1, kA: 6, difTodos: false, dps: false, sgc: false, limite: "", duenos: false, comunes: false, estac: "", tierra: "TNS", rpt: "", v2g: false, puntos: [], items: {} };

  const demanda = (kw, tramos) => { let previo = 0, s = 0; for (const [hasta, f] of tramos) { if (kw <= previo) break; s += (Math.min(kw, hasta) - previo) * f; previo = hasta; } return s; };

  /* ---------- Un punto de recarga y su circuito ---------- */

  function punto(o, e, previa = 0) {
    const modo = +o.modo || 3, save = modo > 2, tres = o.red === "380", V = tres ? 380 : 220, k = (tres ? R3 : 1) * V, fp = modo === 4 ? 0.95 : 1, pcs = ENCHUFES[o.pcs] || ENCHUFES.F16, con = save ? CONECTORES[o.conector] || CONECTORES[modo === 3 ? "t2" : "ff"] : null, cantidad = entero(o.cantidad), tomas = save ? entero(o.tomas, 1, 4) : 1, publico = e.servicio === "publico", nombre = String(o.nombre || "").trim() || (modo === 1 ? "Enchufe de bicicletas" : modo === 2 ? "Enchufe de recarga" : modo === 3 ? "Cargador" : "Cargador rápido"), avisos = [], di = (t, x) => avisos.push([`${nombre}: ${t}.`, /^RIC|^Inst/.test(x) ? x : `${P}, ${x}`]);
    const In = modo === 2 ? pcs[1] : modo === 1 ? 10 : num(o.amp) > 0 ? num(o.amp) : (num(o.kw) * 1000) / k / fp, kw = save && num(o.kw) > 0 ? num(o.kw) : (k * In * fp) / 1000;
    if (!(In > 0)) return { ...o, modo, save, tres, nombre, cantidad, tomas, kw: 0, In: 0, avisos: [], falta: [`${nombre}: anota la potencia o la corriente de la placa.`, `${P}, 18.2`] };
    // Protección: 1,10 veces la corriente del SAVE (12.6.2); la del enchufe, con 16 A como mínimo (12.6.3 y 12.6.7); 10 A en modo 1 (12.6.6)
    const pide = save ? 1.1 * In : modo === 2 ? Math.max(16, In) : 10, term = arriba(TERMICOS, pide), polos = tres ? 4 : 2, grande = save && kw > 100;
    const dif = modo === 3 && o.dif === "B" ? { tipo: "B", mA: 30, extra: "" } : { tipo: "A", mA: grande && (modo === 4 || o.dif === "interno") ? 300 : 30, extra: modo === 3 && o.dif !== "interno" ? "Detector de 6 mA CC" : "" }; dif.In = arriba(DIFERENCIALES, term || 0); dif.polos = polos;
    if (e.sistema !== "tri" && tres) di("es trifásico y la instalación es monofásica", "RIC N°01, anexo 1.3");
    if (modo < 3) { if (publico) di(`el modo ${modo} no se permite en recarga pública`, modo === 2 ? "6.1.2 y 14.3.3" : "14.3.3"); if (e.servicio === "flota") di("una flota se carga en modo 3 o 4", "14.4.1"); if (e.tierra === "TT") di("los enchufes de recarga van en un esquema TN-S", "11.2"); if (modo === 1 && tres) di("el modo 1 es de 220 V", "6.1.1"); if (modo === 2 && !pcs[2].includes(o.red)) di(`el ${pcs[0].toLowerCase()} es monofásico`, "4.28"); }
    if (save) {
      if (con[1] !== modo) di(`el conector ${con[0]} no es de modo ${modo}`, "14.1.5"); else if (modo === 3) { if (!con[3].includes(o.red)) di(`el conector ${con[0]} es de 220 V`, "4.13.1"); if (In / tomas > con[2] + 1e-6) di(`el conector ${con[0]} llega a ${con[2]} A y recibe ${es(In / tomas)}`, "4.13"); }
      if (modo === 3 && tomas > 1 && o.dif !== "interno") di("con más de un conector a la vez, cada uno lleva su propio diferencial dentro del cargador", "16.3.8");
      if (publico && e.vereda && kw / tomas < (tres ? 11 : 7) - 1e-6) di(`entrega ${es(kw / tomas)} kW por conector y en la vía pública se piden ${tres ? "11" : "7"}`, "14.3.1");
      if (e.servicio === "edificio" && kw < 3.7 - 1e-6) di("tiene menos de 3,7 kW y no cuenta para clasificar el edificio", "14.2.1");
    }
    const cable = CABLES[o.cable] ? o.cable : "RZ1K", metodo = A.CABLES[cable].metodos.includes(o.metodo) ? o.metodo : A.CABLES[cable].metodos[0]; if (tres && /^H07/.test(cable)) di("en trifásico el cable es de 0,6/1 kV", "10.4");
    const L = num(o.L), linea = term ? A.dimensionar({ tipo: "enchufes", i: In, idis: pide, in: term, tres, largo: L, cable, metodo, temp: num(e.temp) || 30, circuitos: entero(o.circuitos, 1, 20), conNeutro: true, neutro: "lineal", fp, previa }) : { error: "No hay un interruptor de esa corriente.", avisos: [] };
    if (linea.error) di(linea.error.replace(/\.$/, "").replace(/^./, (x) => x.toLowerCase()), "RIC N°04, 6.2"); else linea.avisos.forEach(([t, x]) => di(t.replace(/\.$/, "").replace(/^./, (y) => y.toLowerCase()), x));
    return { ...o, modo, save, tres, V, nombre, cantidad, tomas, con, pcs, In, kw, fp, pide, term, polos, dif, curva: "C", cable, metodo, L, linea, avisos, falta: L > 0 ? null : [`${nombre}: anota el largo del circuito.`, "RIC N°03, 5.1.3"] };
  }

  /* ---------- Toda la instalación ---------- */

  function evaluar(e0) {
    const e = { ...NUEVO, ...e0 }, tri = e.sistema === "tri", publico = e.servicio === "publico", temp = num(e.temp) || 30, avisos = [], falta = [], notas = [], hay = (e.puntos || []).length > 0, bajoTablero = e.conexion !== "propio", conSub = bajoTablero && Boolean(e.propio);
    let puntos = (e.puntos || []).map((o) => punto(o, e)); const suma = (f, g = () => true) => puntos.filter(g).reduce((s, q) => s + f(q) * q.cantidad, 0), kwPCS = suma((q) => q.kw, (q) => !q.save), kwSAVE = suma((q) => q.kw, (q) => q.save), tramos = TRAMOS[e.servicio === "publico" ? "publico" : e.servicio === "flota" ? "flota" : "privado"];

    // Gestión de carga: el SGC pone el límite. La tabla 15.1 dice hasta dónde se puede achicar el alimentador
    const minimo = demanda(kwSAVE, tramos), sgc = Boolean(e.sgc) && kwSAVE > 0, limite = sgc ? Math.min(kwSAVE, num(e.limite) > 0 ? num(e.limite) : minimo) : kwSAVE, fg = kwSAVE ? limite / kwSAVE : 1, instalada = kwPCS + limite;
    const fdA = sgc && kwSAVE ? Math.max(limite, minimo) / kwSAVE : 1; // solo para alimentadores: un subalimentador va con factor 1 (9.4.2)
    if (sgc && !bajoTablero && limite < minimo - 1e-6) notas.push([`El SGC limita a ${es(limite)} kW, pero el alimentador se calcula con ${es(minimo)} kW: es lo menos que admite la tabla.`, `${P}, 9.4.1 y tabla 15.1`]);

    // Cada unidad con su circuito; los monofásicos van a la fase menos cargada
    const fases = [0, 0, 0], fasesD = [0, 0, 0], unidades = []; let n = 0;
    puntos.forEach((q, j) => { for (let i = 0; i < q.cantidad && q.In; i++) { n += 1; const f = q.tres ? [0, 1, 2] : [tri ? fases.indexOf(Math.min(...fases)) : 0]; f.forEach((x) => { fases[x] += q.In; fasesD[x] += (q.save ? 1.1 : 1) * q.In; }); unidades.push({ n, j, fase: q.tres ? "3F" : `L${f[0] + 1}`, nombre: q.cantidad > 1 ? `${q.nombre} ${i + 1}` : q.nombre }); } });
    const parte = (fd) => { const l = [0, 0, 0]; unidades.forEach((u) => { const q = puntos[u.j], v = (q.save ? fd : 1) * q.In; (q.tres ? [0, 1, 2] : [+u.fase[1] - 1]).forEach((x) => { l[x] += v; }); }); return Math.max(...l); }, mayor = Math.max(0, ...puntos.map((q) => q.term || 0)), general = (fd) => arriba(TERMICOS, Math.max(parte(fd) * 1.1, mayor));

    // Empalme: capacidad por la potencia instalada de la recarga más la de las otras cargas (7.4)
    const otras = bajoTablero ? num(e.otras) : 0, total = instalada + otras, filas = C.EMPALMES[tri ? "tri" : "mono"], actual = bajoTablero ? filas.find(([a]) => a === num(e.emp)) || null : null, termProp = general(fdA), pideEmp = hay ? filas.find(([a, kw]) => kw >= total - 1e-6 && (bajoTablero || a >= (termProp || 0))) || null : null, alcanza = !actual || actual[1] >= total - 1e-6, empalme = bajoTablero ? (actual && alcanza ? actual : pideEmp) : pideEmp, cabe = actual ? actual[1] - otras - kwPCS : 0;
    if (hay && !pideEmp) avisos.push([`Se necesitan ${es(total)} kW y el mayor empalme ${tri ? "trifásico" : "monofásico"} es de ${es(filas[filas.length - 1][1])} kW. ${tri ? "Corresponde media tensión" : "Pasa la instalación a trifásica o limita la recarga con un SGC"}.`, "RIC N°01, anexo 1.3"]);
    if (hay && actual && !alcanza) avisos.push([`El empalme de ${actual[0]} A entrega ${es(actual[1])} kW y se necesitan ${es(total)}. ${pideEmp ? `Pide uno de ${pideEmp[0]} A` : "Pide un aumento"}${cabe > 0 && kwSAVE ? `, o limita la recarga a ${es(Math.floor(cabe * 10) / 10)} kW con un SGC` : ""}.`, e.comunes ? `${P}, 7.3 y 7.4` : `${P}, 7.4`]);

    // Alimentadores: del empalme al tablero, y del tablero al de recarga si va aparte
    const tramo = (id, nombre, de, a, tipo, i, inn, largo, previa) => { const c = CABLES[e.cable] && A.CABLES[e.cable].alimenta ? e.cable : "RZ1K", metodo = A.CABLES[c].metodos.includes(e.metodo) ? e.metodo : "B1", r = inn ? A.dimensionar({ tipo: "alimentador", i, idis: inn, in: inn, tres: tri, largo: num(largo), cable: c, metodo, temp, circuitos: 1, conNeutro: true, neutro: "lineal", fp: 1, previa }) : { error: "No hay un interruptor de esa corriente.", avisos: [] }; if (r.error) avisos.push([`${nombre}: ${r.error}`, "RIC N°04, 6.2"]); else r.avisos.forEach(([t, x]) => avisos.push([`${nombre}: ${t}`, x])); if (!(num(largo) > 0)) falta.push([`${nombre}: anota su largo.`, "RIC N°03, 5.1.3"]); return { id, nombre, de, a, tipo, i, in: inn, L: num(largo), cable: c, metodo, r }; };
    const alims = []; let previa = 0;
    if (hay && e.conexion === "propio") { alims.push(tramo("alim", "Alimentador", "Empalme", "Tablero de recarga", "alimentador", parte(fdA), termProp, e.La, 0)); previa = alims[0].r.total || 0; }
    if (hay && e.conexion === "nuevo") { const In = empalme ? empalme[0] : null, iT = total ? (total * 1000) / (tri ? R3 * 380 : 220) : 0; alims.push(tramo("alim", "Alimentador", "Empalme", "Tablero general nuevo", "alimentador", iT, In, e.La, 0)); previa = alims[0].r.total || 0; }
    if (e.conexion === "tablero") previa = Math.max(0, num(e.previa));
    if (hay && conSub) { const q = tramo("sub", "Subalimentador", e.conexion === "nuevo" ? "Tablero general nuevo" : "Tablero existente", "Tablero de recarga", "sub", parte(1), general(1), e.Ls, previa); alims.push(q); previa = q.r.total || previa; }
    puntos = (e.puntos || []).map((o) => punto(o, e, previa)); puntos.forEach((q) => { avisos.push(...q.avisos); if (q.falta) falta.push(q.falta); });

    // Corte general del tablero donde nacen los circuitos
    const sub = alims.find((q) => q.id === "sub"), alim = alims.find((q) => q.id === "alim"), corte = sub ? sub.in : alim ? alim.in : null, dps = publico || Boolean(e.dps), irve = kwPCS + kwSAVE;
    if (sub && empalme && sub.in > empalme[0]) avisos.push([`El tablero de recarga pide un corte de ${sub.in} A y el empalme es de ${empalme[0]} A. Conecta menos cargadores a la vez o aumenta el empalme.`, `${P}, 9.4.2 y 12.6.5`]);
    if (e.sistema === "mono" && unidades.length > 1 && fases[0] * 220 / 1000 > 13) notas.push(["Con más de un cargador conviene un empalme trifásico, que reparte la carga.", "RIC N°01, anexo 1.3"]);

    // Dos cortes en serie se esperan si el de arriba es al menos 1,6 veces el de abajo, la misma razón que usa Protecciones
    const abajo = sub ? sub.in : mayor; if (hay && bajoTablero && empalme && abajo && empalme[0] / abajo < 1.6 - 1e-9 && empalme[0] >= abajo) { const chico = puntos.find((q) => q.save && q.term === mayor), menor = chico && [...TERMICOS].reverse().find((x) => x < mayor && empalme[0] / x >= 1.6); notas.push([`El corte del empalme es de ${empalme[0]} A y el de la recarga, de ${abajo} A: ante una sobrecarga pueden abrir los dos.${menor && chico.modo === 3 ? ` Si el cargador se puede ajustar a ${Math.floor(menor / 1.1 / 5) * 5 >= 10 ? Math.floor(menor / 1.1 / 5) * 5 : Math.floor(menor / 1.1)} A, baja a ${menor} A y se esperan.` : ""}`, `${P}, 12.6.5`]); }
    if (hay && instalada > 20) notas.push(["Elige el poder de corte con el cálculo de cortocircuito, que se adjunta sobre 20 kW.", `${TE}, 7.4.6.2.7`]);

    // Edificio preparado o semi preparado (14.2.1): cuentan los PCS y los SAVE de 3,7 kW o más
    const estac = e.servicio === "edificio" ? Math.round(num(e.estac)) : 0, conPunto = puntos.filter((q) => q.modo === 2 || (q.save && q.kw >= 3.7 - 1e-6)).reduce((s, q) => s + q.cantidad * q.tomas, 0), cobertura = estac > 0 ? Math.min(1, conPunto / estac) : null, nivel = cobertura === null ? "" : cobertura >= 1 ? "Preparado para electromovilidad" : cobertura >= 0.5 ? "Semi preparado para electromovilidad" : "Sin clasificación";
    const medida = Boolean(e.duenos || e.comunes || (e.servicio === "edificio" && cobertura !== null && cobertura >= 0.5));

    // Recarga pública: qué conectores deben estar (14.3.4 a 14.3.6)
    if (publico && hay) {
      const ac = puntos.filter((q) => q.modo === 3), cc = puntos.filter((q) => q.modo === 4), cuenta = (l) => l.reduce((s, q) => s + q.cantidad * q.tomas, 0), ff = cc.filter((q) => q.conector === "ff");
      if (ac.length && !ac.some((q) => q.conector === "t2")) avisos.push(["Falta un cargador de modo 3 con conector Tipo 2 sin cable.", `${P}, 14.3.4`]); if (cc.length && !ff.length) avisos.push(["Falta un cargador de modo 4 con conector CCS Tipo 2 (FF), para 900 V o más.", `${P}, 14.3.5`]); else if (e.vereda && cc.length && cuenta(ff) < cuenta(cc) / 2) avisos.push(["En la vía pública la mitad de los conectores rápidos son CCS Tipo 2 (FF).", `${P}, 14.3.6`]);
    }
    if (hay && bajoTablero && !(num(e.emp) > 0)) falta.push(["Elige la corriente de tu empalme actual.", `${P}, 7.4`]); if (hay && bajoTablero && !(num(e.otras) > 0)) falta.push(["Anota la potencia de las otras cargas del empalme.", `${P}, 7.4`]);

    const base = { e, tri, puntos, unidades, publico, bajoTablero, conSub, sgc, medida, irve, instalada, dps, hayPCS: kwPCS > 0, haySAVE: kwSAVE > 0, hay3: puntos.some((q) => q.modo === 3), hay4: puntos.some((q) => q.modo === 4) }, items = hay ? ITEMS.filter((q) => q[3](base)).map(([id, t, x]) => ({ id, t: typeof t === "function" ? t(base) : t, punto: `${P}, ${typeof x === "function" ? x(base) : x}`, listo: Boolean((e.items || {})[id]) })) : [], pend = items.filter((q) => !q.listo).length; if (pend) falta.push([`${pend} ${pend === 1 ? "requisito" : "requisitos"} por confirmar.`, P]);
    const peor = Math.max(0, ...puntos.map((q) => (q.linea && q.linea.total) || 0));
    return { hay, ...base, kwPCS, kwSAVE, minimo, limite, fg, fdA, fases, otras, total, actual, alcanza, empalme, pideEmp, alims, alim, sub, previa, corte, barra: arriba(BARRAS, corte || mayor), mayor, estac, conPunto, cobertura, nivel, avisos, falta, notas, items, te6: hay ? te6(base) : [], licencia: base.hay4 ? "A o B" : "", peor };
  }

  // [id, texto, punto, cuándo]
  const ITEMS = [
    ["placa", "El tablero dice «Alimentación de infraestructura de recarga de vehículos eléctricos IRVE» y sus protecciones se distinguen de las demás", "8.3 y 8.4", () => true],
    ["exclusivo", "Cada cargador o enchufe tiene su propio circuito, que no alimenta nada más", "12.1 y 12.2", () => true],
    ["dif-todos", "Todos los circuitos del tablero que se interviene tienen diferencial; si se inscribió antes del D.S. N°8, al menos los de enchufes", "13.2.1", (r) => r.e.conexion === "tablero"],
    ["sobrecarga", "Las protecciones que ya existen protegen a sus conductores", "13.2.2", (r) => r.e.conexion === "tablero"],
    ["caliente", (r) => (num(r.e.otras) > 10 ? "Termografía del tablero existente, sin puntos calientes" : "Inspección visual del tablero existente, sin puntos calientes"), "13.2.3", (r) => r.e.conexion === "tablero"],
    ["continuo", "El alimentador hacia el tablero existente es continuo, o tiene una sola unión bien hecha", "13.3.4", (r) => r.e.conexion === "nuevo"],
    ["autorizado", "Los cargadores y cables tienen autorización de la SEC", "16.1", (r) => r.haySAVE || r.hayPCS],
    ["grado", (r) => `Cargador con grado ${r.e.techado || r.e.servicio === "edificio" ? "IP44" : r.e.servicio === "individual" ? "IP54, o IP44 si es una vivienda," : "IP54"} e IK${r.publico && r.e.vereda && !r.e.techado ? "10" : "08"} o más`, "16.3.5, 16.3.6, 16.4.3 y 16.4.4", (r) => r.haySAVE],
    ["altura", "Base del cargador sobre 10 cm del suelo. Conector entre 1 y 1,3 m en muro, o entre 0,6 y 1,3 m en tótem", "15.2 y 15.4", (r) => r.haySAVE],
    ["distancia", "A 5 m o menos de la entrada del vehículo. El cable cuelga y no toca el suelo", "15.3 y 15.6", (r) => r.haySAVE],
    ["choque", "Protegido de los golpes de los autos, con tope de ruedas o barrera", "15.8", (r) => r.haySAVE],
    ["ducto", "Canalización que resiste golpes donde circulan vehículos: tubo de código 5 y 4, o bandeja IK08", "10.9 y tabla 15.2", () => true],
    ["luz", (r) => `Iluminación de ${r.e.techado ? "50" : "20"} lux o más en el suelo, donde se conecta el vehículo`, "15.1", () => true],
    ["tierra", "Puesta a tierra medida, y todas las partes metálicas unidas a ella", "11.4 a 11.7", () => true],
    ["selectividad", (r) => (r.instalada > 150 ? "Estudio de coordinación y selectividad" : "General en curva D y circuitos en curva C, o un estudio de selectividad"), "12.6.5", () => true],
    ["comunes", "Autorización del administrador para usar el empalme de servicios comunes", "7.3", (r) => r.e.comunes],
    ["gestion", "Cargadores que se pueden limitar a distancia (SGC)", (r) => (r.e.servicio === "edificio" ? "14.2.7" : "16.3.10 y 16.4.7"), (r) => r.haySAVE && (r.e.servicio === "edificio" || r.irve > 100)],
    ["senal", (r) => (r.publico ? "Señal de recarga, con el borde inferior entre 1,8 y 2 m" : "Señal que diga que la recarga es privada, si el lugar tiene acceso público"), (r) => (r.publico ? "14.3.7" : "14.1.7"), (r) => r.publico || r.e.servicio === "individual"],
    ["parada", "Botón de parada de emergencia a la vista, o aviso de desconexión a distancia", "16.3.9 y 16.4.11", (r) => r.publico],
    ["ocpp", "Cargadores que informan su estado con OCPP 1.6 o superior, y cada conector con su número", "14.3.2, 14.3.9 y 14.3.10", (r) => r.publico],
    ["pago", "Se activa en el mismo cargador o con un código QR", "14.3.11", (r) => r.publico],
    ["rotulos", "Instrucciones de uso en español, contacto del servicio técnico y pasos para apagar en una emergencia", "18.3", (r) => r.publico],
    ["vandalismo", "Protección contra vandalismo", "14.3.4", (r) => r.publico && r.e.vereda && r.hay3],
    ["manuales", "Manual de operación, plan de mantención y protocolo de emergencia", "14.4.3", (r) => r.e.servicio === "flota"],
    ["v2g", "Protección RI externa con botón de prueba, interruptor de acoplamiento y desconexión en isla antes de 2 s. La conexión se tramita como generación para autoconsumo", "17.1 a 17.7", (r) => r.e.v2g],
  ];

  // Lo que se adjunta a la declaración TE6
  function te6(r) {
    const l = [], pon = (t, x) => l.push([t, `${TE}, ${x}`]), kw = r.instalada;
    if (r.publico || kw > 10) pon("Memoria explicativa con cálculos, especificaciones, cubicación y anexo de puesta a tierra", r.publico ? "7.4.2" : "7.4.1"); if (kw > 20) pon("Cálculo de cortocircuito, o el nivel que informe la distribuidora", "7.4.6.2.7"); if (kw > 150) pon("Estudio de coordinación y selectividad, con sus curvas", "7.4.8.1");
    pon("Diagrama unilineal desde la acometida hasta el cargador más lejano, y planos con cuadros de carga y de caídas", "7.5"); pon("Informe de imágenes de la obra terminada", "7.6"); if (r.publico) pon("Manual de usuario de cada modelo de cargador", "7.7"); pon("Informe de verificación inicial, con instrumentos calibrados hace 36 meses o menos", "7.8"); return l;
  }

  // Filas para Cargas. Con gestión de carga va lo que el SGC deja pasar
  function cargas(r) {
    return r.puntos.filter((q) => q.In).flatMap((q) => { const w = Math.round(q.kw * 1000 * (q.save ? r.fg : 1)), l = r.unidades.filter((u) => r.puntos[u.j] === q), por = new Map(); l.forEach((u) => por.set(u.fase, (por.get(u.fase) || 0) + 1)); return [...por].map(([fase, cantidad]) => ({ id: `ve-${q.id}${por.size > 1 ? `-${fase}` : ""}`, lugar: q.nombre, cantidad, clase: "equipo", w, fase })); });
  }
  return { SERVICIOS, TRAMOS, CONEXIONES, MODOS, ENCHUFES, CONECTORES, DIF, CABLES, TIPICO, NUEVO, ITEMS, TERMICOS, nuevo, demanda, punto, evaluar, cargas, num, es };
})();
if (typeof module !== "undefined") module.exports = CalculoRecarga;
