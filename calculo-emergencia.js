/* Sistemas de emergencia según el RIC N°08: obligación, cargas por grupo, grupo electrógeno, baterías, UPS, iluminación de seguridad
   y red inerte. Solo cálculo, sin página. */
const CalculoEmergencia = (() => {
  "use strict";

  const NODO = typeof module !== "undefined", A = NODO ? require("./calculo-alimentadores.js") : CalculoAlimentadores, L = NODO ? require("./calculo-iluminacion.js") : CalculoIluminacion;
  const num = (v, dec = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: dec }), R3 = Math.sqrt(3), P = "RIC N°08";

  // 6.1 y 6.2: [nombre, obliga, autonomía de 120 min en luces autoenergizadas (8.10.2)]
  const DESTINOS = { ninguno: ["Ninguno de estos", false, false], asistencial: ["Recinto asistencial", true, true], educacional: ["Recinto educacional", true, true], hotel: ["Hotel", true, false], espectaculo: ["Teatro o cine", true, true], gastronomico: ["Bar, cafetería o restaurante", true, false], deportivo: ["Recinto deportivo", true, false], aeropuerto: ["Aeropuerto", true, true], mall: ["Mall", true, true], servicio: ["Estación de servicio", true, false], transporte: ["Metro, autopista o electroterminal", true, false], proceso: ["Proceso industrial riesgoso al cortarse", true, false] };
  // 7.1: segundos de corte que tolera cada grupo
  const GRUPOS = { 0: ["Hasta 15 minutos", 900], 1: ["Hasta 15 segundos", 15], 2: ["Sin interrupción", 0] };
  const SERVICIOS = { incendio: ["Combate de incendios", "RZ1-K (AS+)"], humos: ["Extracción de humos o ventilación", "RZ1-K (AS+)"], rescate: ["Ascensor o puertas de rescate", "RZ1-K (AS+)"], alarma: ["Alarmas y detección", "RZ1-K (AS+)"], luz: ["Iluminación de seguridad centralizada", "RZ1-K (AS+)"], otra: ["Otra carga", "RZ1-K"] }; // tabla 8.1
  // Corriente de partida, en veces la nominal, y factor de potencia al partir (valores habituales)
  const ARRANQUES = { no: ["Sin motor", 1, 1], directo: ["Motor, directo", 6, 0.35], estrella: ["Motor, estrella-triángulo", 2.5, 0.35], suave: ["Motor, partidor suave", 3.5, 0.35], variador: ["Motor, con variador", 1.1, 0.95] };
  const GENERADORES = [3, 5, 7.5, 10, 15, 20, 30, 45, 60, 80, 100, 125, 150, 200, 250, 300, 400, 500, 630, 800, 1000], UPSS = [1, 2, 3, 5, 6, 10, 15, 20, 30, 40, 60, 80, 100, 120, 160, 200], BATERIAS = [7, 12, 18, 26, 40, 55, 65, 75, 100, 120, 150, 200, 250];
  const TERMICOS = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 320, 400, 500, 630, 800, 1000, 1250, 1600];
  const XD = 0.2, FPG = 0.8; // reactancia transitoria y factor de potencia nominal del generador

  const NUEVO = { destino: "ninguno", pisos: 1, estacionamiento: "", cargas: [], fuente: "grupo", caida: 20, altitud: "", ambiente: "", minutos: 120, consumo: 0.27, estanque: "", lg: 15, vcc: 48, minBat: "", minUps: 10, zonas: [], puntos: {}, letrero: 20, altoPiso: 2.8, linerte: 10 };

  /* ---------- Fuentes ---------- */

  function sumar(l) { const p = l.reduce((s, c) => s + c.kw, 0), q = l.reduce((s, c) => s + c.kw * Math.tan(Math.acos(c.fp)), 0), s = Math.hypot(p, q); return { p, q, s, fp: s ? p / s : 1 }; }
  /* Generador: régimen a no más del 80 %, hundimiento de tensión al partir el motor más exigente, y potencia activa durante esa partida */
  function generador(cargas, { caida = 20, altitud = 0, ambiente = 25 } = {}) {
    const t = sumar(cargas); if (!(t.s > 0)) return null; const motores = cargas.map((c) => ({ c, k: ARRANQUES[c.arr][1], f: ARRANQUES[c.arr][2] })).filter((m) => m.c.arr !== "no").map((m) => ({ ...m, s: (m.k * m.c.kw) / m.c.fp })).sort((a, b) => b.s - a.s), m = motores[0] || null, d = caida / 100;
    const regimen = t.s / 0.8, hunde = m ? XD * (1 / d - 1) * m.s : 0, activa = m ? (t.p - m.c.kw + m.s * m.f) / FPG : 0, pide = Math.max(regimen, hunde, activa);
    const alto = Math.max(0, altitud - 1000) / 100 * 0.01, calor = Math.max(0, ambiente - 40) / 5 * 0.02, factor = Math.max(0.5, 1 - alto - calor), nominal = pide / factor, S = GENERADORES.find((x) => x >= nominal - 1e-9) || null;
    return { t, m, regimen, hunde, activa, pide, manda: pide === regimen ? "regimen" : pide === hunde ? "hunde" : "activa", factor, nominal, S, kw: S ? S * FPG : 0, uso: S ? (t.s / (S * factor)) * 100 : 0, dip: m && S ? (XD / (XD + (S * factor) / m.s)) * 100 : 0 };
  }
  // Plomo ácido regulada por válvula: fracción de la capacidad a 10 h que entrega según las horas de descarga
  const DESCARGA = [[0.25, 0.32], [0.5, 0.43], [1, 0.58], [2, 0.72], [3, 0.8], [5, 0.9], [10, 1]];
  function entrega(h) { if (h <= DESCARGA[0][0]) return DESCARGA[0][1]; for (let i = 1; i < DESCARGA.length; i++) { const [a, x] = DESCARGA[i - 1], [b, y] = DESCARGA[i]; if (h <= b) return x + ((y - x) * Math.log(h / a)) / Math.log(b / a); } return 1; }
  /* Banco: la corriente se toma con la tensión al 85 % (8.7.1 c), y se reserva un 20 % por envejecimiento */
  function bateria(kw, min, V, rend = 0.9) { const h = min / 60, I = (kw * 1000) / (rend * 0.85 * V), k = entrega(h), C = (I * h) / (k * 0.8), serie = V / 12; const una = BATERIAS[BATERIAS.length - 1], ramas = Math.max(1, Math.ceil(C / una)), Ah = BATERIAS.find((x) => x >= C / ramas - 1e-9); return { I, h, k, C, serie, ramas, Ah, n: serie * ramas, V, min }; }

  /* ---------- Iluminación de seguridad: solo luz directa, porque no se puede contar con las reflexiones ---------- */

  const TIPOS = { evacuacion: ["Vía de evacuación", 1, 40], antipanico: ["Antipánico", 0.5, 40], riesgo: ["Trabajo riesgoso", 15, 10] }, FM = 0.8; // tabla 8.3
  const DESLUMBRA = [[2.5, 500], [3, 900], [3.5, 1600], [4, 2500], [4.5, 3500], [Infinity, 5000]]; // tabla 8.4, evacuación y antipánico
  const intensidad = (lm, ang) => { const m = L.exponente(ang); return { m, I0: ((m + 1) * lm) / (2 * Math.PI) }; };
  const lux = ({ m, I0 }, h, r) => { const R = Math.hypot(h, r); return (I0 * (h / R) ** (m + 1) * FM) / (R * R); };
  function malla(z, nx, ny) {
    const f = intensidad(+z.lm, +z.ang || 120), h = +z.h, a = +z.a, b = +z.b, puestos = []; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) puestos.push([((i + 0.5) * a) / nx, ((j + 0.5) * b) / ny]);
    const E = (x, y) => puestos.reduce((s, [u, v]) => s + lux(f, h, Math.hypot(x - u, y - v)), 0), recorre = (y0, y1, x0, x1) => { let min = Infinity, max = 0; const n = Math.max(24, Math.ceil((x1 - x0) / 0.25)), k = y1 > y0 ? Math.max(6, Math.ceil((y1 - y0) / 0.5)) : 0; for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const e = E(x0 + ((x1 - x0) * i) / n, k ? y0 + ((y1 - y0) * j) / k : y0); min = Math.min(min, e); max = Math.max(max, e); } return { min, max }; };
    if (z.tipo === "evacuacion") { const eje = recorre(b / 2, b / 2, 0, a), lado = b / 2 - Math.min(0.5, b / 2), l = recorre(lado, lado, 0, a); return { ...eje, lado: l.min }; } const q = Math.min(0.5, a / 4, b / 4); return recorre(q, b - q, q, a - q);
  }
  function zona(z) {
    if (!(+z.a > 0 && +z.b > 0 && +z.h > 0 && +z.lm > 0)) return null; const [, base, razon] = TIPOS[z.tipo], pide = z.tipo === "riesgo" ? Math.max(15, 0.1 * (+z.normal || 0)) : base, f = intensidad(+z.lm, +z.ang || 120), I60 = f.I0 * 0.5 ** f.m, tope = DESLUMBRA.find(([h]) => +z.h < h)[1] * (z.tipo === "riesgo" ? 2 : 1);
    const cumple = (r) => r.min >= pide - 1e-9 && r.max / r.min <= razon + 1e-9 && (r.lado === undefined || r.lado >= 0.5 - 1e-9), prueba = [];
    // Al menos dos, para que una lámpara quemada no deje la zona a oscuras (10.8)
    if (+z.n > 0) { const n = Math.round(+z.n), ny = z.tipo === "evacuacion" ? 1 : Math.max(1, Math.round(Math.sqrt((n * z.b) / z.a))), nx = Math.max(1, Math.round(n / ny)); prueba.push([nx, ny]); } else { for (let n = 2; n <= 400; n++) { if (z.tipo === "evacuacion") { if (n <= 200) prueba.push([n, 1]); } else for (let ny = 1; ny * ny <= n * 2; ny++) if (n % ny === 0) prueba.push(...(z.a >= z.b ? [[n / ny, ny]] : [[ny, n / ny]])); } }
    let ultimo = null; for (const [nx, ny] of prueba) { if (nx * ny > 400) break; const r = malla(z, nx, ny); ultimo = { nx, ny, n: nx * ny, ...r, razon: r.max / r.min, ok: cumple(r) }; if (ultimo.ok) break; }
    return { ...ultimo, pide, maxRazon: razon, I60, tope, deslumbra: I60 > tope, ok: ultimo.ok && ultimo.n >= 2, propia: +z.n > 0 };
  }
  // Hasta qué distancia horizontal una luminaria da los lux pedidos
  function alcance(lm, ang, h, pide) { const f = intensidad(lm, ang); if (lux(f, h, 0) < pide) return 0; let a = 0, b = 30; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (lux(f, h, m) >= pide) a = m; else b = m; } return a; }

  /* 10.7: puntos que siempre llevan luz de seguridad: [clave, texto, letra, lux] */
  const PUNTOS = [["extincion", "Equipos de extinción o alarmas de incendio", "a", 5], ["salidas", "Puertas de salida de emergencia", "b", 1], ["escaleras", "Escaleras", "c", 0.5], ["niveles", "Cambios de nivel del piso", "d", 1], ["giros", "Cambios de dirección de la vía", "e", 0.5], ["cruces", "Cruces con corredores laterales", "f", 0.5], ["exterior", "Exterior, junto a las salidas", "g", 1], ["tableros", "Empalmes, tablero general y transferencia", "h", 5]];

  /* ---------- Conductores ---------- */

  function conductor(i, tres, largo, termico, minima = 0) { const r = A.dimensionar({ tipo: "sub", i, idis: i, in: termico, tres, largo, cable: "RZ1K", metodo: "B1", temp: 30, circuitos: 1, neutro: "lineal", fp: 0.8, minima }); if (r.error || r.s >= minima) return r; return A.dimensionar({ tipo: "alimentador", i, idis: i, in: termico, tres, largo, cable: "RZ1K", metodo: "B1", temp: 30, circuitos: 1, neutro: "lineal", fp: 0.8 }); }

  /* ---------- Proyecto. d: { tri, iNormal } ---------- */

  function evaluar(e, d = {}) {
    const avisos = [], pisos = Math.max(1, Math.round(+e.pisos || 1)), [nombre, exige, largo] = DESTINOS[e.destino] || DESTINOS.ninguno, motivos = [...(exige ? [nombre.toLowerCase()] : []), ...(pisos >= 5 ? [`edificio de ${pisos} pisos`] : []), ...(+e.estacionamiento > 5 ? [`estacionamiento cubierto de ${num(+e.estacionamiento, 0)} vehículos`] : [])], obligado = motivos.length > 0;
    const cargas = e.cargas.map((c) => ({ ...c, kw: +c.kw || 0, fp: +c.fp > 0 && +c.fp <= 1 ? +c.fp : 0.93, grupo: +c.grupo || 0 })).filter((c) => c.kw > 0), por = [0, 1, 2].map((g) => sumar(cargas.filter((c) => c.grupo === g))), total = sumar(cargas), tri = d.tri !== false, minLuz = largo || pisos > 5 ? 120 : 60, minBat = pisos > 5 ? 120 : 60;
    let gen = null, tta = null, bat = null, ups = null, estanque = null, linea = null; const auto = cargas.some((c) => c.grupo > 0);
    if (obligado && !cargas.length) avisos.push(["Anota las cargas que deben seguir funcionando.", `${P}, 6.3`]);
    if (cargas.length && e.fuente === "grupo") {
      gen = generador(cargas, { caida: +e.caida || 20, altitud: +e.altitud || 0, ambiente: +e.ambiente || 25 }); if (!gen.S) avisos.push(["Pide más de 1.000 kVA: divide la carga en varios grupos.", `${P}, 8.2`]); else {
        const i = (gen.S * 1000) / (tri ? R3 * 380 : 220), term = TERMICOS.find((x) => x >= i - 1e-9) || null; linea = { i, term, r: term ? conductor(i, tri, +e.lg || 1, term) : { error: "Fuera de gama." } }; if (linea.r.error || !linea.r.ok) avisos.push([`Conductor del generador: ${linea.r.error || linea.r.avisos.map((x) => x[0]).join(" ")}`, "RIC N°03, 5.1.3"]);
        const min = +e.minutos || 0; if (min < 120) avisos.push([`El estanque debe alcanzar para 120 minutos a plena carga, y pusiste ${num(min, 0)}.`, `${P}, 8.8.2`]); const lh = gen.kw * (+e.consumo || 0.27), pide = (lh * Math.max(120, min)) / 60; estanque = { lh, pide, v: +e.estanque || 0, dura: +e.estanque ? (+e.estanque / lh) * 60 : null }; if (+e.estanque && +e.estanque < pide - 1e-9) avisos.push([`Un estanque de ${num(+e.estanque, 0)} litros dura ${num(estanque.dura, 0)} minutos: se requieren ${num(Math.ceil(pide), 0)} litros.`, `${P}, 8.8.2`]);
        const it = Math.max(i, +d.iNormal || 0); tta = { auto, polos: tri ? 4 : 2, In: TERMICOS.find((x) => x >= it - 1e-9) || null };
      }
      if (por[2].s > 0) { const S = por[2].s / 0.8, min = Math.max(1, +e.minUps || 10); ups = { S, kva: UPSS.find((x) => x >= S - 1e-9) || null, min, bat: bateria(por[2].p, min, 192, 0.92) }; if (!ups.kva) avisos.push(["La UPS pasa de 200 kVA: reparte la carga en unidades en paralelo.", `${P}, 8.11.5`]); }
    }
    if (cargas.length && e.fuente === "bateria") { const min = +e.minBat || minBat; bat = bateria(total.p, min, +e.vcc || 48); if (min < minBat) avisos.push([`El banco debe durar ${minBat} minutos, y pusiste ${num(min, 0)}.`, `${P}, 8.7.1 c`]); if (bat.ramas > 4) avisos.push([`Quedan ${bat.ramas} ramas en paralelo: sube la tensión del banco o usa un grupo electrógeno.`, "Buena práctica: hasta 4"]); }
    if (cargas.length && e.fuente === "empalme" && auto) avisos.push(["Un segundo empalme solo sirve para cargas que toleran 15 minutos de corte.", `${P}, 8.9.1`]);
    const zonas = e.zonas.map((z) => ({ z, r: zona(z) })); zonas.forEach(({ z, r }, i) => { const n = z.nombre || `Zona ${i + 1}`; if (!r) { avisos.push([`${n}: faltan medidas.`, `${P}, 10.5`]); return; } if (+z.h < 2) avisos.push([`${n}: las luminarias van a 2 m o más del suelo.`, `${P}, 10.9`]); if (r.n < 2) avisos.push([`${n}: con una sola luminaria, su falla deja la zona a oscuras.`, `${P}, 10.8`]); else if (!r.ok) avisos.push([`${n}: ${r.min < r.pide ? `el punto más oscuro queda en ${num(r.min, 2)} lux y se piden ${num(r.pide, 1)}` : r.lado !== undefined && r.lado < 0.5 ? `fuera del eje quedan ${num(r.lado, 2)} lux y se piden 0,5` : `la razón entre máximo y mínimo es ${num(r.razon, 0)}, sobre ${r.maxRazon}`}.`, `${P}, tabla 8.3`]); if (r.deslumbra) avisos.push([`${n}: cada luminaria da ${num(r.I60, 0)} cd a 60°, y a esa altura el máximo es ${num(r.tope, 0)} cd.`, `${P}, tabla 8.4`]); });
    if (obligado && !zonas.length) avisos.push(["Agrega las vías de evacuación y recintos con iluminación de seguridad.", `${P}, 10.7`]);
    const puntos = PUNTOS.map(([k, t, letra, lx]) => ({ k, t, letra, lx, n: Math.max(0, Math.round(+e.puntos[k] || 0)) })), nPuntos = puntos.reduce((s, q) => s + q.n, 0), nZonas = zonas.reduce((s, q) => s + (q.r ? q.r.n : 0), 0), letrero = { d: +e.letrero || 0, p: (+e.letrero || 0) / 200, pExt: (+e.letrero || 0) / 100 };
    // Red inerte de bomberos (9.11): 5 kW monofásicos, 4 mm² como mínimo, un enchufe por piso
    let inerte = null; if (pisos >= 5) { const lar = (+e.linerte || 0) + (pisos - 1) * (+e.altoPiso || 2.8), i = 5000 / 220; inerte = { largo: lar, i, term: 25, n: pisos, r: conductor(i, false, lar, 25, 4) }; if (inerte.r.error || !inerte.r.ok) avisos.push([`Red inerte: ${inerte.r.error || inerte.r.avisos.map((x) => x[0]).join(" ")}`, `${P}, 9.11`]); }
    return { obligado, motivos, pisos, cargas, por, total, tri, auto, gen, tta, estanque, linea, bat, ups, zonas, puntos, nPuntos, nZonas, letrero, inerte, minLuz, minBat, remoto: pisos > 5, avisos, hay: cargas.length > 0 || zonas.length > 0 || Boolean(inerte) };
  }

  return { DESTINOS, GRUPOS, SERVICIOS, ARRANQUES, TIPOS, PUNTOS, GENERADORES, NUEVO, XD, FPG, sumar, generador, entrega, bateria, malla, zona, lux, intensidad, alcance, evaluar };
})();
if (typeof module !== "undefined") module.exports = CalculoEmergencia;
