/* Iluminación interior: luz directa punto por punto, reflexiones por radiosidad de tres superficies y UGR de la CIE.
   Medidas en m, flujo en lm, iluminancia en lux. Solo cálculo, sin página. */
const CalculoIluminacion = (() => {
  "use strict";

  const PI = Math.PI;
  /* Exigencias del anexo 10.1 del RIC N°10: [nombre, Em lux, UGR, U0, Ra, plano a nivel de suelo].
     En vivienda el pliego no fija lux: el nivel es una sugerencia y lo exigido es la cantidad de centros (5.2). */
  const ACTIVIDADES = {
    "Vivienda, nivel sugerido": [["Dormitorio", 100], ["Living, comedor o estar", 150], ["Cocina", 300], ["Baño", 200]],
    "Áreas comunes": [["Circulación y pasillos", 100, 28, 0.4, 40, 1], ["Escaleras", 150, 25, 0.4, 40, 1], ["Sala de descanso", 100, 22, 0.4, 80], ["Vestuarios y baños", 200, 25, 0.4, 80], ["Comedor de personal, despensa", 200, 22, 0.4, 80], ["Almacén o bodega", 100, 25, 0.4, 60], ["Manipulación y despacho de paquetes", 300, 25, 0.6, 60], ["Sala de tableros o de máquinas", 200, 25, 0.4, 60], ["Enfermería", 500, 19, 0.6, 80]],
    Oficinas: [["Escritura, lectura y computador", 500, 19, 0.6, 80], ["Sala de reuniones", 500, 19, 0.6, 80], ["Dibujo técnico", 750, 16, 0.7, 80], ["Recepción", 300, 22, 0.6, 80], ["Copias", 300, 19, 0.4, 80], ["Archivo", 200, 25, 0.4, 80]],
    Comercio: [["Área de ventas", 300, 22, 0.4, 80], ["Cajas", 500, 19, 0.6, 80], ["Peluquería", 500, 19, 0.6, 90], ["Cocina de restaurante", 500, 22, 0.6, 80], ["Autoservicio", 200, 22, 0.4, 80], ["Panadería, preparación y hornos", 300, 22, 0.6, 80], ["Lavandería", 300, 25, 0.6, 80]],
    "Taller e industria": [["Soldadura", 300, 25, 0.6, 80], ["Mecanizado basto y medio", 300, 22, 0.6, 80], ["Mecanizado de precisión", 500, 19, 0.7, 80], ["Montaje medio", 300, 25, 0.6, 80], ["Montaje fino", 500, 22, 0.6, 80], ["Carpintería, banco y montaje", 300, 25, 0.6, 80], ["Carpintería, trabajo en máquinas", 500, 19, 0.6, 80], ["Reparación de vehículos", 300, 22, 0.6, 80], ["Tableros eléctricos, ensamblaje medio", 500, 22, 0.6, 80], ["Electrónica y ensayos", 1500, 16, 0.7, 80], ["Industria de alimentos, clasificación y envasado", 300, 25, 0.6, 80]],
    Educación: [["Aula", 300, 19, 0.6, 80], ["Aula nocturna o de adultos", 500, 19, 0.6, 80], ["Taller de enseñanza o laboratorio", 500, 19, 0.6, 80], ["Aula de informática", 300, 19, 0.6, 80], ["Sala de juegos infantil", 300, 22, 0.4, 80], ["Biblioteca, sala de lectura", 500, 19, 0.6, 80], ["Gimnasio", 300, 22, 0.6, 80], ["Pasillo de escuela", 100, 25, 0.4, 80, 1]],
    Salud: [["Sala de espera", 200, 22, 0.4, 80], ["Sala de examen", 500, 19, 0.6, 90], ["Laboratorio o farmacia", 500, 19, 0.6, 80]],
    "Agua y otros": [["Establo o galpón ganadero", 50, null, 0.4, 40], ["Preparación de alimentos en predio, lechería", 200, 25, 0.6, 60], ["Estacionamiento interior", 75, null, 0.4, 40, 1]],
  };
  const actividad = (clave) => { const [g, n] = String(clave).split("/"), f = (ACTIVIDADES[g] || []).find((x) => x[0] === n); return f ? { grupo: g, nombre: n, em: f[1], ugr: f[2] || null, u0: f[3] || null, ra: f[4] || null, suelo: Boolean(f[5]), vivienda: g.startsWith("Vivienda") } : null; };

  // Exponente de la distribución cos^m que cae a la mitad en el borde del haz: 120° es una luminaria difusa, con m = 1
  const exponente = (angulo) => Math.log(0.5) / Math.log(Math.cos((Math.min(170, Math.max(10, angulo)) * PI) / 360));

  // Factor de forma entre dos rectángulos iguales, paralelos y enfrentados
  function forma(a, b, h) {
    const X = a / h, Y = b / h, x = Math.sqrt(1 + X * X), y = Math.sqrt(1 + Y * Y);
    return (2 / (PI * X * Y)) * (Math.log(Math.sqrt(((1 + X * X) * (1 + Y * Y)) / (1 + X * X + Y * Y))) + X * y * Math.atan(X / y) + Y * x * Math.atan(Y / x) - X * Math.atan(X) - Y * Math.atan(Y));
  }

  const lugares = (a, b, nx, ny) => { const l = []; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) l.push([((i + 0.5) * a) / nx, ((j + 0.5) * b) / ny]); return l; };
  const directa = (l, x, y, h, m, I0) => { let e = 0; for (const [u, v] of l) { const d = (x - u) ** 2 + (y - v) ** 2 + h * h; e += (I0 * h ** (m + 1)) / d ** ((m + 3) / 2); } return e; };

  /* r: { a, b, alto, plano, cuelga, rt, rp, rs, fm, lm, w, angulo, area }. nx × ny luminarias iguales, a media separación de los muros. */
  function evaluar(r, nx, ny) {
    const { a, b } = r, S = a * b, h = r.alto - (r.cuelga || 0) - r.plano, N = nx * ny; if (!(h > 0.3) || !(S > 0) || !(r.lm > 0)) return null;
    const m = exponente(r.angulo), I0 = ((m + 1) * r.lm) / (2 * PI), l = lugares(a, b, nx, ny), Q = N * r.lm;

    // Parte del flujo que llega directo al plano de trabajo, integrada en todo el recinto
    const qx = Math.min(60, Math.max(12, Math.ceil((a / h) * 5))), qy = Math.min(60, Math.max(12, Math.ceil((b / h) * 5))); let suma = 0;
    for (let i = 0; i < qx; i++) for (let j = 0; j < qy; j++) suma += directa(l, ((i + 0.5) * a) / qx, ((j + 0.5) * b) / qy, h, m, I0);
    const fp = Math.min(1, ((suma / (qx * qy)) * S) / Q);

    // Reflexiones entre techo, plano y muros
    const Aw = 2 * (a + b) * h, Fcp = forma(a, b, h), Fcw = 1 - Fcp, Fwc = (S * Fcw) / Aw, Fww = 1 - 2 * Fwc, Ep0 = (fp * Q) / S, Ew0 = ((1 - fp) * Q) / Aw;
    let Ec = 0, Ep = Ep0, Ew = Ew0;
    for (let k = 0; k < 80; k++) { const Mc = r.rt * Ec, Mp = r.rs * Ep, Mw = r.rp * Ew; Ec = Fcp * Mp + Fcw * Mw; Ep = Ep0 + Fcp * Mc + Fcw * Mw; Ew = Ew0 + Fwc * (Mc + Mp) + Fww * Mw; }
    const ind = Ep - Ep0, indW = Ew - Ew0;

    // Malla de cálculo de la norma, sin la franja de 0,5 m junto a los muros
    const franja = Math.min(a, b) > 2 ? 0.5 : 0, la = a - 2 * franja, lb = b - 2 * franja, paso = (d) => 0.2 * 5 ** Math.log10(d), mx = Math.min(40, Math.max(3, Math.ceil(la / paso(la)))), my = Math.min(40, Math.max(3, Math.ceil(lb / paso(lb))));
    let min = Infinity, tot = 0;
    for (let i = 0; i < mx; i++) for (let j = 0; j < my; j++) { const e = directa(l, franja + ((i + 0.5) * la) / mx, franja + ((j + 0.5) * lb) / my, h, m, I0) + ind; min = Math.min(min, e); tot += e; }
    const media = tot / (mx * my), W = N * r.w;
    return { fp, ind, Fcp, Fcw, Fwc, Fww, Ep0, Ew0, Ec, Ep, Ew, m, I0, Lb: indW / PI, media: media * r.fm, puntos: mx * my, N, nx, ny, h, k: S / (h * (a + b)), cu: (Ep * S) / Q, em: Ep * r.fm, min: min * r.fm, u0: min / media, W, wm2: W / S, veei: (W * 100) / (S * Ep * r.fm), ugr: deslumbramiento(r, l, m, I0, indW / PI), S, sx: a / nx, sy: b / ny };
  }

  /* UGR = 8 log(0,25/Lb × Σ L²ω/p²), con observador sentado (1,2 m) al centro de cada muro mirando al frente.
     p es el índice de posición de Guth. Supone brillo parejo en la superficie luminosa. */
  function deslumbramiento(r, l, m, I0, Lb) {
    const H = r.alto - (r.cuelga || 0) - 1.2; if (!(H > 0.2) || !(r.area > 0) || !(Lb > 0)) return null;
    const { a, b } = r, g = 180 / PI; let peor = null;
    [[0, b / 2, 1, 0], [a, b / 2, -1, 0], [a / 2, 0, 0, 1], [a / 2, b, 0, -1]].forEach(([ox, oy, dx, dy]) => {
      let s = 0;
      l.forEach(([x, y]) => {
        const R = (x - ox) * dx + (y - oy) * dy, T = Math.abs((x - ox) * dy + (y - oy) * dx); if (R <= 0 || H / R > 1.9 || T / R > 3) return;
        const d2 = R * R + T * T + H * H, cos = H / Math.sqrt(d2), I = I0 * cos ** m, al = Math.atan2(T, H) * g, be = Math.acos(R / Math.sqrt(d2)) * g;
        const p = Math.exp((35.2 - 0.31889 * al - 1.22 * Math.exp((-2 * al) / 9)) * 1e-3 * be + (21 + 0.26667 * al - 0.002963 * al * al) * 1e-5 * be * be);
        s += (I * I) / (r.area * cos * d2) / (p * p);
      });
      if (s > 0) peor = Math.max(peor === null ? -Infinity : peor, 8 * Math.log10((0.25 / Lb) * s));
    });
    return peor;
  }

  const centros = (r, act) => (act && act.vivienda ? (r.a * r.b > 10 ? 2 : 1) : 1); // RIC N°10, 5.2, letra a

  // La menor cantidad de luminarias que da el nivel y la uniformidad, con separaciones parecidas en ambos sentidos
  function proponer(r, em, u0, minimo = 1) {
    const una = evaluar(r, 1, 1); if (!una) return null;
    const piso = Math.max(minimo, Math.floor((em * una.S) / (r.lm * r.fm) * 0.75)), c = [];
    if (piso > 900) return null;
    for (let nx = 1; nx <= 40; nx++) for (let ny = 1; ny <= 40; ny++) { const n = nx * ny, q = r.a / nx / (r.b / ny); if (n >= piso && n <= piso * 4 + 30 && q > 0.5 && q < 2) c.push([n, Math.abs(Math.log(q)), nx, ny]); }
    c.sort((x, y) => x[0] - y[0] || x[1] - y[1]); let mejor = null;
    for (const [, , nx, ny] of c) { const e = evaluar(r, nx, ny); if (e.em >= em && (!u0 || e.u0 >= u0)) return e; if (e.em >= em && (!mejor || e.u0 > mejor.u0)) mejor = e; if (mejor && nx * ny > mejor.N * 2.5) break; }
    return mejor;
  }

  // Valores corrientes de catálogo: [nombre, lm, W, apertura °, superficie luminosa m², Ra]
  const LUMINARIAS = [["Panel LED 60 × 60, 40 W", 4000, 40, 120, 0.36, 80], ["Hermética LED 1,2 m, 36 W", 4000, 36, 120, 0.12, 80], ["Campana LED, 100 W", 14000, 100, 90, 0.07, 80], ["Embutido LED, 18 W", 1600, 18, 90, 0.03, 80], ["Plafón LED, 24 W", 2000, 24, 120, 0.07, 80], ["Panel LED microprismático, 36 W", 3600, 36, 85, 0.36, 80]];
  const deLuminaria = (k) => { const [, lm, w, angulo, area, ra] = LUMINARIAS[k]; return { lum: k, lm, w, angulo, area, ra }; };
  const NUEVO = { nombre: "", act: "Oficinas/Escritura, lectura y computador", em: "", a: 6, b: 4, alto: 2.6, plano: "", cuelga: 0, rt: 0.7, rp: 0.5, rs: 0.2, fm: 0.8, nx: "", ny: "", ...deLuminaria(5) };

  // Iluminancia en una cuadrícula de todo el recinto, para dibujarla
  function mapa(r, q, cx, cy) { const m = exponente(r.angulo), I0 = ((m + 1) * r.lm) / (2 * PI), l = lugares(r.a, r.b, q.nx, q.ny), f = []; for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) f.push((directa(l, ((i + 0.5) * r.a) / cx, ((j + 0.5) * r.b) / cy, q.h, m, I0) + q.ind) * r.fm); return f; }

  // Del formulario al resultado: g es un recinto guardado
  function resolver(g) {
    const act = actividad(g.act), r = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, ["nombre", "act", "id"].includes(k) ? v : +v || 0])), avisos = [];
    r.plano = g.plano === "" || g.plano === undefined ? (act.suelo ? 0 : 0.8) : +g.plano; const em = act.vivienda && +g.em ? +g.em : act.em, minimo = centros(r, act), manual = +g.nx > 0 && +g.ny > 0;
    const q = r.a > 0 && r.b > 0 && r.fm > 0 ? (manual ? evaluar(r, Math.round(r.nx), Math.round(r.ny)) : proponer(r, em, act.u0, minimo)) : null, p = "RIC N°10, anexo 10.1";
    if (!q) return { act, r, em, minimo, manual, q, avisos: [[r.alto - r.cuelga - r.plano <= 0.3 ? "La luminaria queda demasiado cerca del plano de trabajo." : "Con esta luminaria no se alcanza el nivel: se requiere una de mayor flujo.", ""]] };
    if (q.em < em * 0.995) avisos.push([`Se obtienen ${Math.round(q.em)} lux y se ${act.vivienda ? "buscan" : "exigen"} ${em} lux.`, act.vivienda ? "" : p]);
    if (act.u0 && q.u0 < act.u0 - 0.005) avisos.push([`La uniformidad es de ${num(q.u0)} y se exige ${num(act.u0)}.`, p]);
    if (act.ugr && q.ugr !== null && q.ugr > act.ugr + 0.05) avisos.push([`El deslumbramiento estimado es UGR ${num(q.ugr, 1)} y el límite es ${act.ugr}: se requiere una luminaria de menor luminancia.`, p]);
    if (act.ra && r.ra < act.ra) avisos.push([`La luminaria tiene Ra ${r.ra} y se exige ${act.ra}.`, p]);
    if (q.N < minimo) avisos.push([`En vivienda, un recinto de más de 10 m² lleva al menos ${minimo} centros, cada uno con su interruptor.`, "RIC N°10, 5.2"]);
    return { act, r, em, minimo, manual, q, avisos };
  }
  const num = (v, d = 2) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: d });

  return { LUMINARIAS, deLuminaria, NUEVO, mapa, resolver, ACTIVIDADES, actividad, exponente, forma, lugares, evaluar, proponer, centros };
})();
if (typeof module !== "undefined") module.exports = CalculoIluminacion;
