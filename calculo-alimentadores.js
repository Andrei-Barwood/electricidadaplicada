/* Sección, caída de tensión y canalización según los RIC N°03, N°04 y N°06. Solo cálculo, sin página.
   Cobre, en serie milimétrica o AWG; corrientes en A, largos en m, caídas en % de la tensión nominal. */
const CalculoAlimentadores = (() => {
  "use strict";

  const VF = 220, VL = 380, RAIZ3 = Math.sqrt(3), MAX_TRAMO = 3, MAX_TOTAL = 5; // RIC N°03, 5.1.3
  const PLETINAS = { 24: ["12x2", 125], 30: ["15x2", 155], 45: ["15x3", 185], 40: ["20x2", 205], 60: ["20x3", 245], 75: ["25x3", 300], 100: ["20x5", 325], 125: ["25x5", 395], 150: ["30x5", 450], 200: ["40x5", 600], 300: ["30x10", 676], 400: ["40x10", 850], 500: ["50x10", 1030] }; // barras de cobre: mm² -> [medidas, A], RIC N°02
  const S = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300];

  // RIC N°04, tabla 4.1: ohm/km a 20 °C, conductor cableado y conductor flexible
  const R20 = { cable: [12.1, 7.41, 4.61, 3.08, 1.83, 1.15, 0.73, 0.52, 0.39, 0.27, 0.19, 0.15, 0.12, 0.09, 0.08, 0.06], flexible: [13.3, 7.98, 4.95, 3.3, 1.91, 1.21, 0.78, 0.55, 0.39, 0.27, 0.21, 0.16, 0.13, 0.1, 0.08, 0.06] };
  const X = 0.08; // ohm/km, valor usual de cables de baja tensión (IEC 60364-5-52, anexo G)

  // RIC N°04, tabla 4.4
  const CAPACIDAD = {
    70: { A1: [14, 18, 24, 31, 42, 56, 73, 89, 108, 136, 164, 188, 216, 245, 286, 328], B1: [16, 21, 28, 36, 50, 68, 89, 110, 134, 171, 207, 239, 262, 296, 346, 394], E: [19, 24, 31, 43, 60, 80, 101, 126, 153, 196, 238, 276, 319, 364, 430, 497] },
    90: {
      A1: [17, 23, 31, 40, 54, 73, 95, 117, 141, 179, 216, 249, 285, 324, 380, 435], A2: [17, 22, 30, 38, 51, 68, 89, 109, 130, 164, 197, 227, 259, 295, 346, 396],
      B1: [18, 24, 37, 48, 66, 88, 117, 144, 175, 222, 269, 312, 342, 384, 450, 514], B2: [19, 24, 35, 44, 60, 80, 105, 128, 154, 194, 233, 268, 300, 340, 398, 455],
      D1: [19, 33, 42, 52, 68, 89, 113, 136, 159, 197, 232, 263, 296, 332, 382, 431], D2: [23, 38, 59, 74, 98, 126, 161, 194, 230, 282, 339, 386, 431, 486, 563, 629],
      E: [19, 32, 42, 54, 75, 100, 127, 158, 192, 246, 298, 346, 399, 456, 538, 621], F: [null, null, 42, 55, 77, 105, 141, 176, 216, 279, 342, 400, 464, 533, 634, 736],
    },
  };
  const METODOS = {
    A1: "Unipolares en ducto embutido", A2: "Multiconductor en ducto embutido", B1: "Unipolares en ducto a la vista", B2: "Multiconductor en ducto a la vista",
    D1: "En ducto enterrado", D2: "Directamente enterrado", E: "Multiconductor en bandeja o escalerilla", F: "Unipolares en bandeja o escalerilla",
  };
  // Tabla 4.2. alimenta: se permite como alimentador o subalimentador. libre: sin halógenos
  const CABLES = {
    H07V: { nombre: "H07V-K", temp: 70, k: 115, r: "flexible", alimenta: true, libre: false, metodos: ["A1", "B1"], ductos: "interior" },
    H07Z1: { nombre: "H07Z1-K", temp: 70, k: 115, r: "flexible", alimenta: false, libre: true, metodos: ["A1", "B1"], ductos: "interior" },
    RVK: { nombre: "RV-K", temp: 90, k: 143, r: "flexible", alimenta: true, libre: false, metodos: ["A1", "A2", "B1", "B2", "D1", "D2", "E", "F"], ductos: "fuerza" },
    THHN: { nombre: "THHN", temp: 90, k: 100, awg: true, r: "concentrico", alimenta: true, libre: false, metodos: ["A1", "B1"], ductos: "thhn" },
    RZ1K: { nombre: "RZ1-K", temp: 90, k: 143, r: "flexible", alimenta: true, libre: true, metodos: ["A1", "A2", "B1", "B2", "D1", "E", "F"], ductos: "fuerza" },
  };
  // Tablas 4.17 y 4.19: diámetro nominal del ducto para 1 a 5 conductores, de 1,5 a 240 mm²
  const DUCTOS = {
    interior: [[16, 16, 16, 20, 20], [16, 16, 20, 20, 20], [16, 16, 20, 20, 25], [16, 16, 20, 25, 25], [16, 20, 25, 32, 32], [20, 25, 32, 40, 40], [20, 32, 40, 40, 50], [25, 32, 40, 50, 50], [32, 40, 50, 63, 63], [32, 50, 63, 63, 75], [40, 50, 63, 75, 100], [40, 63, 75, 100, 100], [50, 63, 75, 100, 100], [50, 75, 100, 100, 125], [63, 100, 100, 125, 125]],
    fuerza: [[16, 16, 16, 20, 25], [16, 20, 20, 32, 32], [16, 25, 25, 32, 40], [16, 25, 32, 32, 40], [20, 32, 32, 40, 50], [25, 32, 40, 50, 50], [25, 40, 50, 50, 63], [32, 40, 50, 63, 63], [32, 50, 63, 63, 75], [40, 50, 63, 75, 75], [40, 63, 75, 100, 100], [50, 63, 75, 100, 100], [50, 75, 100, 100, 125], [63, 75, 100, 125, 125], [63, 100, 125, 125, 150]],
  };

  /* Serie americana para THHN: tabla 4.1 (cableado concéntrico), 4.4 (90 °C, métodos A1 y B1) y 4.18.
     El 3 AWG queda fuera porque la tabla de ductos no lo trae. */
  const CALIBRES = ["14", "12", "10", "8", "6", "4", "2", "1", "1/0", "2/0", "3/0", "4/0", "250", "300", "350", "400", "500"];
  const AWG = {
    S: [2.08, 3.31, 5.26, 8.37, 13.3, 21.1, 33.6, 42.4, 53.5, 67.4, 85, 107.2, 126.7, 152, 177.3, 202.7, 253.3],
    R20: { concentrico: [8.62, 5.43, 3.41, 2.14, 1.35, 0.85, 0.53, 0.42, 0.34, 0.27, 0.21, 0.17, 0.14, 0.11, 0.1, 0.09, 0.07] },
    CAPACIDAD: { 90: { A1: [21, 28, 37, 49, 65, 86, 114, 132, 152, 175, 201, 232, 257, 287, 316, 342, 392], B1: [24, 31, 39, 59, 79, 105, 141, 163, 188, 217, 251, 290, 322, 344, 374, 405, 464] } },
    DUCTOS: { thhn: [[16, 16, 16, 20, 20], [16, 16, 20, 20, 20], [16, 16, 20, 20, 25], [16, 25, 25, 25, 32], [16, 25, 25, 32, 32], [20, 32, 32, 40, 50], [25, 32, 40, 50, 50], [25, 40, 50, 50, 63], [32, 40, 50, 63, 63], [32, 50, 63, 63, 75], [32, 50, 63, 75, 75], [40, 50, 63, 75, 100], [40, 63, 75, 100, 100], [50, 63, 75, 100, 100], [50, 63, 75, 100, 100], [50, 75, 100, 100, 125], [63, 75, 100, 125, 125]] },
  };
  const METRICA = { S, R20, CAPACIDAD, DUCTOS };
  const serie = (cable) => (CABLES[cable].awg ? AWG : METRICA);
  // "10 mm²" o "8 AWG"; con detalle, "8 AWG (8,37 mm²)"
  function nombreSeccion(cable, v, detalle) {
    const mm = `${Number(v).toLocaleString("es-CL", { maximumFractionDigits: 2 })} mm²`; if (!CABLES[cable].awg) return mm;
    const c = CALIBRES[AWG.S.indexOf(+v)]; return `${c} ${+c >= 250 ? "kcmil" : "AWG"}${detalle ? ` (${mm})` : ""}`;
  }
  // Con conductores en paralelo: "2 × 4/0 AWG"
  const nombreJuego = (cable, v, par, detalle) => `${par > 1 ? `${par} × ` : ""}${nombreSeccion(cable, v, detalle)}`;
  const resistencia = (cable, v) => { const q = serie(cable); return q.R20[CABLES[cable].r][q.S.indexOf(+v)]; };

  // Tabla 4.6
  const factorAgrupacion = (activos) => (activos <= 3 ? 1 : activos <= 6 ? 0.8 : activos <= 24 ? 0.7 : activos <= 42 ? 0.6 : 0.5);
  // Tabla 4.7: [hasta °C, 70 °C al aire, 90 °C al aire, enterrado]
  const TEMPERATURAS = [[10, 1.22, 1.15, 1.07], [15, 1.17, 1.12, 1.04], [20, 1.12, 1.08, 1], [25, 1.06, 1.04, 0.96], [30, 1, 1, 0.93], [35, 0.94, 0.96, 0.89], [40, 0.87, 0.91, 0.85], [45, 0.79, 0.87, 0.8], [50, 0.71, 0.82, 0.76], [55, 0.61, 0.76, 0.71], [60, 0.5, 0.71, 0.65]];
  function factorTemperatura(t, servicio, enterrado) { const f = TEMPERATURAS.find(([h]) => t <= h); return f ? f[enterrado ? 3 : servicio === 70 ? 1 : 2] : null; }

  // RIC N°06, anexo 6.7, llevado a la sección siguiente de la misma serie
  const siguiente = (v, l = S) => l.find((q) => q >= v - 1e-9) || null;
  const proteccionPE = (s, l = S) => (s <= 25 ? s : s <= 50 ? siguiente(25, l) : siguiente(s / 2, l));

  const MINIMA = { alimentador: 4, sub: 2.5, iluminacion: 1.5, enchufes: 2.5, clima: 2.5, motor: 2.5 }; // RIC N°04, 5.4; RIC N°07, 5.5.1 y 7.3.4
  const PROTECCIONES = [6, 10, 16, 20, 25, 30, 32, 35, 40, 50, 63, 80, 90, 100, 125, 150, 160, 200, 225, 250, 320, 350, 400, 450, 500, 630, 800, 1000];

  // Caída en % para una sección. b = 2 en monofásico (ida y vuelta), 1 en trifásico
  function caida({ i, largo, tres, fp, cable, k, par = 1 }) {
    const c = CABLES[cable], r = serie(cable).R20[c.r][k] * (1 + 0.00393 * (c.temp - 20)), sen = Math.sqrt(1 - fp * fp);
    const v = ((tres ? 1 : 2) * i * (r * fp + X * sen) * largo) / 1000 / par; // volts entre fase y neutro
    return { volts: tres ? v * RAIZ3 : v, pct: (v / VF) * 100 };
  }

  /* t = { tipo, i (corriente que circula), idis (corriente de diseño, con el 1,25 de motores y climatización), in (protección),
           tres, largo, cable, metodo, temp, circuitos, neutro: "lineal" | "nolineal" | "filtros", conNeutro, fp, forzada, previa (% aguas arriba) } */
  const MAX_PAR = 6, MIN_PAR = 50; // RIC N°04, 5.28: en paralelo solo desde 50 mm², todos iguales y del mismo largo
  function dimensionar(t) {
    const pedido = Math.min(MAX_PAR, Math.max(0, Math.round(+t.par || 0))), r = unaVez(t, pedido || 1); if (pedido || !r.error || !r.insuficiente || t.forzada || !["alimentador", "sub"].includes(t.tipo)) return r;
    for (let par = 2; par <= MAX_PAR; par++) { const q = unaVez(t, par); if (!q.error) return q; } return r;
  }
  function unaVez(t, par) {
    const cable = CABLES[t.cable], { S, CAPACIDAD, DUCTOS } = serie(t.cable), tabla = CAPACIDAD[cable.temp][t.metodo], enterrado = t.metodo[0] === "D";
    const activos = (t.tres ? 3 : 2) * Math.max(1, t.circuitos || 1) * par, enDucto = ["A1", "A2", "B1", "B2", "D1"].includes(t.metodo);
    const fn = enDucto || par > 1 ? factorAgrupacion(activos) : 1, ft = factorTemperatura(t.temp, cable.temp, enterrado);
    const pide = Math.max(t.idis || t.i, t.in || 0), minimo = Math.max(MINIMA[t.tipo], 0), previa = t.previa || 0, avisos = [];
    if (!ft) return { error: `Sobre 60 °C de ambiente la tabla 4.7 no da factor.`, avisos };
    const capacidad = (k) => (tabla[k] ? tabla[k] * fn * ft * par : 0), con = (k) => (t.largo ? caida({ ...t, k, par }) : null);
    const cumple = (k) => { const d = con(k); return { capacidad: capacidad(k) >= pide - 1e-6, minima: S[k] >= (par > 1 ? MIN_PAR : minimo), tramo: !d || d.pct <= MAX_TRAMO + 1e-6, total: !d || d.pct + previa <= MAX_TOTAL + 1e-6 }; };
    const todos = (q) => q.capacidad && q.minima && q.tramo && q.total;
    let k = S.findIndex((s, n) => todos(cumple(n)));
    const auto = k, porque = [];
    if (k >= 0) {
      const soloCapacidad = S.findIndex((s, n) => capacidad(n) >= pide - 1e-6);
      if (k > soloCapacidad) porque.push(!cumple(k - 1).minima ? "minima" : "caida"); else porque.push("capacidad");
    }
    if (t.forzada) k = S.indexOf(+t.forzada);
    if (k < 0) return { error: previa >= MAX_TOTAL ? "El tramo anterior ya ocupa toda la caída permitida." : `No basta con ${nombreSeccion(t.cable, S[S.length - 1])}: se requieren conductores en paralelo o un tramo más corto.`, insuficiente: previa < MAX_TOTAL, par, avisos, fn, ft, pide };
    const s = S[k], q = cumple(k), d = con(k);
    const neutro = t.tres && t.conNeutro === false ? null : t.tres && t.neutro === "nolineal" ? siguiente(s * 1.5, S) : s; // RIC N°03, 6.4
    const pe = proteccionPE(s, S);
    if (["alimentador", "sub"].includes(t.tipo) && !cable.alimenta) avisos.push(["El cable H07Z1 no se permite como alimentador ni subalimentador.", "RIC N°04, tabla 4.2"]);
    if (t.reunion && !cable.libre) avisos.push(["En un local de reunión de personas el cable debe ser libre de halógenos.", "RIC N°04, 5.5"]);
    if (!q.capacidad) avisos.push([`Transporta ${Math.floor(capacidad(k) * 10) / 10} A y necesita ${Math.ceil(pide * 10) / 10} A.`, "RIC N°04, 6.2"]);
    if (!q.minima) avisos.push(par > 1 ? ["En paralelo cada conductor es de 50 mm² o más.", "RIC N°04, 5.28"] : [`La sección mínima es ${String(minimo).replace(".", ",")} mm².`, "RIC N°04, 5.4"]);
    if (!q.tramo) avisos.push(["La caída del tramo supera el 3 %.", "RIC N°03, 5.1.3"]);
    if (!q.total) avisos.push(["La caída acumulada supera el 5 %.", "RIC N°03, 5.1.3"]);

    // Ducto: todos los conductores contados a la sección mayor, que es el lado seguro
    let ducto = null, area = null;
    if (["A1", "B1", "D1"].includes(t.metodo)) {
      const cantidad = (t.tres ? 3 : 1) + (neutro ? 1 : 0) + 1, mayor = S.indexOf(neutro && neutro > s ? neutro : s), fila = DUCTOS[cable.ductos][mayor];
      if (Math.max(1, t.circuitos || 1) === 1 && fila) ducto = Math.max(fila[cantidad - 1], enterrado ? 25 : 0);
      else area = Infinity;
    }
    return { s, k, par, auto: auto >= 0 ? S[auto] : null, neutro, pe, capacidad: capacidad(k), fn, ft, pide, activos, volts: d && d.volts, pct: d && d.pct, total: d && d.pct + previa, ducto, sinTabla: area === Infinity, porque: porque[0], ok: todos(q) && avisos.length === 0, avisos };
  }

  const elegirProteccion = (i) => PROTECCIONES.find((q) => q >= i - 1e-6) || null;

  /* Arma los tramos a partir del análisis de cargas (entrada e y resultado r de CalculoCargas). */
  function desdeCargas(e, r) {
    const tri = e.sistema === "tri", fp = +e.fp || 0.93, l = [];
    if (!r.instalada) return l;
    const mayor = Math.max(0, ...r.fuerza.filter((c) => c.motor && c.w && !c.ascensor).map((c) => c.i)); // RIC N°07, 5.5.5: 1,25 veces el motor mayor
    const iClima = r.clima.reduce((s, c, n) => s + (tri && e.clima[n].fase !== "3F" ? c.i / 3 : c.i), 0);
    const idis = r.iMax + 0.25 * mayor + 0.25 * iClima, fila = r.empalme && r.empalme.fila;
    l.push({ id: "general", nombre: "Alimentador general", fase: "3F", desde: "Empalme", hasta: "Tablero general", tipo: "alimentador", kw: r.demanda, i: r.iMax, idis, in: Math.max(fila ? fila[0] : 0, elegirProteccion(idis) || 0), tres: tri, fp });
    e.alumbrado.forEach((c, n) => { const q = r.alumbrado[n]; if (q.w) l.push({ id: c.id || `L${n + 1}`, fase: c.fase, nombre: c.lugar || `Alumbrado ${n + 1}`, desde: "Tablero general", hasta: c.lugar || "Circuito", tipo: +c.enchufes || +c.otros ? "enchufes" : "iluminacion", kw: q.w / 1000, i: q.i, idis: q.i, in: q.disyuntor || 0, tres: tri && c.fase === "3F", fp }); });
    e.fuerza.forEach((c, n) => { const q = r.fuerza[n]; if (q.w) l.push({ id: c.id || `F${n + 1}`, nombre: (c.lugar || `Fuerza ${n + 1}`) + (+c.cantidad > 1 ? ` (${c.cantidad}, uno por circuito)` : ""), desde: "Tablero general", hasta: c.lugar || "Equipo", tipo: "motor", kw: q.w / 1000 / (+c.cantidad || 1), cuantos: +c.cantidad || 1, i: q.i, idis: q.i * (q.motor && !q.ascensor ? 1.25 : 1), in: q.ascensor ? elegirProteccion(q.i) || 0 : q.motor ? 0 : elegirProteccion(q.i / 0.9) || 0, ascensor: Boolean(q.ascensor), tres: Boolean(q.motor) || (tri && c.fase === "3F"), conNeutro: !q.motor, fp: q.motor ? q.fp : fp, fase: q.motor ? "3F" : c.fase }); });
    e.clima.forEach((c, n) => { const q = r.clima[n]; if (q.w) l.push({ id: c.id || `C${n + 1}`, fase: c.fase, nombre: c.lugar || `Climatización ${n + 1}`, desde: "Tablero general", hasta: c.lugar || "Equipo", tipo: "clima", kw: q.w / 1000, i: q.i, idis: q.i * 1.25, in: q.disyuntor || 0, tres: tri && c.fase === "3F", fp }); });
    return l;
  }

  /* Subalimentador: suma sus circuitos sin factor de demanda (RIC N°03, 6.3), fase por fase, más el 25 % del motor mayor. */
  function cargaDe(hijos, tres) {
    const suma = [0, 0, 0], diseno = [0, 0, 0];
    let motor = 0, kw = 0;
    hijos.forEach((h) => {
      const f = !tres || h.tres ? [0, 1, 2] : [Math.max(0, ["L1", "L2", "L3"].indexOf(h.fase))], n = h.tipo === "motor" ? h.cuantos || 1 : 1;
      if (h.tipo === "motor") motor = Math.max(motor, h.idis - h.i);
      f.forEach((k) => { suma[k] += h.i * n; diseno[k] += (h.tipo === "motor" ? h.i : h.idis) * n; });
      kw += h.kw * n;
    });
    const i = Math.max(...suma), idis = Math.max(...diseno) + motor;
    return { kw, i, idis, in: idis ? elegirProteccion(idis) || 0 : 0 };
  }

  const NUEVO = { habitual: "", temp: 30, neutro: "lineal", reunion: false, filas: {}, subs: [] };
  // Lo elegido para un tramo, o lo habitual si no se ha tocado
  function ajuste(t, e) {
    const grueso = t.tipo === "alimentador" || t.tipo === "sub", d = e.reunion ? (grueso ? "RZ1K" : "H07Z1") : e.habitual === "THHN" ? "THHN" : grueso ? "RVK" : "H07V";
    const f = { largo: "", cable: d, metodo: grueso ? "B1" : "A1", circuitos: 1, seccion: "", desde: "general", ...(e.filas[t.id] || {}) }, m = CABLES[f.cable].metodos;
    return { ...f, metodo: m.includes(f.metodo) ? f.metodo : m[0] };
  }
  /* Todos los tramos en orden: alimentador, cada subalimentador con sus circuitos y los circuitos del tablero general.
     Devuelve [{ t: tramo, f: lo elegido, r: resultado, padre }]. */
  function arbol(base, e, cargas) {
    const tri = cargas.sistema === "tri", temp = +e.temp || 30;
    const dim = (t0, previa) => { const f = ajuste(t0, e), t = +f.in && t0.in ? { ...t0, in: +f.in, propuesta: t0.in } : t0; return { t, f, r: dimensionar({ ...t, largo: +f.largo || 0, cable: f.cable, metodo: f.metodo, circuitos: +f.circuitos || 1, forzada: f.seccion || null, par: +f.par || 0, temp, neutro: e.neutro, reunion: e.reunion, previa }) }; };
    const general = dim(base[0], 0), circuitos = base.slice(1), g = general.r.total || 0;
    const padre = (t) => { const d = ajuste(t, e).desde; return e.subs.some((s) => s.id === d) ? d : "general"; };
    const subs = e.subs.map((s) => dim({ id: s.id, nombre: s.nombre, desde: "Tablero general", hasta: s.nombre, tipo: "sub", tres: tri, fase: "3F", fp: +cargas.fp || 0.93, ...cargaDe(circuitos.filter((t) => padre(t) === s.id), tri) }, g));
    return [general, ...subs.flatMap((s) => [s, ...circuitos.filter((t) => padre(t) === s.t.id).map((t) => ({ ...dim({ ...t, desde: s.t.nombre }, s.r.total || g), padre: s.t.id }))]), ...circuitos.filter((t) => padre(t) === "general").map((t) => ({ ...dim(t, g), padre: "general" }))];
  }

  return { PLETINAS, serie, nombreSeccion, nombreJuego, MAX_PAR, resistencia, CALIBRES, PROTECCIONES, X, cargaDe, NUEVO, ajuste, arbol, S, CABLES, METODOS, CAPACIDAD, DUCTOS, R20, MAX_TRAMO, MAX_TOTAL, factorAgrupacion, factorTemperatura, proteccionPE, caida, dimensionar, desdeCargas };
})();
if (typeof module !== "undefined") module.exports = CalculoAlimentadores;
