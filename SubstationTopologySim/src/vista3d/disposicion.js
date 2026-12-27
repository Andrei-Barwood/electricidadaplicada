/**
 * Disposicion - SubstationTopologySim
 * Convierte el unifilar en un patio: dónde se para cada equipo, a qué altura están sus terminales y por dónde van los tres conductores de cada
 * rama. Solo cálculo, sin THREE ni página. 1 unidad = 10 px del plano; x es el ancho, z el fondo (la y del plano) e y la altura.
 */

import { ComponentType, OperationalState } from '../model/components.js';
import { orientar, separar, trazarRamas } from '../model/recorrido.js';

export const PX = 10;
/** Distancia entre fases. */
export const FASE = 1.2;
export const FASES = [-1, 0, 1];
/** Los conductores a lo largo del patio van a la altura de los equipos; los que cruzan a lo ancho, sobre ellos; las barras, más arriba. */
export const ALTURA = Object.freeze({ largo: 3.4, ancho: 4.35, barra: 6.4 });

const FONDO_BARRA = 44; // en el plano una barra es una línea; en el patio ocupa sus tres fases
const MEDIDAS = Object.freeze({ sale: 26, paso: 30, holgura: 27, borde: 16, bajada: 12 });

/** Un equipo de menor tensión es más chico. */
export const escalaDe = (kv) => (kv >= 500 ? 1.14 : kv >= 220 ? 1 : kv >= 110 ? 0.92 : kv >= 60 ? 0.86 : 0.78);
export const potenciaDe = (mva) => Math.min(1.12, Math.max(0.74, Math.cbrt((mva || 50) / 60)));

/** Tensión en un terminal: el secundario de un transformador tiene la suya. */
export function tensionEn(comp, terminalId) {
  const p = comp.properties || {}, secundario = comp.type === ComponentType.TRANSFORMER && terminalId === comp.terminals[1]?.id;
  return (secundario ? p.secondaryVoltage || 66 : p.voltageLevel) || 220;
}

/** Punta de cada fase en un terminal, medida desde el centro del equipo: de ahí sale el conductor. lado: -1 hacia el fondo, 1 hacia el frente. */
export function punta(comp, lado) {
  const k = escalaDe(comp.properties?.voltageLevel || 220);
  switch (comp.type) {
    case ComponentType.TRANSFORMER: {
      const s = potenciaDe(comp.properties?.ratedPower), propia = tensionEn(comp, comp.terminals[lado < 0 ? 0 : 1]?.id), otra = tensionEn(comp, comp.terminals[lado < 0 ? 1 : 0]?.id);
      return { y: (propia >= otra ? 5.7 : 4.7) * s, z: lado * 1.05 * s, ancho: (propia >= otra ? 1.2 : 0.95) * s };
    }
    case ComponentType.SOURCE: return { y: tipoDeFuente(comp) === 'torre' ? 5.6 : 2.5, z: tipoDeFuente(comp) === 'torre' ? -0.7 : 1.9, ancho: tipoDeFuente(comp) === 'torre' ? 1.7 : 0.6 };
    case ComponentType.FEEDER_LOAD: return { y: 3.3 * k, z: -1.7, ancho: FASE };
    default: return { y: ALTURA.largo * k, z: lado * 2.1, ancho: FASE };
  }
}

/** Qué clase de fuente es, según su nombre. */
export function tipoDeFuente(comp) {
  const n = (comp.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/solar|fotovolt|paneles/.test(n)) return 'solar';
  if (/eolic|aerogen|viento|turbina/.test(n)) return 'eolica';
  if (/diesel|electrogeno|respaldo/.test(n)) return 'diesel';
  return 'torre';
}

/** El mismo modelo, con las barras del ancho que ocupan en el patio y los equipos girados hacia sus vecinos. */
function ensanchar(original) {
  const networkModel = orientar(original);
  const mapa = new Map(networkModel.getAllComponents().map((c) => [c.id, c.type !== ComponentType.BUSBAR ? c
    : { ...c, position: { x: c.position.x, y: c.position.y + c.dimensions.height / 2 - FONDO_BARRA / 2 }, dimensions: { width: c.dimensions.width, height: FONDO_BARRA } }]));
  return { getAllComponents: () => [...mapa.values()], getComponent: (id) => mapa.get(id), getAllConnections: () => networkModel.getAllConnections() };
}

/** Recorrido desplazado hacia un lado, con las esquinas en inglete. Así los tres conductores doblan sin cruzarse. */
function paralela(puntos, d) {
  const l = puntos.filter((p, i) => !i || Math.hypot(p[0] - puntos[i - 1][0], p[1] - puntos[i - 1][1]) > 1e-3);
  const normal = (i) => { const [a, b] = [l[i], l[i + 1]], largo = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / largo, (b[0] - a[0]) / largo]; };
  return l.map((p, i) => {
    const n = i < l.length - 1 ? normal(i) : normal(i - 1), m = i > 0 ? normal(i - 1) : n, derecho = Math.abs(n[0] - m[0]) + Math.abs(n[1] - m[1]) < 1e-6;
    return derecho ? [p[0] + n[0] * d, p[1] + n[1] * d] : [p[0] + (n[0] + m[0]) * d, p[1] + (n[1] + m[1]) * d];
  });
}

/** Los tres conductores de una rama, en 3D. */
function conductores(puntos, desde, hasta) {
  let l = puntos.map(([x, y]) => [x / PX, y / PX]);
  if (l.length === 4 && Math.abs(l[0][0] - l[3][0]) < 1.2 && Math.abs(l[1][0] - l[0][0]) < 0.01) l = [l[0], l[3]]; // casi enfrentados: van derecho
  return FASES.map((fase) => {
    const p = paralela(l, fase * FASE), alto = (i) => (Math.abs(p[i + 1][0] - p[i][0]) < 3 ? ALTURA.largo : ALTURA.ancho), s = []; // un desvío corto no necesita subir
    const pon = (x, y, z) => { const u = s[s.length - 1]; if (!u || Math.hypot(u[0] - x, u[1] - y, u[2] - z) > 0.02) s.push([x, y, z]); };
    // En una punta: sale del equipo, o baja del tubo de su fase. El lado de la fase sale del desplazamiento que tocó ahí
    const extremo = (t, q, alFinal) => {
      const lado = Math.round((q[0] - (alFinal ? l[l.length - 1] : l[0])[0]) / FASE);
      if (t.barra) return [[q[0], ALTURA.barra, t.z + fase * FASE], [q[0], alto(alFinal ? p.length - 2 : 0), t.z + fase * FASE]];
      return [[t.x + lado * t.punta.ancho, t.punta.y, t.z + t.punta.z], [q[0], ALTURA.largo, q[1]]];
    };
    extremo(desde, p[0], false).forEach((q) => pon(...q));
    for (let i = 1; i < p.length - 1; i++) { const [x, z] = p[i]; pon(x, alto(i - 1), z); pon(x, alto(i), z); }
    extremo(hasta, p[p.length - 1], true).reverse().forEach((q) => pon(...q));
    return s;
  });
}

/**
 * Ramas por las que pasa corriente: las que están en un camino entre una fuente y una carga. Una rama con tensión que termina en un equipo
 * abierto no lleva corriente. No es un flujo de potencia: solo quita las puntas muertas.
 * @returns {Set<string>}
 */
export function conCorriente(networkModel, analisis) {
  const conduce = (c) => c && c.operationalState === OperationalState.CLOSED, extremo = (c) => [ComponentType.SOURCE, ComponentType.FEEDER_LOAD].includes(c.type);
  let ramas = networkModel.getAllConnections().filter((r) => analisis.energizedConnectionIds.has(r.id) && conduce(networkModel.getComponent(r.fromComponentId)) && conduce(networkModel.getComponent(r.toComponentId)));
  for (let antes = -1; antes !== ramas.length;) {
    antes = ramas.length;
    const grado = new Map(); ramas.forEach((r) => [r.fromComponentId, r.toComponentId].forEach((id) => grado.set(id, (grado.get(id) || 0) + 1)));
    ramas = ramas.filter((r) => [r.fromComponentId, r.toComponentId].every((id) => grado.get(id) > 1 || extremo(networkModel.getComponent(id))));
  }
  // Si no quedó ninguna carga unida a ellas, tampoco hay a quién alimentar
  return new Set(ramas.some((r) => [r.fromComponentId, r.toComponentId].some((id) => networkModel.getComponent(id).type === ComponentType.FEEDER_LOAD)) ? ramas.map((r) => r.id) : []);
}

const AIRE = 26;
/** Lugar libre más cercano a (x, y) para un equipo, en coordenadas del plano. Así ninguno queda montado en otro ni empuja a los demás. */
export function lugarLibre(networkModel, comp, x, y, paso = 20) {
  const caja = (c, px, py) => { const h = c.type === ComponentType.BUSBAR ? FONDO_BARRA : c.dimensions.height, y0 = py + (c.dimensions.height - h) / 2; return { x0: px, x1: px + c.dimensions.width, y0, y1: y0 + h }; };
  const otras = networkModel.getAllComponents().filter((c) => c.id !== comp.id).map((c) => caja(c, c.position.x, c.position.y));
  const libre = ([dx, dy]) => { const a = caja(comp, x + dx, y + dy); return otras.every((b) => a.x0 >= b.x1 || a.x1 <= b.x0 || a.y0 >= b.y1 + AIRE || a.y1 + AIRE <= b.y0); };
  for (let r = 0; r <= 60; r++) {
    const anillo = []; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) anillo.push([i * paso, j * paso]);
    const d = anillo.sort((p, q) => Math.hypot(...p) - Math.hypot(...q)).find(libre); if (d) return { x: x + d[0], y: y + d[1] };
  }
  return { x, y };
}

/** Marcos que sostienen una barra: uno cada 11 unidades o menos, corridos lo necesario para que ninguna rama pase por dentro. */
export function soportes(barra, ocupadas) {
  const x0 = barra.x - barra.w / 2 + 1, x1 = barra.x + barra.w / 2 - 1, n = Math.max(2, Math.ceil((x1 - x0) / 11) + 1), puestos = [];
  // Lo mejor es quedar fuera de las tres fases; en una barra corta y llena, basta con caber entre dos conductores
  const cabe = (x, aire) => x >= x0 - 0.6 && x <= x1 + 0.6 && puestos.every((p) => Math.abs(p - x) > 2.4) && ocupadas.every((o) => (aire ? Math.abs(o - x) > FASE + 0.45 : FASES.every((f) => Math.abs(o + f * FASE - x) > 0.42)));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1), lugares = Array.from({ length: 121 }, (_, k) => x + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.15);
    const lugar = lugares.find((q) => cabe(q, true)) ?? lugares.find((q) => cabe(q, false));
    if (lugar !== undefined) puestos.push(lugar);
  }
  return puestos.length ? puestos : [x0, x1];
}

/**
 * @param {import('../model/network-model.js').NetworkModel} networkModel
 * @returns {{ equipos: Map<string, Object>, ramas: Array<Object>, limites: {x0: number, x1: number, z0: number, z1: number} }}
 */
export function disponer(networkModel) {
  const modelo = ensanchar(networkModel), alturas = separar(modelo.getAllComponents(), AIRE), equipos = new Map();
  for (const c of modelo.getAllComponents()) {
    const w = c.dimensions.width / PX, d = c.dimensions.height / PX, x = (c.position.x + c.dimensions.width / 2) / PX, z = (alturas.get(c.id) + c.dimensions.height / 2) / PX, barra = c.type === ComponentType.BUSBAR;
    const terminales = c.terminals.map((t) => {
      const lado = t.relY === 0 ? -1 : t.relY === 1 ? 1 : 0, u = barra ? { y: ALTURA.barra, z: 0, ancho: 0 } : punta(c, lado);
      return { id: t.id, nombre: t.name, lado, barra, x: barra ? x - w / 2 + w * t.relX : x, z, punta: u, mundo: [barra ? x - w / 2 + w * t.relX : x, u.y, z + u.z] };
    });
    equipos.set(c.id, { id: c.id, x, z, w, d, barra, terminales, baja: alturas.get(c.id) - c.position.y, y: alturas.get(c.id) });
  }
  const terminal = (t) => equipos.get(t.comp).terminales.find((q) => q.id === t.id);
  const ramas = trazarRamas(modelo, alturas, MEDIDAS).map((r) => ({ id: r.conn.id, a: r.a, b: r.b, puntos: r.puntos, kv: tensionEn(networkModel.getComponent(r.a.comp), r.a.id), fases: conductores(r.puntos, terminal(r.a), terminal(r.b)) }));
  // Por dónde cruza bajo cada barra lo que va a lo largo del patio
  for (const e of equipos.values()) if (e.barra) e.soportes = soportes(e, ramas.flatMap((r) => r.puntos.slice(1).flatMap(([x, y], i) => {
    const [p, q] = r.puntos[i], z0 = Math.min(y, q) / PX, z1 = Math.max(y, q) / PX; return Math.abs(x - p) < 1 && z0 < e.z + 3.4 && z1 > e.z - 3.4 ? [x / PX] : [];
  })));
  const cajas = [...equipos.values()], limites = cajas.length ? {
    x0: Math.min(...cajas.map((e) => e.x - e.w / 2)), x1: Math.max(...cajas.map((e) => e.x + e.w / 2)), z0: Math.min(...cajas.map((e) => e.z - e.d / 2)), z1: Math.max(...cajas.map((e) => e.z + e.d / 2))
  } : { x0: 0, x1: 60, z0: 0, z1: 40 };
  // De un punto del patio al plano: se descuenta lo que bajó el equipo que está más cerca hacia arriba
  const enPlano = (x, z) => { const previo = cajas.filter((e) => e.y <= z * PX).sort((p, q) => q.y - p.y)[0]; return { x: x * PX, y: z * PX - (previo ? previo.baja : 0) }; };
  return { equipos, ramas, limites, enPlano };
}
