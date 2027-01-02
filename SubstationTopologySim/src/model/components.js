/**
 * Components Model - SubstationTopologySim
 * Definiciones, fábricas, estados operacionales y terminales eléctricos.
 */

export const ComponentType = Object.freeze({
  BUSBAR: 'BUSBAR',
  CIRCUIT_BREAKER: 'CIRCUIT_BREAKER',
  DISCONNECTOR: 'DISCONNECTOR',
  TRANSFORMER: 'TRANSFORMER',
  FEEDER_LOAD: 'FEEDER_LOAD',
  SOURCE: 'SOURCE',
  CURRENT_TRANSFORMER: 'CURRENT_TRANSFORMER', // TC
  VOLTAGE_TRANSFORMER: 'VOLTAGE_TRANSFORMER', // TP
  SURGE_ARRESTER: 'SURGE_ARRESTER',           // pararrayos
  EARTH_SWITCH: 'EARTH_SWITCH'                // cuchilla de puesta a tierra
});

/** Nombre corriente de cada equipo. */
export const TYPE_NAMES = Object.freeze({
  BUSBAR: 'Barra',
  CIRCUIT_BREAKER: 'Interruptor de potencia',
  DISCONNECTOR: 'Seccionador',
  TRANSFORMER: 'Transformador de poder',
  FEEDER_LOAD: 'Alimentador',
  SOURCE: 'Llegada o generación',
  CURRENT_TRANSFORMER: 'Transformador de corriente',
  VOLTAGE_TRANSFORMER: 'Transformador de potencial',
  SURGE_ARRESTER: 'Pararrayos',
  EARTH_SWITCH: 'Cuchilla de puesta a tierra'
});

/**
 * Equipos por los que el conductor pasa de largo: miden, protegen o aterrizan, pero no cortan. Su estado no interrumpe el paso; la cuchilla de
 * tierra parte abierta, y cerrada deja el conductor unido a la malla.
 */
export const isPassThrough = (type) => [ComponentType.CURRENT_TRANSFORMER, ComponentType.VOLTAGE_TRANSFORMER, ComponentType.SURGE_ARRESTER, ComponentType.EARTH_SWITCH].includes(type);

/** MW de un consumo. Un banco de reactivos se mide en MVAr: no consume ni deja energía sin suministrar. */
export const activePower = (load) => (load.properties?.reactive ? 0 : load.properties?.ratedPower || 0);

/** ¿Trae tensión al patio? Una fuente, o la red a la que un parque entrega: recibe la energía, pero está viva aunque el parque no genere. */
export const isLiveEnd = (comp) => (comp.type === ComponentType.SOURCE || Boolean(comp.properties?.grid)) && comp.operationalState === OperationalState.CLOSED;

/** Lo que se abre y se cierra con un mando. */
export const isSwitch = (type) => [ComponentType.CIRCUIT_BREAKER, ComponentType.DISCONNECTOR, ComponentType.EARTH_SWITCH].includes(type);

export const OperationalState = Object.freeze({
  CLOSED: 'CLOSED',                 // Cerrado (conduce corriente)
  OPEN: 'OPEN',                     // Abierto (aislamiento galvánico)
  OUT_OF_SERVICE: 'OUT_OF_SERVICE'  // Fuera de servicio / Bloqueo / Mantenimiento
});

const contadores = () => Object.fromEntries(Object.values(ComponentType).map((type) => [type, 1]));
let idCounters = contadores();

/**
 * Resetea los contadores de identificadores.
 */
export function resetComponentCounters() {
  idCounters = contadores();
}

/**
 * Genera un identificador técnico normalizado.
 * @param {string} type
 * @returns {string}
 */
export function generateComponentId(type) {
  const prefixMap = {
    [ComponentType.BUSBAR]: 'BB',
    [ComponentType.CIRCUIT_BREAKER]: 'CB',
    [ComponentType.DISCONNECTOR]: 'DS',
    [ComponentType.TRANSFORMER]: 'TR',
    [ComponentType.FEEDER_LOAD]: 'LD',
    [ComponentType.SOURCE]: 'SRC',
    [ComponentType.CURRENT_TRANSFORMER]: 'TC',
    [ComponentType.VOLTAGE_TRANSFORMER]: 'TP',
    [ComponentType.SURGE_ARRESTER]: 'PR',
    [ComponentType.EARTH_SWITCH]: 'ES'
  };

  const prefix = prefixMap[type] || 'CMP';
  const num = idCounters[type] ? idCounters[type]++ : Date.now();
  return `${prefix}-${num}`;
}

/**
 * Crea un componente eléctrico con su modelo formal de datos.
 * @param {string} type
 * @param {Object} options
 * @returns {Object}
 */
export function createComponent(type, options = {}) {
  const id = options.id || generateComponentId(type);
  const x = options.x ?? 100;
  const y = options.y ?? 100;

  // Parámetros de confiabilidad por defecto (datos preliminares de ingeniería estándar CIGRE / IEEE)
  const defaultReliability = {
    [ComponentType.BUSBAR]: { failureRate: 0.005, mttrHours: 12 },            // 0.005 fallas/año
    [ComponentType.CIRCUIT_BREAKER]: { failureRate: 0.020, mttrHours: 24 },    // 0.02 fallas/año
    [ComponentType.DISCONNECTOR]: { failureRate: 0.008, mttrHours: 8 },        // 0.008 fallas/año
    [ComponentType.TRANSFORMER]: { failureRate: 0.015, mttrHours: 72 },       // 0.015 fallas/año
    [ComponentType.FEEDER_LOAD]: { failureRate: 0.040, mttrHours: 6 },         // 0.04 fallas/año
    [ComponentType.SOURCE]: { failureRate: 0.010, mttrHours: 10 },             // 0.01 fallas/año
    [ComponentType.CURRENT_TRANSFORMER]: { failureRate: 0.002, mttrHours: 24 },
    [ComponentType.VOLTAGE_TRANSFORMER]: { failureRate: 0.003, mttrHours: 24 },
    [ComponentType.SURGE_ARRESTER]: { failureRate: 0.001, mttrHours: 8 },
    [ComponentType.EARTH_SWITCH]: { failureRate: 0.002, mttrHours: 8 }
  }[type] || { failureRate: 0.01, mttrHours: 12 };

  const failureRate = options.failureRate ?? defaultReliability.failureRate;
  const mttrHours = options.mttrHours ?? defaultReliability.mttrHours;
  // mu = 8760 horas/año / MTTR
  const repairRate = mttrHours > 0 ? (8760 / mttrHours) : 8760;
  const availability = repairRate / (failureRate + repairRate);
  const unavailability = 1 - availability;

  // Propiedades eléctricas específicas por tipo
  let dimensions = { width: 60, height: 60 };
  let terminals = [];
  let name = options.name;
  let operationalState = options.operationalState ?? OperationalState.CLOSED;

  switch (type) {
    case ComponentType.BUSBAR:
      dimensions = { width: options.width || 240, height: 16 };
      name = name || `Barra ${id}`;
      // Las barras poseen terminales distribuidos a lo largo del riel
      if (options.terminals && Array.isArray(options.terminals)) {
        terminals = options.terminals;
      } else if (options.terminalCount && options.terminalCount > 0) {
        terminals = [];
        const count = options.terminalCount;
        for (let i = 1; i <= count; i++) {
          terminals.push({
            id: `${id}-t${i}`,
            name: `P${i}`,
            relX: i / (count + 1),
            relY: 0.5
          });
        }
      } else {
        terminals = [
          { id: `${id}-t1`, name: 'P1', relX: 0.2, relY: 0.5 },
          { id: `${id}-t2`, name: 'P2', relX: 0.4, relY: 0.5 },
          { id: `${id}-t3`, name: 'P3', relX: 0.6, relY: 0.5 },
          { id: `${id}-t4`, name: 'P4', relX: 0.8, relY: 0.5 }
        ];
      }
      break;

    case ComponentType.CIRCUIT_BREAKER:
      dimensions = { width: 50, height: 50 };
      name = name || `Int. ${id}`;
      operationalState = options.operationalState ?? OperationalState.CLOSED;
      terminals = [
        { id: `${id}-t1`, name: 'In', relX: 0.5, relY: 0.0 },
        { id: `${id}-t2`, name: 'Out', relX: 0.5, relY: 1.0 }
      ];
      break;

    case ComponentType.DISCONNECTOR:
      dimensions = { width: 50, height: 50 };
      name = name || `Secc. ${id}`;
      operationalState = options.operationalState ?? OperationalState.CLOSED;
      terminals = [
        { id: `${id}-t1`, name: 'In', relX: 0.5, relY: 0.0 },
        { id: `${id}-t2`, name: 'Out', relX: 0.5, relY: 1.0 }
      ];
      break;

    case ComponentType.TRANSFORMER:
      dimensions = { width: 60, height: 80 };
      name = name || `Trafo ${id}`;
      terminals = [
        { id: `${id}-t1`, name: 'Primario', relX: 0.5, relY: 0.0 },
        { id: `${id}-t2`, name: 'Secundario', relX: 0.5, relY: 1.0 }
      ];
      break;

    case ComponentType.FEEDER_LOAD:
      dimensions = { width: 50, height: 60 };
      name = name || `Carga ${id}`;
      // dualFeed: un consumo con dos entradas separadas, como un servidor de doble fuente. Basta una con tensión, y no las une por dentro
      terminals = options.dualFeed
        ? [{ id: `${id}-t1`, name: 'Entrada A', relX: 0.5, relY: 0.0 }, { id: `${id}-t2`, name: 'Entrada B', relX: 0.5, relY: 1.0 }]
        : [{ id: `${id}-t1`, name: 'Alimentación', relX: 0.5, relY: options.flip ? 1.0 : 0.0 }];
      break;

    case ComponentType.SOURCE:
      dimensions = { width: 50, height: 60 };
      name = name || `Red ${id}`;
      terminals = [
        { id: `${id}-t1`, name: 'Salida', relX: 0.5, relY: options.flip ? 0.0 : 1.0 }
      ];
      break;

    case ComponentType.CURRENT_TRANSFORMER:
    case ComponentType.VOLTAGE_TRANSFORMER:
    case ComponentType.SURGE_ARRESTER:
    case ComponentType.EARTH_SWITCH:
      dimensions = { width: 50, height: 36 };
      name = name || `${TYPE_NAMES[type]} ${id}`;
      operationalState = options.operationalState ?? (type === ComponentType.EARTH_SWITCH ? OperationalState.OPEN : OperationalState.CLOSED);
      terminals = [
        { id: `${id}-t1`, name: 'Entrada', relX: 0.5, relY: 0.0 },
        { id: `${id}-t2`, name: 'Salida', relX: 0.5, relY: 1.0 }
      ];
      break;

    default:
      name = name || id;
      terminals = [
        { id: `${id}-t1`, name: 'T1', relX: 0.5, relY: 0.0 },
        { id: `${id}-t2`, name: 'T2', relX: 0.5, relY: 1.0 }
      ];
  }

  return {
    id,
    type,
    name,
    position: { x, y },
    dimensions,
    terminals,
    ...(options.labelSide ? { labelSide: options.labelSide } : {}),
    ...(options.labelDy ? { labelDy: options.labelDy } : {}),
    operationalState,
    isEnergized: options.isEnergized ?? false,
    availability,
    unavailability,
    failureRate,
    repairRate,
    mttrHours,
    properties: {
      voltageLevel: options.voltageLevel || 220, // kV
      ratedCurrent: options.ratedCurrent || 1250, // A
      ratedPower: options.ratedPower || 50,       // MVA / MW
      ...options.properties
    }
  };
}
