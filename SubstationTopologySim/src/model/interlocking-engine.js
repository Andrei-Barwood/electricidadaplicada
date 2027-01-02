/**
 * InterlockingEngine - SubstationTopologySim
 * Motor de enclavamientos mecánicos y eléctricos para seguridad operacional (IEC 62271-102 / IEEE C37.100).
 * Impide maniobras indebidas (como apertura de seccionadores bajo carga) y valida secuencias de maniobra.
 */

import { ComponentType, OperationalState } from './components.js';
import { EventSeverity } from './sequence-of-events.js';
import { TopologyValidator } from './topology-validator.js';
import { alcance, enSerie, esFuenteViva, tramo } from './nodos.js';

export const InterlockRuleCodes = Object.freeze({
  DISCONNECTOR_UNDER_LOAD: 'R1_DISCONNECTOR_UNDER_LOAD',
  LOTO_LOCKOUT: 'R2_LOTO_LOCKOUT',
  CIRCUIT_BREAKER_SAFE_SEQUENCE: 'R3_SAFE_SEQUENCE',
  OVERRIDE_ACTIVE: 'R4_OVERRIDE_WARNING',
  EARTH_INTERLOCK: 'R5_EARTH_INTERLOCK'
});

export class InterlockingEngine {
  /**
   * @param {import('../app/event-bus.js').EventBus} eventBus
   * @param {import('./sequence-of-events.js').SequenceOfEvents} soe
   */
  constructor(eventBus, soe) {
    this.eventBus = eventBus;
    this.soe = soe;
    this.enabled = true; // Por defecto los enclavamientos están 100% activos
  }

  /**
   * Habilita o deshabilita los enclavamientos (Modo Normal vs Modo Desbloqueo / Bypass de Emergencia).
   * @param {boolean} [state]
   * @returns {boolean}
   */
  setInterlockingEnabled(state) {
    this.enabled = typeof state === 'boolean' ? state : !this.enabled;

    this.soe?.log({
      severity: this.enabled ? EventSeverity.INFO : EventSeverity.ALARM,
      message: this.enabled
        ? 'Enclavamientos de seguridad ACTIVADOS en modo estándar.'
        : '¡ALERTA! Enclavamientos de seguridad DESACTIVADOS (Modo Bypass de Emergencia activo).'
    });

    this.eventBus?.emit('interlocking:toggled', { enabled: this.enabled });
    return this.enabled;
  }

  /**
   * Evalúa si una maniobra sobre un equipo está permitida por las reglas de seguridad.
   * @param {string} componentId
   * @param {string} targetState
   * @param {import('./network-model.js').NetworkModel} networkModel
   * @returns {{
   *   allowed: boolean,
   *   ruleCode: string|null,
   *   reason: string,
   *   isOverride: boolean,
   *   warning: string|null
   * }}
   */
  canOperate(componentId, targetState, networkModel) {
    const comp = networkModel.getComponent(componentId);
    if (!comp) {
      return {
        allowed: false,
        ruleCode: null,
        reason: `Equipo '${componentId}' no encontrado en el modelo.`,
        isOverride: false,
        warning: null
      };
    }

    // Sin cambio de estado
    if (comp.operationalState === targetState) {
      return {
        allowed: true,
        ruleCode: null,
        reason: `El equipo ya se encuentra en estado ${targetState}.`,
        isOverride: false,
        warning: null
      };
    }

    // Regla LOTO: Si el equipo está bajo consignación (OUT_OF_SERVICE)
    if (comp.operationalState === OperationalState.OUT_OF_SERVICE && targetState === OperationalState.CLOSED) {
      if (this.enabled) {
        return {
          allowed: false,
          ruleCode: InterlockRuleCodes.LOTO_LOCKOUT,
          reason: `Maniobra bloqueada: '${comp.name}' se encuentra consignado en mantenimiento (LOTO). Retire primero el bloqueo de seguridad.`,
          isOverride: false,
          warning: null
        };
      }
    }

    // Con los enclavamientos activos, una regla que no se cumple impide la maniobra. En bypass se ejecuta y queda como alarma
    const deny = (ruleCode, reason, warning) => (this.enabled
      ? { allowed: false, ruleCode, reason, isOverride: false, warning: null }
      : { allowed: true, ruleCode: InterlockRuleCodes.OVERRIDE_ACTIVE, reason: 'Maniobra forzada con bypass de enclavamiento.', isOverride: true, warning });
    const ok = (reason) => ({ allowed: true, ruleCode: null, reason, isOverride: false, warning: null });
    const closing = targetState === OperationalState.CLOSED;
    const movesContacts = closing !== (comp.operationalState === OperationalState.CLOSED);

    // Regla de Tierras: una cuchilla de tierra y los equipos que pueden darle tensión no se cierran a la vez (RPTD N°10, 5.9.3 letra e)
    const earth = this.checkEarth(comp, closing, networkModel);
    if (earth) return deny(InterlockRuleCodes.EARTH_INTERLOCK, `Enclavamiento de puesta a tierra: ${earth}`, `¡CORTOCIRCUITO A TIERRA! '${comp.name}' se cerró sin que el tramo estuviera aislado.`);

    // Regla de Seccionadores: No operar (abrir ni cerrar) bajo carga o con interruptor cerrado.
    // Consignar uno que ya está abierto no mueve sus contactos. El seccionador bajo carga (IEC 62271-103) sí tiene cámara de corte.
    if (comp.type === ComponentType.DISCONNECTOR && movesContacts && !comp.properties?.loadBreak) {
      const seriesBreakers = this.findSeriesBreakers(comp, networkModel);

      // Transferencia de barra: con el acoplador cerrado, los dos lados del selector ya están unidos y se opera sin cortar el servicio
      if (this.hasParallelPath(comp, seriesBreakers, networkModel)) return ok('Transferencia de barra: los dos lados del seccionador ya están unidos por otro camino cerrado.');

      const actionText = closing ? 'el cierre' : 'la apertura', verb = closing ? 'tomó' : 'cortó';
      const closedBreaker = seriesBreakers.find(cb => cb.operationalState === OperationalState.CLOSED);
      if (closedBreaker && (comp.isEnergized || closedBreaker.isEnergized)) {
        return deny(InterlockRuleCodes.DISCONNECTOR_UNDER_LOAD,
          `Enclavamiento Eléctrico (IEC 62271-102): Se bloquea ${actionText} del seccionador '${comp.name}' porque el interruptor de potencia asociado '${closedBreaker.name}' está CERRADO [I] bajo carga. Abra primero el interruptor.`,
          `¡PELIGRO DE ARCO ELÉCTRICO! Seccionador '${comp.name}' conmutado con interruptor '${closedBreaker.name}' cerrado.`);
      }

      // Aunque no haya un interruptor en su bahía, no puede tomar ni cortar la corriente de una carga (bypass, selector de barra)
      const loads = this.findLoadsSwitchedBy(comp, targetState, networkModel);
      if (loads.length > 0) {
        const names = loads.map(l => `'${l.name}'`).join(', ');
        return deny(InterlockRuleCodes.DISCONNECTOR_UNDER_LOAD,
          closing
            ? `Enclavamiento Eléctrico (IEC 62271-102): Se bloquea el cierre del seccionador '${comp.name}' porque tomaría la carga de ${names}. Ciérrelo con el camino sin tensión y energice después con un interruptor.`
            : `Enclavamiento Eléctrico (IEC 62271-102): Se bloquea la apertura del seccionador '${comp.name}' porque por él se alimenta ${names}. Corte antes esa corriente con un interruptor, o dele otro camino.`,
          `¡PELIGRO DE ARCO ELÉCTRICO! Seccionador '${comp.name}' ${verb} la corriente de ${names}.`);
      }

      // Ni unir o separar dos partes que tienen cada una su fuente, ni energizar un transformador en vacío
      const [sideA, sideB] = comp.terminals.map(t => alcance(networkModel, comp, t.id).equipos);
      if (sideA.some(esFuenteViva) && sideB.some(esFuenteViva)) {
        return deny(InterlockRuleCodes.DISCONNECTOR_UNDER_LOAD,
          `Enclavamiento Eléctrico (IEC 62271-102): Se bloquea ${actionText} del seccionador '${comp.name}' porque ${closing ? 'uniría' : 'separaría'} dos partes que tienen cada una su propia fuente. Eso lo hace un interruptor.`,
          `¡PELIGRO DE ARCO ELÉCTRICO! Seccionador '${comp.name}' ${closing ? 'unió' : 'separó'} dos partes con fuentes distintas.`);
      }
      const isTransformer = (c) => c.type === ComponentType.TRANSFORMER, fed = [[sideA, sideB], [sideB, sideA]].map(([a, b]) => a.some(esFuenteViva) && b.find(isTransformer)).find(Boolean);
      if (fed) {
        return deny(InterlockRuleCodes.DISCONNECTOR_UNDER_LOAD,
          `Enclavamiento Eléctrico (IEC 62271-102): Se bloquea ${actionText} del seccionador '${comp.name}' porque ${closing ? 'energizaría' : 'dejaría sin tensión'} '${fed.name}'. La corriente de magnetización la maneja un interruptor.`,
          `¡PELIGRO DE ARCO ELÉCTRICO! Seccionador '${comp.name}' ${verb} la corriente de magnetización de '${fed.name}'.`);
      }
    }

    // Si es interruptor de potencia (CIRCUIT_BREAKER):
    // El interruptor siempre puede abrir bajo carga para despejar o aislar
    return {
      allowed: true,
      ruleCode: null,
      reason: 'Condiciones de enclavamiento satisfechas.',
      isOverride: false,
      warning: null
    };
  }

  /**
   * Ejecuta una maniobra validada y la registra en la secuencia de eventos (SOE).
   * @param {string} componentId
   * @param {string} targetState
   * @param {import('./network-model.js').NetworkModel} networkModel
   * @param {Object} [options]
   * @returns {{
   *   success: boolean,
   *   blocked: boolean,
   *   reason: string,
   *   component: Object|null,
   *   isOverride: boolean
   * }}
   */
  executeSwitching(componentId, targetState, networkModel, options = {}) {
    const comp = networkModel.getComponent(componentId);
    if (!comp) {
      return { success: false, blocked: false, reason: 'Equipo no existe', component: null, isOverride: false };
    }

    const check = this.canOperate(componentId, targetState, networkModel);
    const prevState = comp.operationalState;

    if (!check.allowed) {
      // Registrar bloqueo en SOE
      this.soe?.log({
        componentId: comp.id,
        componentName: comp.name,
        componentType: comp.type,
        previousState: prevState,
        newState: targetState,
        severity: EventSeverity.BLOCKED,
        message: check.reason,
        ruleCode: check.ruleCode,
        isInterlocked: true
      });

      this.eventBus?.emit('interlocking:blocked', {
        component: comp,
        targetState,
        reason: check.reason,
        ruleCode: check.ruleCode
      });

      return {
        success: false,
        blocked: true,
        reason: check.reason,
        ruleCode: check.ruleCode,
        component: comp,
        isOverride: false
      };
    }

    // Ejecutar maniobra en el modelo
    networkModel.updateComponent(componentId, { operationalState: targetState });

    // Determinar severidad de registro
    const severity = check.isOverride 
      ? EventSeverity.ALARM 
      : (targetState === OperationalState.CLOSED ? EventSeverity.SUCCESS : EventSeverity.INFO);

    const logMsg = check.warning 
      ? `${check.warning}` 
      : `Maniobra exitosa: '${comp.name}' conmutó de ${prevState} a ${targetState}.`;

    this.soe?.log({
      componentId: comp.id,
      componentName: comp.name,
      componentType: comp.type,
      previousState: prevState,
      newState: targetState,
      severity,
      message: logMsg,
      ruleCode: check.ruleCode,
      isInterlocked: false
    });

    this.eventBus?.emit('interlocking:operated', {
      component: comp,
      previousState: prevState,
      newState: targetState,
      isOverride: check.isOverride
    });

    return {
      success: true,
      blocked: false,
      reason: logMsg,
      component: comp,
      isOverride: check.isOverride
    };
  }

  /**
   * Alterna el estado de un equipo (OPEN <-> CLOSED).
   * @param {string} componentId
   * @param {import('./network-model.js').NetworkModel} networkModel
   * @returns {Object}
   */
  toggleComponent(componentId, networkModel) {
    const comp = networkModel.getComponent(componentId);
    if (!comp) return { success: false, reason: 'Equipo no existe' };

    const target = comp.operationalState === OperationalState.CLOSED 
      ? OperationalState.OPEN 
      : OperationalState.CLOSED;

    return this.executeSwitching(componentId, target, networkModel);
  }

  /**
   * Lo que impide una maniobra por las puestas a tierra, o null. Una cuchilla se cierra solo sobre un tramo sin tensión y con corte a la vista en
   * cada lado; y con ella cerrada no se cierra nada que pueda darle tensión a ese tramo.
   * @param {Object} comp
   * @param {boolean} closing
   * @param {import('./network-model.js').NetworkModel} networkModel
   * @returns {string|null}
   */
  checkEarth(comp, closing, networkModel) {
    if (!closing) return null;
    const isEarth = (c) => c.type === ComponentType.EARTH_SWITCH && c.operationalState === OperationalState.CLOSED;
    if (comp.type === ComponentType.EARTH_SWITCH) {
      if (TopologyValidator.analyze(networkModel).energizedComponentIds.has(comp.id)) return `'${comp.name}' no se cierra porque ese tramo tiene tensión.`;
      const { bordes } = tramo(networkModel, comp);
      const open = bordes.find(c => (c.type === ComponentType.DISCONNECTOR && c.operationalState === OperationalState.CLOSED) || (c.type === ComponentType.CIRCUIT_BREAKER && (c.properties?.withdrawable ? c.operationalState !== OperationalState.OUT_OF_SERVICE : c.operationalState === OperationalState.CLOSED)));
      return open ? `'${comp.name}' no se cierra mientras ${open.properties?.withdrawable ? `'${open.name}' no esté extraído` : `'${open.name}' esté cerrado`}. Primero el corte a la vista, después la tierra.` : null;
    }
    if (comp.type === ComponentType.DISCONNECTOR) {
      const earthed = comp.terminals.flatMap(t => tramo(networkModel, comp, [t.id]).dentro).find(isEarth);
      if (earthed) return `'${comp.name}' no se cierra porque '${earthed.name}' tiene ese tramo unido a tierra. Ábrala primero.`;
    }
    // Un interruptor o una fuente: se prueba la maniobra y se mira si llegaría tensión a una cuchilla cerrada
    const current = comp.operationalState;
    let fault;
    try {
      comp.operationalState = OperationalState.CLOSED;
      const live = TopologyValidator.analyze(networkModel).energizedComponentIds;
      fault = networkModel.getAllComponents().find(c => isEarth(c) && live.has(c.id));
    } finally {
      comp.operationalState = current;
    }
    return fault ? `'${comp.name}' no se cierra porque daría tensión a un tramo unido a tierra por '${fault.name}'. Ábrala primero.` : null;
  }

  /**
   * Indica si los dos lados del seccionador quedan unidos por otro camino cerrado, sin pasar por los interruptores de su propia bahía.
   * @param {Object} disconnector
   * @param {Array<Object>} ownBreakers
   * @param {import('./network-model.js').NetworkModel} networkModel
   * @returns {boolean}
   */
  hasParallelPath(disconnector, ownBreakers, networkModel) {
    if (disconnector.terminals.length < 2) return false;
    const blocked = new Set([disconnector.id, ...ownBreakers.map(b => b.id)]);
    const owner = new Map();
    for (const c of networkModel.getAllComponents()) for (const t of c.terminals) owner.set(t.id, c);
    const links = new Map();
    for (const conn of networkModel.getAllConnections()) {
      for (const [a, b] of [[conn.fromTerminalId, conn.toTerminalId], [conn.toTerminalId, conn.fromTerminalId]]) {
        if (!links.has(a)) links.set(a, []);
        links.get(a).push(b);
      }
    }
    const [start, goal] = disconnector.terminals.map(t => t.id);
    const visited = new Set([start]);
    const queue = [start];
    while (queue.length > 0) {
      const id = queue.shift();
      const comp = owner.get(id);
      const inner = comp && !blocked.has(comp.id) && comp.type !== ComponentType.TRANSFORMER
        ? TopologyValidator.getInternalConnectedTerminals(comp, id).map(t => t.id)
        : [];
      for (const next of [...inner, ...(links.get(id) || [])]) {
        if (next === goal) return true;
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return false;
  }

  /**
   * El otro selector de barra de la misma bahía: el que llega al mismo borne del interruptor desde una barra distinta.
   * @param {Object} disconnector
   * @param {import('./network-model.js').NetworkModel} networkModel
   * @returns {Object|null}
   */
  findTwinSelector(disconnector, networkModel) {
    const ends = (id) => networkModel.getConnectionsForComponent(id).map(c => (c.fromComponentId === id
      ? { id: c.toComponentId, terminal: c.toTerminalId }
      : { id: c.fromComponentId, terminal: c.fromTerminalId }));
    const busOf = (id) => ends(id).find(e => networkModel.getComponent(e.id)?.type === ComponentType.BUSBAR)?.id;
    const bus = busOf(disconnector.id);
    if (!bus) return null;
    const shared = new Set(ends(disconnector.id).filter(e => networkModel.getComponent(e.id)?.type === ComponentType.CIRCUIT_BREAKER).map(e => e.terminal));
    return networkModel.getAllComponents().find(c => c.type === ComponentType.DISCONNECTOR && c.id !== disconnector.id
      && ends(c.id).some(e => shared.has(e.terminal)) && busOf(c.id) && busOf(c.id) !== bus) || null;
  }

  /**
   * Cargas que ganarían o perderían alimentación si el seccionador cambiara de estado: la corriente que él tomaría o cortaría.
   * @param {Object} disconnector
   * @param {string} targetState
   * @param {import('./network-model.js').NetworkModel} networkModel
   * @returns {Array<Object>}
   */
  findLoadsSwitchedBy(disconnector, targetState, networkModel) {
    const current = disconnector.operationalState;
    const before = TopologyValidator.analyze(networkModel).suppliedLoads;
    let after;
    try {
      disconnector.operationalState = targetState;
      after = TopologyValidator.analyze(networkModel).suppliedLoads;
    } finally {
      disconnector.operationalState = current;
    }
    return [...before.filter(l => !after.includes(l)), ...after.filter(l => !before.includes(l))];
  }

  /**
   * Interruptores en serie con el seccionador: los que, abiertos, lo dejan sin corriente. Donde el nodo se reparte termina su paño: el interruptor
   * que está al otro lado de una derivación es de otro circuito y no dice nada de este.
   * @param {Object} disconnector
   * @param {import('./network-model.js').NetworkModel} networkModel
   * @returns {Array<Object>}
   */
  findSeriesBreakers(disconnector, networkModel) {
    return enSerie(networkModel, disconnector).filter(c => c.type === ComponentType.CIRCUIT_BREAKER);
  }
}
