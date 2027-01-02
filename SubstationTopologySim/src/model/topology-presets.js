/**
 * TopologyPresets - SubstationTopologySim
 * Definición, modelado y cargador de 18 topologías estándar de subestaciones eléctricas.
 * Abarca esquemas de Transmisión (AT/EAT), Distribución (MT), Generación Renovable e Industria Crítica.
 * Las plantillas están en plantillas.js, paño por paño. Normas: RPTD N°10 y N°15 (D.S. 109), IEC 61936-1, IEC 62271 e IEEE C37.2.
 */

import { PLANTILLAS } from './plantillas.js';

export const TOPOLOGY_CATEGORIES = Object.freeze({
  TRANSMISSION: { id: 'TRANSMISSION', label: 'Transmisión AT / EAT', icon: '⚡' },
  DISTRIBUTION: { id: 'DISTRIBUTION', label: 'Distribución MT', icon: '🏙️' },
  GENERATION_INDUSTRY: { id: 'GENERATION_INDUSTRY', label: 'Renovables & Industria', icon: '🏭' }
});

export const TOPOLOGY_PRESET_KEYS = Object.freeze({
  // --- Grupo A: Transmisión AT / EAT (9 Esquemas) ---
  SINGLE_BUS: 'SINGLE_BUS',
  MAIN_TRANSFER: 'MAIN_TRANSFER',
  SECTIONALIZED_BUS: 'SECTIONALIZED_BUS',
  DOUBLE_BUS_SINGLE_BREAKER: 'DOUBLE_BUS_SINGLE_BREAKER',
  DOUBLE_BUS_TRANSFER: 'DOUBLE_BUS_TRANSFER',
  RING_BUS: 'RING_BUS',
  RING_BUS_6CB: 'RING_BUS_6CB',
  BREAKER_AND_A_HALF: 'BREAKER_AND_A_HALF',
  DOUBLE_BUS_DOUBLE_BREAKER: 'DOUBLE_BUS_DOUBLE_BREAKER',

  // --- Grupo B: Distribución MT y Compactas (5 Esquemas) ---
  H_SCHEME_BRIDGE: 'H_SCHEME_BRIDGE',
  LINE_BRIDGE: 'LINE_BRIDGE',
  DUAL_RADIAL: 'DUAL_RADIAL',
  OPEN_RING_DISTRIBUTION: 'OPEN_RING_DISTRIBUTION',
  GIS_COMPACT: 'GIS_COMPACT',

  // --- Grupo C: Generación, Renovables e Industria (4 Esquemas) ---
  SOLAR_PV_COLLECTOR: 'SOLAR_PV_COLLECTOR',
  WIND_FARM_EVACUATION: 'WIND_FARM_EVACUATION',
  HEAVY_INDUSTRIAL: 'HEAVY_INDUSTRIAL',
  MISSION_CRITICAL_DATA_CENTER: 'MISSION_CRITICAL_DATA_CENTER'
});

export const TOPOLOGY_PRESETS_METADATA = Object.freeze({
  // ==========================================
  // GRUPO A: TRANSMISIÓN AT / EAT
  // ==========================================
  [TOPOLOGY_PRESET_KEYS.SINGLE_BUS]: {
    key: TOPOLOGY_PRESET_KEYS.SINGLE_BUS,
    category: TOPOLOGY_CATEGORIES.TRANSMISSION.id,
    name: 'Barra Simple',
    englishName: 'Single Bus Scheme',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 220,
    description: 'Esquema elemental con una única barra colectora a la que se conectan todos los circuitos. Presenta la mínima inversión en aparamenta, pero carece de flexibilidad: una falla en la barra interrumpe el suministro a toda la subestación.',
    advantages: [
      'Menor costo inicial de inversión (CAPEX mínimo)',
      'Espacio físico reducido y control simple',
      'Fácil comprensión operativa y mantenimiento básico'
    ],
    disadvantages: [
      'Sin redundancia: falla de barra desenergiza la subestación completa',
      'Mantenimiento de cualquier interruptor exige desconectar la salida asociada',
      'Dificultad de ampliación futura sin cortes de servicio'
    ],
    reliabilityLevel: 'Baja',
    relativeCost: 1.0,
    badgeColor: '#38bdf8'
  },

  [TOPOLOGY_PRESET_KEYS.MAIN_TRANSFER]: {
    key: TOPOLOGY_PRESET_KEYS.MAIN_TRANSFER,
    category: TOPOLOGY_CATEGORIES.TRANSMISSION.id,
    name: 'Barra Principal y Transferencia',
    englishName: 'Main and Transfer Bus',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 220,
    description: 'Incorpora una barra de transferencia auxiliar y un interruptor de acoplamiento (Bus Tie). Permite realizar mantenimiento a cualquier interruptor de posición transfiriendo la conducción al interruptor de transferencia sin interrumpir el suministro.',
    advantages: [
      'Mantenimiento de interruptores sin desconectar líneas o transformadores',
      'Costo moderado con sustancial mejora de disponibilidad respecto a barra simple',
      'Uso eficiente de un único interruptor comodín para toda la subestación'
    ],
    disadvantages: [
      'Falla en la barra principal desenergiza todos los circuitos',
      'Complejidad adicional en enclavamientos de seccionadores de bypass',
      'Requiere bahía dedicada de acoplamiento de barras'
    ],
    reliabilityLevel: 'Media',
    relativeCost: 1.3,
    badgeColor: '#818cf8'
  },

  [TOPOLOGY_PRESET_KEYS.SECTIONALIZED_BUS]: {
    key: TOPOLOGY_PRESET_KEYS.SECTIONALIZED_BUS,
    category: TOPOLOGY_CATEGORIES.TRANSMISSION.id,
    name: 'Barra Seccionada / Partida',
    englishName: 'Sectionalized Bus Scheme',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 220,
    description: 'Divide la barra principal en dos o más secciones mediante un interruptor de partición flanqueado por seccionadores. Permite aislar una sección ante fallas o mantenimiento preservando la continuidad en la otra mitad de la subestación.',
    advantages: [
      'Confinamiento de fallas: una falla en barra solo afecta a su sección',
      'Flexibilidad para operar en dos subsistemas independientes o acoplados',
      'Excelente relación costo/beneficio para subestaciones medianas'
    ],
    disadvantages: [
      'Pérdida parcial de cargas si se pierde la fuente de la sección afectada',
      'Requiere coordinación de protecciones direccionales en el enlace de sección'
    ],
    reliabilityLevel: 'Media-Alta',
    relativeCost: 1.25,
    badgeColor: '#34d399'
  },

  [TOPOLOGY_PRESET_KEYS.DOUBLE_BUS_SINGLE_BREAKER]: {
    key: TOPOLOGY_PRESET_KEYS.DOUBLE_BUS_SINGLE_BREAKER,
    category: TOPOLOGY_CATEGORIES.TRANSMISSION.id,
    name: 'Doble Barra con Acoplamiento',
    englishName: 'Double Bus Single Breaker (Bus Tie)',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 220,
    description: 'Dispone de dos barras independientes (Barra 1 y Barra 2) unidas por una bahía de acoplamiento (Bus Tie). Cada circuito dispone de dos seccionadores selectores que permiten conectarlo a cualquiera de las dos barras sin cortar el servicio.',
    advantages: [
      'Permite limpiar o reparar una barra transfiriendo todos los circuitos a la otra',
      'Posibilidad de segregar cargas críticas y cargas industriales en barras distintas',
      'Operación muy flexible y estándar en sistemas interconectados'
    ],
    disadvantages: [
      'Mantenimiento del interruptor de línea exige desconectar su posición',
      'Riesgo operativo ante maniobras erróneas de seccionadores selectores'
    ],
    reliabilityLevel: 'Alta',
    relativeCost: 1.45,
    badgeColor: '#2dd4bf'
  },

  [TOPOLOGY_PRESET_KEYS.DOUBLE_BUS_TRANSFER]: {
    key: TOPOLOGY_PRESET_KEYS.DOUBLE_BUS_TRANSFER,
    category: TOPOLOGY_CATEGORIES.TRANSMISSION.id,
    name: 'Doble Barra con Transferencia (Triple Barra)',
    englishName: 'Double Bus with Transfer Bus',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 220,
    description: 'Combina las ventajas de la doble barra colectora con una tercera barra auxiliar de transferencia. Permite realizar mantenimiento a cualquier barra y a cualquier interruptor sin interrupción de suministro.',
    advantages: [
      'Máxima flexibilidad de conmutación en subestaciones nodales',
      'Mantenimiento de interruptores y de barras sin deslastre de carga',
      'Aislamiento de fallas con múltiples rutas de energización'
    ],
    disadvantages: [
      'Elevada inversión inicial en barras y seccionadores (4 seccionadores por posición)',
      'Complejidad en lógica de enclavamientos y diferencial de barras triple'
    ],
    reliabilityLevel: 'Muy Alta',
    relativeCost: 1.65,
    badgeColor: '#60a5fa'
  },

  [TOPOLOGY_PRESET_KEYS.RING_BUS]: {
    key: TOPOLOGY_PRESET_KEYS.RING_BUS,
    category: TOPOLOGY_CATEGORIES.TRANSMISSION.id,
    name: 'Barra en Anillo (4 Interruptores)',
    englishName: 'Ring Bus Scheme (4-CB)',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 220,
    description: 'Los interruptores se interconectan en un circuito cerrado poligonal (anillo de 4 lados). Cada circuito se conecta entre dos interruptores contiguos, permitiendo aislar cualquier interruptor sin interrumpir ningún circuito alimentado (Criterio N-1).',
    advantages: [
      'Cumple criterio N-1: la apertura de cualquier interruptor mantiene el 100% de cargas',
      'Sin barras colectoras convencionales: no existe el concepto de falla de barra catastrófica',
      'Uso eficiente de 1 interruptor por circuito con alta confiabilidad'
    ],
    disadvantages: [
      'Si el anillo se abre por falla, se pierde la redundancia de lazo',
      'Dificultad de expansión más allá de 6 o 8 posiciones sin reconfiguración',
      'Coordinación de protecciones diferencial de línea y sobrecorriente compleja'
    ],
    reliabilityLevel: 'Muy Alta',
    relativeCost: 1.4,
    badgeColor: '#a78bfa'
  },

  [TOPOLOGY_PRESET_KEYS.RING_BUS_6CB]: {
    key: TOPOLOGY_PRESET_KEYS.RING_BUS_6CB,
    category: TOPOLOGY_CATEGORIES.TRANSMISSION.id,
    name: 'Barra en Anillo Ampliado (6 Interruptores)',
    englishName: 'Ring Bus Scheme (6-CB)',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 220,
    description: 'Evolución hexagonal del anillo con 6 interruptores de potencia, 2 acometidas de red y 4 posiciones de salida de gran capacidad. Ofrece mayor capacidad de evacuación conservando la resiliencia N-1.',
    advantages: [
      'Mayor capacidad de conexión de circuitos manteniendo inmunidad N-1',
      'Aislamiento de interruptores sin desconectar líneas ni transformadores',
      'Bajo impacto de contingencias y excelente desempeño dinámico'
    ],
    disadvantages: [
      'Un doble disparo simultáneo divide el anillo en dos islas',
      'Mayor longitud de conductores de interconexión y patio de llaves amplio'
    ],
    reliabilityLevel: 'Muy Alta',
    relativeCost: 1.55,
    badgeColor: '#c084fc'
  },

  [TOPOLOGY_PRESET_KEYS.BREAKER_AND_A_HALF]: {
    key: TOPOLOGY_PRESET_KEYS.BREAKER_AND_A_HALF,
    category: TOPOLOGY_CATEGORIES.TRANSMISSION.id,
    name: 'Interruptor y Medio (1 1/2 CB)',
    englishName: 'Breaker-and-a-Half Scheme',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 220,
    description: 'Configuración estándar en subestaciones troncales de transmisión (220 kV y 500 kV). Dispone de dos barras principales y calles de 3 interruptores para alimentar 2 circuitos (1.5 interruptores por circuito), garantizando máxima continuidad ante fallas o mantenimiento.',
    advantages: [
      'Cualquier interruptor puede salir a mantenimiento sin perturbar ningún circuito',
      'Una falla en cualquiera de las dos barras principales no interrumpe ninguna carga',
      'Máxima flexibilidad operacional y confiabilidad del sistema interconectado'
    ],
    disadvantages: [
      'Elevada inversión inicial en aparamenta (3 interruptores por cada 2 bahías)',
      'Mayor área de implantación física en patio de alta tensión',
      'Sistemas de control y protección diferencial de barras duplicados'
    ],
    reliabilityLevel: 'Máxima',
    relativeCost: 1.7,
    badgeColor: '#f87171'
  },

  [TOPOLOGY_PRESET_KEYS.DOUBLE_BUS_DOUBLE_BREAKER]: {
    key: TOPOLOGY_PRESET_KEYS.DOUBLE_BUS_DOUBLE_BREAKER,
    category: TOPOLOGY_CATEGORIES.TRANSMISSION.id,
    name: 'Doble Barra con Doble Interruptor',
    englishName: 'Double Bus Double Breaker',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 220,
    description: 'Configuración de redundancia física absoluta. Cuenta con dos barras principales independientes y dos interruptores completos dedicados a cada posición o circuito. Empleada en centrales generadoras nucleares o nodos críticos de extrema seguridad.',
    advantages: [
      'Aislamiento total e independiente de barras y de interruptores',
      'Maniobras operativas de transferencia instantáneas sin riesgo',
      'Disponibilidad del 99.99% en barras y circuitos de potencia'
    ],
    disadvantages: [
      'Máximo costo de capital (CAPEX) y espacio de patio',
      '2 interruptores por cada circuito conectado (el doble de aparamenta que barra simple)',
      'Mayor costo anual de mantenimiento preventivo (OPEX)'
    ],
    reliabilityLevel: 'Extrema',
    relativeCost: 1.95,
    badgeColor: '#e879f9'
  },

  // ==========================================
  // GRUPO B: DISTRIBUCIÓN MT Y COMPACTAS
  // ==========================================
  [TOPOLOGY_PRESET_KEYS.H_SCHEME_BRIDGE]: {
    key: TOPOLOGY_PRESET_KEYS.H_SCHEME_BRIDGE,
    category: TOPOLOGY_CATEGORIES.DISTRIBUTION.id,
    name: 'Subestación Puente en H (H-Scheme)',
    englishName: 'H-Configuration / Bridge Substation',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 66,
    description: 'Configuración clásica en H con 2 líneas de entrada, 2 transformadores reductores y una rama transversal de puente con interruptor central. Permite alimentar ambos transformadores desde cualquiera de las líneas.',
    advantages: [
      'Diseño compacto y eficiente para subestaciones transformadoras de distribución',
      'Excelente balance costo-confiabilidad con mínimo número de interruptores',
      'Permite aislar cualquier línea sin perder capacidad de transformación'
    ],
    disadvantages: [
      'Falla en el transformador exige conmutación manual o automática del puente',
      'Flexibilidad limitada frente a esquemas de barra completa'
    ],
    reliabilityLevel: 'Media-Alta',
    relativeCost: 1.15,
    badgeColor: '#fbbf24'
  },

  [TOPOLOGY_PRESET_KEYS.LINE_BRIDGE]: {
    key: TOPOLOGY_PRESET_KEYS.LINE_BRIDGE,
    category: TOPOLOGY_CATEGORIES.DISTRIBUTION.id,
    name: 'Puente de Línea con Seccionamiento',
    englishName: 'Line Bridge Scheme',
    standard: 'RPTD N°10 / IEC 61936-1',
    voltageLevel: 66,
    description: 'Variante del esquema puente donde la rama transversal se ubica en el lado de llegada de líneas con interruptores dedicados a los transformadores. Ideal para subestaciones en antena o derivación en T.',
    advantages: [
      'Protección selectiva directa sobre los transformadores de potencia',
      'Bajo costo de ingeniería y construcción rápida',
      'Despeje expedito de fallas en cables o líneas de llegada'
    ],
    disadvantages: [
      'La falla de línea corta una de las ramas primarias',
      'Menor flexibilidad para mantenimiento de interruptores primarios'
    ],
    reliabilityLevel: 'Media',
    relativeCost: 1.10,
    badgeColor: '#f59e0b'
  },

  [TOPOLOGY_PRESET_KEYS.DUAL_RADIAL]: {
    key: TOPOLOGY_PRESET_KEYS.DUAL_RADIAL,
    category: TOPOLOGY_CATEGORIES.DISTRIBUTION.id,
    name: 'Doble Radial con Transferencia (ATS)',
    englishName: 'Dual Radial with Auto-Transfer',
    standard: 'IEEE 242 / IEC 60364',
    voltageLevel: 23,
    description: 'Dos acometidas de red alimentan independientemente dos semibarras de media tensión acopladas por un interruptor de enlace normalmente abierto (N.O. Tie) con lógica de transferencia automática de carga (ATS).',
    advantages: [
      'Continuidad de servicio casi instantánea ante pérdida de una fuente primaria',
      'Independencia galvánica en operación normal (bajo nivel de cortocircuito)',
      'Estándar por excelencia en hospitales, centros de bombeo e infraestructura urbana'
    ],
    disadvantages: [
      'Cada transformador/fuente debe sobredimensionarse para asumir la carga total',
      'Requiere lógica de control ATS confiable para evitar cierre en falla'
    ],
    reliabilityLevel: 'Alta',
    relativeCost: 1.25,
    badgeColor: '#10b981'
  },

  [TOPOLOGY_PRESET_KEYS.OPEN_RING_DISTRIBUTION]: {
    key: TOPOLOGY_PRESET_KEYS.OPEN_RING_DISTRIBUTION,
    category: TOPOLOGY_CATEGORIES.DISTRIBUTION.id,
    name: 'Distribución en Bucle Abierto',
    englishName: 'Open Ring Distribution Scheme',
    standard: 'IEC 62271-200',
    voltageLevel: 23,
    description: 'Alimentadores de media tensión interconectados en anillo pero operados con un punto de frontera normalmente abierto (N.O.). Permite reconfigurar el flujo y aislar tramos fallados en pocos segundos.',
    advantages: [
      'Fácil localización y aislamiento de fallas de cable subterráneo',
      'Protecciones sencillas no direccionales durante operación radial abierta',
      'Reconfiguración automatizada vía SCADA o telemando'
    ],
    disadvantages: [
      'Interrupción momentánea durante la conmutación del punto abierto',
      'Caídas de tensión acumuladas en colas de línea largas'
    ],
    reliabilityLevel: 'Media-Alta',
    relativeCost: 1.20,
    badgeColor: '#06b6d4'
  },

  [TOPOLOGY_PRESET_KEYS.GIS_COMPACT]: {
    key: TOPOLOGY_PRESET_KEYS.GIS_COMPACT,
    category: TOPOLOGY_CATEGORIES.DISTRIBUTION.id,
    name: 'Subestación Encapsulada GIS (SF6)',
    englishName: 'Gas-Insulated Switchgear Substation',
    standard: 'RPTD N°10 / IEC 62271-203',
    voltageLevel: 110,
    description: 'Subestación compacta con aislamiento integral en gas SF6. Implementa un esquema de doble barra colectora en un área física menor al 25% de una subestación convencional en aire (AIS), inmune a la polución ambiental. Como los contactos van dentro del gas, el corte a la vista se reemplaza por un indicador enclavado con la posición del seccionador.',
    advantages: [
      'Huella de implantación extremadamente reducida (ideal para ciudades y cavernas)',
      'Inmune a niebla salina, polvo desértico, sismos e inundaciones superficiales',
      'Intervalos de mantenimiento preventivo muy prolongados (alta disponibilidad)'
    ],
    disadvantages: [
      'Mayor costo inicial de adquisición de equipos (CAPEX elevado en aparamenta)',
      'Protocolos estrictos de manejo ambiental y detección de fugas de gas SF6',
      'Tiempos de reparación de bahía más prolongados ante fallas internas'
    ],
    reliabilityLevel: 'Muy Alta',
    relativeCost: 1.80,
    badgeColor: '#3b82f6'
  },

  // ==========================================
  // GRUPO C: GENERACIÓN, RENOVABLES E INDUSTRIA
  // ==========================================
  [TOPOLOGY_PRESET_KEYS.SOLAR_PV_COLLECTOR]: {
    key: TOPOLOGY_PRESET_KEYS.SOLAR_PV_COLLECTOR,
    category: TOPOLOGY_CATEGORIES.GENERATION_INDUSTRY.id,
    name: 'Colectora Solar Fotovoltaica',
    englishName: 'Solar PV Plant Collector Substation',
    standard: 'IEEE 2800 / IEC TS 62738',
    voltageLevel: 110,
    description: 'Diseño para plantas solares a gran escala. Múltiples circuitos colectores de inversores fotovoltaicos en 23 kV confluyen a una barra colectora de media tensión que alimenta un transformador elevador principal hacia la red troncal de 110 kV.',
    advantages: [
      'Agrupación modular de bloques inversores con protección dedicada',
      'Interruptor principal de máquina (GSU) con sincronización automática',
      'Medición de inyección neta fiscal y monitoreo armónico centralizado'
    ],
    disadvantages: [
      'La falla del transformador elevador único detiene la evacuación total del parque',
      'Flujo de potencia unidireccional inverso con sobretensiones diurnas'
    ],
    reliabilityLevel: 'Media-Alta',
    relativeCost: 1.35,
    badgeColor: '#eab308'
  },

  [TOPOLOGY_PRESET_KEYS.WIND_FARM_EVACUATION]: {
    key: TOPOLOGY_PRESET_KEYS.WIND_FARM_EVACUATION,
    category: TOPOLOGY_CATEGORIES.GENERATION_INDUSTRY.id,
    name: 'Evacuación de Parque Eólico',
    englishName: 'Wind Farm Evacuation Substation',
    standard: 'IEEE 2800 / IEC 61400-21-1',
    voltageLevel: 220,
    description: 'Subestación elevadora de 33 kV a 220 kV para parques eólicos. Incluye barra colectora para circuitos de aerogeneradores, bahía de compensación reactiva rápida (STATCOM/condensadores) y salida en alta tensión.',
    advantages: [
      'Integración de soporte de tensión y cumplimiento del código de red (Fault Ride-Through)',
      'Compensación dinámica de energía reactiva en barra de 33 kV',
      'Evacuación eficiente de bloques de potencia variable'
    ],
    disadvantages: [
      'Exposición a transitorios de maniobra de alta frecuencia por cables submarinos/subterráneos',
      'Requiere filtros dedicados de resonancia armónica'
    ],
    reliabilityLevel: 'Alta',
    relativeCost: 1.50,
    badgeColor: '#14b8a6'
  },

  [TOPOLOGY_PRESET_KEYS.HEAVY_INDUSTRIAL]: {
    key: TOPOLOGY_PRESET_KEYS.HEAVY_INDUSTRIAL,
    category: TOPOLOGY_CATEGORIES.GENERATION_INDUSTRY.id,
    name: 'Industrial Pesada Minera / Siderúrgica',
    englishName: 'Heavy Industrial Mining Substation',
    standard: 'IEEE 141 (Red Book) / IEEE 493',
    voltageLevel: 220,
    description: 'Doble acometida en 220 kV con dos transformadores reductores (220/23 kV) y barra partida para aislar cargas altamente perturbadoras (molinos SAG, hornos de arco) de servicios esenciales.',
    advantages: [
      'Excelente mitigación de fluctuaciones de tensión (flicker y huecos)',
      'La salida de una línea o de un transformador no detiene la planta: el otro grupo toma las dos barras',
      'Una falla en una barra de 23 kV deja fuera solo a su proceso'
    ],
    disadvantages: [
      'Alta inversión en capacidad de cortocircuito y aparamenta reforzada',
      'Requiere transformadores con cambiador de tomas bajo carga (OLTC) de alta velocidad'
    ],
    reliabilityLevel: 'Muy Alta',
    relativeCost: 1.75,
    badgeColor: '#f97316'
  },

  [TOPOLOGY_PRESET_KEYS.MISSION_CRITICAL_DATA_CENTER]: {
    key: TOPOLOGY_PRESET_KEYS.MISSION_CRITICAL_DATA_CENTER,
    category: TOPOLOGY_CATEGORIES.GENERATION_INDUSTRY.id,
    name: 'Data Center Tier IV (Topología 2N)',
    englishName: 'Mission-Critical Tier IV Substation',
    standard: 'Uptime Institute Tier IV / TIA-942',
    voltageLevel: 23,
    description: 'Topología 2N con redundancia activa simultánea de extremo a extremo. Dos acometidas eléctricas de redes públicas distintas, respaldo local de grupos electrógenos diésel y barras independientes tolerantes a cualquier falla sin caída de servidores.',
    advantages: [
      'Tolerancia a fallas activa absoluta: ningún evento individual interrumpe los servidores IT',
      'Mantenimiento concurrente en cualquier activo de la cadena eléctrica sin pérdida de servicio',
      'Disponibilidad proyectada del 99.995% (tiempo de inactividad menor a 26 minutos/año)'
    ],
    disadvantages: [
      'Inversión inicial muy cuantiosa: 100% de sobredimensionamiento por camino redundante',
      'Lógica de sincronismo de generadores y transferencias de alta complejidad'
    ],
    reliabilityLevel: 'Extrema',
    relativeCost: 1.90,
    badgeColor: '#ec4899'
  }
});

/**
 * Una topología lista para cargar, con sus equipos nuevos, sus ramas y las etapas de su montaje.
 * @param {string} presetKey
 * @returns {{ components: Array<Object>, connections: Array<Object>, etapas: Array<Object> }}
 */
export function buildTopology(presetKey) {
  const build = PLANTILLAS[presetKey];
  if (!build) {
    throw new Error(`[TopologyPresets] Topología predefinida '${presetKey}' no reconocida.`);
  }
  return build();
}

/**
 * Carga una topología predefinida en el NetworkModel activo.
 * @param {import('./network-model.js').NetworkModel} networkModel
 * @param {string} presetKey
 * @returns {{ metadata: Object, componentsCount: number, connectionsCount: number }}
 */
export function loadTopologyPreset(networkModel, presetKey) {
  const { components, connections } = buildTopology(presetKey);
  const metadata = TOPOLOGY_PRESETS_METADATA[presetKey];

  networkModel.load({ components, connections });

  networkModel.eventBus?.emit('preset:loaded', {
    presetKey,
    metadata,
    componentsCount: components.length,
    connectionsCount: connections.length
  });

  return {
    metadata,
    componentsCount: components.length,
    connectionsCount: connections.length
  };
}
