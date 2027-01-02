/**
 * Común - SubstationTopologySim
 * Lo que comparten el montaje, la puesta en servicio y las consecuencias: cómo se nombra una lista, qué hay en un nodo y cómo ocurre una falla.
 */

import { ComponentType as T, OperationalState, isSwitch } from '../model/components.js';
import { EventSeverity } from '../model/sequence-of-events.js';
import { TopologyValidator } from '../model/topology-validator.js';
import { despeje, mapaDe } from '../model/nodos.js';

const { OPEN, CLOSED, OUT_OF_SERVICE } = OperationalState;

/** Copia de un equipo que se puede cambiar sin tocar la plantilla. */
export const copia = (c) => ({ ...c, position: { ...c.position }, dimensions: { ...c.dimensions }, terminals: c.terminals.map((t) => ({ ...t })), properties: { ...c.properties } });
/** «a», «b» y «c» */
export const lista = (l) => { const q = l.map((c) => `«${c.name}»`); return q.length < 2 ? q.join('') : `${q.slice(0, -1).join(', ')} y ${q[q.length - 1]}`; };
export const sinServicio = (m) => TopologyValidator.analyze(m).unsuppliedLoads;
/** Lo que se opera y lo que trae tensión de afuera parte abierto: durante el montaje el patio está muerto. */
export const parteAbierto = (c) => isSwitch(c.type) || c.type === T.SOURCE || Boolean(c.properties.grid);

/** Bornes unidos por ramas a uno, sin pasar por dentro de ningún equipo. */
export function nodoDe(ramas, t) { const l = new Set([t]), cola = [t]; while (cola.length) for (const x of ramas.get(cola.shift()) || []) if (!l.has(x)) { l.add(x); cola.push(x); } l.delete(t); return [...l]; }
/** Equipos que comparten un nodo con otro. */
export function vecinosDe(m, id) { const { dueno, ramas } = mapaDe(m), l = new Map(); for (const t of m.getComponent(id).terminals) for (const x of nodoDe(ramas, t.id)) { const v = dueno.get(x); if (v && v.id !== id) l.set(v.id, v); } return [...l.values()]; }

/**
 * Un cortocircuito: abren los interruptores que lo ven y el equipo dañado queda fuera. Lo que nadie corta en la subestación lo corta la protección del
 * otro extremo, y esa llegada también se pierde.
 * @param {Set<string>} ciegos Interruptores sin TC
 */
export function fallar(m, id, ciegos = new Set(), soe = null) {
  const comp = m.getComponent(id), r = despeje(m, id, ciegos);
  [...r.abren, ...r.sinDespejar].filter((c) => c.id !== id).forEach((c) => m.updateComponent(c.id, { operationalState: OPEN })); m.updateComponent(id, { operationalState: OUT_OF_SERVICE });
  soe?.log({ componentId: id, componentName: comp.name, componentType: comp.type, previousState: CLOSED, newState: OUT_OF_SERVICE, severity: EventSeverity.ALARM, message: `Falla en «${comp.name}». ${r.abren.length ? `${r.abren.length > 1 ? 'Abren' : 'Abre'} ${lista(r.abren)}.` : 'No abre ningún interruptor de esta subestación.'}` });
  return r;
}

/** Prueba algo sobre la red y la deja como estaba. */
export function probando(m, hace) { const antes = m.getAllComponents().map((c) => [c, c.operationalState]); try { return hace(); } finally { for (const [c, e] of antes) c.operationalState = e; } }
