/**
 * Trazador - SubstationTopologySim
 * Por dónde van las ramas de un patio a medidas reales. Cada rama es un haz de tres conductores: a lo largo va a la altura de los equipos y a lo
 * ancho cruza por otro nivel. Busca el camino más corto con menos vueltas (A*), sin pasar sobre equipos ni acercarse a otra rama. Solo cálculo.
 */

const S = (r, q) => r.f + q.f + Math.max(r.n, q.n);
const toca = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1e-6;

/** Cola de prioridad mínima. */
class Cola {
  constructor() { this.l = []; }
  pon(p, v) { const { l } = this; let i = l.push([p, v]) - 1; while (i) { const j = (i - 1) >> 1; if (l[j][0] <= l[i][0]) break; [l[i], l[j]] = [l[j], l[i]]; i = j; } }
  saca() { const { l } = this, r = l[0], u = l.pop(); if (l.length) { l[0] = u; for (let i = 0; ;) { let j = 2 * i + 1; if (j >= l.length) break; if (j + 1 < l.length && l[j + 1][0] < l[j][0]) j++; if (l[i][0] <= l[j][0]) break; [l[i], l[j]] = [l[j], l[i]]; i = j; } } return r[1]; }
}

/** Tramos de un recorrido: { v: a lo largo, en, de, a }. */
const tramos = (l) => l.slice(1).map((q, i) => { const p = l[i], v = Math.abs(q[0] - p[0]) < 1e-6; return { v, en: v ? p[0] : p[1], de: Math.min(v ? p[1] : p[0], v ? q[1] : q[0]), a: Math.max(v ? p[1] : p[0], v ? q[1] : q[0]) }; }).filter((t) => t.a - t.de > 1e-6);

/**
 * @param {Array} ramas  { id, a, b, f, n, alto: { largo, ancho } }. a y b: { id, comp, x, z, lado, eje } o { id, comp, barra: true, x0, x1, z }
 * @param {Array} cajas  equipos que no se pueden pisar: { id, x, z, w, d }
 * @param {Array} barras { x0, x1, z, d }: por debajo se pasa a lo largo, pero no se corre a lo ancho, porque ahí están sus soportes
 * @returns {{ caminos: Map<string, { l: number[][], te: Object|null }>, faltan: Array }} te dice sobre qué rama se une en T, y por qué punta
 */
export function trazar(ramas, cajas, barras, { paso = 1, vuelta = 6, borde = 14 } = {}) {
  const caminos = new Map(), hechas = [], limite = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  [...cajas.map((c) => [c.x - c.w / 2, c.x + c.w / 2, c.z - c.d / 2, c.z + c.d / 2]), ...barras.map((b) => [b.x0, b.x1, b.z, b.z])].forEach(([a, b, c, d]) => { limite.x0 = Math.min(limite.x0, a - borde); limite.x1 = Math.max(limite.x1, b + borde); limite.z0 = Math.min(limite.z0, c - borde); limite.z1 = Math.max(limite.z1, d + borde); });

  const rejilla = (de, a, fijos) => { const l = [...fijos]; for (let v = de; v <= a; v += paso) l.push(v); return l.sort((p, q) => p - q).filter((v, i, t) => !i || v - t[i - 1] > 1e-6); };
  const comparte = (r, q) => [r.a.id, r.b.id].some((id) => id === q.a.id || id === q.b.id);

  function busca(r) {
    // Si por un borne ya pasa otra rama, se puede unir en T en cualquier punto de ella
    const injertos = (t) => (t.barra ? [] : hechas.filter(({ r: q }) => q.a.id === t.id || q.b.id === t.id).flatMap((o) => o.t.map((s) => ({ ...s, id: o.r.id, s: r.f + 0.6 })))), ia = injertos(r.a), ib = injertos(r.b);
    const [de, a] = ia.length && !ib.length ? [r.b, r.a] : ib.length ? [r.a, r.b] : r.a.barra && !r.b.barra ? [r.b, r.a] : [r.a, r.b], T = a === r.a ? ia : ib, z0 = de.z, x0 = de.barra ? (de.x0 + de.x1) / 2 : de.x, metaZ = a.z, haciaFuera = (t) => (t.eje === 'x' ? 2 : 0) + (t.lado < 0 ? 0 : 1);
    const xs = rejilla(limite.x0, limite.x1, [x0, ...(a.barra ? [] : [a.x]), ...T.filter((t) => t.v).map((t) => t.en)]), zs = rejilla(limite.z0, limite.z1, [z0, metaZ, ...T.filter((t) => !t.v).map((t) => t.en)]), nx = xs.length, nz = zs.length, en = (l, v) => l.findIndex((q) => Math.abs(q - v) < 1e-6);
    const otras = hechas.map((q) => ({ q, s: S(r, q.r), junto: comparte(r, q.r) })), esquinas = otras.flatMap(({ q, s, junto }) => q.l.slice(1, -1).map(([x, z]) => ({ x, z, s, junto }))), mio = (id) => id === de.comp || id === a.comp;
    // Lo que no se puede: un tramo a lo largo en x, o a lo ancho en z, entre dos cotas
    const largoLibre = (x, p, q) => { for (const c of cajas) { const aire = mio(c.id) ? -0.02 : r.n * 0.5; if (Math.abs(x - c.x) < c.w / 2 + r.f + r.n - 0.4 && toca(p, q, c.z - c.d / 2 - aire, c.z + c.d / 2 + aire)) return false; } for (const { q: o, s, junto } of otras) for (const t of o.t) { if (t.v) { const d = Math.abs(t.en - x); if (d < s && !(junto && d < 1e-6) && toca(p, q, t.de, t.a)) return false; } else if (!junto && Math.abs(o.r.alto.ancho - r.alto.largo) < Math.max(r.n, o.r.n) && toca(x - s, x + s, t.de, t.a) && toca(p, q, t.en - s, t.en + s)) return false; } for (const e of esquinas) { const d = Math.abs(e.x - x); if (d < e.s && !(e.junto && d < 1e-6) && toca(p, q, e.z - e.s, e.z + e.s)) return false; } return true; };
    const anchoLibre = (z, p, q) => { for (const c of cajas) { const sale = mio(c.id) && c.eje === 'x'; if (Math.abs(z - c.z) < c.d / 2 + r.f + (mio(c.id) ? r.n : r.n * 0.5) && (sale ? toca(p, q, c.x - c.w / 2 + 0.02, c.x + c.w / 2 - 0.02) : toca(p - r.f, q + r.f, c.x - c.w / 2, c.x + c.w / 2))) return false; } for (const b of barras) if (Math.abs(z - b.z) < b.d / 2 + r.f + r.n && toca(p, q, b.x0, b.x1)) return false; for (const { q: o, s, junto } of otras) for (const t of o.t) { if (!t.v) { const d = Math.abs(t.en - z); if (d < s && !(junto && d < 1e-6) && toca(p, q, t.de, t.a)) return false; } else if (!junto && Math.abs(o.r.alto.largo - r.alto.ancho) < Math.max(r.n, o.r.n) && toca(z - s, z + s, t.de, t.a) && toca(p, q, t.en - s, t.en + s)) return false; } for (const e of esquinas) { const d = Math.abs(e.z - z); if (d < e.s && !(e.junto && d < 1e-6) && toca(p, q, e.x - e.s, e.x + e.s)) return false; } return true; };
    const esquinaLibre = (x, z) => { for (const { q: o, s, junto } of otras) for (const t of o.t) { const d = Math.abs((t.v ? x : z) - t.en); if (d < s && !(junto && d < 1e-6) && toca((t.v ? z : x) - s, (t.v ? z : x) + s, t.de, t.a)) return false; } return true; };
    const total = nx * nz, memoria = [0, 1, 2].map(() => new Int8Array(total)), libre = (m, i, j) => { const k = i * nz + j; if (!memoria[m][k]) memoria[m][k] = (m === 0 ? largoLibre(xs[i], zs[j], zs[j + 1]) : m === 1 ? anchoLibre(zs[j], xs[i], xs[i + 1]) : esquinaLibre(xs[i], zs[j])) ? 1 : -1; return memoria[m][k] > 0; };
    const meta = a.barra ? null : [en(xs, a.x), en(zs, metaZ)], jb = a.barra ? en(zs, a.z) : -1, falta = (i, j) => (a.barra ? Math.max(0, a.x0 - xs[i], xs[i] - a.x1) + Math.abs(zs[j] - a.z) : Math.abs(xs[i] - a.x) + Math.abs(zs[j] - metaZ));
    // Estado: columna, fila y dirección (0 a lo largo, 1 a lo ancho), más el sentido, para no volver sobre lo andado
    const mejor = new Float64Array(total * 4).fill(Infinity), viene = new Int32Array(total * 4).fill(-1), cola = new Cola(), clave = (i, j, d) => (i * nz + j) * 4 + d, pon = (k, costo, i, j, padre) => { if (costo < mejor[k] - 1e-9) { mejor[k] = costo; viene[k] = padre; cola.pon(costo + falta(i, j), k); } };
    const SENTIDOS = [[0, -1], [0, 1], [-1, 0], [1, 0]]; if (de.barra) xs.forEach((x, i) => { if (x >= de.x0 && x <= de.x1) [0, 1].forEach((d) => pon(clave(i, en(zs, de.z), d), 0, i, en(zs, de.z), -1)); }); else pon(clave(en(xs, x0), en(zs, z0), haciaFuera(de)), 0, en(xs, x0), en(zs, z0), -1);
    const une = (x, z, d) => T.find((t) => (t.v ? d > 1 && Math.abs(x - t.en) < 1e-6 && z > t.de + t.s && z < t.a - t.s : d < 2 && Math.abs(z - t.en) < 1e-6 && x > t.de + t.s && x < t.a - t.s));
    let fin = null, te = null; for (let vueltas = 0; cola.l.length && vueltas < 400000; vueltas++) {
      const k = cola.saca(), d = k % 4, j = ((k - d) / 4) % nz, i = ((k - d) / 4 - j) / nz, g = mejor[k];
      te = T.length ? une(xs[i], zs[j], d) : null; if (te) { fin = k; break; }
      if (a.barra ? j === jb && d < 2 && xs[i] >= a.x0 && xs[i] <= a.x1 : i === meta[0] && j === meta[1] && d === (haciaFuera(a) ^ 1)) { fin = k; break; }
      SENTIDOS.forEach(([dx, dz], e) => { if ((e ^ 1) === d) return; const u = i + dx, w = j + dz; if (u < 0 || w < 0 || u >= nx || w >= nz) return; const dobla = e >> 1 !== d >> 1; if (dobla && !libre(2, i, j)) return; if (!(dx ? libre(1, Math.min(i, u), j) : libre(0, i, Math.min(j, w)))) return; pon(clave(u, w, e), g + Math.abs(xs[u] - xs[i]) + Math.abs(zs[w] - zs[j]) + (dobla ? vuelta : 0), u, w, k); });
    }
    if (fin === null) return null; const l = []; for (let k = fin; k >= 0; k = viene[k]) { const d = k % 4, j = ((k - d) / 4) % nz; l.unshift([xs[((k - d) / 4 - j) / nz], zs[j]]); }
    const limpio = l.filter((p, i) => !i || i === l.length - 1 || !((Math.abs(p[0] - l[i - 1][0]) < 1e-6 && Math.abs(p[0] - l[i + 1][0]) < 1e-6) || (Math.abs(p[1] - l[i - 1][1]) < 1e-6 && Math.abs(p[1] - l[i + 1][1]) < 1e-6))); return { l: de === r.a ? limpio : limpio.reverse(), te: te ? { id: te.id, en: a === r.a ? 'a' : 'b' } : null };
  }

  const largo = (r) => { const p = (t, q) => (t.barra ? Math.min(t.x1, Math.max(t.x0, q.barra ? (t.x0 + t.x1) / 2 : q.x)) : t.x); return Math.abs(p(r.a, r.b) - p(r.b, r.a)) + Math.abs(r.a.z - r.b.z); };
  // Primero las cortas. Si una no pasa, se parte de nuevo con ella adelante
  let orden = [...ramas].sort((p, q) => largo(p) - largo(q)), mejor = null;
  for (let v = 0; v < 4; v++) { hechas.length = 0; caminos.clear(); const faltan = []; for (const r of orden) { const c = busca(r); if (c) { caminos.set(r.id, c); hechas.push({ r, l: c.l, t: tramos(c.l) }); } else faltan.push(r); } if (!mejor || faltan.length < mejor.faltan.length) mejor = { caminos: new Map(caminos), faltan }; if (!faltan.length) break; orden = [...faltan, ...orden.filter((r) => !faltan.includes(r))]; }
  return mejor;
}
