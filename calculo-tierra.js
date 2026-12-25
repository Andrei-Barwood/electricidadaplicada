/* Puesta a tierra: sondeo eléctrico vertical, resistividad equivalente, electrodo y tensiones de contacto.
   Resistividades en ohm·m, largos en m, resistencias en ohm. Solo cálculo, sin página. */
const CalculoTierra = (() => {
  "use strict";

  const PI = Math.PI, INF = Infinity;
  /* Filtro digital que pasa de la transformada de resistividad a la curva medida, con 17 puntos por lectura.
     Los pesos se ajustaron por mínimos cuadrados sobre pares exactos: bajo 0,15 % de error frente a la serie de imágenes. */
  const PUNTOS = Array.from({ length: 17 }, (_, i) => 10 ** (-1 + i * 0.1625));
  const PESOS = {S: [0.000576, 0.00195, -0.010629, 0.048644, -0.088702, 0.255569, -0.217792, 0.94776, 0.002913, 2.437666, -2.841776, -0.367606, 1.44448, -0.859655, 0.314043, -0.077394, 0.009955], W: [0.004053, -0.011406, 0.033802, -0.029603, 0.105871, 0.067343, 0.424683, 0.689731, 1.01317, -0.779305, -1.343364, 1.081802, -0.285127, 0.023079, 0.008587, -0.003952, 0.000635]};

  /* ---------- Sondeo ---------- */

  // Resistividad aparente de una lectura. Schlumberger: s = AB/2 y m = MN/2. Wenner: s = separación
  const aparente = (metodo, { s, m, R }) => (metodo === "W" ? 2 * PI * s * R : (PI * R * (s * s - m * m)) / (2 * m));

  // suelo = [{ rho, h }], la última capa con h infinito
  function curva(suelo, s, metodo) {
    const w = PESOS[metodo], n = suelo.length; let suma = 0;
    for (let i = 0; i < 17; i++) {
      let t = suelo[n - 1].rho; const l = PUNTOS[i] / s;
      for (let j = n - 2; j >= 0; j--) { const r = suelo[j].rho, th = Math.tanh(Math.min(50, l * suelo[j].h)); t = (t + r * th) / (1 + (t * th) / r); }
      suma += w[i] * t;
    }
    return suma;
  }

  const capas = (p, n) => Array.from({ length: n }, (_, i) => ({ rho: Math.exp(p[i]), h: i < n - 1 ? Math.exp(p[n + i]) : INF }));

  // Levenberg-Marquardt sobre logaritmos, para que cada lectura pese por su error relativo
  function ajustar(datos, metodo, n, inicio, lim) {
    const k = 2 * n - 1, fallo = (p) => { const c = capas(p, n); return datos.map((d) => Math.log(Math.max(1e-6, curva(c, d.s, metodo)) / d.rho)); };
    const suma = (e) => e.reduce((a, b) => a + b * b, 0), acota = (p) => p.map((v, i) => Math.min(lim[i < n ? 1 : 3], Math.max(lim[i < n ? 0 : 2], v)));
    let p = acota(inicio), e = fallo(p), q = suma(e), mu = 0.05;
    for (let it = 0; it < 60 && mu < 1e8; it++) {
      const J = p.map((_, j) => { const u = p.slice(); u[j] += 1e-4; const f = fallo(u); return f.map((v, i) => (v - e[i]) / 1e-4); });
      const A = J.map((a) => J.map((b) => a.reduce((x, v, i) => x + v * b[i], 0))), g = J.map((a) => -a.reduce((x, v, i) => x + v * e[i], 0));
      let mejora = false;
      while (!mejora && mu < 1e8) {
        const d = sistema(A.map((f, i) => f.map((v, j) => v + (i === j ? mu * (v + 1e-6) : 0))), g), u = acota(p.map((v, i) => v + d[i])), f = fallo(u), t = suma(f);
        if (t < q) { mejora = true; mu = Math.max(1e-7, mu / 5); const fin = q - t < 1e-10 * q; p = u; e = f; q = t; if (fin) it = 99; } else mu *= 4;
      }
    }
    return { suelo: capas(p, n), error: Math.sqrt(q / datos.length), k };
  }
  function sistema(A, b) {
    const n = b.length, M = A.map((f, i) => [...f, b[i]]);
    for (let i = 0; i < n; i++) {
      let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
      [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i] || 1e-12;
      for (let j = i + 1; j < n; j++) { const f = M[j][i] / d; for (let c = i; c <= n; c++) M[j][c] -= f * M[i][c]; }
    }
    const x = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) x[i] = (M[i][n] - M[i].slice(i + 1, n).reduce((a, v, j) => a + v * x[i + 1 + j], 0)) / (M[i][i] || 1e-12);
    return x;
  }

  /* lecturas: [{ s, m, R }]. pedidas: número de capas, o 0 para elegir el menor que explica la curva.
     Devuelve { suelo, error, tipo, datos } o { error: texto }. */
  function interpretar(lecturas, metodo, pedidas = 0) {
    const datos = lecturas.filter((l) => l.s > 0 && l.R > 0 && (metodo === "W" || (l.m > 0 && l.m < l.s))).map((l) => ({ ...l, rho: aparente(metodo, l) })).sort((a, b) => a.s - b.s);
    const max = Math.min(4, Math.floor(datos.length / 2)), distintos = new Set(datos.map((d) => d.s)).size;
    if (distintos < 4) return { falta: "Se necesitan al menos cuatro separaciones distintas.", datos };
    if (pedidas > max) return { falta: `Para ${pedidas} capas se necesitan al menos ${pedidas * 2} lecturas.`, datos };
    const L = datos.map((d) => Math.log(d.rho)), s0 = Math.log(datos[0].s), s1 = Math.log(datos[datos.length - 1].s);
    const lim = [Math.min(...L) - 3, Math.max(...L) + 3, s0 - 1.6, s1], prom = L.reduce((a, b) => a + b, 0) / L.length;
    const enCurva = (f) => L[Math.round(f * (L.length - 1))], probar = (n) => {
      if (n === 1) return { suelo: [{ rho: Math.exp(prom), h: INF }], error: Math.sqrt(L.reduce((a, v) => a + (v - prom) ** 2, 0) / L.length) };
      let mejor = null; const cortes = n === 2 ? [[0.15], [0.35], [0.55], [0.75]] : n === 3 ? [[0.1, 0.4], [0.2, 0.6], [0.35, 0.8], [0.1, 0.75]] : [[0.05, 0.3, 0.6], [0.15, 0.45, 0.75]];
      cortes.forEach((c) => [0, 1, -1].forEach((sesgo) => {
        if (n === 2 && sesgo) return;
        const h = c.map((f, i) => { const z = Math.exp(s0 + f * (s1 - s0)), a = i ? Math.exp(s0 + c[i - 1] * (s1 - s0)) : 0; return Math.log(Math.max(0.05, z - a)); });
        const r = Array.from({ length: n }, (_, i) => enCurva(i === 0 ? 0 : i === n - 1 ? 1 : (c[i - 1] + c[i]) / 2) + (i && i < n - 1 ? sesgo : 0));
        const a = ajustar(datos, metodo, n, [...r, ...h], lim); if (!mejor || a.error < mejor.error) mejor = a;
      }));
      return mejor;
    };
    let r;
    if (pedidas) r = probar(pedidas);
    else { r = probar(1); for (let n = 2; n <= max && r.error > 0.05; n++) { const q = probar(n); if (q.error < r.error * 0.8) r = q; } }
    const c = r.suelo.map((q) => q.rho), sube = (i) => c[i + 1] > c[i];
    const letra = (i) => (sube(i) ? (sube(i + 1) ? "A" : "K") : sube(i + 1) ? "H" : "Q");
    return { ...r, datos, tipo: c.length < 3 ? "" : c.slice(2).map((_, i) => letra(i)).join("") };
  }

  /* ---------- Resistividad equivalente ---------- */

  const fondos = (suelo) => { let z = 0; return suelo.map((c) => (z += c.h)); };

  // Malla: Burgsdorf-Yakobs. area en m², b = profundidad mayor del electrodo. filas trae el cálculo de cada capa
  function burgsdorf(suelo, area, b) {
    const r = Math.sqrt(area / PI); if (r <= b) return null;
    const r0 = r * r - b * b, q0 = 2 * r * (r + b); let antes = 0, suma = 0;
    const filas = fondos(suelo).map((h, i) => {
      let F = 1, u = INF, v = 0;
      if (h !== INF) { u = q0 + r0 + h * h; v = (u - Math.sqrt(u * u - 4 * q0 * r0)) / 2; F = Math.sqrt(Math.max(0, 1 - v / r0)); }
      suma += (F - antes) / suelo[i].rho; const f = { rho: suelo[i].rho, h, u, v, F, dF: F - antes }; antes = F; return f;
    });
    return { r, b, r0, q0, filas, rho: 1 / suma };
  }
  const equivalenteMalla = (suelo, area, b) => { if (suelo.length === 1) return suelo[0].rho; const x = burgsdorf(suelo, area, b); return x && x.rho; };

  /* Barra vertical desde la superficie: la corriente sale en tubos que siguen hipérbolas confocales con la barra, y cada
     tubo atraviesa las capas en serie. Fijar los tubos da una cota superior de la resistencia, así que queda del lado seguro. */
  function equivalenteBarra(suelo, L, d) {
    const c = Math.sqrt(L * L - (d * d) / 4), W = (a) => (a === INF ? 0 : Math.log((a + c) / (a - c))), z = fondos(suelo), N = 400; let g = 0;
    for (let k = 0; k < N; k++) {
      const v = (k + 0.5) / N; let r = 0, a = L;
      z.forEach((f, i) => { const hasta = Math.max(L, f / v); if (hasta > a) { r += suelo[i].rho * (W(a) - W(hasta)); a = hasta; } });
      g += W(L) / r;
    }
    return N / g;
  }

  /* ---------- Electrodos ---------- */

  // n barras en línea, con separación s. Dwight para una, más la influencia mutua
  function barras(suelo, { n, L, d, s }) {
    const rho = equivalenteBarra(suelo, L, d), una = (rho / (2 * PI * L)) * (Math.log((8 * L) / d) - 1); let mutua = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) mutua += rho / (2 * PI * s * Math.abs(i - j));
    return { rho, una, mutua: mutua / (n * n), R: una / n + mutua / (n * n), diagonal: Math.max(L, (n - 1) * s) };
  }

  // Malla rectangular: a × b m, con nx y ny cuadros por lado, a profundidad h; nb barras de largo Lb en el perímetro
  function malla(suelo, { a, b, nx, ny, h, d, nb = 0, Lb = 0 }) {
    const A = a * b, Lc = a * (ny + 1) + b * (nx + 1), LR = nb * Lb, r = Math.sqrt(A / PI);
    const prof = nb && r > h + Lb ? h + Lb : h, rho = equivalenteMalla(suelo, A, prof); if (!rho) return null;
    const R = rho * (1 / (Lc + LR) + (1 / Math.sqrt(20 * A)) * (1 + 1 / (1 + h * Math.sqrt(20 / A)))); // Sverak
    return { rho, prof, R, A, Lc, LR, diagonal: Math.hypot(a, b) };
  }

  // Tensiones de paso y de contacto de una malla, IEEE 80-2013, cláusula 16.5
  function tensiones(q, { a, b, nx, ny, h, d, nb = 0, Lb = 0 }, { Ig, t, rhoS, hs, peso }) {
    const D = Math.max(a / nx, b / ny), n = ((2 * q.Lc) / (2 * (a + b))) * Math.sqrt((2 * (a + b)) / (4 * Math.sqrt(q.A)));
    const Kii = nb ? 1 : 1 / (2 * n) ** (2 / n), Kh = Math.sqrt(1 + h), Ki = 0.644 + 0.148 * n;
    const Km = (1 / (2 * PI)) * (Math.log((D * D) / (16 * h * d) + (D + 2 * h) ** 2 / (8 * D * d) - h / (4 * d)) + (Kii / Kh) * Math.log(8 / (PI * (2 * n - 1))));
    const Ks = (1 / PI) * (1 / (2 * h) + 1 / (D + h) + (1 / D) * (1 - 0.5 ** (n - 2)));
    const LM = nb ? q.Lc + (1.55 + 1.22 * (Lb / Math.hypot(a, b))) * q.LR : q.Lc, LS = 0.75 * q.Lc + 0.85 * q.LR;
    const con = hs > 0 && rhoS > 0, Cs = con ? 1 - (0.09 * (1 - q.rho / rhoS)) / (2 * hs + 0.09) : 1, rs = con ? rhoS : q.rho, k = (peso === 70 ? 0.157 : 0.116) / Math.sqrt(t);
    return { D, Kii, Kh, LM, LS, rs, gpr: Ig * q.R, malla: (q.rho * Km * Ki * Ig) / LM, paso: (q.rho * Ks * Ki * Ig) / LS, Cs, Km, Ks, Ki, n, contactoMax: (1000 + 1.5 * Cs * rs) * k, pasoMax: (1000 + 6 * Cs * rs) * k };
  }

  // Sección térmica del cobre, mm². Kf de la IEEE 80 para cobre duro: unión soldada o conector a presión
  const seccion = (I, t, union) => (I / 1000) * (union === "presion" ? 11.78 : 7.06) * Math.sqrt(t) * 0.5067;

  /* ---------- Contactos indirectos: Z × Ia no mayor que UL (RIC N°05, 8.7.6.2 y 8.7.7.3) ---------- */
  const contacto = (Z, Ia, UL) => ({ U: Z * Ia, ok: Z * Ia <= UL });

  // Suelos de la tabla 6.2 del RIC N°06, con el extremo alto de cada rango para no quedar corto
  const SUELOS = [["Terreno pantanoso", 30], ["Limo", 100], ["Humus", 150], ["Turba húmeda", 100], ["Arcilla plástica", 50], ["Margas y arcillas compactas", 200], ["Arena arcillosa", 500], ["Arena silícea", 3000], ["Suelo pedregoso desnudo", 3000], ["Calizas blandas", 300], ["Calizas agrietadas", 1000], ["Pizarras", 300], ["Roca de mica y cuarzo", 800], ["Granito muy alterado", 600]];

  /* ---------- Del formulario al resultado. e es lo que guarda la página de puesta a tierra ---------- */

  const LIMITES = { 20: [20, "6.1"], "80a": [80, "6.2.1"], "80b": [80, "6.2.2"], 5: [5, "6.7.3"] };
  const num = (v, dec = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: dec });
  // Un proyecto puede traer solo las barras, por ejemplo desde una plantilla: lo que falte toma estos valores
  const MALLA = { a: 6, b: 4, nx: 3, ny: 2, h: 0.6, sec: 25, nb: 0, Lb: 1.5 }, FALLA = { Ig: "", t: 0.5, rhoS: 3000, hs: 0.1, peso: 50 };
  const entradaMalla = (e) => { const g = { ...MALLA, ...e.malla }; return { ...Object.fromEntries(Object.entries(g).map(([k, x]) => [k, +x || 0])), nx: Math.max(1, Math.round(+g.nx || 1)), ny: Math.max(1, Math.round(+g.ny || 1)), d: Math.sqrt((4 * +g.sec) / PI) / 1000 }; };
  const conFalla = (e) => e.electrodo === "malla" && e.mt && +(e.falla || {}).Ig > 0 && +{ ...FALLA, ...e.falla }.t > 0;
  const falla = (e) => Object.fromEntries(Object.entries({ ...FALLA, ...e.falla }).map(([k, x]) => [k, +x || 0]));
  function electrodo(e, suelo) {
    if (e.electrodo === "barras") { const b = e.barras; return +b.n > 0 && +b.L > 0 && +b.d > 0 && (+b.n < 2 || +b.s > 0) ? barras(suelo, { n: Math.round(+b.n), L: +b.L, d: +b.d / 1000, s: +b.s || 1 }) : null; }
    const m = entradaMalla(e); return m.a > 0 && m.b > 0 && m.h > 0 ? malla(suelo, m) : null;
  }
  function resolver(e) {
    const sondeo = e.modo === "sondeo" ? interpretar(e.lecturas.map((l) => ({ s: +l.s, m: +l.m, R: +l.R })), e.metodo, +e.capas) : null;
    const suelo = sondeo ? sondeo.suelo || null : [{ rho: +e.rho || SUELOS[e.terreno][1], h: INF }], q = suelo ? electrodo(e, suelo) : null;
    return { sondeo, suelo, q, v: q && conFalla(e) ? tensiones(q, entradaMalla(e), falla(e)) : null };
  }
  // filas: resultado de CalculoCortocircuito.evaluar
  function contactos(fallas, e, q) {
    return fallas ? fallas.filas.map((f) => {
      const { t } = f.q, troncal = t.tipo === "alimentador" || t.tipo === "sub", d = (e.dif || {})[t.id] || (troncal ? "300" : "30"), UL = e.humedo ? 24 : 50; if (f.error) return { t, d, falta: f.error };
      const Z = e.esquema === "TT" ? q && q.R : f.iMin === null ? null : Math.hypot(f.z.lazoMin.r, f.z.lazoMin.x), Ia = d === "no" ? f.umbral : +d / 1000;
      if (!Z) return { t, d, falta: e.esquema === "TT" ? "Falta el electrodo." : "Falta el largo." };
      const c = contacto(Z, Ia, UL), otro = d === "300" && !troncal ? "En circuitos se pide 30 mA o menos." : "";
      return { t, d, Z, Ia, ...c, ok: c.ok && !otro, otro };
    }) : [];
  }

  /* ---------- Figuras, para la pantalla y para la memoria ---------- */

  // El rango va de la capa que mejor conduce a la que más resiste; con un solo valor, de 10 a 4.000 ohm·m
  function tono(sondeo, rho) {
    const l = sondeo && sondeo.suelo ? [...sondeo.datos.map((d) => d.rho), ...sondeo.suelo.map((c) => c.rho)] : [], a = Math.min(...l), b = Math.max(...l), ancho = l.length && b / a > 1.5;
    const f = Math.min(1, Math.max(0, ancho ? Math.log(rho / a) / Math.log(b / a) : Math.log10(rho / 10) / 2.6)), m = (a, b) => Math.round(a + (b - a) * f); return [m(20, 206), m(178, 177), m(214, 67)]; // cian conduce, dorado resiste
  }
  function escala(d, metodo) {
    const s = d.datos.map((x) => x.s), r = d.datos.map((x) => x.rho), lim = (l) => { const a = Math.log10(Math.min(...l)), b = Math.log10(Math.max(...l)), m = Math.max(0.12, (1 - (b - a)) / 2); return [a - m, b + m]; };
    const sx = [Math.log10(Math.min(...s)) - 0.08, Math.log10(Math.max(...s)) + 0.08], sy = lim([...r, ...(d.suelo ? s.map((x) => curva(d.suelo, x, metodo)) : [])]);
    const marcas = ([a, b]) => [1, 2, 5].flatMap((m) => [-1, 0, 1, 2, 3, 4].map((p) => m * 10 ** p)).filter((m) => Math.log10(m) >= a && Math.log10(m) <= b);
    return { x: (k) => (Math.log10(k) - sx[0]) / (sx[1] - sx[0]), y: (k) => (Math.log10(k) - sy[0]) / (sy[1] - sy[0]), mx: marcas(sx), my: marcas(sy), linea: d.suelo ? Array.from({ length: 61 }, (_, i) => { const k = 10 ** (sx[0] + ((sx[1] - sx[0]) * i) / 60); return [k, curva(d.suelo, k, metodo)]; }) : [] };
  }
  // Corte del terreno con las barras, o planta de la malla
  function trazos(e, suelo) {
    if (e.electrodo === "malla") {
      const m = entradaMalla(e), k = Math.min(300 / m.a, 210 / m.b), w = m.a * k, h = m.b * k, x0 = -w / 2, y0 = -h / 2, l = [], p = [];
      for (let i = 0; i <= m.nx; i++) l.push([x0 + (w * i) / m.nx, y0, x0 + (w * i) / m.nx, y0 + h]);
      for (let i = 0; i <= m.ny; i++) l.push([x0, y0 + (h * i) / m.ny, x0 + w, y0 + (h * i) / m.ny]);
      for (let i = 0; i < m.nb; i++) { const u = ((2 * (w + h)) * i) / m.nb; p.push(u < w ? [x0 + u, y0] : u < w + h ? [x0 + w, y0 + u - w] : u < 2 * w + h ? [x0 + w - (u - w - h), y0 + h] : [x0, y0 + h - (u - 2 * w - h)]); }
      return { l, p, bandas: [], y: h / 2 + 24, pie: `Planta: ${num(m.a, 1)} por ${num(m.b, 1)} m, a ${num(m.h, 2)} m de profundidad` };
    }
    const b = e.barras, n = Math.round(+b.n) || 1, ancho = Math.max(+b.L * 2, (n - 1) * +b.s), hondo = +b.L * 1.7, k = Math.min(280 / ancho, 200 / hondo), W = 160, alto = Math.min(200, Math.max(100, hondo * k)), y0 = -alto / 2, l = [], x0 = (-(n - 1) * +b.s * k) / 2;
    for (let i = 0; i < n; i++) l.push([x0 + i * +b.s * k, y0, x0 + i * +b.s * k, y0 + +b.L * k]);
    if (n > 1) l.push([x0, y0, -x0, y0]);
    const f = fondos(suelo || []), bandas = (suelo || []).map((c, i) => [Math.min(alto, (i ? f[i - 1] : 0) * k), Math.min(alto, f[i] * k), c.rho]).filter(([a, z]) => z > a).map(([a, z, r]) => [-W, y0 + a, 2 * W, z - a, r]);
    return { l, p: [], bandas, y: alto / 2 + 24, pie: `Corte: ${n === 1 ? "una barra" : `${n} barras`} de ${num(b.L, 2)} m${n > 1 ? `, cada ${num(b.s, 2)} m` : ""}` };
  }
  return { LIMITES, MALLA, FALLA, burgsdorf, entradaMalla, conFalla, falla, electrodo, resolver, contactos, tono, escala, trazos, aparente, curva, interpretar, equivalenteMalla, equivalenteBarra, barras, malla, tensiones, seccion, contacto, fondos, SUELOS };
})();
if (typeof module !== "undefined") module.exports = CalculoTierra;
