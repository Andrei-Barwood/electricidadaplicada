/* Generación eólica domiciliaria: viento a la altura del buje, energía, conductores y protecciones.
   Criterios de la instrucción técnica RGR N°03/2020 de la SEC y de la NT Netbilling de la CNE. Solo cálculo, sin página. */
const CalculoEolica = (() => {
  "use strict";

  const NODO = typeof module !== "undefined", S = NODO ? require("./calculo-solar.js") : CalculoSolar, AL = NODO ? require("./calculo-alimentadores.js") : CalculoAlimentadores;
  const { MESES, DIAS } = S, BETZ = 16 / 27, RHO0 = 1.225, num = (v, dec = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: dec });
  /* Climatología de NASA POWER (MERRA-2): velocidad media mensual del viento a 50 m, en m/s, y altura aproximada de la ciudad sobre el mar.
     La celda mide unos 50 km: no ve canales, cerros ni bosques. */
  const VIENTO = {
    "Arica": [[2.8, 2.8, 2.7, 2.7, 2.8, 3.0, 3.1, 3.2, 3.2, 3.0, 2.9, 2.8], 10],
    "Iquique": [[3.5, 3.4, 3.3, 3.3, 3.1, 3.1, 3.1, 3.2, 3.4, 3.5, 3.6, 3.6], 10],
    "Calama": [[4.4, 4.2, 4.3, 4.5, 5.2, 5.3, 5.5, 5.4, 5.4, 5.0, 4.8, 4.7], 2260],
    "Antofagasta": [[3.4, 3.6, 3.6, 3.5, 3.4, 3.4, 3.5, 3.6, 3.7, 3.6, 3.4, 3.4], 40],
    "Copiapó": [[3.6, 3.6, 3.4, 3.3, 2.9, 2.8, 2.9, 3.0, 3.4, 3.7, 3.8, 3.8], 390],
    "La Serena": [[3.6, 3.5, 3.3, 3.1, 2.9, 3.0, 3.1, 3.4, 3.5, 3.6, 3.8, 3.8], 30],
    "Valparaíso": [[6.2, 5.8, 6.2, 6.0, 5.7, 6.2, 6.3, 6.2, 6.4, 6.6, 6.9, 6.7], 40],
    "Santiago": [[3.2, 3.1, 3.0, 2.9, 3.1, 3.5, 3.4, 3.2, 3.0, 3.0, 3.1, 3.2], 540],
    "Rancagua": [[3.1, 3.0, 2.9, 2.9, 3.1, 3.6, 3.5, 3.3, 3.0, 3.0, 3.1, 3.1], 500],
    "Talca": [[4.7, 4.3, 4.4, 4.3, 4.2, 4.5, 4.5, 4.4, 4.2, 4.4, 4.6, 4.6], 100],
    "Chillán": [[3.7, 3.4, 3.5, 3.4, 3.6, 4.0, 4.0, 3.9, 3.5, 3.4, 3.5, 3.5], 120],
    "Concepción": [[5.5, 5.2, 4.9, 4.5, 4.4, 4.7, 4.7, 4.7, 4.6, 4.5, 5.0, 5.3], 12],
    "Los Ángeles": [[4.6, 4.3, 4.2, 3.9, 3.9, 4.2, 4.1, 4.1, 4.0, 3.9, 4.2, 4.4], 140],
    "Temuco": [[4.6, 4.5, 4.3, 4.2, 4.6, 5.2, 5.2, 5.1, 4.4, 4.2, 4.3, 4.4], 115],
    "Valdivia": [[4.2, 4.1, 4.0, 3.9, 4.1, 4.4, 4.3, 4.4, 3.9, 3.9, 4.0, 4.1], 15],
    "Paillaco": [[4.2, 4.1, 4.0, 3.9, 4.1, 4.4, 4.3, 4.4, 3.9, 3.9, 4.0, 4.1], 100],
    "La Unión": [[4.2, 4.2, 3.9, 3.8, 4.0, 4.2, 4.2, 4.2, 3.8, 3.8, 4.0, 4.1], 35],
    "Osorno": [[4.2, 4.2, 3.9, 3.8, 4.0, 4.2, 4.2, 4.2, 3.8, 3.8, 4.0, 4.1], 30],
    "Puerto Montt": [[4.1, 4.1, 3.8, 3.9, 4.2, 4.6, 4.6, 4.6, 4.0, 4.0, 4.1, 4.1], 15],
    "Castro": [[4.8, 4.6, 4.6, 4.8, 5.1, 5.7, 5.7, 5.7, 4.9, 5.0, 4.9, 5.0], 30],
    "Coyhaique": [[6.3, 5.6, 5.5, 5.6, 5.3, 5.9, 5.5, 5.7, 5.5, 5.9, 6.2, 6.4], 300],
    "Punta Arenas": [[10.3, 9.8, 9.7, 9.5, 8.8, 9.1, 8.9, 9.1, 9.0, 9.8, 10.3, 10.1], 35],
  };
  // Exponente del perfil de potencia según lo que rodea a la torre (valores habituales)
  const TERRENO = { agua: ["Lago, mar o pampa lisa", 0.1], pasto: ["Campo abierto con pasto", 0.15], cercos: ["Campo con cercos y arbustos", 0.2], arboles: ["Campo con muchos árboles", 0.25], pueblo: ["Pueblo con casas y árboles", 0.3], ciudad: ["Ciudad con edificios", 0.4] };
  /* Valores típicos por tamaño: kw potencia nominal a la velocidad vr; pmax potencia máxima de salida (4.2.24); d diámetro; vg tensión
     entre líneas del generador; ki potencia del inversor */
  const TURBINAS = {
    T1: { nombre: "1 kW, rotor de 2,5 m", kw: 1, d: 2.5, vin: 3, vr: 11, vout: 25, pmax: 1.2, vg: 48, ki: 1.5, tres: false },
    T2: { nombre: "2 kW, rotor de 3,7 m", kw: 2, d: 3.7, vin: 3, vr: 11, vout: 25, pmax: 2.4, vg: 120, ki: 2.5, tres: false },
    T5: { nombre: "5,5 kW, rotor de 6,2 m", kw: 5.5, d: 6.2, vin: 3, vr: 11, vout: 25, pmax: 6.2, vg: 240, ki: 6, tres: false },
    T9: { nombre: "9 kW, rotor de 7 m, trifásico", kw: 9, d: 7, vin: 3, vr: 11, vout: 25, pmax: 10, vg: 240, ki: 10, tres: true },
    T15: { nombre: "15 kW, rotor de 9,6 m, trifásico", kw: 15, d: 9.6, vin: 3, vr: 11, vout: 25, pmax: 16.5, vg: 380, ki: 15, tres: true },
  };
  // Fuera de las partes móviles, la RGR N°03/2020 (11.7) solo admite estos cables
  const CABLES = ["RVK", "RZ1K"];

  /* ---------- Viento y energía ---------- */

  function gamma(x) { const g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x)); const y = x - 1, t = y + 7.5; return Math.sqrt(2 * Math.PI) * t ** (y + 0.5) * Math.exp(-t) * g.reduce((s, c, i) => s + c / (y + i + 1), 0.99999999999980993); }
  const area = (d) => (Math.PI * d * d) / 4, perfil = (v, h0, h, a) => v * (h / h0) ** a;
  const densidad = (altura, temp) => (101325 * (1 - 2.25577e-5 * altura) ** 5.25588) / (287.05 * (temp + 273.15));
  const bajo = (v, vm, k) => 1 - Math.exp(-((v / (vm / gamma(1 + 1 / k))) ** k)); // Weibull acumulada, con media vm
  // Potencia en kW: cúbica hasta la nominal y constante hasta el corte. Con aire más liviano rinde menos
  function potencia(t, v, rho = RHO0) { return v < t.vin || v > t.vout ? 0 : Math.min(t.kw, t.kw * (rho / RHO0) * (v / t.vr) ** 3); }
  const PASO = 0.1, tramos = (vm, k) => Array.from({ length: 400 }, (_, i) => [(i + 0.5) * PASO, bajo((i + 1) * PASO, vm, k) - bajo(i * PASO, vm, k)]);
  const media = (t, vm, k, rho) => (vm > 0 ? tramos(vm, k).reduce((s, [v, f]) => s + f * potencia(t, v, rho), 0) : 0); // kW medios
  const cp = (t) => (t.kw * 1000) / (0.5 * RHO0 * area(t.d) * t.vr ** 3); // rendimiento del rotor que supone la ficha

  function produccion(e, t) {
    const [v50, altura] = VIENTO[e.ciudad], a = TERRENO[e.terreno][1], h = +e.torre || 1, k = +e.k || 2, msnm = e.altura === "" || e.altura === undefined ? altura : +e.altura, temp = S.CIUDADES[e.ciudad][2], perd = (+e.perdidas || 0) / 100;
    const nasa = v50.map((v) => perfil(v, 50, h, a)), prom = (l) => l.reduce((s, v, i) => s + v * DIAS[i], 0) / 365.25, propia = +e.medida > 0 && +e.hmedida > 0 ? perfil(+e.medida, +e.hmedida, h, a) : 0, f = propia ? propia / prom(nasa) : 1;
    const ficha = +t.aep > 0 ? +t.aep / (media(t, 5, 2, RHO0) * 8766) : 1; // energía anual declarada a 5 m/s, si la ficha la trae
    const meses = nasa.map((v, i) => { const vm = v * f, rho = densidad(msnm, temp[i]); return { v: vm, rho, kwh: media(t, vm, k, rho) * ficha * (1 - perd) * 24 * DIAS[i] }; });
    return { meses, v: prom(meses.map((m) => m.v)), kwh: meses.reduce((s, m) => s + m.kwh, 0), rho: prom(meses.map((m) => m.rho)), k, a, h, msnm, propia: Boolean(propia), ficha };
  }

  /* ---------- Conductores ---------- */

  // Generador a controlador, trifásico: 1,25 veces la corriente a potencia máxima (10.1.1 y 10.1.3); caída de diseño bajo 3 %
  const FP = 0.9, TERMICOS = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250];
  function circuitoTurbina(t, largo) {
    const imax = (t.pmax * 1000) / (Math.sqrt(3) * t.vg * FP), pide = 1.25 * imax, term = TERMICOS.find((x) => x >= pide - 1e-9), cap = AL.CAPACIDAD[90].B1; // el conductor queda cubierto por su termomagnético
    const mirar = (k) => { const r = AL.R20.flexible[k] * (1 + 0.00393 * 70), v = (Math.sqrt(3) * imax * r * FP * largo) / 1000; return { s: AL.S[k], iz: cap[k], r, v, pct: (v / t.vg) * 100 }; }, k = AL.S.findIndex((s, i) => s >= 2.5 && cap[i] && mirar(i).iz >= term && mirar(i).pct < 3);
    return k < 0 ? { error: "La distancia es demasiada para la tensión del generador.", imax, pide, term } : { ...mirar(k), imax, pide, term, pe: Math.max(4, AL.proteccionPE(AL.S[k])) };
  }

  /* ---------- Proyecto ---------- */

  const NUEVO = { ciudad: "Paillaco", terreno: "cercos", torre: 18, altura: "", k: 2, medida: "", hmedida: 50, obstaculo: "", distancia: "", deslinde: "", turbina: "T2", perdidas: 10, modo: "red", consumo: "", lt: 30, lca: 12, cable: "RVK", rcd: "A", empalme: "", conSolar: "" };

  // d: { empalmeKw, tri, alimentadorA, solar: { kw, tres, meses } }
  function evaluar(e, d = {}) {
    const t = e.turbina === "otro" ? { nombre: "Según ficha", ...e.propia } : TURBINAS[e.turbina]; if (!t || !(t.kw > 0) || !(t.d > 0) || !(t.vr > t.vin) || !(t.vout > t.vr) || !(t.ki > 0) || !(t.vg > 0) || !(t.pmax > 0) || !(+e.torre > 0)) return null;
    const p = produccion(e, t), A = area(t.d), c = cp(t), avisos = [], R = "RGR N°03/2020", red = e.modo === "red", inv = { kw: t.ki, tres: Boolean(t.tres) }, tb = circuitoTurbina(t, +e.lt + +e.torre || 1), ca = S.conductorCA(inv, +e.lca || 1, CABLES.includes(e.cable) ? e.cable : "RVK", "B1", 30);
    const sol = e.conSolar && d.solar ? d.solar : null, total = inv.kw + (sol ? sol.kw : 0), empalme = +e.empalme || d.empalmeKw || 0, sens = total < 10 ? 30 : 300, cima = p.h + t.d / 2, libre = p.h - t.d / 2;
    if (c > BETZ) avisos.push([`La ficha no es posible: supone tomar el ${num(c * 100, 0)} % de la energía del viento, y el límite de Betz es 59,3 %.`, "Físico"]); else if (c > 0.45) avisos.push([`La ficha supone un rendimiento de ${num(c * 100, 0)} % del rotor. En equipos chicos lo habitual es de 20 a 35 %: pide el ensayo.`, "IEC 61400-12-1"]);
    if (p.v < 4) avisos.push([`El viento medio en el buje es de ${num(p.v)} m/s. Bajo 4 m/s, un aerogenerador chico rara vez se justifica.`, "Recurso"]);
    if (libre < 3) avisos.push([`Las palas pasan a ${num(Math.max(0, libre))} m del suelo.`, "Buena práctica: 3 m o más"]);
    if (+e.obstaculo > 0 && (e.distancia === "" || +e.distancia < 150) && libre < +e.obstaculo + 9) avisos.push([`La punta baja del rotor debe quedar 9 m sobre todo lo que haya a menos de 150 m. Con ese obstáculo, la torre necesita ${num(Math.ceil(+e.obstaculo + 9 + t.d / 2), 0)} m.`, "Buena práctica, turbulencia"]);
    if (+e.deslinde > 0 && +e.deslinde < cima) avisos.push([`Si la torre cae, alcanza ${num(cima)} m, y el deslinde está a ${num(+e.deslinde)} m.`, "Buena práctica"]);
    if (tb.error) avisos.push([tb.error, `${R}, 10.1.3`]); if (ca.r.error || !ca.r.ok) avisos.push([ca.r.error || ca.r.avisos.map((x) => x[0]).join(" "), `${R}, 11.6 y 11.9`]); else if ((ca.r.pct || 0) >= 3) avisos.push(["La caída de tensión en alterna llega al 3 %.", `${R}, 11.9`]);
    if (!inv.tres && inv.kw >= 10) avisos.push(["Un equipo de 10 kW o más debe ser trifásico.", "NT Netbilling, desbalance"]); if (!inv.tres && d.tri && inv.kw + (sol && !sol.tres ? sol.kw : 0) > 5) avisos.push([`El desbalance por fase no puede pasar de 5 kVA${sol && !sol.tres && inv.kw <= 5 ? ": reparte los inversores en fases distintas" : ` y el equipo es monofásico de ${num(inv.kw)} kW`}.`, "NT Netbilling, desbalance"]); if (inv.tres && d.tri === false) avisos.push(["El inversor es trifásico y el empalme del proyecto es monofásico.", ""]);
    if (sol && sol.ciudad && sol.ciudad !== e.ciudad) avisos.push([`La generación solar está calculada en ${sol.ciudad}, y la eólica, en ${e.ciudad}.`, "Usa la misma ciudad en ambas"]);
    if (empalme && total > empalme + 1e-9) avisos.push([`${sol ? "Eólica y solar suman" : "El equipo, de"} ${num(total)} kW${sol ? " y superan" : ", supera"} los ${num(empalme)} kW del empalme.`, red ? "NT Netbilling, inyección permitida" : "RIC N°09, 5.2"]);
    if (d.alimentadorA && ca.i > d.alimentadorA) avisos.push(["La generación supera lo que transporta el alimentador entre el empalme y el tablero general.", `${R}, 11.6`]); if (red && total > 300) avisos.push(["La generación para autoconsumo llega hasta 300 kW.", "Ley N°21.118"]);
    const kwp = S.mejor(e.ciudad, { perdidas: 0.2, gama: S.MODULOS.M550.gama }).kwh, modulos = p.kwh / (kwp * 0.55), consumo = 12 * (+e.consumo || 0), empuje = 0.5 * RHO0 * A * (8 / 9) * t.vr ** 2, inversa = red ? null : !(empalme && ((total <= 300 && total <= 0.1 * empalme) || (empalme <= 10 && total <= 0.3 * empalme)));
    return { t, ...p, area: A, cp: c, inv, tb, ca, sol, total, empalme, red, sens, cima, libre, avisos, factor: p.kwh / (t.kw * 8766), modulos, kwp, consumo, empuje, momento: empuje * p.h, parada: A >= 40, cimiento: A > 2, inversa };
  }

  // Horas al año y energía por cada m/s, para la figura
  const horas = (r) => Array.from({ length: 25 }, (_, i) => { const h = (bajo(i + 1, r.v, r.k) - bajo(i, r.v, r.k)) * 8766; return { v: i, h }; });

  return { VIENTO, TERRENO, TURBINAS, CABLES, MESES, NUEVO, BETZ, RHO0, FP, TERMICOS, gamma, area, perfil, densidad, potencia, media, cp, produccion, circuitoTurbina, evaluar, horas };
})();
if (typeof module !== "undefined") module.exports = CalculoEolica;
