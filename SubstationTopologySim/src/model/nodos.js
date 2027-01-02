/**
 * Nodos - SubstationTopologySim
 * Lo que está unido de verdad: los bornes de un mismo nodo, los equipos en serie y lo que queda a cada lado de un aparato.
 * Lo usan los enclavamientos y el montaje guiado. Solo lee el modelo.
 */

import { ComponentType, OperationalState, isPassThrough } from './components.js';
import { TopologyValidator } from './topology-validator.js';

/** Mapas de la red: de quién es cada borne y con qué otros bornes lo une una rama. */
export function mapaDe(networkModel) {
  const dueno = new Map(), ramas = new Map();
  for (const c of networkModel.getAllComponents()) for (const t of c.terminals) { dueno.set(t.id, c); ramas.set(t.id, []); }
  for (const { fromTerminalId: a, toTerminalId: b } of networkModel.getAllConnections()) { ramas.get(a)?.push(b); ramas.get(b)?.push(a); }
  return { dueno, ramas };
}

/** Los demás equipos que llegan al mismo nodo que un borne. */
export function enNodo({ dueno, ramas }, terminalId) {
  const vistos = new Set([terminalId]), cola = [terminalId], propio = dueno.get(terminalId), l = new Map();
  while (cola.length) for (const t of ramas.get(cola.shift()) || []) if (!vistos.has(t)) { vistos.add(t); cola.push(t); const c = dueno.get(t); if (c && c !== propio) l.set(c.id, { comp: c, terminalId: t }); }
  return [...l.values()];
}

/**
 * Equipos en serie con uno: los que llevan exactamente su misma corriente. Cruza seccionadores, TC, TP, pararrayos y cuchillas, y se detiene donde el
 * nodo se reparte, porque lo que hay más allá es de otro paño. Dos selectores que llegan al mismo interruptor no lo reparten: solo uno lleva la carga.
 */
export function enSerie(networkModel, comp, mapa = mapaDe(networkModel)) {
  const l = new Set(), vistos = new Set([comp.id]), cola = comp.terminals.map((t) => t.id);
  while (cola.length) {
    const vecinos = enNodo(mapa, cola.shift()).filter((v) => !vistos.has(v.comp.id)); let sigue = vecinos.length === 1 ? vecinos[0] : null;
    if (vecinos.length > 1 && vecinos.every((v) => [ComponentType.DISCONNECTOR, ComponentType.CIRCUIT_BREAKER].includes(v.comp.type))) { const cb = vecinos.filter((v) => v.comp.type === ComponentType.CIRCUIT_BREAKER); if (cb.length === 1) { l.add(cb[0].comp); vistos.add(cb[0].comp.id); } continue; }
    if (!sigue) continue; vistos.add(sigue.comp.id); l.add(sigue.comp);
    if (sigue.comp.type === ComponentType.DISCONNECTOR || isPassThrough(sigue.comp.type)) cola.push(...sigue.comp.terminals.filter((t) => t.id !== sigue.terminalId).map((t) => t.id));
  }
  return [...l];
}

/**
 * El tramo de conductor al que pertenece un equipo, y lo que lo limita. Es todo lo que queda con la misma tensión o a tierra al mismo tiempo: cruza
 * barras y equipos de paso, y termina en seccionadores, interruptores, transformadores y puntas.
 * @returns {{ dentro: Array<Object>, bordes: Array<Object> }}
 */
export function tramo(networkModel, comp, desde = comp.terminals.map((t) => t.id), mapa = mapaDe(networkModel)) {
  const vistos = new Set(desde), cola = [...desde], dentro = new Set(), bordes = new Set();
  while (cola.length) {
    const t = cola.shift(), c = mapa.dueno.get(t); if (!c) continue; let otros = [];
    if (c.id !== comp.id) { if (c.type === ComponentType.BUSBAR || isPassThrough(c.type)) { dentro.add(c); otros = c.terminals.map((x) => x.id); } else bordes.add(c); }
    for (const x of [...otros, ...(c.id === comp.id && !desde.includes(t) ? [] : mapa.ramas.get(t) || [])]) if (!vistos.has(x)) { vistos.add(x); cola.push(x); }
  }
  return { dentro: [...dentro], bordes: [...bordes] };
}

/** Lo que alcanza un borne por equipos cerrados, sin pasar por el equipo al que pertenece. */
export function alcance(networkModel, comp, terminalId, { salvo = new Set(), mapa = mapaDe(networkModel) } = {}) {
  const bornes = new Set([terminalId]), equipos = new Set(), cola = [terminalId];
  while (cola.length) {
    const t = cola.shift(), c = mapa.dueno.get(t); if (!c) continue; if (c.id !== comp.id) equipos.add(c);
    const dentro = c.id === comp.id || salvo.has(c.id) ? [] : TopologyValidator.getInternalConnectedTerminals(c, t).map((x) => x.id);
    for (const x of [...dentro, ...(mapa.ramas.get(t) || [])]) if (!bornes.has(x)) { bornes.add(x); cola.push(x); }
  }
  return { bornes, equipos: [...equipos] };
}

/** ¿Este equipo está puesto en servicio y manda tensión? */
export const esFuenteViva = (c) => c.type === ComponentType.SOURCE && c.operationalState === OperationalState.CLOSED;

/**
 * Un equipo está aislado cuando no le queda ningún borne con tensión y, hacia cada fuente, hay un corte a la vista. El corte lo da un seccionador
 * abierto, o el propio aparato si es extraíble (celda de media tensión, 5.6.2 del RPTD N°10) y está fuera de servicio.
 * @returns {{ aislado: boolean, vivos: Array<string>, sinCorte: Array<Object> }} vivos: bornes con tensión; sinCorte: lo que lo separa sin corte visible
 */
export function aislamiento(networkModel, id) {
  const comp = networkModel.getComponent(id), mapa = mapaDe(networkModel), vivos = [], sinCorte = new Map(); if (!comp) return { aislado: false, vivos, sinCorte: [] };
  if (comp.properties?.withdrawable && comp.operationalState === OperationalState.OUT_OF_SERVICE) return { aislado: true, vivos, sinCorte: [] };
  const energia = TopologyValidator.analyze(networkModel).energizedTerminalIds;
  for (const t of comp.terminals) {
    if (energia.has(t.id)) vivos.push(t.id);
    // Hacia afuera se pasa por todo, abierto o cerrado, salvo por un seccionador abierto: eso sí es un corte a la vista
    const vistos = new Set([t.id]), cola = [[t.id, null]];
    while (cola.length) {
      const [b, previo] = cola.shift(), c = mapa.dueno.get(b); if (!c) continue;
      if (esFuenteViva(c)) { sinCorte.set((previo || c).id, previo || c); continue; }
      const corta = c.id !== comp.id && ((c.type === ComponentType.DISCONNECTOR && c.operationalState !== OperationalState.CLOSED) || (c.properties?.withdrawable && c.operationalState === OperationalState.OUT_OF_SERVICE));
      const dentro = corta || c.id === comp.id ? [] : c.terminals.filter((x) => x.id !== b).map((x) => x.id), abierto = c.type === ComponentType.CIRCUIT_BREAKER && c.operationalState !== OperationalState.CLOSED && c.id !== comp.id ? c : previo;
      for (const x of dentro) if (!vistos.has(x)) { vistos.add(x); cola.push([x, abierto]); }
      for (const x of mapa.ramas.get(b) || []) if (!vistos.has(x)) { vistos.add(x); cola.push([x, previo]); }
    }
  }
  return { aislado: !vivos.length && !sinCorte.size, vivos, sinCorte: [...sinCorte.values()] };
}

/**
 * Qué interruptores abren para despejar una falla en un equipo: los primeros que encuentra la corriente en cada dirección. Uno cuya protección está
 * ciega, porque le falta su TC, no abre, y la falla sigue hasta el siguiente.
 * @param {Set<string>} ciegos Interruptores que no se enteran
 * @returns {{ abren: Array<Object>, ciegos: Array<Object>, sinDespejar: Array<Object> }} sinDespejar: fuentes que siguen alimentando la falla
 */
export function despeje(networkModel, id, ciegos = new Set()) {
  const comp = networkModel.getComponent(id), mapa = mapaDe(networkModel), abren = new Map(), fallan = new Map(), siguen = new Map(), vistos = new Set(comp.terminals.map((t) => t.id)), cola = [...vistos];
  while (cola.length) {
    const t = cola.shift(), c = mapa.dueno.get(t); if (!c) continue;
    if (esFuenteViva(c)) { siguen.set(c.id, c); continue; }
    if (c.id !== comp.id && c.type === ComponentType.CIRCUIT_BREAKER && c.operationalState === OperationalState.CLOSED) { if (ciegos.has(c.id)) fallan.set(c.id, c); else { abren.set(c.id, c); continue; } }
    const dentro = c.id === comp.id ? c.terminals.map((x) => x.id) : TopologyValidator.getInternalConnectedTerminals(c, t).map((x) => x.id);
    for (const x of [...dentro, ...(mapa.ramas.get(t) || [])]) if (!vistos.has(x)) { vistos.add(x); cola.push(x); }
  }
  return { abren: [...abren.values()], ciegos: [...fallan.values()], sinDespejar: [...siguen.values()] };
}
