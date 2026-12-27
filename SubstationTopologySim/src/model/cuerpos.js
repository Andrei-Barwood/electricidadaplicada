/**
 * Cuerpos - SubstationTopologySim
 * Cada equipo del patio como un conjunto de cuerpos simples en metros, y su proyección a planta (x, z), corte (z, y) y frente (x, y).
 * Las tres vistas salen del mismo cuerpo, así que siempre calzan. El origen va al centro del equipo, sobre el suelo.
 */

import { ComponentType, OperationalState } from './components.js';
import { FASES, alturasDe, capaDe, claseDe, tipoDeFuente } from './patio-real.js';

const F = 'FUNDACIONES', E = 'ESTRUCTURAS', A = 'AISLADORES';

/** Junta los cuerpos de un equipo. */
class Pila {
  constructor() { this.l = []; }
  caja(capa, x, y, z) { this.l.push({ t: 'caja', capa, x, y, z }); return this; }
  poste(capa, x, z, r, y) { this.l.push({ t: 'poste', capa, x, z, r, y }); return this; }
  aislador(x, z, r, y) { this.l.push({ t: 'aislador', capa: A, x, z, r, y }); return this; }
  camara(x, y, [z0, z1], r) { this.l.push({ t: 'camara', capa: A, p: [x, y, z0], q: [x, y, z1], r }); return this; }
  tubo(capa, p, q, r) { this.l.push({ t: 'tubo', capa, p, q, r }); return this; }
  /** Pedestal de tres fases: dos pilares con su fundación, una viga y los aisladores. */
  pedestal(z, f, base, tope, r) { [-1, 1].forEach((s) => { const x = s * Math.max(0.35, f * 0.8); this.caja(F, [x - 0.4, x + 0.4], [-0.8, 0.15], [z - 0.4, z + 0.4]).poste(E, x, z, 0.1, [0.15, base - 0.18]); }); this.caja(E, [-f - 0.3, f + 0.3], [base - 0.18, base], [z - 0.12, z + 0.12]); FASES.forEach((k) => this.aislador(k * f, z, r, [base, tope])); return this; }
}

/** Un equipo acostado es el mismo, con el ancho y el fondo cambiados. */
const acuesta = (q) => (q.p ? { ...q, p: [q.p[2], q.p[1], q.p[0]], q: [q.q[2], q.q[1], q.q[0]] } : { ...q, x: q.z, z: q.x });

/** @param {Object} e Un equipo de patioReal */
export function cuerposDe(e) { return e.eje === 'x' ? cuerposEnZ({ ...e, w: e.d, d: e.w }).map(acuesta) : cuerposEnZ(e); }
function cuerposEnZ(e) {
  const { comp, med } = e, c = claseDe(e.kv), f = c.fase, h = alturasDe(e.kv), base = h.largo - c.ais - 0.2, r = 0.06 + 0.05 * c.ais, p = new Pila();
  if (e.barra) {
    const tope = h.barra - c.tubo / 2000, b = tope - c.ais;
    e.marcos.forEach((mx) => { const x = mx - e.x; [-1, 1].forEach((s) => { const z = s * (f + 0.35); p.caja(F, [x - 0.45, x + 0.45], [-1, 0.15], [z - 0.45, z + 0.45]).poste(E, x, z, 0.13, [0.15, b - 0.2]); }); p.caja(E, [x - 0.12, x + 0.12], [b - 0.2, b], [-f - 0.5, f + 0.5]); FASES.forEach((k) => p.aislador(x, k * f, r, [b, tope])); });
    FASES.forEach((k) => p.tubo('EQ_BARRAS', [-e.w / 2, h.barra, k * f], [e.w / 2, h.barra, k * f], c.tubo / 2000)); return p.l;
  }
  switch (comp.type) {
    case ComponentType.CIRCUIT_BREAKER: {
      const s = e.giro ? -1 : 1, z = s * med.tc; p.pedestal(0, f, base, h.largo - 0.15, r); FASES.forEach((k) => p.camara(k * f, h.largo, [-med.camara / 2, med.camara / 2], r * 0.9));
      p.caja('EQ_INTERRUPTORES', [-0.45, 0.45], [0.5, 1.7], [0.3, 0.85]); p.pedestal(z, f, base, h.largo - 0.25, r); FASES.forEach((k) => p.caja('EQ_MEDIDA', [k * f - 0.18, k * f + 0.18], [h.largo - 0.25, h.largo + 0.2], [z - 0.18, z + 0.18]));
      const m = med.camara / 2, b = e.d / 2; FASES.forEach((k) => [[-s * b, -s * m], [s * m, s * (med.tc - 0.18)], [s * (med.tc + 0.18), s * b]].forEach(([u, v]) => p.tubo(capaDe(e.kv), [k * f, h.largo, u], [k * f, h.largo, v], 0))); break;
    }
    case ComponentType.DISCONNECTOR: {
      const a = med.columnas / 2, abierto = comp.operationalState !== OperationalState.CLOSED; [-a, a].forEach((z) => p.pedestal(z, f, base, h.largo - 0.08, r));
      FASES.forEach((k) => p.tubo('EQ_SECCIONADORES', [k * f, h.largo, -a], abierto ? [k * f, h.largo + 2 * a * 0.97, -a + 0.35 * a] : [k * f, h.largo, a], 0.04)); p.caja('EQ_SECCIONADORES', [f * 0.8 + 0.12, f * 0.8 + 0.55], [0.7, 1.4], [a - 0.2, a + 0.2]); FASES.forEach((k) => [-1, 1].forEach((q) => p.tubo(capaDe(e.kv), [k * f, h.largo, q * a], [k * f, h.largo, (q * e.d) / 2], 0))); break;
    }
    case ComponentType.TRANSFORMER: {
      const { s, tanque: t, bush, cs } = med, w = t.w / 2, d = t.d / 2, foso = [w + 1.5 * s, d + 1.1 * s]; p.caja(F, [-foso[0], foso[0]], [-0.6, 0.25], [-foso[1], foso[1]]).caja('EQ_TRANSFORMADORES', [-w, w], [t.y0, t.y1], [-d, d]);
      [-1, 1].forEach((q) => { for (let i = 0; i < 5; i++) { const z = -d * 0.8 + (i * d * 1.6) / 4; p.caja('EQ_TRANSFORMADORES', q > 0 ? [w + 0.15, w + 0.95 * s] : [-w - 0.95 * s, -w - 0.15], [t.y0 + 0.3 * s, t.y1 - 0.2 * s], [z - 0.06, z + 0.06]); } });
      p.tubo('EQ_TRANSFORMADORES', [-w * 0.75, t.y1 + 0.75 * s, 0], [w * 0.75, t.y1 + 0.75 * s, 0], 0.33 * s); p.caja('EQ_TRANSFORMADORES', [w * 0.35, w * 0.8], [t.y0 + 0.2, t.y0 + 1.5], [d, d + 0.35]);
      const lados = e.giro ? [1, -1] : [-1, 1]; lados.forEach((q, i) => { const k = cs[i], hk = alturasDe(e.terminales[i].kv ?? e.kv); FASES.forEach((n) => p.aislador(n * bush[i], q * t.d * 0.32, 0.08 + 0.05 * k.ais, [t.y1, t.y1 + k.ais + 0.3])); const z = q * (e.d / 2 - 0.5), b = hk.largo - k.ais - 0.2; p.pedestal(z, k.fase, b, hk.largo - 0.05, 0.05 + 0.04 * k.ais); }); break;
    }
    default: { // fuente o alimentador: el lado del terminal mira al patio
      const s = e.terminales[0].lado || 1, zp = -s * (e.d / 2 - 0.5), zr = zp + s * e.d * 0.32, zt = zp + s * e.d * 0.68, tipo = comp.type === ComponentType.SOURCE ? tipoDeFuente(comp) : 'linea';
      if (tipo === 'solar' || tipo === 'eolica' || tipo === 'diesel') { p.caja(F, [-1.9, 1.9], [-0.4, 0.15], [Math.min(zp, zp + s * 2.6), Math.max(zp, zp + s * 2.6)]).caja('EQ_LINEAS', [-1.7, 1.7], [0.15, 2.5], [Math.min(zp + s * 0.2, zp + s * 2.4), Math.max(zp + s * 0.2, zp + s * 2.4)]); p.pedestal(zt, f, base, h.largo - 0.05, r); break; }
      const alto = h.barra + 1; [-1, 1].forEach((q) => { const x = q * (f + 0.55); p.caja(F, [x - 0.5, x + 0.5], [-1.2, 0.15], [zp - 0.5, zp + 0.5]).caja(E, [x - 0.15, x + 0.15], [0.15, alto], [zp - 0.15, zp + 0.15]); }); p.caja(E, [-f - 0.7, f + 0.7], [alto - 0.35, alto], [zp - 0.15, zp + 0.15]);
      FASES.forEach((k) => p.aislador(k * f, zp + s * 0.12, r * 0.8, [alto - 0.35 - c.ais * 0.8, alto - 0.35])); p.pedestal(zr, f, base, h.largo - 0.05, r * 0.8); p.pedestal(zt, f, base, h.largo - 0.3, r); FASES.forEach((k) => p.caja('EQ_MEDIDA', [k * f - 0.2, k * f + 0.2], [h.largo - 0.3, h.largo + 0.1], [zt - 0.2, zt + 0.2]));
      FASES.forEach((k) => [[[k * f, alto - 0.35 - c.ais * 0.8, zp + s * 0.12], [k * f, h.largo, zr]], [[k * f, h.largo, zr], [k * f, h.largo, s * (e.d / 2)]]].forEach(([a, b]) => p.tubo(capaDe(e.kv), a, b, 0)));
    }
  }
  return p.l;
}

const ejes = { planta: [(p) => p[0], (p) => p[2]], corte: [(p) => p[2], (p) => -p[1]], frente: [(p) => p[0], (p) => -p[1]] };

/** Dibuja los cuerpos en una vista, con el lápiz de laminas.js en metros. Lo que se proyecta igual se dibuja una sola vez. */
export function proyectar(L, cuerpos, vista, capas = null) {
  const [u, v] = ejes[vista], hechos = new Set(), solo = (k, f) => { if (!hechos.has(k)) { hechos.add(k); f(); } }, n = (x) => x.toFixed(3), plano = vista === 'planta';
  const rect = (a, b, c, d) => solo(`r${L.capa}${[a, b, c, d].map(n)}`, () => L.caja((a + b) / 2, (c + d) / 2, Math.abs(b - a), Math.abs(d - c)));
  for (const q of cuerpos) {
    if (capas && !capas.includes(q.capa)) continue; if (plano && q.t === 'caja' && q.capa === F && !capas) { /* la fundación se ve en su propia lámina */ continue; } L.capa = q.capa;
    if (q.t === 'caja') { const a = [q.x[0], q.y[0], q.z[0]], b = [q.x[1], q.y[1], q.z[1]]; rect(u(a), u(b), v(a), v(b)); }
    else if (q.t === 'poste') { if (plano) solo(`p${n(q.x)}${n(q.z)}`, () => L.elipse(q.x, q.z, 2 * q.r, 2 * q.r)); else { const c = vista === 'corte' ? q.z : q.x; rect(c - q.r, c + q.r, -q.y[1], -q.y[0]); } }
    else if (q.t === 'aislador') { if (plano) solo(`a${n(q.x)}${n(q.z)}`, () => { L.elipse(q.x, q.z, 2 * q.r, 2 * q.r); L.elipse(q.x, q.z, q.r, q.r); }); else { const c = vista === 'corte' ? q.z : q.x, alto = q.y[1] - q.y[0], k = Math.max(3, Math.min(9, Math.round(alto / 0.22))); solo(`a${n(c)}${n(q.y[0])}`, () => { L.caja(c, -(q.y[0] + q.y[1]) / 2, q.r, alto); for (let i = 0; i < k; i++) { const y = -(q.y[0] + ((i + 0.5) * alto) / k); L.linea(c - q.r, y, c + q.r, y); } }); } }
    else if (q.t === 'camara') {
      const a = [u(q.p), v(q.p)], b = [u(q.q), v(q.q)], largo = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(4, Math.min(12, Math.round(largo / 0.22))), o = largo && [((b[1] - a[1]) / largo) * q.r, (-(b[0] - a[0]) / largo) * q.r];
      if (largo < 1e-6) solo(`c${a.map(n)}`, () => L.elipse(...a, 2 * q.r, 2 * q.r)); else solo(`c${a.map(n)}${b.map(n)}`, () => { L.contorno([[a[0] + o[0], a[1] + o[1]], [b[0] + o[0], b[1] + o[1]], [b[0] - o[0], b[1] - o[1]], [a[0] - o[0], a[1] - o[1]]]); for (let i = 1; i < k; i++) { const m = [a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k]; L.linea(m[0] + o[0], m[1] + o[1], m[0] - o[0], m[1] - o[1]); } });
    }
    else { const a = [u(q.p), v(q.p)], b = [u(q.q), v(q.q)], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 1e-6) { if (q.r) solo(`t${n(a[0])}${n(a[1])}`, () => L.elipse(a[0], a[1], 2 * q.r, 2 * q.r)); } else if (q.r < 0.03) solo(`l${a.map(n)}${b.map(n)}`, () => L.linea(...a, ...b)); else { const o = [((b[1] - a[1]) / d) * q.r, (-(b[0] - a[0]) / d) * q.r]; solo(`t${a.map(n)}${b.map(n)}`, () => L.contorno([[a[0] + o[0], a[1] + o[1]], [b[0] + o[0], b[1] + o[1]], [b[0] - o[0], b[1] - o[1]], [a[0] - o[0], a[1] - o[1]]])); } }
  }
}
