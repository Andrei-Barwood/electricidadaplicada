/**
 * LaminaA1 - SubstationTopologySim
 * El proyecto de la subestación en el formato que pide laminas.js: de ahí salen el PDF A1, el DXF escrito con ezdxf y la planilla de conexionado.
 * Dibuja el estado que tiene el patio en ese momento (proyecto-a1.js) y resume contingencias N-1 y costo de ciclo de vida.
 */

import { TopologyValidator } from './topology-validator.js';
import { ReliabilityEngine } from './reliability-engine.js';
import { EconomicEngine } from './economic-engine.js';
import { tensionEn } from './patio-real.js';
import { CAPAS, capaDe, colorDe, fichasDe, hojasProyecto } from './proyecto-a1.js';

const numero = (v, d = 0) => Number(v).toLocaleString('es-CL', { maximumFractionDigits: d });

/** Tablas de esquema, confiabilidad y costos. */
export function tablasUnifilar(networkModel, meta, parametros) {
  const red = TopologyValidator.analyze(networkModel);
  const n1 = ReliabilityEngine.analyzeN1Contingencies(networkModel), eco = EconomicEngine.calculateEconomics(networkModel, n1, parametros);
  const cargas = red.suppliedLoads.length + red.unsuppliedLoads.length, dato = (titulo, filas) => ({ titulo, cols: [['Dato', 74], ['Valor', 130]], filas });
  const usd = (v) => `USD ${numero(v)}`, criticas = n1.contingencies.filter((c) => c.lostPowerMW > 0);

  return [
    dato('Esquema', [...(meta ? [['Esquema de partida', meta.name], ['Norma', meta.standard]] : []), ['Cargas alimentadas', `${red.suppliedLoads.length} de ${cargas}, ${numero(n1.baselineSuppliedPowerMW, 1)} MW`]]),
    dato('Confiabilidad', [
      ['Criterio N-1', n1.satisfiesN1Criterion ? 'Cumple' : `No cumple: ${n1.criticalContingenciesCount} de ${n1.evaluatedAssetsCount} fallas son críticas`],
      ['Energía no suministrada (EENS)', `${numero(n1.totalEensMWhYear, 1)} MWh al año`], ['Horas con pérdida de carga (LOLE)', `${numero(n1.totalLoleHoursYear, 2)} h al año`]
    ]),
    ...(criticas.length ? [{
      titulo: criticas.length > 10 ? 'Las 10 fallas simples más graves' : 'Fallas simples que dejan carga sin servicio', cols: [['Equipo que falla', 100], ['Se pierde', 36, true], ['EENS', 68, true]],
      filas: criticas.slice(0, 10).map((c) => [c.assetName, `${numero(c.lostPowerMW, 1)} MW`, `${numero(c.eensMWhYear, 1)} MWh al año`])
    }] : []),
    dato('Costo de ciclo de vida', [
      ['Inversión (CAPEX)', usd(eco.totalCapexUsd)], ['Operación y mantenimiento (OPEX)', `${usd(eco.annualOpexUsd)} al año`], ['Energía no suministrada (CENS)', `${usd(eco.annualCensUsd)} al año`],
      ['Costo anual total (TAC)', usd(eco.totalAnnualizedCostUsd)], ['Costo de ciclo de vida (LCC)', usd(eco.totalLccUsd)], ['Supuestos', `${numero(eco.projectLifetimeYears)} años, tasa de ${numero(eco.discountRate * 100, 1)} %, ${usd(eco.vollUsdPerMWh)}/MWh`]
    ])
  ];
}

/** Lo que pide Laminas.conectar: el proyecto completo, o { falta } si no hay nada que dibujar. plantilla es la topología de partida, sin cambios. */
export function laminaA1(networkModel, { meta = null, clave = 'subestacion', parametros = {}, fecha, plantilla = null, interlocking = null, Conexionado } = {}) {
  const componentes = networkModel.getAllComponents();
  if (!componentes.length) return { falta: 'El plano está vacío. Agrega equipos o elige una topología para exportarla.' };

  const niveles = [...new Set(componentes.flatMap((c) => c.terminals.map((t) => tensionEn(c, t.id))))].sort((a, b) => b - a), fichas = fichasDe(networkModel);
  const { hojas, planilla } = hojasProyecto(networkModel, { fichas, plantilla, interlocking, Conexionado, tablas: tablasUnifilar(networkModel, meta, parametros) });
  return {
    proyecto: meta ? `Subestación. ${meta.name}` : 'Subestación', destino: 'Subestación eléctrica', archivo: `subestacion-${clave.toLowerCase().replace(/_/g, '-')}`, fecha,
    capas: { ...CAPAS, ...Object.fromEntries(niveles.map((kv) => [capaDe(kv), [colorDe(kv), 0.35]])) }, hojas, planilla
  };
}
