/**
 * LaminaA1 - SubstationTopologySim
 * Unifilar de la subestación y sus tablas, en el formato que pide laminas.js: de ahí salen el PDF A1 y el DXF escrito con ezdxf.
 * Dibuja el estado que tiene el patio en ese momento, y resume equipos, contingencias N-1 y costo de ciclo de vida.
 */

import { ComponentType, OperationalState } from './components.js';
import { TopologyValidator } from './topology-validator.js';
import { ReliabilityEngine } from './reliability-engine.js';
import { EconomicEngine } from './economic-engine.js';
import { orientar, separar, tramos, trazarRamas } from './recorrido.js';

const TIPOS = {
  [ComponentType.BUSBAR]: 'Barra', [ComponentType.CIRCUIT_BREAKER]: 'Interruptor', [ComponentType.DISCONNECTOR]: 'Seccionador',
  [ComponentType.TRANSFORMER]: 'Transformador', [ComponentType.FEEDER_LOAD]: 'Alimentador', [ComponentType.SOURCE]: 'Fuente'
};
const ESTADOS = { [OperationalState.CLOSED]: 'Cerrado', [OperationalState.OPEN]: 'Abierto', [OperationalState.OUT_OF_SERVICE]: 'En mantenimiento' };
const MANIOBRA = [ComponentType.CIRCUIT_BREAKER, ComponentType.DISCONNECTOR];

/** Color de cada nivel de tensión sobre papel blanco. */
const COLORES = [[500, '#B3261E'], [220, '#D35400'], [110, '#9A7D0A'], [66, '#1E8449'], [23, '#117A8B'], [0, '#2E5AAC']];
const capaDe = (kv) => `VOLT_${String(kv).replace('.', '_')}KV`;
const colorDe = (kv) => COLORES.find(([desde]) => kv >= desde)[1];
const numero = (v, d = 0) => Number(v).toLocaleString('es-CL', { maximumFractionDigits: d });

/** Tensión en un terminal: el secundario de un transformador tiene la suya. */
function tension(comp, terminalId) {
  const p = comp.properties || {};
  const secundario = comp.type === ComponentType.TRANSFORMER && terminalId === comp.terminals[1]?.id;
  return (secundario ? p.secondaryVoltage || 66 : p.voltageLevel) || 220;
}

const conTension = (nombre, kv) => (/kV/i.test(nombre) ? nombre : `${nombre}, ${numero(kv, 1)} kV`);

/** Dibuja el unifilar con el lápiz de laminas.js, en las mismas coordenadas del editor. */
export function dibujarUnifilar(original, L) {
  const networkModel = orientar(original);
  const linea = (a, b, c, d) => L.linea(a, b, c, d), alturas = separar(networkModel.getAllComponents()), ramas = trazarRamas(networkModel, alturas);
  const verticales = ramas.flatMap((r) => tramos(r.puntos)).filter((t) => t.v);
  for (const { conn, a, b, puntos } of ramas) {
    L.capa = capaDe(tension(networkModel.getComponent(conn.fromComponentId), conn.fromTerminalId));
    L.traza(puntos);
    for (const [t, [x, y]] of [[a, puntos[0]], [b, puntos[puntos.length - 1]]]) if (!t.lado) L.elipse(x, y, 4, 4); // la unión a la barra: una rama que solo la cruza no lleva punto
  }

  for (const comp of networkModel.getAllComponents()) {
    const { x } = comp.position, y = alturas.get(comp.id), { width: w, height: h } = comp.dimensions, cx = x + w / 2, cy = y + h / 2, p = comp.properties || {};
    const kv = p.voltageLevel || 220, cerrado = comp.operationalState === OperationalState.CLOSED;
    L.capa = capaDe(kv);
    const notas = (dx, lineas) => lineas.filter(Boolean).forEach((t, i, l) => L.nota(t, cx + dx, cy + (i - (l.length - 1) / 2) * 13, i ? 9 : 11));
    const estado = cerrado ? '' : ESTADOS[comp.operationalState];

    if (comp.type === ComponentType.BUSBAR) {
      L.caja(cx, cy, w, h); linea(x, cy, x + w, cy);
      const nombre = conTension(comp.name || comp.id, kv), largo = nombre.length * 6.2, libre = (x0) => !verticales.some((t) => t.en > x0 - 4 && t.en < x0 + largo && t.de < y - 2 && t.a > y - 18);
      const lugares = Array.from({ length: 12 }, (_, i) => x + 2 + (i * Math.max(0, w - largo)) / 11);
      L.nota(nombre, lugares.find(libre) ?? x + 2, y - 9, 11);
    } else if (comp.type === ComponentType.CIRCUIT_BREAKER) {
      L.caja(cx, cy, 36, 36); linea(cx, y, cx, cy - 18); linea(cx, cy + 18, cx, y + h);
      if (cerrado) { linea(cx - 12, cy - 12, cx + 12, cy + 12); linea(cx - 12, cy + 12, cx + 12, cy - 12); } else linea(cx - 12, cy, cx + 12, cy);
      notas(24, [comp.name || comp.id, estado]);
    } else if (comp.type === ComponentType.DISCONNECTOR) {
      L.elipse(cx, cy - 14, 6, 6); L.elipse(cx, cy + 14, 6, 6); linea(cx, y, cx, cy - 17); linea(cx, cy + 17, cx, y + h);
      if (cerrado) linea(cx, cy + 11, cx, cy - 11); else linea(cx, cy + 11, cx + 14, cy - 8);
      notas(20, [comp.name || comp.id, estado]);
    } else if (comp.type === ComponentType.TRANSFORMER) {
      L.elipse(cx, cy - 11, 32, 32); linea(cx, y, cx, cy - 27);
      L.capa = capaDe(p.secondaryVoltage || 66); L.elipse(cx, cy + 11, 32, 32); linea(cx, cy + 27, cx, y + h);
      notas(22, [comp.name || comp.id, `${numero(p.ratedPower || 60, 1)} MVA, ${numero(kv, 1)}/${numero(p.secondaryVoltage || 66, 1)} kV`]);
    } else if (comp.type === ComponentType.FEEDER_LOAD) {
      linea(cx, y, cx, cy - 8); linea(cx - 14, cy - 8, cx + 14, cy - 8); linea(cx - 14, cy - 8, cx, cy + 16); linea(cx + 14, cy - 8, cx, cy + 16);
      notas(20, [comp.name || comp.id, `${numero(p.ratedPower || 20, 1)} MW`]);
    } else if (comp.type === ComponentType.SOURCE) {
      L.elipse(cx, cy, 32, 32); L.curva([cx - 10, cy], [cx - 4, cy - 13], [cx + 4, cy + 13], [cx + 10, cy]); linea(cx, cy + 16, cx, y + h);
      notas(22, [conTension(comp.name || comp.id, kv)]);
    } else {
      L.caja(cx, cy, w, h); notas(w / 2 + 6, [comp.name || comp.id]);
    }
  }
}

/** Tablas de la lámina: esquema, equipos, confiabilidad y costos. */
export function tablasUnifilar(networkModel, meta, parametros) {
  const componentes = networkModel.getAllComponents(), red = TopologyValidator.analyze(networkModel);
  const n1 = ReliabilityEngine.analyzeN1Contingencies(networkModel), eco = EconomicEngine.calculateEconomics(networkModel, n1, parametros);
  const cargas = red.suppliedLoads.length + red.unsuppliedLoads.length, dato = (titulo, filas) => ({ titulo, cols: [['Dato', 74], ['Valor', 130]], filas });
  const usd = (v) => `USD ${numero(v)}`, criticas = n1.contingencies.filter((c) => c.lostPowerMW > 0);

  return [
    dato('Esquema', [...(meta ? [['Esquema de partida', meta.name], ['Norma', meta.standard]] : []), ['Cargas alimentadas', `${red.suppliedLoads.length} de ${cargas}, ${numero(n1.baselineSuppliedPowerMW, 1)} MW`]]),
    {
      titulo: 'Equipos', cols: [['Equipo', 76], ['Tipo', 32], ['Tensión', 32], ['Potencia', 26], ['Estado', 38]],
      filas: componentes.map((c) => {
        const p = c.properties || {}, trafo = c.type === ComponentType.TRANSFORMER;
        return [c.name || c.id, TIPOS[c.type] || c.type, `${numero(p.voltageLevel || 220, 1)}${trafo ? `/${numero(p.secondaryVoltage || 66, 1)}` : ''} kV`,
          trafo ? `${numero(p.ratedPower || 60, 1)} MVA` : c.type === ComponentType.FEEDER_LOAD ? `${numero(p.ratedPower || 20, 1)} MW` : '', MANIOBRA.includes(c.type) || c.operationalState === OperationalState.OUT_OF_SERVICE ? ESTADOS[c.operationalState] : ''];
      })
    },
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

/** Lo que pide Laminas.conectar: el proyecto completo, o { falta } si no hay nada que dibujar. */
export function laminaA1(networkModel, { meta = null, clave = 'subestacion', parametros = {}, fecha } = {}) {
  const componentes = networkModel.getAllComponents();
  if (!componentes.length) return { falta: 'El plano está vacío. Agrega equipos o elige una topología para exportarla.' };

  const niveles = new Set(componentes.flatMap((c) => [tension(c), ...(c.type === ComponentType.TRANSFORMER ? [tension(c, c.terminals[1]?.id)] : [])]));
  return {
    proyecto: meta ? `Subestación: ${meta.name}` : 'Subestación', archivo: `subestacion-${clave.toLowerCase().replace(/_/g, '-')}`, fecha,
    capas: Object.fromEntries([...niveles].sort((a, b) => b - a).map((kv) => [capaDe(kv), [colorDe(kv), 0.35]])),
    hojas: [{ nombre: 'Diagrama unifilar', dibujar: (L) => dibujarUnifilar(networkModel, L), tablas: tablasUnifilar(networkModel, meta, parametros) }]
  };
}
