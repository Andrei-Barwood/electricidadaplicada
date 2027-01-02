/**
 * Plano - SubstationTopologySim
 * Arma una topología por barras y paños, en el orden en que se monta. De una sola definición salen el modelo, sus conexiones y los pasos del montaje
 * guiado: la guía no puede decir una cosa y la plantilla otra. Cada paño es una columna de equipos que cuelga de una barra, hacia abajo o hacia arriba.
 */

import { ComponentType, createComponent, isPassThrough } from './components.js';

const T = ComponentType;
/** Lo que mide cada equipo a lo largo de su paño. */
const ALTO = { [T.TRANSFORMER]: 80, [T.FEEDER_LOAD]: 60, [T.SOURCE]: 60, [T.CIRCUIT_BREAKER]: 50, [T.DISCONNECTOR]: 50 };
const altoDe = (type) => ALTO[type] ?? (isPassThrough(type) ? 30 : 50);
/** Espacio entre dos equipos, y desde el eje de una barra hasta el primero. */
export const AIRE = 28, BAJADA = 56;
/** Hasta esta tensión los interruptores van en celdas y se extraen para aislarlos. */
const MEDIA = 36;

export class Plano {
  /** @param {{ kv: number, gis?: boolean }} opciones */
  constructor({ kv, gis = false }) {
    Object.assign(this, { kv, gis, barras: new Map(), equipos: new Map(), pedidas: [], etapas: [] });
  }

  /**
   * Empieza una etapa del montaje: lo que se agregue después pertenece a ella.
   * @param {string} id
   * @param {string} titulo
   * @param {{ igual?: string, intro?: string }} [extra] igual: la etapa anterior que tiene los mismos pasos
   */
  etapa(id, titulo, extra = {}) { this.etapas.push({ id, titulo, pasos: [], ...extra }); return this; }
  paso(id, rol, extra = {}) { this.etapas[this.etapas.length - 1].pasos.push({ id, rol, ...extra }); }

  /** Una barra horizontal con su eje en y. nodo: un tramo corto que une las puntas de varios equipos, sin paños a lo largo. */
  barra(id, name, y, x0, x1, { rol = 'barra', kv = this.kv, nodo = false } = {}) {
    const comp = createComponent(T.BUSBAR, { id, name, x: x0, y: y - 8, width: x1 - x0, terminals: [], ...(nodo ? { failureRate: 0.002 } : {}), properties: { voltageLevel: kv, ratedCurrent: kv <= MEDIA ? 2000 : nodo ? 2000 : 2500, ...(nodo ? { node: true } : {}), ...(this.gis && kv > MEDIA ? { enclosure: 'GIS' } : {}) } });
    this.barras.set(id, { comp, y, x0, x1, kv }); this.equipos.set(id, comp); this.paso(id, rol); return this;
  }

  /** Borne de una barra justo donde llega el paño. Lo que sube y lo que baja en el mismo lugar usan el mismo. */
  enBarra(id, x) { const { comp, x0, x1 } = this.barras.get(id), ya = comp.terminals.find((t) => Math.abs(x0 + (x1 - x0) * t.relX - x) < 1); if (ya) return ya.id; const t = { id: `${id}-t${comp.terminals.length + 1}`, name: `P${comp.terminals.length + 1}`, relX: (x - x0) / (x1 - x0), relY: 0.5 }; comp.terminals.push(t); return t.id; }

  /** Une dos bornes. Se pueden nombrar antes de que existan: las ramas se hacen al final. */
  une(a, b) { this.pedidas.push([a, b]); return this; }

  /** Dónde termina una columna que baja desde y: sirve para poner la barra a la que llega. */
  fondo(y, lista) { return y + 2 * BAJADA + lista.reduce((s, q) => s + altoDe(q.type), 0) + (lista.length - 1) * AIRE; }

  /**
   * Una columna de equipos, desde una barra hacia afuera.
   * @param {number} x
   * @param {string|null} desde Barra de la que cuelga. Sin ella parte en y, y se une aparte
   * @param {Array<Object>} lista { type, id, name, rol, ... }, o { hueco: px }, o { tras: barra } para pasar al otro lado de una barra
   * @param {{ sube?: boolean, y?: number, hasta?: string }} [opciones] hasta: barra o borne donde termina
   */
  columna(x, desde, lista, { sube = false, y = null, hasta = null } = {}) {
    const dir = sube ? -1 : 1, cerca = sube ? 1 : 0; let kv = desde ? this.barras.get(desde).kv : this.kv, borde = y ?? this.barras.get(desde).y + dir * BAJADA, previo = desde ? this.enBarra(desde, x) : null;
    for (const q of lista) {
      if (q.hueco) { borde += dir * q.hueco; continue; }
      if (q.tras) { const b = this.barras.get(q.tras).y + dir * BAJADA; borde = sube ? Math.min(borde, b) : Math.max(borde, b); continue; }
      const { type, id, name, rol, ...o } = q, h = altoDe(type); let top = sube ? borde - h : borde;
      // Nada se para debajo de una barra: el conductor pasa y el equipo queda al otro lado
      for (const b of [...this.barras.values()].sort((p, s) => dir * (p.y - s.y))) if (x > b.x0 - 30 && x < b.x1 + 30 && top < b.y + BAJADA && top + h > b.y - BAJADA) top = sube ? b.y - BAJADA - h : b.y + BAJADA;
      const trafo = type === T.TRANSFORMER, media = kv <= MEDIA;
      const comp = createComponent(type, {
        id, name, y: top, x: x - (trafo ? 30 : 25), flip: type === T.SOURCE ? !sube : sube, ...o,
        properties: { voltageLevel: trafo ? o.kv[0] : kv, ...(trafo ? { secondaryVoltage: o.kv[1] } : {}), ratedCurrent: kv <= MEDIA ? 1250 : 1600, ...(type === T.CIRCUIT_BREAKER && media ? { withdrawable: true } : {}), ...(this.gis && !media && [T.CIRCUIT_BREAKER, T.DISCONNECTOR, T.CURRENT_TRANSFORMER, T.VOLTAGE_TRANSFORMER, T.EARTH_SWITCH].includes(type) ? { enclosure: 'GIS' } : {}), ...o.properties }
      });
      if (isPassThrough(type)) comp.dimensions.height = h;
      this.equipos.set(id, comp); this.paso(id, rol);
      const borne = (lado) => comp.terminals.find((t) => t.relY === lado)?.id; if (previo) this.une(previo, borne(cerca));
      previo = borne(1 - cerca); if (trafo) kv = o.kv[sube ? 0 : 1]; borde = sube ? top - AIRE : top + h + AIRE;
    }
    if (hasta) this.une(previo, this.barras.has(hasta) ? this.enBarra(hasta, x) : hasta); return this;
  }

  /** Borde de arriba y de abajo de un equipo ya puesto. */
  arriba(id) { return this.equipos.get(id).position.y; }
  abajo(id) { const c = this.equipos.get(id); return c.position.y + c.dimensions.height; }

  /** Modelo listo para cargar: con todo en coordenadas positivas y cada rama con su número. */
  listo() {
    const l = [...this.equipos.values()], x0 = Math.min(...l.map((c) => c.position.x)), y0 = Math.min(...l.map((c) => c.position.y)), dueno = new Map(l.flatMap((c) => c.terminals.map((t) => [t.id, c.id])));
    l.forEach((c) => { c.position = { x: Math.round(c.position.x - x0 + 60), y: Math.round(c.position.y - y0 + 30) }; });
    const connections = this.pedidas.map(([a, b], i) => { if (!dueno.has(a) || !dueno.has(b)) throw new Error(`[Plano] No existe el borne ${dueno.has(a) ? b : a}`); return { id: `RAMA-${i + 1}`, fromComponentId: dueno.get(a), fromTerminalId: a, toComponentId: dueno.get(b), toTerminalId: b }; });
    rotular(l, connections); return { components: l, connections, etapas: this.etapas };
  }
}

/** Cada nombre va a la derecha de su equipo, salvo que ahí tape más que a la izquierda: otro equipo, un conductor u otro nombre. */
function rotular(l, ramas) {
  const medio = (c) => c.position.x + c.dimensions.width / 2, borne = new Map(l.flatMap((c) => c.terminals.map((t) => [t.id, [c.position.x + c.dimensions.width * t.relX, c.position.y + c.dimensions.height * t.relY]])));
  const cajas = [...l.filter((c) => c.type !== T.BUSBAR).map((c) => ({ id: c.id, x0: medio(c) - (isPassThrough(c.type) ? 24 : 21), x1: medio(c) + 21, y0: c.position.y, y1: c.position.y + c.dimensions.height })), ...ramas.flatMap(({ fromTerminalId, toTerminalId }) => { const [a, b] = [borne.get(fromTerminalId), borne.get(toTerminalId)], y = [Math.min(a[1], b[1]), Math.max(a[1], b[1])]; return [a, b].map(([x]) => ({ x0: x - 2, x1: x + 2, y0: y[0], y1: y[1] })); })];
  for (const c of l) {
    if (c.type === T.BUSBAR) continue; const x = medio(c), y = c.position.y + c.dimensions.height / 2 + (c.labelDy || 0), largo = c.name.length * 6.8 + 26, tapa = (a, b) => cajas.filter((q) => q.id !== c.id && q.x0 < b && q.x1 > a && q.y0 < y + 9 && q.y1 > y - 9 && Math.abs((q.x0 + q.x1) / 2 - x) > 3).length;
    if (c.labelSide === 'left' || tapa(x - largo, x - 24) < tapa(x + 12, x + largo)) c.labelSide = 'left';
    const lado = c.labelSide === 'left' ? [x - largo, x - 24] : [x + 12, x + largo]; cajas.push({ x0: lado[0], x1: lado[1], y0: y - 7, y1: y + 7 });
  }
}
