/**
 * Secuencia - SubstationTopologySim
 * En qué orden se energiza una topología, partiendo de todo abierto y sin tensión. No está escrita a mano: se deduce de la red y cada paso pasa por
 * los enclavamientos. Las reglas son las de un patio de verdad:
 *  1. Los seccionadores de un circuito sin interruptor propio se cierran primero, con todo muerto. Después ya no se podría.
 *  2. Llega la tensión por una línea, y de ahí se avanza hacia las salidas.
 *  3. En cada paño, primero los seccionadores y al final el interruptor.
 *  4. Lo que genera siguiendo a la red, como un campo solar, entra cuando ya la tiene.
 */

import { ComponentType as T, OperationalState } from '../model/components.js';
import { NetworkModel } from '../model/network-model.js';
import { InterlockingEngine } from '../model/interlocking-engine.js';
import { TopologyValidator } from '../model/topology-validator.js';
import { alcance, enSerie, esFuenteViva, tramo } from '../model/nodos.js';
import { copia, lista, parteAbierto } from './comun.js';

const { OPEN, CLOSED } = OperationalState;
/** Inversores y turbinas: necesitan la tensión de la red para ponerse en fase con ella. */
const SIGUEN = { 'campo-solar': 'Los inversores', aerogeneradores: 'Las turbinas' };

/**
 * @param {{ components: Array<Object>, connections: Array<Object> }} red Topología en su estado normal
 * @param {Array<{ id: string, pasos: Array<{ id: string, rol: string }> }>} etapas
 * @returns {Array<{ id: string, accion: 'cierra', grupo: string, texto: string }>}
 */
export function secuencia({ components, connections }, etapas) {
  const m = new NetworkModel(), motor = new InterlockingEngine(null, null), pasos = etapas.flatMap((q) => q.pasos.map((p) => ({ ...p, etapa: q.id }))), rol = new Map(pasos.map((p) => [p.id, p.rol])), deEtapa = new Map(pasos.map((p) => [p.id, p.etapa]));
  m.load({ components: components.map((c) => ({ ...copia(c), operationalState: parteAbierto(c) ? OPEN : CLOSED, isEnergized: false })), connections: connections.map((r) => ({ ...r })) });
  const meta = new Map(components.map((c) => [c.id, c.operationalState])), va = (c) => meta.get(c.id) === CLOSED, orden = [...rol.keys()].map((id) => m.getComponent(id)).filter(Boolean), lugar = (c) => orden.indexOf(c);
  const serie = (c) => enSerie(m, c), propio = (c) => serie(c).find((q) => q.type === T.CIRCUIT_BREAKER), por = (...t) => orden.filter((c) => t.includes(c.type) && va(c)), l = [], listos = new Set();
  const conTP = (c) => tramo(m, c).dentro.some((q) => q.type === T.VOLTAGE_TRANSFORMER), sigue = (c) => SIGUEN[rol.get(c.id)];

  const texto = (c) => {
    const r = rol.get(c.id);
    if (sigue(c)) return `${sigue(c)} ya ven la red: se ponen en fase y empiezan a entregar.`;
    if (parteAbierto(c) && [T.SOURCE, T.FEEDER_LOAD].includes(c.type)) return `El otro extremo da tensión ${r === 'llegada-cable' ? 'al cable' : 'a la línea'}.${conTP(c) ? ' El TP confirma que llegó.' : c.properties.voltageLevel <= 36 ? ' Las lámparas testigo de la celda muestran que llegó.' : ' Sin el TP, desde aquí no hay cómo confirmarlo.'}`;
    if (c.type === T.DISCONNECTOR) {
      const cb = propio(c); if (!cb) return c.properties.loadBreak ? 'Queda cerrado desde ya. Tiene cámara de corte, así que después también se podría.' : 'Se cierra ahora, con todo sin tensión. Este circuito no tiene interruptor propio, y después ya no se podría.';
      if (!va(cb)) return 'El interruptor queda abierto, pero listo: desde ahora basta un mando para usarlo.';
      return l.some((q) => m.getComponent(q.id).type === T.DISCONNECTOR && va(propio(m.getComponent(q.id)) || cb) && propio(m.getComponent(q.id))) ? 'Igual que los otros: primero el seccionador, con su interruptor abierto.' : 'Con el interruptor abierto no pasa corriente, así que el seccionador se cierra sin arco. Por eso va primero.';
    }
    const antes = TopologyValidator.analyze(m); c.operationalState = CLOSED; const despues = TopologyValidator.analyze(m); c.operationalState = OPEN;
    if (c.terminals.every((t) => antes.energizedTerminalIds.has(t.id))) {
      const [a, b] = c.terminals.map((t) => alcance(m, c, t.id).equipos.filter(esFuenteViva)), misma = a.some((q) => b.includes(q)); return misma ? 'Los dos lados ya tienen tensión, y es la misma red. Al cerrarlo quedan dos caminos.' : `Los dos lados ya tienen tensión, y son redes distintas.${orden.some((q) => q.type === T.VOLTAGE_TRANSFORMER) ? ' Antes de cerrar, los TP confirman que están en fase.' : ''}`;
    }
    const nuevos = (t) => orden.filter((q) => q.type === t && despues.energizedComponentIds.has(q.id) && !antes.energizedComponentIds.has(q.id)), cargas = despues.suppliedLoads.filter((q) => !antes.suppliedLoads.includes(q)), barras = nuevos(T.BUSBAR), trafos = nuevos(T.TRANSFORMER);
    if (cargas.length) return `Da servicio a ${lista(cargas)}.`; if (barras.length) return `Da tensión a ${lista(barras)}.`; if (trafos.length) return `Da tensión a ${lista(trafos)}, todavía sin carga.`;
    const doble = orden.find((q) => q.type === T.FEEDER_LOAD && q.terminals.length > 1 && antes.suppliedLoads.includes(q) && q.terminals.every((t) => despues.energizedTerminalIds.has(t.id)) && !q.terminals.every((t) => antes.energizedTerminalIds.has(t.id)));
    if (doble) return `«${doble.name}» ya tenía una fuente. Ahora tiene las dos.`;
    return serie(c).some(sigue) ? 'Lleva la tensión de la red hasta el cable. Lo que genera al otro lado la necesita para ponerse en fase.' : 'Queda en servicio.';
  };
  // Con una pieza de menos puede haber maniobras que el enclavamiento ya no permite: esas no se hacen
  const cierra = (c) => { if (!c || listos.has(c.id) || !va(c) || !parteAbierto(c)) return; listos.add(c.id); const q = { id: c.id, accion: 'cierra', grupo: deEtapa.get(c.id), texto: texto(c) }; if (motor.executeSwitching(c.id, CLOSED, m).success) l.push(q); };
  const afuera = (c) => tramo(m, c).bordes.concat(serie(c));
  const suyos = (cb) => orden.filter((c) => c.type === T.DISCONNECTOR && propio(c)?.id === cb.id);
  const paño = (cb) => { suyos(cb).sort((a, b) => lugar(b) - lugar(a)).forEach(cierra); cierra(cb); serie(cb).filter(sigue).forEach(cierra); };

  por(T.DISCONNECTOR).filter((c) => !propio(c)).forEach(cierra);
  for (const s of orden.filter((c) => [T.SOURCE, T.FEEDER_LOAD].includes(c.type) && parteAbierto(c) && va(c) && !sigue(c))) {
    cierra(s); const cb = afuera(s).map((c) => (c.type === T.CIRCUIT_BREAKER ? c : c.type === T.DISCONNECTOR ? propio(c) : null)).find(Boolean); if (cb) paño(cb);
  }
  // De lo que ya tiene tensión hacia afuera: sigue el primer paño al que le llega por algún borne
  const faltan = () => por(T.CIRCUIT_BREAKER).filter((c) => !listos.has(c.id));
  for (let q = faltan(); q.length; q = faltan()) { const { energizedTerminalIds: vivos } = TopologyValidator.analyze(m); paño(q.find((cb) => [cb, ...suyos(cb)].some((c) => c.terminals.some((t) => vivos.has(t.id)))) || q[0]); }
  // Un interruptor que queda abierto también se deja listo, con sus seccionadores cerrados
  orden.filter((c) => c.type === T.CIRCUIT_BREAKER && !va(c)).forEach(paño);
  return l;
}
