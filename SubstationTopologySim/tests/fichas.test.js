/**
 * Pruebas unitarias - Lo que promete cada ficha
 * Las 18 plantillas se comprueban contra las reglas de montaje y contra lo que dice su propia ficha técnica. Si una plantilla cambia y deja de
 * cumplir, aquí se nota.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { NetworkModel } from '../src/model/network-model.js';
import { ComponentType as T, OperationalState } from '../src/model/components.js';
import { TOPOLOGY_PRESET_KEYS as K, buildTopology, loadTopologyPreset } from '../src/model/topology-presets.js';
import { InterlockingEngine } from '../src/model/interlocking-engine.js';
import { ReliabilityEngine } from '../src/model/reliability-engine.js';
import { TopologyValidator } from '../src/model/topology-validator.js';
import { aislamiento, despeje, enSerie, tramo } from '../src/model/nodos.js';

const { OPEN, CLOSED, OUT_OF_SERVICE } = OperationalState;
const modelo = (clave) => { const m = new NetworkModel(); loadTopologyPreset(m, clave); return m; };
const cada = (f) => { for (const clave of Object.values(K)) f(modelo(clave), clave); };
const de = (m, ...tipos) => m.getAllComponents().filter((c) => tipos.includes(c.type));
const esAlta = (c) => c.properties.voltageLevel > 36;
const sinServicio = (m) => TopologyValidator.analyze(m).unsuppliedLoads.map((l) => l.id);

/** Cargas que se pierden al entregar un equipo a mantenimiento, con el resto de la red puesto de la mejor manera posible. */
function alMantener(m, id) {
  const zona = new Set([id]), cortes = new Set(), cola = [m.getComponent(id)];
  if (!m.getComponent(id).properties.withdrawable) while (cola.length) for (const b of tramo(m, cola.shift()).bordes) { if (b.type === T.DISCONNECTOR) cortes.add(b.id); else if (!zona.has(b.id)) { zona.add(b.id); cola.push(b); } }
  const antes = new Map(m.getAllComponents().map((c) => [c.id, c.operationalState]));
  m.getAllComponents().forEach((c) => { c.operationalState = zona.has(c.id) ? OUT_OF_SERVICE : cortes.has(c.id) ? OPEN : c.type === T.EARTH_SWITCH ? OPEN : CLOSED; });
  const pierde = sinServicio(m); m.getAllComponents().forEach((c) => { c.operationalState = antes.get(c.id); }); return pierde;
}

describe('Reglas de montaje que cumplen las 18 plantillas', () => {
  it('debe entregar todo en servicio, sin errores y sin cuchillas cerradas', () => cada((m, clave) => {
    const a = m.lastTopologyAnalysis; assert.deepEqual(a.errors, [], clave); assert.deepEqual(a.unsuppliedLoads.map((l) => l.id), [], clave); assert.equal(a.isolatedComponentIds.size, 0, clave);
    assert.ok(de(m, T.EARTH_SWITCH).every((c) => c.operationalState === OPEN), clave);
  }));

  it('debe dejar aislar cualquier interruptor con los enclavamientos activos: se abre, se abren sus seccionadores y no queda ningún borne vivo', () => cada((_, clave) => {
    for (const { id } of de(modelo(clave), T.CIRCUIT_BREAKER)) {
      const m = modelo(clave), e = new InterlockingEngine(null, null), cb = m.getComponent(id), opera = (q, estado) => { const r = e.executeSwitching(q, estado, m); assert.ok(r.success, `${clave}, ${id}: ${r.reason}`); };
      opera(id, OPEN); if (cb.properties.withdrawable) opera(id, OUT_OF_SERVICE);
      else for (const b of tramo(m, cb).bordes) {
        if (b.type === T.DISCONNECTOR && b.operationalState === CLOSED) opera(b.id, OPEN);
        // Por el otro lado de su transformador el corte lo da la celda, que se extrae
        if (b.type === T.TRANSFORMER) for (const q of b.terminals.flatMap((t) => tramo(m, b, [t.id]).bordes)) if (q.properties.withdrawable) { opera(q.id, OPEN); opera(q.id, OUT_OF_SERVICE); }
      }
      const a = aislamiento(m, id); assert.ok(a.aislado, `${clave}: ${cb.name} no se puede aislar. Vivos: ${a.vivos}. Sin corte a la vista: ${a.sinCorte.map((c) => c.name)}`);
    }
  }));

  it('debe extraer solo los interruptores de media tensión; los de alta van entre seccionadores', () => cada((m, clave) => {
    for (const cb of de(m, T.CIRCUIT_BREAKER)) assert.equal(Boolean(cb.properties.withdrawable), !esAlta(cb), `${clave}: ${cb.name}`);
  }));

  it('debe llevar cada interruptor su transformador de corriente, salvo el de un camino de doble fuente', () => cada((m, clave) => {
    for (const cb of de(m, T.CIRCUIT_BREAKER)) if (!/^CB-[AB]\d$/.test(cb.id)) assert.ok(enSerie(m, cb).some((c) => c.type === T.CURRENT_TRANSFORMER), `${clave}: ${cb.name} no tiene TC`);
  }));

  it('debe terminar cada línea que llega al patio con cuchilla de tierra, TP y pararrayos, y cada transformador con su pararrayos', () => cada((m, clave) => {
    for (const c of de(m, T.SOURCE, T.FEEDER_LOAD)) {
      if (!esAlta(c) || tramo(m, c).bordes.some((b) => b.type === T.TRANSFORMER)) continue; const tipos = new Set(tramo(m, c).dentro.map((q) => q.type)), cable = /cable/i.test(c.name);
      for (const t of [T.EARTH_SWITCH, T.VOLTAGE_TRANSFORMER, ...(cable ? [] : [T.SURGE_ARRESTER])]) assert.ok(tipos.has(t), `${clave}: a ${c.name} le falta ${t}`);
    }
    for (const tr of de(m, T.TRANSFORMER)) {
      const alta = tr.properties.voltageLevel >= tr.properties.secondaryVoltage ? tr.terminals[0] : tr.terminals[1]; if (Math.max(tr.properties.voltageLevel, tr.properties.secondaryVoltage) <= 36 || clave === K.GIS_COMPACT) continue;
      assert.ok(tramo(m, tr, [alta.id]).dentro.some((q) => q.type === T.SURGE_ARRESTER), `${clave}: ${tr.name} no tiene pararrayos en su lado de alta`);
    }
  }));

  it('debe despejar con sus propios interruptores una falla en una barra, un transformador o una salida', () => cada((m, clave) => {
    for (const c of m.getAllComponents()) {
      const { abren, sinDespejar } = despeje(m, c.id), fuentes = sinDespejar.map((f) => f.name);
      if ((c.type === T.BUSBAR && !c.properties.node) || c.type === T.TRANSFORMER || c.type === T.FEEDER_LOAD) { assert.deepEqual(fuentes, [], `${clave}: una falla en ${c.name} sigue alimentada`); assert.ok(abren.length > 0 || !c.isEnergized, `${clave}: nadie despeja ${c.name}`); }
      // En el paño de una línea, el otro extremo abre en la subestación vecina. El puente de líneas no tiene interruptor de línea: ahí abren las dos
      else assert.ok(fuentes.length <= (clave === K.LINE_BRIDGE ? 2 : 1), `${clave}: una falla en ${c.name} sigue alimentada por ${fuentes}`);
    }
  }));

  it('debe tener etapas que arman el modelo completo, una vez cada equipo, y repeticiones con los mismos papeles', () => {
    for (const clave of Object.values(K)) {
      const { components, etapas } = buildTopology(clave), ids = etapas.flatMap((e) => e.pasos.map((q) => q.id));
      assert.equal(new Set(ids).size, ids.length, clave); assert.deepEqual([...ids].sort(), components.map((c) => c.id).sort(), clave); assert.ok(etapas.every((e) => e.pasos.every((q) => q.rol)), clave);
      for (const e of etapas) if (e.igual) { const base = etapas.find((q) => q.id === e.igual); assert.ok(base && etapas.indexOf(base) < etapas.indexOf(e), `${clave}: ${e.id} repite una etapa que no está antes`); }
    }
  });
});

describe('Lo que promete cada ficha', () => {
  const interruptores = (clave, salvo = []) => { const m = modelo(clave); return de(m, T.CIRCUIT_BREAKER).filter((c) => !salvo.includes(c.id)).map((c) => [c.name, alMantener(m, c.id)]); };
  const barras = (clave) => { const m = modelo(clave); return de(m, T.BUSBAR).filter((c) => !c.properties.node).map((c) => [c.name, alMantener(m, c.id)]); };
  const nada = (l, clave) => l.forEach(([nombre, pierde]) => assert.deepEqual(pierde, [], `${clave}: mantener ${nombre} corta carga`));

  it('barra simple: mantener un interruptor corta su salida, y solo esa', () => {
    const m = modelo(K.SINGLE_BUS); [['CB-OUT1', 'LD-1'], ['CB-OUT2', 'LD-2'], ['CB-OUT3', 'LD-3']].forEach(([cb, ld]) => assert.deepEqual(alMantener(m, cb), [ld]));
    assert.equal(alMantener(m, 'BB-1').length, 3, 'y mantener la barra lo corta todo');
  });

  it('transferencia, doble barra con transferencia, anillos, interruptor y medio y doble interruptor: cualquier interruptor sale sin cortar carga', () => {
    for (const clave of [K.MAIN_TRANSFER, K.DOUBLE_BUS_TRANSFER, K.RING_BUS, K.RING_BUS_6CB, K.BREAKER_AND_A_HALF, K.DOUBLE_BUS_DOUBLE_BREAKER]) nada(interruptores(clave), clave);
  });

  it('doble barra, con y sin transferencia, interruptor y medio, doble interruptor y GIS: cualquier barra sale sin cortar carga', () => {
    for (const clave of [K.DOUBLE_BUS_SINGLE_BREAKER, K.DOUBLE_BUS_TRANSFER, K.BREAKER_AND_A_HALF, K.DOUBLE_BUS_DOUBLE_BREAKER, K.GIS_COMPACT]) nada(barras(clave), clave);
  });

  it('barra seccionada: una falla en una sección no toca a la otra', () => {
    const m = modelo(K.SECTIONALIZED_BUS); despeje(m, 'BB-SEC-2').abren.forEach((c) => m.updateComponent(c.id, { operationalState: OPEN })); m.updateComponent('BB-SEC-2', { operationalState: OUT_OF_SERVICE });
    assert.deepEqual(sinServicio(m), ['LD-2']);
  });

  it('interruptor y medio y doble interruptor: una falla de barra no corta ninguna carga', () => {
    for (const clave of [K.BREAKER_AND_A_HALF, K.DOUBLE_BUS_DOUBLE_BREAKER]) for (const b of ['BB-1', 'BB-2']) {
      const m = modelo(clave); despeje(m, b).abren.forEach((c) => m.updateComponent(c.id, { operationalState: OPEN })); m.updateComponent(b, { operationalState: OUT_OF_SERVICE }); assert.deepEqual(sinServicio(m), [], `${clave}: ${b}`);
    }
  });

  it('puente en H: se puede perder cualquiera de las dos líneas y quedan los dos transformadores', () => {
    for (const l of ['SRC-L1', 'SRC-L2']) { const m = modelo(K.H_SCHEME_BRIDGE); m.updateComponent(l, { operationalState: OPEN }); assert.deepEqual(sinServicio(m), [], l); }
  });

  it('doble radial: perdida una fuente, el enlace automático devuelve la carga', () => {
    const m = modelo(K.DUAL_RADIAL); m.updateComponent('SRC-1', { operationalState: OPEN }); assert.deepEqual(sinServicio(m), ['LD-1']);
    m.updateComponent('CB-SRC1', { operationalState: OPEN }); m.updateComponent('CB-ATS', { operationalState: CLOSED }); assert.deepEqual(sinServicio(m), []);
  });

  it('bucle abierto: un cable fallado se aísla por sus dos puntas y todo sigue con servicio', () => {
    const m = modelo(K.OPEN_RING_DISTRIBUTION), e = new InterlockingEngine(null, null);
    for (const [id, estado] of [['CB-MAIN', OPEN], ['DS-CT1-A', OPEN], ['DS-OPEN', CLOSED]]) assert.ok(e.executeSwitching(id, estado, m).success, id);
    assert.deepEqual(sinServicio(m), []);
  });

  it('industrial pesada: la salida de una línea o de un transformador no detiene la planta', () => {
    for (const id of ['SRC-UTIL1', 'TR-1', 'SRC-UTIL2', 'TR-2']) { const m = modelo(K.HEAVY_INDUSTRIAL); m.updateComponent(id, { operationalState: OUT_OF_SERVICE }); assert.deepEqual(sinServicio(m), [], id); }
  });

  it('data center 2N: ninguna falla simple, ni sacar cualquier equipo a mantenimiento, deja una sala sin servicio', () => {
    const m = modelo(K.MISSION_CRITICAL_DATA_CENTER), r = ReliabilityEngine.analyzeN1Contingencies(m); assert.equal(r.criticalContingenciesCount, 0); assert.equal(r.satisfiesN1Criterion, true);
    for (const c of m.getAllComponents()) { if (c.type === T.FEEDER_LOAD) continue; const q = modelo(K.MISSION_CRITICAL_DATA_CENTER); despeje(q, c.id).abren.forEach((b) => q.updateComponent(b.id, { operationalState: OPEN })); q.updateComponent(c.id, { operationalState: OUT_OF_SERVICE }); assert.deepEqual(sinServicio(q), [], c.name); }
  });
});

describe('Nodos, aislamiento y despeje', () => {
  it('debe reconocer solo los equipos en serie, sin cruzar al paño vecino', () => {
    const m = modelo(K.MAIN_TRANSFER), serie = (id) => enSerie(m, m.getComponent(id)).map((c) => c.id).sort();
    assert.ok(serie('DS-OUT1').includes('CB-OUT1') && serie('DS-OUT1-L').includes('CB-OUT1')); assert.ok(!serie('DS-BYPASS1').some((id) => id.startsWith('CB-')), 'el bypass no tiene interruptor propio');
    // Dos seccionadores que llegan al mismo TC: los dos son del acoplador
    const d = modelo(K.DOUBLE_BUS_TRANSFER); for (const id of ['DS-TIE-B1', 'DS-TIE-B2', 'DS-TIE-T']) assert.ok(enSerie(d, d.getComponent(id)).some((c) => c.id === 'CB-TIE'), id);
  });

  it('debe decir qué borne sigue vivo cuando falta el corte a la vista', () => {
    const m = modelo(K.MAIN_TRANSFER); for (const [id, estado] of [['CB-TIE', CLOSED], ['DS-BYPASS1', CLOSED], ['CB-OUT1', OPEN], ['DS-OUT1', OPEN]]) m.updateComponent(id, { operationalState: estado });
    assert.deepEqual(aislamiento(m, 'CB-OUT1').vivos, ['CB-OUT1-t2']); m.updateComponent('DS-OUT1-L', { operationalState: OPEN }); assert.equal(aislamiento(m, 'CB-OUT1').aislado, true); assert.deepEqual(sinServicio(m), []);
  });

  it('debe contar un interruptor abierto como corte que no se ve', () => {
    const m = modelo(K.SINGLE_BUS); m.updateComponent('CB-OUT1', { operationalState: OPEN }); const a = aislamiento(m, 'TC-OUT1'); assert.equal(a.vivos.length, 0); assert.equal(a.aislado, false); assert.deepEqual(a.sinCorte.map((c) => c.id), ['CB-OUT1']);
  });

  it('un interruptor sin TC no se entera de la falla, y la despeja el siguiente', () => {
    const m = modelo(K.SINGLE_BUS), abren = (ciegos) => despeje(m, 'TR-1', new Set(ciegos)).abren.map((c) => c.id).sort();
    assert.deepEqual(abren([]), ['CB-OUT1']); assert.deepEqual(abren(['CB-OUT1']), ['CB-SRC'], 'los otros paños no tienen fuente detrás: no ven la corriente');
  });

  it('la diferencial de una barra abre todo lo que llega a ella; fuera de ella, solo abre el que aporta', () => {
    const m = modelo(K.SINGLE_BUS), q = despeje(m, 'BB-1'), ids = (l) => l.map((c) => c.id).sort(); assert.deepEqual(ids(q.abren), ['CB-OUT1', 'CB-OUT2', 'CB-OUT3', 'CB-SRC']); assert.deepEqual(ids(q.aportan), ['CB-SRC']);
    // El cable de un bucle: el interruptor del transformador del centro no tiene nada detrás
    assert.deepEqual(ids(despeje(modelo(K.OPEN_RING_DISTRIBUTION), 'TC-MAIN').abren), ['CB-MAIN']);
    // En un parque, la red también alimenta la falla
    assert.deepEqual(ids(despeje(modelo(K.SOLAR_PV_COLLECTOR), 'BB-COL').aportan), ['CB-GSU', 'CB-PV1', 'CB-PV2', 'CB-PV3']);
  });
});
