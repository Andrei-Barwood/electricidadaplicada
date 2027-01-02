/**
 * EconomicEngine - SubstationTopologySim
 * Motor de análisis tecnoeconómico, evaluación de ciclo de vida (LCC) y costo anualizado comparable (TAC).
 * Estándares: EPRI / IEEE / CIGRE WG C4 / Regulación CNE-CEN (Chile).
 * Modela CAPEX, OPEX, Costo de Falla (CENS) y recuperación de capital (CRF).
 */

import { ComponentType } from './components.js';
import { ReliabilityEngine } from './reliability-engine.js';
import { 
  TOPOLOGY_PRESET_KEYS, 
  TOPOLOGY_PRESETS_METADATA, 
  loadTopologyPreset 
} from './topology-presets.js';

/**
 * Base de costos unitarios de referencia en USD (suministro, montaje electromecánico y puesta en marcha).
 */
export const UNIT_COST_DATABASE = Object.freeze({
  [ComponentType.CIRCUIT_BREAKER]: {
    500: 420000,
    220: 175000,
    110: 105000,
    66: 62000,
    23: 32000,
    default: 175000
  },
  [ComponentType.DISCONNECTOR]: {
    500: 70000,
    220: 32000,
    110: 20000,
    66: 13000,
    23: 7500,
    default: 32000
  },
  [ComponentType.BUSBAR]: {
    // Costo por tramo/posición de barra (incluye aisladores pedestal, conductores tubulares y estructuras)
    costPerUnitWidth: 60, // USD por pixel de ancho en escala del simulador
    baseCost: 20000
  },
  // Pórtico, conductores y herrajes. La medida y los pararrayos de una línea, que antes iban aquí, son equipos aparte: un paño de línea completo
  // cuesta lo mismo que antes, más su cuchilla de tierra
  [ComponentType.SOURCE]: { 500: 51000, 220: 25000, 110: 16000, 66: 10000, 23: 7500, default: 25000 },
  [ComponentType.FEEDER_LOAD]: { 500: 31000, 220: 15000, 110: 9000, 66: 5000, 23: 5500, default: 15000 },
  // Juego de tres fases
  [ComponentType.CURRENT_TRANSFORMER]: { 500: 57000, 220: 27000, 110: 18000, 66: 12000, 23: 6000, default: 27000 },
  [ComponentType.VOLTAGE_TRANSFORMER]: { 500: 51000, 220: 24000, 110: 15000, 66: 9000, 23: 5000, default: 24000 },
  [ComponentType.SURGE_ARRESTER]: { 500: 21000, 220: 9000, 110: 6000, 66: 4000, 23: 1500, default: 9000 },
  [ComponentType.EARTH_SWITCH]: { 500: 15000, 220: 8000, 110: 5000, 66: 3500, 23: 2000, default: 8000 }
});

export const DEFAULT_ECONOMIC_PARAMS = Object.freeze({
  discountRate: 0.07,          // Tasa de descuento anual (7% estándar regulatorio)
  projectLifetimeYears: 30,    // Vida útil del proyecto (30 años)
  vollUsdPerMWh: 2000,         // Costo de la energía no suministrada (Value of Lost Load = 2.000 USD/MWh)
  civilWorksFactor: 0.30,      // Factor de obras civiles, terreno, malla de tierra y BOP (30% sobre equipos)
  controlProtectionFactor: 0.15,// Sistema de control SCADA y protecciones diferenciales (15% sobre equipos)
  opexRate: 0.025              // Costo anual de mantenimiento preventivo y seguros (2.5% del CAPEX total)
});

export class EconomicEngine {
  /**
   * Costo de un equipo según su clase de tensión: la que tiene su mismo nivel o la siguiente hacia arriba. Un equipo de 33 kV se compra en
   * clase 66, y uno de 0,4 kV, en la menor. Sobre 500 kV se usa la de 500.
   * @param {string} type - Tipo de componente
   * @param {number} kv - Tensión nominal en kV
   * @returns {number}
   */
  static costoPorTension(type, kv) {
    const tabla = UNIT_COST_DATABASE[type];
    const clases = Object.keys(tabla).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    return tabla[clases.find((c) => c >= kv) ?? clases[clases.length - 1]] ?? tabla.default;
  }

  /**
   * Calcula el factor de recuperación de capital (CRF).
   * @param {number} rate - Tasa de descuento (ej. 0.07)
   * @param {number} years - Años de vida útil (ej. 30)
   * @returns {number}
   */
  static calculateCRF(rate, years) {
    if (rate <= 0) return 1 / years;
    const factor = Math.pow(1 + rate, years);
    return (rate * factor) / (factor - 1);
  }

  /**
   * Estima el costo de un transformador en función de su potencia nominal y nivel de tensión.
   * @param {number} mva
   * @param {number} primaryKv
   * @returns {number}
   */
  static estimateTransformerCost(mva = 50, primaryKv = 220) {
    // Fórmula empírica EPRI: Costo base = $22.000 * (MVA)^0.75 * KvFactor
    const kvFactor = primaryKv >= 500 ? 1.6 : (primaryKv >= 220 ? 1.25 : 1.0);
    const cost = 22000 * Math.pow(mva, 0.75) * kvFactor;
    return Math.round(cost);
  }

  /**
   * Realiza la evaluación económica completa de una subestación activa.
   * @param {import('./network-model.js').NetworkModel} networkModel
   * @param {Object} [reliabilityResults] - Resultado previo de ReliabilityEngine.analyzeN1Contingencies
   * @param {Object} [customParams] - Parámetros económicos personalizados
   * @returns {Object}
   */
  static calculateEconomics(networkModel, reliabilityResults = null, customParams = {}) {
    const params = { ...DEFAULT_ECONOMIC_PARAMS, ...customParams };
    const components = networkModel.getAllComponents();

    let electromechanicalCost = 0;
    const equipmentBreakdown = [];

    const count = (type) => components.filter(c => c.type === type).length;

    for (const comp of components) {
      const kv = comp.properties?.voltageLevel || 220;
      let cost;

      if (comp.type === ComponentType.BUSBAR) {
        // Un nodo es un tramo corto de conductor sobre aisladores: no lleva los marcos ni los extremos de una barra
        const { baseCost, costPerUnitWidth } = UNIT_COST_DATABASE[ComponentType.BUSBAR];
        cost = (comp.properties?.node ? 0 : baseCost) + (comp.dimensions?.width || 240) * costPerUnitWidth;
      } else if (comp.type === ComponentType.TRANSFORMER) {
        cost = this.estimateTransformerCost(comp.properties?.ratedPower || 50, Math.max(kv, comp.properties?.secondaryVoltage || 0));
      } else {
        cost = UNIT_COST_DATABASE[comp.type] ? this.costoPorTension(comp.type, kv) : 25000;
      }

      electromechanicalCost += cost;
      equipmentBreakdown.push({
        id: comp.id,
        name: comp.name,
        type: comp.type,
        voltageLevel: kv,
        cost
      });
    }

    // Costos complementarios de ingeniería y balance de planta (BOP)
    const civilWorksCost = Math.round(electromechanicalCost * params.civilWorksFactor);
    const controlProtectionCost = Math.round(electromechanicalCost * params.controlProtectionFactor);
    const engineeringManagementCost = Math.round((electromechanicalCost + civilWorksCost) * 0.08);

    // CAPEX Total
    const totalCapexUsd = electromechanicalCost + civilWorksCost + controlProtectionCost + engineeringManagementCost;

    // OPEX Anual (Operación, Mantenimiento preventivo y correctivo, Seguros)
    const annualOpexUsd = Math.round(totalCapexUsd * params.opexRate);

    // Confiabilidad y Costo de Energía No Suministrada (CENS)
    const rel = reliabilityResults || ReliabilityEngine.analyzeN1Contingencies(networkModel);
    const eensMWhYear = rel.totalEensMWhYear;
    const annualCensUsd = Math.round(eensMWhYear * params.vollUsdPerMWh);

    // Factor de Recuperación de Capital y Costo Anualizado Comparable (TAC)
    const crf = this.calculateCRF(params.discountRate, params.projectLifetimeYears);
    const annualizedCapexUsd = Math.round(totalCapexUsd * crf);
    const totalAnnualizedCostUsd = annualizedCapexUsd + annualOpexUsd + annualCensUsd;

    // Costo del Ciclo de Vida (LCC / Valor Presente Neto Total a N años)
    const totalLccUsd = Math.round(totalCapexUsd + ((annualOpexUsd + annualCensUsd) / crf));

    return {
      totalCapexUsd,
      electromechanicalCost,
      civilWorksCost,
      controlProtectionCost,
      engineeringManagementCost,
      annualOpexUsd,
      annualCensUsd,
      eensMWhYear,
      vollUsdPerMWh: params.vollUsdPerMWh,
      discountRate: params.discountRate,
      projectLifetimeYears: params.projectLifetimeYears,
      crf: Number(crf.toFixed(4)),
      annualizedCapexUsd,
      totalAnnualizedCostUsd,
      totalLccUsd,
      counts: {
        circuitBreakers: count(ComponentType.CIRCUIT_BREAKER),
        disconnectors: count(ComponentType.DISCONNECTOR),
        transformers: count(ComponentType.TRANSFORMER),
        busbars: components.filter(c => c.type === ComponentType.BUSBAR && !c.properties?.node).length,
        sources: count(ComponentType.SOURCE),
        feeders: count(ComponentType.FEEDER_LOAD),
        currentTransformers: count(ComponentType.CURRENT_TRANSFORMER),
        voltageTransformers: count(ComponentType.VOLTAGE_TRANSFORMER),
        surgeArresters: count(ComponentType.SURGE_ARRESTER),
        earthSwitches: count(ComponentType.EARTH_SWITCH),
        totalAssets: components.length
      },
      equipmentBreakdown
    };
  }

  /**
   * Ejecuta un Benchmark Tecnoeconómico integral comparando las 18 topologías normalizadas.
   * @param {import('./network-model.js').NetworkModel} networkModel
   * @param {Object} [customParams]
   * @returns {Array<Object>}
   */
  static benchmarkAllTopologiesEconomics(networkModel, customParams = {}) {
    const keys = Object.values(TOPOLOGY_PRESET_KEYS);
    const results = [];

    const backupJson = networkModel.toJSON();

    for (const key of keys) {
      const meta = TOPOLOGY_PRESETS_METADATA[key];
      loadTopologyPreset(networkModel, key);

      const rel = ReliabilityEngine.analyzeN1Contingencies(networkModel);
      const econ = this.calculateEconomics(networkModel, rel, customParams);

      results.push({
        key,
        name: meta.name,
        standard: meta.standard,
        reliabilityLevel: meta.reliabilityLevel,
        satisfiesN1: rel.satisfiesN1Criterion,
        totalCapexUsd: econ.totalCapexUsd,
        annualOpexUsd: econ.annualOpexUsd,
        annualCensUsd: econ.annualCensUsd,
        eensMWhYear: rel.totalEensMWhYear,
        totalAnnualizedCostUsd: econ.totalAnnualizedCostUsd,
        totalLccUsd: econ.totalLccUsd,
        equipmentCounts: econ.counts
      });
    }

    // Restaurar estado previo
    if (backupJson.components.length > 0) {
      networkModel.fromJSON(backupJson);
    } else {
      loadTopologyPreset(networkModel, TOPOLOGY_PRESET_KEYS.SINGLE_BUS);
    }

    // Ordenar por Costo Total Anualizado TAC (más eficiente primero)
    results.sort((a, b) => a.totalAnnualizedCostUsd - b.totalAnnualizedCostUsd);

    return results;
  }
}
