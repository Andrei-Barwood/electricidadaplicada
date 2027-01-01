/* Generación solar fotovoltaica conectada a la red: recurso, producción, arreglo, conductores y protecciones.
   Criterios de la instrucción técnica RGR N°02/2024 de la SEC y de la NT Netbilling de la CNE. Solo cálculo, sin página. */
const CalculoSolar = (() => {
  "use strict";

  const AL = typeof module !== "undefined" ? require("./calculo-alimentadores.js") : CalculoAlimentadores;
  const RAD = Math.PI / 180, MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"], DIAS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const TIPICO = [17, 47, 75, 105, 135, 162, 198, 228, 258, 288, 318, 344]; // día representativo de cada mes (Klein)
  /* Climatología de NASA POWER (CERES SYN1deg y MERRA-2): [latitud, radiación global horizontal kWh/m² al día por mes, temperatura media °C, mínima y máxima °C].
     La celda mide de 50 a 100 km, así que no ve cerros ni nieblas locales. */
  const CIUDADES = {
    "Arica": [-18.48, [7.43, 7.21, 6.75, 5.48, 4.14, 3.25, 3.27, 3.95, 4.92, 6.02, 6.99, 7.56], [18.8, 19.2, 18.9, 17.8, 16.7, 15.7, 15.2, 15.9, 16.5, 16.9, 17.3, 17.9], 4, 30],
    "Iquique": [-20.22, [7.73, 7.42, 6.6, 5.19, 3.93, 3.16, 3.24, 3.97, 4.96, 6.18, 7.06, 7.68], [21.0, 21.6, 20.8, 18.8, 17.1, 15.7, 15.0, 15.3, 15.8, 16.8, 17.9, 19.4], 8, 30],
    "Calama": [-22.46, [8.61, 8.0, 7.61, 6.55, 5.43, 4.84, 5.09, 6.14, 7.42, 8.56, 9.25, 9.21], [16.6, 16.4, 15.9, 14.2, 11.3, 10.2, 9.7, 11.0, 12.7, 14.4, 15.6, 16.3], -5, 32],
    "Antofagasta": [-23.65, [8.28, 7.77, 6.8, 5.49, 4.27, 3.58, 3.8, 4.68, 5.94, 7.08, 7.96, 8.59], [20.9, 21.5, 20.4, 18.7, 17.1, 15.9, 14.9, 14.8, 15.1, 16.0, 17.4, 19.1], 10, 27],
    "Copiapó": [-27.37, [8.28, 7.71, 6.5, 5.07, 3.84, 3.49, 3.81, 4.72, 5.97, 7.14, 8.0, 8.4], [20.3, 20.3, 19.0, 16.7, 14.8, 13.4, 12.7, 13.5, 14.2, 15.6, 17.1, 18.6], 3, 34],
    "La Serena": [-29.91, [6.72, 6.23, 5.12, 3.98, 2.96, 2.75, 3.02, 3.72, 4.7, 5.73, 6.36, 6.73], [19.9, 19.9, 19.3, 17.4, 15.6, 14.1, 13.3, 13.9, 14.8, 16.2, 17.7, 18.7], 3, 30],
    "Valparaíso": [-33.05, [7.88, 6.95, 5.71, 4.12, 2.74, 2.31, 2.61, 3.38, 4.71, 6.09, 7.44, 8.02], [17.1, 17.4, 16.8, 15.0, 13.8, 12.6, 11.8, 11.8, 12.2, 13.1, 14.4, 15.7], 6, 23],
    "Santiago": [-33.45, [8.79, 7.93, 6.47, 4.46, 2.87, 2.14, 2.35, 3.13, 4.49, 5.99, 7.73, 8.8], [22.0, 21.2, 19.6, 16.1, 12.6, 9.2, 8.4, 9.7, 11.8, 14.6, 18.0, 20.5], -7, 38],
    "Rancagua": [-34.17, [8.66, 7.8, 6.28, 4.23, 2.59, 1.94, 2.1, 2.8, 4.05, 5.43, 7.27, 8.42], [21.8, 21.0, 19.2, 15.5, 11.8, 8.1, 7.5, 8.8, 11.2, 13.9, 17.4, 20.1], -9, 38],
    "Talca": [-35.43, [8.64, 7.65, 6.02, 4.07, 2.42, 1.87, 2.13, 2.98, 4.46, 5.92, 7.67, 8.55], [22.3, 21.6, 19.2, 15.0, 11.6, 9.1, 8.2, 8.9, 10.8, 13.2, 16.9, 20.1], -4, 43],
    "Chillán": [-36.61, [8.49, 7.42, 5.82, 3.95, 2.4, 1.84, 2.1, 2.96, 4.54, 5.97, 7.62, 8.43], [22.2, 21.8, 19.1, 14.9, 11.5, 8.6, 7.8, 8.7, 10.5, 12.7, 16.1, 19.6], -5, 45],
    "Concepción": [-36.83, [8.03, 6.91, 5.57, 3.79, 2.41, 1.95, 2.2, 3.07, 4.6, 6.05, 7.52, 8.15], [18.8, 18.7, 16.9, 13.8, 11.4, 9.6, 8.7, 9.1, 10.2, 11.7, 14.1, 16.6], -1, 36],
    "Los Ángeles": [-37.47, [8.4, 7.37, 5.65, 3.75, 2.26, 1.66, 1.95, 2.74, 4.31, 5.72, 7.33, 8.24], [20.2, 20.3, 17.6, 13.5, 10.3, 7.9, 7.1, 8.0, 9.9, 12.0, 14.9, 17.9], -5, 42],
    "Temuco": [-38.74, [7.91, 6.88, 5.21, 3.36, 2.07, 1.52, 1.79, 2.55, 4.0, 5.33, 6.69, 7.66], [17.0, 17.4, 15.2, 11.7, 9.2, 7.1, 6.3, 7.1, 8.6, 10.4, 12.4, 14.8], -7, 41],
    "Valdivia": [-39.81, [7.61, 6.48, 4.94, 3.14, 1.91, 1.45, 1.69, 2.43, 3.93, 5.28, 6.58, 7.51], [16.3, 16.8, 14.4, 11.2, 8.9, 7.1, 6.3, 6.9, 8.1, 9.6, 11.7, 14.2], -6, 38],
    "Paillaco": [-40.07, [7.07, 6.01, 4.44, 2.83, 1.72, 1.27, 1.51, 2.16, 3.52, 4.61, 5.79, 6.77], [16.3, 16.8, 14.4, 11.2, 8.9, 7.1, 6.3, 6.9, 8.1, 9.6, 11.7, 14.2], -6, 38],
    "La Unión": [-40.29, [7.22, 6.2, 4.61, 2.95, 1.78, 1.34, 1.58, 2.26, 3.61, 4.79, 6.04, 6.98], [15.8, 16.4, 14.1, 11.0, 8.7, 6.7, 5.9, 6.6, 7.9, 9.5, 11.5, 13.9], -6, 38],
    "Osorno": [-40.57, [7.22, 6.2, 4.61, 2.95, 1.78, 1.34, 1.58, 2.26, 3.61, 4.79, 6.04, 6.98], [15.8, 16.4, 14.1, 11.0, 8.7, 6.7, 5.9, 6.6, 7.9, 9.5, 11.5, 13.9], -6, 38],
    "Puerto Montt": [-41.47, [6.64, 5.78, 4.21, 2.66, 1.61, 1.16, 1.4, 2.0, 3.27, 4.36, 5.45, 6.35], [14.7, 15.0, 13.4, 11.1, 9.3, 7.4, 6.7, 7.3, 8.5, 9.8, 11.5, 13.4], -3, 36],
    "Castro": [-42.48, [6.34, 5.57, 4.03, 2.58, 1.54, 1.15, 1.36, 1.99, 3.24, 4.41, 5.45, 6.15], [13.4, 13.6, 12.3, 10.5, 9.1, 7.6, 6.9, 7.3, 8.1, 9.1, 10.6, 12.3], -1, 32],
    "Coyhaique": [-45.57, [5.2, 4.71, 3.29, 2.07, 1.22, 0.92, 1.11, 1.67, 2.72, 3.83, 4.74, 5.12], [9.9, 10.5, 8.0, 5.1, 2.5, 0.1, -0.9, 0.4, 2.4, 4.4, 6.4, 8.6], -20, 33],
    "Punta Arenas": [-53.16, [4.99, 4.07, 2.7, 1.55, 0.81, 0.51, 0.65, 1.24, 2.38, 3.79, 4.84, 5.43], [9.8, 9.9, 8.8, 6.8, 4.7, 3.0, 2.5, 3.0, 4.7, 6.2, 7.6, 9.1], -7, 25],
  };

  /* ---------- Sol y radiación ---------- */

  const declinacion = (n) => 23.45 * Math.sin((360 * (284 + n) * RAD) / 365);
  // Posición a la hora solar h: vector [este, norte, arriba]
  function sol(lat, dec, h) { const f = lat * RAD, d = dec * RAD, w = (h - 12) * 15 * RAD; return [-Math.cos(d) * Math.sin(w), Math.cos(f) * Math.sin(d) - Math.sin(f) * Math.cos(d) * Math.cos(w), Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(w)]; }
  // Normal del panel. azimut en grados desde el norte hacia el este
  const normal = (inc, az) => [Math.sin(inc * RAD) * Math.sin(az * RAD), Math.sin(inc * RAD) * Math.cos(az * RAD), Math.cos(inc * RAD)];

  /* Radiación diaria en el plano del panel para un mes, kWh/m². Difusa según Erbs, reparto horario de Collares-Pereira y Rabl, cielo isotrópico y albedo 0,2. */
  function plano(lat, ghi, mes, inc, az) {
    const n = TIPICO[mes], dec = declinacion(n), f = lat * RAD, d = dec * RAD, ws = Math.acos(Math.max(-1, Math.min(1, -Math.tan(f) * Math.tan(d)))), G0 = (24 / Math.PI) * 1.367 * (1 + 0.033 * Math.cos((2 * Math.PI * n) / 365)) * (Math.cos(f) * Math.cos(d) * Math.sin(ws) + ws * Math.sin(f) * Math.sin(d));
    const k = Math.min(0.8, ghi / G0), fd = ws <= 81.4 * RAD ? (k < 0.715 ? 1 - 0.2727 * k + 2.4495 * k ** 2 - 11.9514 * k ** 3 + 9.3879 * k ** 4 : 0.143) : k < 0.722 ? 1 + 0.2832 * k - 2.5557 * k ** 2 + 0.8448 * k ** 3 : 0.175;
    const a = 0.409 + 0.5016 * Math.sin(ws - 60 * RAD), b = 0.6609 - 0.4767 * Math.sin(ws - 60 * RAD), p = normal(inc, az), dt = 0.1; let directa = 0, sg = 0, sd = 0; const l = [];
    for (let h = dt / 2; h < 24; h += dt) { const w = (h - 12) * 15 * RAD; if (Math.abs(w) >= ws) continue; const c = Math.cos(w) - Math.cos(ws); l.push([(a + b * Math.cos(w)) * c, c, sol(lat, dec, h)]); }
    l.forEach(([g, c]) => { sg += g; sd += c; });
    l.forEach(([g, c, s]) => { const haz = Math.max(0, (ghi * g) / sg - (ghi * fd * c) / sd); if (s[2] > 0.035) directa += (haz * Math.max(0, s[0] * p[0] + s[1] * p[1] + s[2] * p[2])) / s[2]; });
    return directa + (ghi * fd * (1 + Math.cos(inc * RAD))) / 2 + (ghi * 0.2 * (1 - Math.cos(inc * RAD))) / 2;
  }
  // Producción mensual en kWh. perdidas: fracción por suciedad, cableado, inversor y dispersión; la temperatura se calcula aparte
  function produccion(kwp, ciudad, inc, az, { perdidas = 0.2, gama = -0.35, ghi } = {}) {
    const [lat, H, T] = CIUDADES[ciudad];
    return MESES.map((_, m) => { const poa = plano(lat, (ghi || H)[m], m, inc, az), celda = T[m] + 4 + 0.035 * Math.min(1000, poa * 125) * 0.7, ft = 1 + (gama / 100) * (celda - 25); return { poa, celda, ft, kwh: kwp * poa * DIAS[m] * (1 - perdidas) * ft }; });
  }
  const anual = (l) => l.reduce((s, x) => s + x.kwh, 0);
  function mejor(ciudad, op) { let r = null; for (let i = 0; i <= 70; i += 2) { const e = anual(produccion(1, ciudad, i, 0, op)); if (!r || e > r.kwh) r = { inc: i, kwh: e }; } return r; }

  /* ---------- Equipos: valores corrientes de catálogo, para reemplazar por los de la ficha ---------- */

  const MODULOS = { M550: { nombre: "Módulo de 550 W", p: 550, voc: 49.9, isc: 14, vmp: 41.96, imp: 13.11, beta: -0.275, gama: -0.35, largo: 2.279, ancho: 1.134, fusible: 25 }, M440: { nombre: "Módulo de 440 W", p: 440, voc: 39.4, isc: 13.9, vmp: 33.1, imp: 13.3, beta: -0.25, gama: -0.3, largo: 1.762, ancho: 1.134, fusible: 25 } };
  const INVERSORES = { I3: { nombre: "3 kW monofásico", kw: 3, tres: false, vmax: 600, vmin: 90, vsup: 520, mppt: 2, iin: 16, isc: 22 }, I5: { nombre: "5 kW monofásico", kw: 5, tres: false, vmax: 600, vmin: 90, vsup: 520, mppt: 2, iin: 16, isc: 22 }, I8: { nombre: "8 kW monofásico", kw: 8, tres: false, vmax: 600, vmin: 90, vsup: 520, mppt: 3, iin: 16, isc: 22 }, I10: { nombre: "10 kW trifásico", kw: 10, tres: true, vmax: 1000, vmin: 160, vsup: 850, mppt: 2, iin: 16, isc: 22 }, I20: { nombre: "20 kW trifásico", kw: 20, tres: true, vmax: 1000, vmin: 180, vsup: 850, mppt: 2, iin: 32, isc: 44 } };

  /* ---------- Arreglo ---------- */

  // Límites de módulos en serie: tensión en frío bajo la máxima del inversor y de 1 kV; tensión en caliente dentro del rango MPPT
  function serie(m, inv, tmin, tmax) {
    const b = m.beta / 100, voc = m.voc * (1 + b * (tmin - 25)), caliente = tmax + 30, vfrio = m.vmp * (1 + b * (tmin - 25)), vcal = m.vmp * (1 + (m.gama / 100) * (caliente - 25)), tope = Math.min(inv.vmax, 1000);
    return { voc, vfrio, vcal, caliente, tope, max: Math.min(Math.floor(tope / voc), Math.floor(inv.vsup / vfrio)), min: Math.ceil(inv.vmin / vcal) };
  }
  // Reparte n módulos en la menor cantidad de strings iguales que entra al inversor. porMppt: strings en paralelo por entrada
  function arreglo(n, m, inv, tmin, tmax) {
    const s = serie(m, inv, tmin, tmax); for (let k = 1; k <= inv.mppt * 4; k++) { if (n % k) continue; const largo = n / k, por = Math.ceil(k / inv.mppt); if (largo > s.max || largo < s.min) continue; if (por * m.imp <= inv.iin + 1e-9 && por * m.isc <= inv.isc + 1e-9) return { ...s, strings: k, largo, por }; }
    return { ...s, strings: 0 };
  }
  const cabe = (n, m, inv, tmin, tmax) => { for (let d = 1; d <= 6; d++) for (const k of [n - d, n + d]) if (k > 0 && arreglo(k, m, inv, tmin, tmax).strings) return k; return null; };

  /* ---------- Conductores ---------- */

  // RGR N°02/2024, tabla 1, conductor de 90 °C: [hasta °C, factor]
  const TECHO = [[30, 1], [35, 0.96], [40, 0.91], [45, 0.87], [50, 0.82], [55, 0.76], [60, 0.71], [70, 0.58], [80, 0.41]], factorTecho = (t) => { const f = TECHO.find(([h]) => t <= h); return f ? f[1] : null; };
  /* CC: Imax = 1,25 Isc por strings en paralelo (10.1); el conductor lleva 1,25 veces eso (11.17); caída bajo 1,5 % (11.16); mínimo 2,5 mm² (11.22) */
  function conductorCC(m, a, largo, techo) {
    const S = AL.S, R = AL.R20.flexible, cap = AL.CAPACIDAD[90].B1, f = factorTecho(techo), imax = 1.25 * m.isc * a.por, pide = 1.25 * imax, V = a.largo * m.vmp; if (!f) return { error: "Sobre 80 °C la tabla no da factor." };
    const mirar = (k) => { const r = R[k] * (1 + 0.00393 * 70), v = (2 * largo * m.imp * a.por * r) / 1000; return { s: S[k], iz: cap[k] * f, r, v, pct: (v / V) * 100 }; }; let k = S.findIndex((s, i) => s >= 2.5 && mirar(i).iz >= pide - 1e-9 && mirar(i).pct < 1.5); if (k < 0 || S[k] > 35) return { error: "La distancia en continua es demasiada para este arreglo.", imax, pide };
    if (S[k] < 4) k = S.indexOf(4); // 4 mm² es la menor sección corriente en cable solar
    return { ...mirar(k), f, imax, pide, V };
  }
  const NORMALES = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250];
  /* Fusibles de string. Con uno por entrada no hay paralelo que los pida. Con dos se omiten solo si la suma de sus corrientes máximas,
     1,25 Isc cada una (10.1), no pasa la inversa que soporta el módulo (9.8). El calibre va desde 1,25 veces la máxima del string hasta
     la inversa del módulo (14.5). null: no requiere; 0: ningún calibre cumple */
  const GPV = [2, 3, 4, 5, 6, 8, 10, 12, 15, 16, 20, 25, 30, 32], fusibleMin = (m) => 1.25 * 1.25 * m.isc;
  function fusible(m, por) { if (!(por > 1) || (por === 2 && 2 * 1.25 * m.isc <= m.fusible + 1e-9)) return null; return GPV.find((q) => q >= fusibleMin(m) - 1e-9 && q <= m.fusible) || 0; }
  // CA: 1,25 veces la corriente del inversor (11.18) y caída bajo 3 % entre el empalme y la protección RI (11.19)
  function conductorCA(inv, largo, cable, metodo, temp) {
    const i = (inv.kw * 1000) / (inv.tres ? Math.sqrt(3) * 380 : 220), pide = 1.25 * i, term = NORMALES.find((q) => q >= pide - 1e-9) || null;
    const r = AL.dimensionar({ tipo: "sub", i, idis: pide, in: term || pide, tres: inv.tres, largo, cable, metodo, temp, circuitos: 1, neutro: "lineal", fp: 1 }); return { i, pide, term, r };
  }

  /* ---------- Proyecto ---------- */

  const NUEVO = { ciudad: "Paillaco", modo: "red", modulo: "M550", inversor: "I5", n: 10, inc: 30, az: 0, area: "", perdidas: 20, explorador: "", consumo: "", autoconsumo: 35, tarifa: "", inyeccion: "", lcc: 15, techo: 60, lca: 12, cable: "H07V", metodo: "B1", rcd: "A", empalme: "" };
  const equipo = (tabla, clave, propio) => (clave === "otro" ? { nombre: "Según ficha", ...propio } : tabla[clave]);

  // d: { empalmeKw, tri, alimentadorA }, lo que ya se sabe de la instalación
  function evaluar(e, d = {}) {
    const m = equipo(MODULOS, e.modulo, e.modPropio), inv = equipo(INVERSORES, e.inversor, e.invPropio), n = Math.round(+e.n) || 0, [lat, , , tmin, tmax] = CIUDADES[e.ciudad]; if (!(n > 0) || !(m.p > 0) || !(inv.kw > 0)) return null;
    const kwp = (n * m.p) / 1000, op = { perdidas: (+e.perdidas || 0) / 100, gama: m.gama }, meses = produccion(kwp, e.ciudad, +e.inc || 0, +e.az || 0, op), propio = +e.explorador > 0 ? (+e.explorador * kwp) / anual(meses) : 1, kwh = anual(meses) * propio, optimo = mejor(e.ciudad, op), a = arreglo(n, m, inv, tmin, tmax), avisos = [], R = "RGR N°02/2024";
    const cc = a.strings ? conductorCC(m, a, +e.lcc || 1, +e.techo || 60) : null, ca = conductorCA(inv, +e.lca || 1, e.cable, e.metodo, 30), empalme = +e.empalme || d.empalmeKw || 0, red = e.modo === "red", fus = a.strings ? fusible(m, a.por) : null;
    const sens = red ? (inv.kw <= 5 ? 30 : inv.kw <= 10 ? 100 : 300) : inv.kw < 10 ? 30 : 300, area = n * m.largo * m.ancho;
    if (!a.strings) { const otro = cabe(n, m, inv, tmin, tmax); avisos.push([`${n} módulos no se reparten en strings iguales dentro de los límites del inversor${otro ? `: con ${otro} sí` : ""}. Admite de ${a.min} a ${a.max} en serie.`, `${R}, 5.7 y 9.4`]); }
    if (fus === 0) avisos.push([`Con ${a.por} strings por entrada hacen falta fusibles de ${num(fusibleMin(m))} A o más, y el módulo soporta hasta ${num(m.fusible)} A.`, `${R}, 9.8 y 14.5`]);
    if (cc && cc.error) avisos.push([cc.error, `${R}, 11.16`]); if (+e.lcc > 80) avisos.push(["El recorrido en continua supera los 80 m que admite la detección de arco.", `${R}, 12.4`]);
    if (ca.r.error || !ca.r.ok) avisos.push([ca.r.error || ca.r.avisos.map((x) => x[0]).join(" "), `${R}, 11.18 y 11.19`]);
    if (!inv.tres && inv.kw >= 10) avisos.push(["Un equipo de 10 kW o más debe ser trifásico.", "NT Netbilling, desbalance"]); if (!inv.tres && d.tri && inv.kw > 5) avisos.push([`El desbalance por fase no puede pasar de 5 kVA, y el equipo es monofásico de ${num(inv.kw)} kW.`, "NT Netbilling, desbalance"]); if (inv.tres && d.tri === false) avisos.push(["El inversor es trifásico y el empalme del proyecto es monofásico.", ""]);
    if (empalme && inv.kw > empalme + 1e-9) avisos.push([`El equipo, de ${num(inv.kw)} kW, supera los ${num(empalme)} kW del empalme.`, red ? "NT Netbilling, inyección permitida" : "RIC N°09, 5.2"]);
    if (d.alimentadorA && ca.i > d.alimentadorA) avisos.push(["La generación supera lo que transporta el alimentador entre el empalme y el tablero general.", `${R}, 11.27`]);
    if (red && inv.kw > 300) avisos.push(["La generación para autoconsumo llega hasta 300 kW.", "Ley N°21.118"]); if (+e.area && area > +e.area) avisos.push([`Los módulos ocupan ${num(area)} m² y hay ${num(+e.area)} m².`, ""]);
    if (propio !== 1) meses.forEach((x) => { x.kwh *= propio; });
    const dcac = kwp / inv.kw; if (dcac > 1.5) avisos.push([`Los módulos suman ${num(dcac, 2)} veces la potencia del inversor: revisa el máximo de su ficha.`, ""]);
    const consumo = 12 * (+e.consumo || 0), auto = Math.min(consumo, kwh * ((+e.autoconsumo || 0) / 100)), inversa = red ? null : !(empalme && ((inv.kw <= 300 && inv.kw <= 0.1 * empalme) || (empalme <= 10 && inv.kw <= 0.3 * empalme)));
    return { m, inv, n, kwp, lat, tmin, tmax, meses, kwh, especifica: kwh / kwp, optimo, orientacion: anual(meses) / kwp / optimo.kwh, propio, a, cc, ca, empalme, red, fusible: fus, sens, area, dcac, consumo, auto: red ? auto : Math.min(consumo || kwh, kwh), inyectado: red ? kwh - auto : 0, ahorro: +e.tarifa && consumo ? auto * +e.tarifa + (red ? (kwh - auto) * (+e.inyeccion || 0) : 0) : null, tableroFV: +e.lca > 30, inversa, avisos };
  }
  const num = (v, dec = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: dec });
  // Módulos para cubrir el consumo anual, sin pasar del empalme ni de la superficie
  function proponer(e, d = {}) {
    const m = equipo(MODULOS, e.modulo, e.modPropio), una = anual(produccion(m.p / 1000, e.ciudad, +e.inc || 0, +e.az || 0, { perdidas: (+e.perdidas || 0) / 100, gama: m.gama })), por = +e.explorador > 0 ? (+e.explorador * m.p) / 1000 : una, quiere = Math.max(1, Math.round((12 * (+e.consumo || 0)) / por)), cupo = Math.min(quiere, +e.area ? Math.floor(+e.area / (m.largo * m.ancho)) : Infinity), empalme = +e.empalme || d.empalmeKw || Infinity, [, , , tmin, tmax] = CIUDADES[e.ciudad];
    const lista = Object.entries(INVERSORES).filter(([, i]) => i.kw <= empalme && (d.tri === undefined || i.tres === false || d.tri) && !(d.tri && !i.tres && i.kw > 5)); let mejorOp = null;
    lista.forEach(([k, i]) => { for (let n = cupo; n >= 1; n--) { const r = (n * m.p) / 1000 / i.kw; if (r > 1.3) continue; if (arreglo(n, m, i, tmin, tmax).strings) { const falta = quiere - n, nota = falta * 10 + Math.abs(r - 1.1) * 5; if (!mejorOp || nota < mejorOp.nota) mejorOp = { inversor: k, n, nota }; break; } } }); return mejorOp;
  }

  return { CIUDADES, MESES, DIAS, MODULOS, INVERSORES, NUEVO, declinacion, sol, normal, plano, produccion, anual, mejor, serie, arreglo, factorTecho, fusible, fusibleMin, conductorCC, conductorCA, evaluar, proponer };
})();
if (typeof module !== "undefined") module.exports = CalculoSolar;
