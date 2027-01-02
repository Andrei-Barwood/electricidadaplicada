/**
 * PatioReal - SubstationTopologySim
 * El patio con medidas de verdad, en metros: cuánto se separan las fases, a qué altura va cada nivel, cuánto ocupa cada equipo y dónde queda.
 * Conserva el orden del unifilar y lo compacta hasta donde las distancias lo permiten. Solo cálculo: lo dibuja proyecto-a1.js.
 * x es el ancho, z el fondo (la y del plano) e y la altura.
 */

import { ComponentType, isPassThrough } from './components.js';
import { orientar, separar } from './recorrido.js';
import { trazar } from './trazador.js';
import { FASES, conductores, tensionEn, tipoDeFuente } from '../vista3d/disposicion.js';

/**
 * Valores de diseño por clase de tensión. um: tensión máxima del equipo (kV); bil: nivel de aislación al impulso (kV cresta); n: distancia mínima
 * en aire fase a tierra y entre fases (m), IEC 61936-1; fase: separación adoptada entre ejes de fases (m); ais: largo del aislador soporte (m);
 * ka: capacidad de ruptura adoptada (kA); tubo: diámetro de la barra (mm).
 */
export const CLASES = Object.freeze([
  { hasta: 1, um: 1, bil: 8, n: 0.1, fase: 0.4, ais: 0.15, ka: 50, tubo: 40 },
  { hasta: 24, um: 24, bil: 125, n: 0.22, fase: 1, ais: 0.3, ka: 25, tubo: 50 },
  { hasta: 36, um: 36, bil: 170, n: 0.32, fase: 1.2, ais: 0.45, ka: 25, tubo: 63 },
  { hasta: 72.5, um: 72.5, bil: 325, n: 0.63, fase: 2, ais: 0.8, ka: 31.5, tubo: 80 },
  { hasta: 123, um: 123, bil: 550, n: 1.1, fase: 3, ais: 1.25, ka: 31.5, tubo: 100 },
  { hasta: 170, um: 170, bil: 750, n: 1.5, fase: 3.6, ais: 1.7, ka: 40, tubo: 100 },
  { hasta: 245, um: 245, bil: 1050, n: 2.1, fase: 4.5, ais: 2.3, ka: 40, tubo: 120 },
  { hasta: Infinity, um: 550, bil: 1550, n: 4.1, fase: 8, ais: 4, ka: 50, tubo: 200 }
]);
export const claseDe = (kv) => CLASES.find((c) => kv <= c.hasta);
export const capaDe = (kv) => `VOLT_${String(kv).replace('.', '_')}KV`;

const CERRADO = 0.9, r1 = (v) => Math.round(v * 10) / 10;
/** Alturas de cada nivel (m): equipos, conductores que cruzan a lo ancho y barras. Ninguna parte viva queda a menos de N + 2,25 m del suelo. */
export function alturasDe(kv) {
  const c = claseDe(kv), largo = r1(Math.max(2.5 + c.ais + 0.2, c.n + 2.25)), paso = Math.max(0.5, 1.3 * c.n);
  return { largo, ancho: r1(largo + paso), barra: r1(largo + 2 * paso), libre: Math.round((c.n + 2.25) * 100) / 100, cerco: Math.round((c.n + 1.5) * 100) / 100 };
}

/** Lo que ocupa un equipo en planta y la punta de cada fase en sus dos lados. Uno acostado ocupa lo mismo, con el ancho y el fondo cambiados. */
export function medidasDe(comp, eje = 'z') {
  const m = medidasEnZ(comp); return eje === 'z' ? m : { ...m, w: m.d, d: m.w };
}
function medidasEnZ(comp) {
  const kv = tensionEn(comp), c = claseDe(kv), h = alturasDe(kv), ancho = 2 * c.fase + Math.max(1, 0.5 * c.fase);
  switch (comp.type) {
    case ComponentType.CIRCUIT_BREAKER: { const camara = 1.3 * c.ais, z = camara / 2 + 0.45; return { w: ancho, d: 2 * z, camara, punta: () => ({ y: h.largo, z, ancho: c.fase }) }; }
    case ComponentType.DISCONNECTOR: { const columnas = Math.max(0.6, 1.15 * c.ais); return { w: ancho, d: columnas + 1.2, columnas, punta: () => ({ y: h.largo, z: columnas / 2 + 0.35, ancho: c.fase }) }; }
    case ComponentType.TRANSFORMER: {
      const kvs = comp.terminals.map((t) => tensionEn(comp, t.id)), s = Math.min(1.35, Math.max(0.45, Math.cbrt((comp.properties?.ratedPower || 60) / 60))), cs = kvs.map(claseDe), tanque = { w: 5.6 * s, d: 2.7 * s, y0: 0.6, y1: 0.6 + 3.3 * s }, bush = cs.map((q) => Math.min(q.fase * 0.75, tanque.w * 0.36)), d = tanque.d + 3 * s + 0.9 * (cs[0].ais + cs[1].ais) + 2;
      return { w: Math.max(9 * s, 2 * Math.max(cs[0].fase, cs[1].fase) + 1), d, s, tanque, bush, cs, punta: (i) => { return { y: tanque.y1 + cs[i].ais + 0.3, z: tanque.d * 0.32, ancho: bush[i], d }; } };
    }
    // Medida, pararrayos y cuchilla de tierra: un pedestal por fase, y el conductor pasa por encima
    case ComponentType.CURRENT_TRANSFORMER: case ComponentType.VOLTAGE_TRANSFORMER: case ComponentType.SURGE_ARRESTER: case ComponentType.EARTH_SWITCH: { const z = 0.45 + 0.12 * c.ais; return { w: ancho, d: 2 * z, punta: () => ({ y: h.largo, z, ancho: c.fase }) }; }
    case ComponentType.SOURCE: case ComponentType.FEEDER_LOAD: { const d = 2.2 + 0.6 * c.fase; return { w: ancho + 0.4, d, punta: () => ({ y: h.largo, z: d / 2 - 0.4, ancho: c.fase }) }; }
    default: return { w: 0, d: 2 * c.fase + 1.4 };
  }
}

/** Menor distancia entre dos segmentos en 3D. */
function entre([p, p2], [q, q2]) {
  const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], por = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], limita = (v) => Math.min(1, Math.max(0, v));
  const u = resta(p2, p), v = resta(q2, q), w = resta(p, q), a = por(u, u), e = por(v, v), f = por(v, w), c = por(u, w), b = por(u, v), d = a * e - b * b;
  let s = d > 1e-9 ? limita((b * f - c * e) / d) : 0, t = e > 1e-9 ? (b * s + f) / e : 0;
  if (t < 0) { t = 0; s = limita(-c / (a || 1)); } else if (t > 1) { t = 1; s = limita((b - c) / (a || 1)); }
  return Math.hypot(...p.map((x, i) => x + u[i] * s - q[i] - v[i] * t));
}
const segmentos = (l) => l.slice(1).map((q, i) => [l[i], q]);

/** Ramas que quedan más cerca de lo que permite la distancia en aire. Dos conductores de la misma fase y el mismo nodo se pueden tocar. */
export function acercamientos(patio) {
  const malos = [], padre = new Map(), raiz = (t) => { while (padre.has(t)) t = padre.get(t); return t; }, une = (a, b) => { const p = raiz(a), q = raiz(b); if (p !== q) padre.set(p, q); };
  patio.equipos.forEach((e) => { if (e.barra || isPassThrough(e.comp.type)) e.terminales.forEach((t) => une(t.id, e.terminales[0].id)); }); patio.ramas.forEach((r) => une(r.a.id, r.b.id));
  const caja = (f) => f.reduce((b, p) => [Math.min(b[0], p[0]), Math.max(b[1], p[0]), Math.min(b[2], p[2]), Math.max(b[3], p[2])], [Infinity, -Infinity, Infinity, -Infinity]), cajas = new Map(patio.ramas.map((r) => [r.id, caja(r.fases.flat())]));
  patio.ramas.forEach((r, i) => patio.ramas.slice(i + 1).forEach((q) => {
    if ([r.a.id, r.b.id].some((id) => id === q.a.id || id === q.b.id)) return;
    const n = Math.max(claseDe(r.kv).n, claseDe(q.kv).n), [a, b] = [cajas.get(r.id), cajas.get(q.id)]; if (a[0] > b[1] + n || b[0] > a[1] + n || a[2] > b[3] + n || b[2] > a[3] + n) return;
    const mismo = raiz(r.a.id) === raiz(q.a.id); let d = Infinity;
    r.fases.forEach((f, u) => q.fases.forEach((g, v) => { if (mismo && u === v) return; for (const x of segmentos(f)) for (const y of segmentos(g)) d = Math.min(d, entre(x, y)); })); if (d < n - 1e-6) malos.push([r, q, d, n]);
  }));
  return malos;
}

/** Dónde toca un conductor que llega a lo largo (o a lo ancho) al conductor de la misma fase de otra rama. */
function empalme(f, x, z, largo) {
  let mejor = null; segmentos(f).forEach(([p, q]) => { const [i, v] = largo ? [0, x] : [2, z], j = 2 - i, d = q[i] - p[i]; if (Math.abs(d) < 1e-6) return; const t = (v - p[i]) / d; if (t < -1e-6 || t > 1 + 1e-6) return; const y = p[1] + (q[1] - p[1]) * t, w = p[j] + (q[j] - p[j]) * t, lejos = Math.abs(w - (largo ? z : x)); if (!mejor || lejos < mejor[0]) mejor = [lejos, largo ? [x, y, w] : [w, y, z]]; }); return mejor && mejor[1];
}

/** Coloca el patio. col y fil dicen cuánto se abre cada columna y cada fila, en veces la separación de fases y la distancia en aire. */
export function colocar(original, col = [], fil = []) {
  const modelo = orientar(original), comps = modelo.getAllComponents(), enlaces = original.getAllConnections();
  const alturas = separar(comps), medio = (c) => [c.position.x + c.dimensions.width / 2, alturas.get(c.id) + c.dimensions.height / 2];
  // Hacia dónde mira cada equipo. Con un vecino a la izquierda y otro a la derecha va acostado; una llegada o una salida mira hacia lo que se conecta
  const pose = new Map(); comps.forEach((c) => {
    if (c.type === ComponentType.BUSBAR) return; const [x0, y0] = medio(c), base = c.terminals.map((t) => (t.relY === 0 ? -1 : 1));
    const hacia = c.terminals.map((t) => enlaces.flatMap((r) => (r.fromTerminalId === t.id ? [r.toComponentId] : r.toTerminalId === t.id ? [r.fromComponentId] : [])).map((id) => modelo.getComponent(id)).filter(Boolean).map((o) => { const [x, y] = medio(o); return { barra: o.type === ComponentType.BUSBAR, x: x - x0, y: y - y0 }; }));
    const costado = hacia.map((l) => l.find((v) => !v.barra && Math.abs(v.x) > 20 && Math.abs(v.x) >= Math.abs(v.y)));
    if (costado.length === 2 && costado[0] && costado[1] && Math.sign(costado[0].x) !== Math.sign(costado[1].x)) pose.set(c.id, { eje: 'x', lados: costado.map((v) => Math.sign(v.x)) });
    else if (c.terminals.length === 1 && hacia[0].length) { const v = hacia[0][0]; pose.set(c.id, costado[0] ? { eje: 'x', lados: [Math.sign(costado[0].x)] } : { eje: 'z', lados: [Math.sign(v.y) || base[0]] }); } else pose.set(c.id, { eje: 'z', lados: base });
  });
  const med = new Map(comps.map((c) => [c.id, medidasDe(c, pose.get(c.id)?.eje)]));
  const cx = (c) => c.position.x + c.dimensions.width / 2, cy = (c) => medio(c)[1], clase = (c) => claseDe(tensionEn(c)), equipos = comps.filter((c) => c.type !== ComponentType.BUSBAR);
  const agrupa = (l, v, tol) => [...l].sort((a, b) => v(a) - v(b)).reduce((g, c) => { const u = g[g.length - 1]; if (u && v(c) - v(u[0]) <= tol) u.push(c); else g.push([c]); return g; }, []);
  // Columnas: conservan el orden del plano y quedan separadas lo que pide su equipo más ancho
  const X = new Map(), hitos = [], columnas = new Map(), filas = new Map(); let previa = null;
  agrupa(equipos, cx, 14).forEach((g, i) => { const k = col[i] ?? CERRADO; g.forEach((c) => columnas.set(c.id, i)); const w = Math.max(...g.map((c) => med.get(c.id).w)), f = Math.max(...g.map((c) => clase(c).fase)), x = previa ? previa.x + (previa.w + w) / 2 + k * Math.max(previa.f, f) : w / 2; g.forEach((c) => X.set(c.id, x)); hitos.push([cx(g[0]), x, w]); previa = { x, w, f }; });
  const enX = (v) => { if (!hitos.length) return v / 20; const i = hitos.findIndex(([p]) => p >= v), [a, b] = [hitos[i - 1], hitos[i]]; if (i < 0) { const u = hitos[hitos.length - 1]; return u[1] + Math.min(u[2] * 0.7, (v - u[0]) * 0.1); } if (!a) return b[1] - Math.min(b[2] * 0.7, (b[0] - v) * 0.1); return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0] || 1); };
  const caja = (c) => { if (c.type === ComponentType.BUSBAR) return [enX(c.position.x), enX(c.position.x + c.dimensions.width)]; const x = X.get(c.id), w = med.get(c.id).w; return [x - w / 2, x + w / 2]; };
  // Cuánto se deja libre a cada lado de un equipo: poco si la rama sigue derecho al siguiente, y un haz completo si tiene que salir de lado
  const vecinos = new Map(comps.flatMap((c) => c.terminals.map((t) => [t.id, []]))); original.getAllConnections().forEach((r) => { vecinos.get(r.fromTerminalId)?.push(r.toComponentId); vecinos.get(r.toTerminalId)?.push(r.fromComponentId); });
  const lateral = (c, lado) => { const q = pose.get(c.id); if (!q || q.eje === 'x') return 0; const t = c.terminals[q.lados.indexOf(lado)]; return t ? vecinos.get(t.id).filter((id) => { const o = modelo.getComponent(id); return o.type === ComponentType.BUSBAR ? (cy(o) - cy(c)) * lado < 0 : Math.abs(cx(o) - cx(c)) > 14 || (cy(o) - cy(c)) * lado < 0; }).length : 0; };
  const haz = (c) => clase(c).fase + clase(c).n + 0.1, unidos = (a, b) => a.terminals.some((t) => vecinos.get(t.id).includes(b.id));
  const hueco = (a, b) => { const p = lateral(a, 1), q = lateral(b, -1), barra = [a, b].some((c) => c.type === ComponentType.BUSBAR), pide = p + q ? haz(a) + haz(b) : barra ? 1.6 : 1.2; return pide + (p && q && !unidos(a, b) ? 2 * clase(a).fase + clase(a).n : 0); };
  // Filas: cada grupo baja lo justo para respetar a los que tiene encima
  const Z = new Map(), puestos = [];
  agrupa(comps, cy, 6).forEach((g, i) => {
    let z = 0; const k = fil[i] ?? CERRADO; g.forEach((c) => filas.set(c.id, i)); g.forEach((c) => { const [a, b] = caja(c), d = med.get(c.id).d; puestos.forEach((p) => {
      const pila = (p.d + d) / 2; if (a < p.b && b > p.a) z = Math.max(z, p.z + pila + hueco(p.c, c) * (k / CERRADO));
      else z = Math.max(z, p.z + Math.min(pila + 0.5, (cy(c) - p.cy) * 0.1)); // en otra columna, el que estaba más abajo sigue más abajo
    }); });
    g.forEach((c) => { Z.set(c.id, z); const [a, b] = caja(c); puestos.push({ a, b, z, d: med.get(c.id).d, c, cy: cy(c) }); });
  });
  const lugar = new Map(comps.map((c) => {
    const barra = c.type === ComponentType.BUSBAR, [a, b] = caja(c), w = Math.max(b - a, 3), m = med.get(c.id), x = (a + b) / 2, z = Z.get(c.id), kv = tensionEn(c);
    const terminales = c.terminals.map((t) => { const i = c.terminals.indexOf(t), q = pose.get(c.id), lado = q ? q.lados[i] : 0, x0 = q && q.eje === 'x', u = barra ? { y: alturasDe(kv).barra, z: 0, ancho: 0 } : m.punta(i); return { id: t.id, comp: c.id, kv: tensionEn(c, t.id), lado, barra, fase: clase(c).fase, eje: x0 ? 'x' : 'z', x: barra ? x - w / 2 + w * t.relX : x, z, punta: { y: u.y, z: x0 ? 0 : lado * u.z, x: x0 ? lado * u.z : 0, ancho: u.ancho } }; });
    return [c.id, { id: c.id, comp: original.getComponent(c.id), kv, barra, x, z, w, d: m.d, med: m, eje: pose.get(c.id)?.eje || 'z', giro: terminales[0]?.lado === 1, terminales }];
  }));
  const termino = (id, t) => lugar.get(id).terminales.find((q) => q.id === t), punto = (t) => { const e = lugar.get(t.comp); return t.barra ? { id: t.id, comp: t.comp, barra: true, x0: e.x - e.w / 2 + t.fase + 0.4, x1: e.x + e.w / 2 - t.fase - 0.4, z: e.z } : t.eje === 'x' ? { id: t.id, comp: t.comp, x: e.x + (t.lado * e.w) / 2, z: e.z, lado: t.lado, eje: 'x' } : { id: t.id, comp: t.comp, x: t.x, z: e.z + (t.lado * e.d) / 2, lado: t.lado, eje: 'z' }; };
  const pedidas = original.getAllConnections().map((conn) => { const a = termino(conn.fromComponentId, conn.fromTerminalId), b = termino(conn.toComponentId, conn.toTerminalId), kv = tensionEn(original.getComponent(conn.fromComponentId), conn.fromTerminalId), q = claseDe(kv); return { id: conn.id, conn, kv, ta: a, tb: b, a: punto(a), b: punto(b), f: q.fase, n: q.n, alto: alturasDe(kv) }; });
  // Dos equipos acostados, uno frente al otro, se unen derecho y sin subir de nivel
  pedidas.forEach((r) => { if (r.a.eje === 'x' && r.b.eje === 'x' && Math.abs(r.a.z - r.b.z) < 0.01 && r.a.lado !== r.b.lado && (r.b.x - r.a.x) * r.a.lado > 0) r.alto = { ...r.alto, ancho: r.alto.largo }; });
  const todos = [...lugar.values()], { caminos, faltan } = trazar(pedidas, todos.filter((e) => !e.barra), todos.filter((e) => e.barra).map((e) => ({ x0: e.x - e.w / 2, x1: e.x + e.w / 2, z: e.z, d: e.d })), { paso: Math.max(0.5, Math.max(...pedidas.map((r) => r.f), 1) / 2.5) });
  // En el orden en que se trazaron: una rama que se une en T necesita los conductores de la otra
  const de = new Map(pedidas.map((r) => [r.id, r])), hechas = new Map(); caminos.forEach(({ l, te }, id) => {
    const r = de.get(id), a = { ...r.ta }, b = { ...r.tb }; if (te) { const fs = hechas.get(te.id).fases, f = r.f; (te.en === 'a' ? a : b).te = (fase, [x, z], largo) => empalme(fs[fase + 1], x, z, largo) || [x, r.alto.largo, z]; void f; }
    hechas.set(id, { id, conn: r.conn, a: r.ta, b: r.tb, kv: r.kv, te, puntos: l, fases: conductores(l, a, b, r.f, r.alto) });
  });
  const ramas = pedidas.filter((r) => hechas.has(r.id)).map((r) => hechas.get(r.id));
  return { equipos: lugar, ramas, faltan, columnas, filas, nc: hitos.length, nf: Math.max(-1, ...filas.values()) + 1 };
}

/** Marcos que sostienen una barra, corridos lo necesario para no quedar bajo un conductor. */
function marcos(e, ramas) {
  const c = claseDe(e.kv), vano = Math.max(3, Math.min(12, 2.6 * c.fase)), x0 = e.x - e.w / 2 + 0.6, x1 = e.x + e.w / 2 - 0.6, n = Math.max(2, Math.ceil((x1 - x0) / vano) + 1), radio = c.n + 0.15, l = [];
  const cerca = ramas.flatMap((r) => r.fases.flatMap(segmentos)).filter(([p, q]) => Math.max(p[2], q[2]) > e.z - e.d / 2 - 0.3 && Math.min(p[2], q[2]) < e.z + e.d / 2 + 0.3).map(([p, q]) => [Math.min(p[0], q[0]), Math.max(p[0], q[0])]);
  for (let i = 0; i < n; i++) { const x = x0 + ((x1 - x0) * i) / (n - 1), lugar = Array.from({ length: 121 }, (_, j) => x + (j % 2 ? -1 : 1) * Math.ceil(j / 2) * 0.1).find((v) => v >= x0 - 0.3 && v <= x1 + 0.3 && cerca.every(([a, b]) => v < a - radio || v > b + radio) && l.every((u) => Math.abs(u - v) > vano * 0.35)); if (lugar !== undefined) l.push(lugar); }
  return l.length > 1 ? l : [x0, x1];
}

/**
 * El patio completo: equipos, conductores, cerco y malla de tierra.
 * @param {import('./network-model.js').NetworkModel} networkModel
 */
export function patioReal(networkModel) {
  // Parte lo más compacto posible y se abre solo alrededor de lo que no pasa o queda cerca
  const col = [], fil = [], nota = (p) => 100 * p.faltan.length + acercamientos(p).length; let mejor = null, malos = Infinity;
  for (let i = 0; i < 12; i++) {
    const p = colocar(networkModel, col, fil), n = nota(p); if (n < malos) { mejor = Object.assign(p, { col: [...col], fil: [...fil] }); malos = n; } if (!n) break;
    const ids = [...p.faltan.flatMap((r) => [r.a.comp, r.b.comp]), ...acercamientos(p).flatMap(([r, q]) => [r.a.comp, r.b.comp, q.a.comp, q.b.comp])];
    new Set(ids).forEach((id) => { const u = p.columnas.get(id), v = p.filas.get(id); if (u !== undefined) [u, u + 1].forEach((k) => { if (k > 0 && k < p.nc) col[k] = Math.min(7, (col[k] ?? CERRADO) + 0.8); }); if (i % 2) [v, v + 1].forEach((k) => { if (k > 0 && k < p.nf) fil[k] = Math.min(4, (fil[k] ?? CERRADO) + 0.4); }); });
  }
  // Y se vuelve a cerrar lo que no hacía falta abrir
  if (!malos) ['col', 'fil'].forEach((eje) => mejor[eje].forEach((v, i) => { for (const parte of [0, 0.35, 0.7]) { const q = { col: [...mejor.col], fil: [...mejor.fil] }; q[eje][i] = CERRADO + (v - CERRADO) * parte; const p = colocar(networkModel, q.col, q.fil); if (!nota(p)) { mejor = Object.assign(p, q); break; } } }));
  const l = [...mejor.equipos.values()]; l.filter((e) => e.barra).forEach((e) => { e.marcos = marcos(e, mejor.ramas); });
  const puntos = [...l.flatMap((e) => [[e.x - e.w / 2, e.z - e.d / 2], [e.x + e.w / 2, e.z + e.d / 2]]), ...mejor.ramas.flatMap((r) => r.fases.flatMap((f) => f.map((p) => [p[0], p[2]])))], mayor = Math.max(...l.map((e) => e.kv)), libre = alturasDe(mayor).cerco;
  const equipos = { x0: Math.min(...puntos.map((p) => p[0])), x1: Math.max(...puntos.map((p) => p[0])), z0: Math.min(...puntos.map((p) => p[1])), z1: Math.max(...puntos.map((p) => p[1])) }, orilla = Math.ceil(libre + 1), camino = 5;
  const cerco = { x0: Math.floor(equipos.x0 - orilla - 4), x1: Math.ceil(equipos.x1 + orilla + 4), z0: Math.floor(equipos.z0 - orilla), z1: Math.ceil(equipos.z1 + orilla + camino + 7) };
  const sala = { x0: cerco.x0 + 3, x1: cerco.x0 + 12, z0: cerco.z1 - 7.5, z1: cerco.z1 - 2.5 }, via = { x0: cerco.x0 + 14, x1: cerco.x1 - 2, z0: cerco.z1 - 7.5, z1: cerco.z1 - 2.5 };
  return { ...mejor, acercamientos: malos, mayor, limites: equipos, cerco, sala, via, porton: { x: via.x0 + 6, w: 6 }, malla: mallaDe(cerco, l) };
}

/** Malla de tierra: retícula bajo todo el recinto, 1 m afuera del cerco, con barras en el perímetro. Resistencia por Sverak (IEEE Std 80). */
export function mallaDe(cerco, equipos, { rho = 100, h = 0.6, paso = 6, tiempo = 0.5, grava = 3000, espesor = 0.1 } = {}) {
  const x0 = cerco.x0 - 1, x1 = cerco.x1 + 1, z0 = cerco.z0 - 1, z1 = cerco.z1 + 1, reparte = (a, b) => { const n = Math.max(2, Math.round((b - a) / paso)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); }, xs = reparte(x0, x1), zs = reparte(z0, z1);
  const barras = []; xs.forEach((x, i) => { if (i % 3 === 0 || i === xs.length - 1) barras.push([x, z0], [x, z1]); }); zs.forEach((z, i) => { if (i && i < zs.length - 1 && i % 3 === 0) barras.push([x0, z], [x1, z]); });
  equipos.filter((e) => e.comp.type === ComponentType.TRANSFORMER).forEach((e) => barras.push([xs.reduce((a, b) => (Math.abs(b - e.x) < Math.abs(a - e.x) ? b : a)), zs.reduce((a, b) => (Math.abs(b - e.z) < Math.abs(a - e.z) ? b : a))]));
  const A = (x1 - x0) * (z1 - z0), largo = xs.length * (z1 - z0) + zs.length * (x1 - x0) + barras.length * 3, R = rho * (1 / largo + (1 / Math.sqrt(20 * A)) * (1 + 1 / (1 + h * Math.sqrt(20 / A))));
  const Cs = 1 - (0.09 * (1 - rho / grava)) / (2 * espesor + 0.09), k = 0.116 / Math.sqrt(tiempo);
  return { x0, x1, z0, z1, xs, zs, barras, A, largo, R, rho, h, grava, espesor, tiempo, Cs, paso: (1000 + 6 * Cs * grava) * k, contacto: (1000 + 1.5 * Cs * grava) * k };
}
export { FASES, tensionEn, tipoDeFuente };
