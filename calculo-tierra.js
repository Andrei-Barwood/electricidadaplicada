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
        const d = resolver(A.map((f, i) => f.map((v, j) => v + (i === j ? mu * (v + 1e-6) : 0))), g), u = acota(p.map((v, i) => v + d[i])), f = fallo(u), t = suma(f);
        if (t < q) { mejora = true; mu = Math.max(1e-7, mu / 5); const fin = q - t < 1e-10 * q; p = u; e = f; q = t; if (fin) it = 99; } else mu *= 4;
      }
    }
    return { suelo: capas(p, n), error: Math.sqrt(q / datos.length), k };
  }
  function resolver(A, b) {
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

  // Malla: Burgsdorf-Yakobs. area en m², b = profundidad mayor del electrodo
  function equivalenteMalla(suelo, area, b) {
    if (suelo.length === 1) return suelo[0].rho;
    const r = Math.sqrt(area / PI); if (r <= b) return null;
    const r0 = r * r - b * b, q0 = 2 * r * (r + b); let antes = 0, suma = 0;
    fondos(suelo).forEach((h, i) => {
      let F = 1;
      if (h !== INF) { const u = q0 + r0 + h * h, v = (u - Math.sqrt(u * u - 4 * q0 * r0)) / 2; F = Math.sqrt(Math.max(0, 1 - v / r0)); }
      suma += (F - antes) / suelo[i].rho; antes = F;
    });
    return 1 / suma;
  }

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
    return { rho, R: una / n + mutua / (n * n), diagonal: Math.max(L, (n - 1) * s) };
  }

  // Malla rectangular: a × b m, con nx y ny cuadros por lado, a profundidad h; nb barras de largo Lb en el perímetro
  function malla(suelo, { a, b, nx, ny, h, d, nb = 0, Lb = 0 }) {
    const A = a * b, Lc = a * (ny + 1) + b * (nx + 1), LR = nb * Lb, r = Math.sqrt(A / PI);
    const rho = (nb && r > h + Lb && equivalenteMalla(suelo, A, h + Lb)) || equivalenteMalla(suelo, A, h); if (!rho) return null;
    const R = rho * (1 / (Lc + LR) + (1 / Math.sqrt(20 * A)) * (1 + 1 / (1 + h * Math.sqrt(20 / A)))); // Sverak
    return { rho, R, A, Lc, LR, diagonal: Math.hypot(a, b) };
  }

  // Tensiones de paso y de contacto de una malla, IEEE 80-2013, cláusula 16.5
  function tensiones(q, { a, b, nx, ny, h, d, nb = 0, Lb = 0 }, { Ig, t, rhoS, hs, peso }) {
    const D = Math.max(a / nx, b / ny), n = ((2 * q.Lc) / (2 * (a + b))) * Math.sqrt((2 * (a + b)) / (4 * Math.sqrt(q.A)));
    const Kii = nb ? 1 : 1 / (2 * n) ** (2 / n), Kh = Math.sqrt(1 + h), Ki = 0.644 + 0.148 * n;
    const Km = (1 / (2 * PI)) * (Math.log((D * D) / (16 * h * d) + (D + 2 * h) ** 2 / (8 * D * d) - h / (4 * d)) + (Kii / Kh) * Math.log(8 / (PI * (2 * n - 1))));
    const Ks = (1 / PI) * (1 / (2 * h) + 1 / (D + h) + (1 / D) * (1 - 0.5 ** (n - 2)));
    const LM = nb ? q.Lc + (1.55 + 1.22 * (Lb / Math.hypot(a, b))) * q.LR : q.Lc, LS = 0.75 * q.Lc + 0.85 * q.LR;
    const con = hs > 0 && rhoS > 0, Cs = con ? 1 - (0.09 * (1 - q.rho / rhoS)) / (2 * hs + 0.09) : 1, rs = con ? rhoS : q.rho, k = (peso === 70 ? 0.157 : 0.116) / Math.sqrt(t);
    return { gpr: Ig * q.R, malla: (q.rho * Km * Ki * Ig) / LM, paso: (q.rho * Ks * Ki * Ig) / LS, Cs, Km, Ks, Ki, n, contactoMax: (1000 + 1.5 * Cs * rs) * k, pasoMax: (1000 + 6 * Cs * rs) * k };
  }

  // Sección térmica del cobre, mm². Kf de la IEEE 80 para cobre duro: unión soldada o conector a presión
  const seccion = (I, t, union) => (I / 1000) * (union === "presion" ? 11.78 : 7.06) * Math.sqrt(t) * 0.5067;

  /* ---------- Contactos indirectos: Z × Ia no mayor que UL (RIC N°05, 8.7.6.2 y 8.7.7.3) ---------- */
  const contacto = (Z, Ia, UL) => ({ U: Z * Ia, ok: Z * Ia <= UL });

  // Suelos de la tabla 6.2 del RIC N°06, con el extremo alto de cada rango para no quedar corto
  const SUELOS = [["Terreno pantanoso", 30], ["Limo", 100], ["Humus", 150], ["Turba húmeda", 100], ["Arcilla plástica", 50], ["Margas y arcillas compactas", 200], ["Arena arcillosa", 500], ["Arena silícea", 3000], ["Suelo pedregoso desnudo", 3000], ["Calizas blandas", 300], ["Calizas agrietadas", 1000], ["Pizarras", 300], ["Roca de mica y cuarzo", 800], ["Granito muy alterado", 600]];

  return { aparente, curva, interpretar, equivalenteMalla, equivalenteBarra, barras, malla, tensiones, seccion, contacto, fondos, SUELOS };
})();
if (typeof module !== "undefined") module.exports = CalculoTierra;
