/**
 * Recorrido - SubstationTopologySim
 * Dónde va cada equipo y por dónde pasa cada rama, sin tocar el modelo. Lo usan la lámina A1 y el patio 3D.
 * Todo está en las coordenadas del editor. Un lado es -1 si el terminal mira hacia arriba del plano, 1 si mira hacia abajo y 0 en una barra.
 */

import { ComponentType } from './components.js';

const CARRILES = [0, 1, -1, 2, -2, 3, -3, 4, -4];
/** Lo que sale la rama antes de doblar, la distancia entre carriles, lo que cuenta como «encima», lo que se deja libre en la punta de
    una barra y lo que ocupa la bajada desde ella (en el plano, nada; en el patio, las tres fases). */
export const MEDIDAS = Object.freeze({ sale: 14, paso: 12, holgura: 6, borde: 8, bajada: 0 });

/**
 * Algunas topologías traen equipos encimados. Aquí se baja lo que haga falta para que no se toquen, sin cambiar el orden ni el modelo.
 * @returns {Map<string, number>} Altura de cada equipo
 */
export function separar(componentes, aire = 16) {
  const alturas = new Map(), puestos = [];
  let baja = 0;
  for (const c of [...componentes].sort((p, q) => p.position.y - q.position.y || p.position.x - q.position.x)) {
    const x0 = c.position.x, x1 = x0 + c.dimensions.width;
    for (const p of puestos) if (p.x0 < x1 && x0 < p.x1) baja = Math.max(baja, p.fin + aire - c.position.y);
    const y = c.position.y + baja;
    alturas.set(c.id, y);
    puestos.push({ x0, x1, fin: y + c.dimensions.height });
  }
  return alturas;
}

/**
 * Un interruptor o un seccionador conduce igual en los dos sentidos. Si sus vecinos quedan al otro lado, se dibuja girado: la rama llega derecho
 * en vez de rodearlo. Devuelve un modelo de solo lectura; el original no cambia.
 */
export function orientar(networkModel) {
  const centro = (c) => c.position.y + c.dimensions.height / 2, giran = [ComponentType.CIRCUIT_BREAKER, ComponentType.DISCONNECTOR], conexiones = networkModel.getAllConnections();
  const mapa = new Map(networkModel.getAllComponents().map((c) => {
    if (!giran.includes(c.type) || c.terminals.length !== 2) return [c.id, c];
    let alReves = 0;
    for (const n of conexiones) for (const [de, t, a] of [[n.fromComponentId, n.fromTerminalId, n.toComponentId], [n.toComponentId, n.toTerminalId, n.fromComponentId]]) {
      const vecino = de === c.id && networkModel.getComponent(a), dy = vecino ? centro(vecino) - centro(c) : 0; if (Math.abs(dy) < 20) continue;
      alReves += Math.sign(dy) === ((c.terminals.find((q) => q.id === t) || {}).relY === 0 ? -1 : 1) ? -1 : 1;
    }
    return [c.id, alReves > 0 ? { ...c, terminals: c.terminals.map((t) => ({ ...t, relY: 1 - t.relY })) } : c];
  }));
  return { getAllComponents: () => [...mapa.values()], getComponent: (id) => mapa.get(id), getAllConnections: () => conexiones };
}

/**
 * Rama ortogonal que sale del terminal hacia afuera del equipo, para no cruzarlo. libre(puntos) dice si el recorrido sirve: si no, se prueba
 * el carril de al lado.
 */
export function rama(a, b, libre = () => true, { sale, paso } = MEDIDAS) {
  if (!a.lado && b.lado) return rama(b, a, libre, { sale, paso }).reverse();
  const carriles = CARRILES.map((c) => c * paso);
  if (a.lado && !b.lado) return aBarra(a, b, libre, sale, carriles);
  const sa = a.lado || Math.sign(b.y - a.y) || 1, sb = b.lado || Math.sign(a.y - b.y) || 1, ya = a.y + sa * sale, yb = b.y + sb * sale, lejos = Math.abs(a.x - b.x);
  const completa = (medio) => [[a.x, a.y], ...medio, [b.x, b.y]], izq = Math.min(a.x, b.x), der = Math.max(a.x, b.x);
  const porFuera = (x) => carriles.map((d) => completa([[a.x, ya], [x + d, ya], [x + d, yb], [b.x, yb]]));
  let l;
  if (sa !== sb && sa * (b.y - a.y) > 0) { // uno frente al otro
    const y = (a.y + b.y) / 2, cabe = Math.abs(b.y - a.y) / 2 - 3;
    l = lejos < 2 ? [completa([])] : carriles.filter((d) => !d || Math.abs(d) < cabe).map((d) => completa([[a.x, y + d], [b.x, y + d]]));
  } else if (lejos <= 80) l = porFuera(der + 60);
  else if (sa === sb) { const y = sa > 0 ? Math.max(ya, yb) : Math.min(ya, yb); l = carriles.filter((d) => d >= 0).map((d) => completa([[a.x, y + sa * d], [b.x, y + sa * d]])); }
  else l = porFuera(der - 44); // los nombres van a la derecha de cada equipo: a su izquierda hay lugar
  return l.find(libre) || [der - 44, izq - 44, der + 60, (izq + der) / 2].flatMap(porFuera).find(libre) || l[0];
}

/** La barra es un solo nodo: la rama llega derecho a cualquier punto de ella. Si el terminal mira al otro lado, rodea el equipo. */
function aBarra(a, barra, libre, sale, carriles) {
  const { desde = barra.x, hasta = barra.x } = barra, dentro = (x) => Math.min(Math.max(x, desde), hasta), y0 = a.y + a.lado * sale;
  const por = (x) => { const v = dentro(x); return Math.abs(v - a.x) < 1 && a.lado * (barra.y - a.y) > 0 ? [[a.x, a.y], [a.x, barra.y]] : [[a.x, a.y], [a.x, y0], [v, y0], [v, barra.y]]; };
  const bases = a.lado * (barra.y - a.y) > 0 ? [a.x, barra.x] : [a.x - 44, a.x + 60, barra.x], l = bases.flatMap((x) => carriles.map((d) => por(x + d)));
  return l.find(libre) || l[0];
}

export const tramos = (l) => l.slice(1).map(([x, y], i) => { const [p, q] = l[i], v = Math.abs(x - p) < 1; return { v, en: v ? x : y, de: v ? Math.min(y, q) : Math.min(x, p), a: v ? Math.max(y, q) : Math.max(x, p) }; });
/** Dos ramas que comparten un tramo parecen unidas. Solo pueden hacerlo si salen del mismo terminal. */
export const seMontan = (l, m, holgura = MEDIDAS.holgura) => tramos(l).some((p) => tramos(m).some((q) => p.v === q.v && Math.abs(p.en - q.en) < holgura && Math.min(p.a, q.a) - Math.max(p.de, q.de) > 1));
/** ¿La rama pasa por encima de esta caja? */
const pisa = (l, { x0, x1, y0, y1 }) => tramos(l).some((t) => (t.v ? t.en > x0 && t.en < x1 && t.de < y1 && t.a > y0 : t.en > y0 && t.en < y1 && t.de < x1 && t.a > x0));

/** Un tramo a lo ancho que pasa justo por donde otra rama baja de su barra. */
const tocaBajada = (l, puntas, m) => m && puntas.some(([x, y]) => tramos(l).some((t) => !t.v && Math.abs(t.en - y) < m + 14 && t.de < x + m + 14 && t.a > x - m - 14));

/** Recorrido de todas las ramas. Primero las cortas, que tienen menos por dónde pasar. Las que ya están trazadas no se mueven: las demás las esquivan. */
export function trazarRamas(networkModel, alturas = separar(networkModel.getAllComponents()), medidas = MEDIDAS, trazadas = []) {
  const terminal = (id, terminalId) => {
    const comp = networkModel.getComponent(id), t = comp?.terminals.find((q) => q.id === terminalId);
    return t && { id: terminalId, comp: id, x: comp.position.x + comp.dimensions.width * t.relX, y: alturas.get(id) + comp.dimensions.height * t.relY, lado: t.relY === 0 ? -1 : t.relY === 1 ? 1 : 0, desde: comp.position.x + medidas.borde, hasta: comp.position.x + comp.dimensions.width - medidas.borde };
  };
  const cajas = networkModel.getAllComponents().filter((c) => c.terminals.some((t) => t.relY !== 0.5)).map((c) => ({ id: c.id, x0: c.position.x, x1: c.position.x + c.dimensions.width, y0: alturas.get(c.id), y1: alturas.get(c.id) + c.dimensions.height }));
  const ya = new Set(trazadas.map((r) => r.id)), ramas = networkModel.getAllConnections().filter((conn) => !ya.has(conn.id)).map((conn) => ({ conn, a: terminal(conn.fromComponentId, conn.fromTerminalId), b: terminal(conn.toComponentId, conn.toTerminalId) })).filter((r) => r.a && r.b);
  const largo = (r) => Math.abs(r.a.x - r.b.x) + Math.abs(r.a.y - r.b.y), hechas = [...trazadas];
  for (const r of [...ramas].sort((p, q) => largo(p) - largo(q))) {
    const ajenas = hechas.filter((h) => ![h.a.id, h.b.id].some((id) => id === r.a.id || id === r.b.id));
    const bajadas = (h, l) => [[h.a, l[0]], [h.b, l[l.length - 1]]].filter(([t]) => !t.lado).map(([, p]) => p), sola = (l) => !ajenas.some((h) => seMontan(l, h.puntos, medidas.holgura) || tocaBajada(l, bajadas(h, h.puntos), medidas.bajada) || tocaBajada(h.puntos, bajadas(r, l), medidas.bajada)), limpia = (l) => sola(l) && !cajas.some((c) => pisa(l, c));
    // Lo ideal es no pasar por ningún equipo. Si no hay por dónde, basta con no montarse en otra rama
    r.puntos = rama(r.a, r.b, limpia, medidas);
    if (!limpia(r.puntos)) r.puntos = rama(r.a, r.b, sola, medidas);
    hechas.push(r);
  }
  return ramas;
}
