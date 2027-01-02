import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../src/app/event-bus.js';
import { NetworkModel } from '../src/model/network-model.js';
import { 
  InterlockingEngine, 
  InterlockRuleCodes 
} from '../src/model/interlocking-engine.js';
import { SequenceOfEvents, EventSeverity } from '../src/model/sequence-of-events.js';
import { 
  TOPOLOGY_PRESET_KEYS, 
  loadTopologyPreset 
} from '../src/model/topology-presets.js';
import { OperationalState } from '../src/model/components.js';
import { TopologyValidator } from '../src/model/topology-validator.js';
import { aislamiento } from '../src/model/nodos.js';

describe('Fase 4: Motor de Maniobras e Interbloqueos (Interlocking Engine)', () => {
  test('debe bloquear la apertura de un seccionador si su interruptor asociado está cerrado bajo carga (R1)', () => {
    const eventBus = new EventBus();
    const soe = new SequenceOfEvents(eventBus);
    const engine = new InterlockingEngine(eventBus, soe);
    const model = new NetworkModel(eventBus);

    // Cargar Barra Simple con todas sus bahías energizadas
    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.SINGLE_BUS);

    // DS-OUT1 está en serie con CB-OUT1 (ambos CLOSED y energizados)
    const check = engine.canOperate('DS-OUT1', OperationalState.OPEN, model);
    assert.equal(check.allowed, false, 'La apertura debe estar bloqueada por enclavamiento');
    assert.equal(check.ruleCode, InterlockRuleCodes.DISCONNECTOR_UNDER_LOAD);

    // Intentar ejecutar la maniobra
    const res = engine.executeSwitching('DS-OUT1', OperationalState.OPEN, model);
    assert.equal(res.success, false);
    assert.equal(res.blocked, true);

    // Verificar que el estado del seccionador no cambió en el modelo
    assert.equal(model.getComponent('DS-OUT1').operationalState, OperationalState.CLOSED);

    // Verificar que se registró el bloqueo en la SOE
    const blockedEvents = soe.getEvents({ severity: EventSeverity.BLOCKED });
    assert.ok(blockedEvents.length >= 1);
    assert.equal(blockedEvents[0].componentId, 'DS-OUT1');
    assert.equal(blockedEvents[0].isInterlocked, true);
  });

  test('debe permitir abrir el seccionador después de haber abierto primero el interruptor de potencia', () => {
    const eventBus = new EventBus();
    const soe = new SequenceOfEvents(eventBus);
    const engine = new InterlockingEngine(eventBus, soe);
    const model = new NetworkModel(eventBus);

    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.SINGLE_BUS);

    // 1. Abrir primero el interruptor CB-OUT1 (permitido siempre porque tiene cámara de extinción)
    const cbRes = engine.executeSwitching('CB-OUT1', OperationalState.OPEN, model);
    assert.equal(cbRes.success, true);
    assert.equal(model.getComponent('CB-OUT1').operationalState, OperationalState.OPEN);

    // 2. Ahora abrir el seccionador DS-OUT1 (ahora debe estar permitido sin carga)
    const dsCheck = engine.canOperate('DS-OUT1', OperationalState.OPEN, model);
    assert.equal(dsCheck.allowed, true, 'Seccionador sin corriente de carga debe poder abrirse');

    const dsRes = engine.executeSwitching('DS-OUT1', OperationalState.OPEN, model);
    assert.equal(dsRes.success, true);
    assert.equal(model.getComponent('DS-OUT1').operationalState, OperationalState.OPEN);

    // Verificar registro SOE de la maniobra exitosa
    const latestEvent = soe.events[0];
    assert.equal(latestEvent.componentId, 'DS-OUT1');
    assert.equal(latestEvent.severity, EventSeverity.INFO);
  });

  test('debe impedir el cierre de seccionador si el interruptor asociado está cerrado (secuencia segura R2)', () => {
    const eventBus = new EventBus();
    const soe = new SequenceOfEvents(eventBus);
    const engine = new InterlockingEngine(eventBus, soe);
    const model = new NetworkModel(eventBus);

    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.SINGLE_BUS);

    // Forzamos seccionador abierto para probar el intento de cierre bajo carga
    model.getComponent('DS-OUT1').operationalState = OperationalState.OPEN;

    const check = engine.canOperate('DS-OUT1', OperationalState.CLOSED, model);
    assert.equal(check.allowed, false, 'No se puede cerrar seccionador sobre interruptor ya cerrado');
    assert.equal(check.ruleCode, InterlockRuleCodes.DISCONNECTOR_UNDER_LOAD);
  });

  test('debe permitir forzar maniobras en Modo Bypass / Override emitiendo ALARM en SOE', () => {
    const eventBus = new EventBus();
    const soe = new SequenceOfEvents(eventBus);
    const engine = new InterlockingEngine(eventBus, soe);
    const model = new NetworkModel(eventBus);

    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.SINGLE_BUS);

    // Desactivar enclavamientos (Modo Override)
    engine.setInterlockingEnabled(false);
    assert.equal(engine.enabled, false);

    // Maniobra indebida forzada
    const res = engine.executeSwitching('DS-OUT1', OperationalState.OPEN, model);
    assert.equal(res.success, true, 'Debe ejecutarse bajo bypass');
    assert.equal(res.isOverride, true);
    assert.equal(model.getComponent('DS-OUT1').operationalState, OperationalState.OPEN);

    // Debe registrarse como ALARMA en SOE
    const alarmEvents = soe.getEvents({ severity: EventSeverity.ALARM });
    assert.ok(alarmEvents.length >= 1);
    assert.match(alarmEvents[0].message, /PELIGRO DE ARCO/);
  });

  test('un bypass no toma ni corta carga, aunque en su bahía no haya un interruptor', () => {
    const soe = new SequenceOfEvents(new EventBus());
    const engine = new InterlockingEngine(null, soe);
    const model = new NetworkModel(null);
    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.MAIN_TRANSFER);
    const [bypass, tie, main] = ['DS-BYPASS1', 'CB-TIE', 'CB-OUT1'].map(id => model.getComponent(id));
    assert.equal(engine.findSeriesBreakers(bypass, model).length, 0, 'El bypass no tiene interruptor propio');

    // Transferencia bien hecha: barra de transferencia energizada, bypass en paralelo y recién entonces se abre el principal
    for (const ds of model.getAllComponents().filter(c => c.type === 'DISCONNECTOR' && engine.findSeriesBreakers(c, model).includes(tie))) engine.executeSwitching(ds.id, OperationalState.CLOSED, model);
    assert.equal(engine.executeSwitching(tie.id, OperationalState.CLOSED, model).success, true);
    assert.equal(engine.executeSwitching(bypass.id, OperationalState.CLOSED, model).success, true, 'En paralelo no toma carga');
    assert.equal(engine.executeSwitching(main.id, OperationalState.OPEN, model).success, true);

    // Ahora la carga pasa por el bypass: no se abre
    const opening = engine.executeSwitching(bypass.id, OperationalState.OPEN, model);
    assert.equal(opening.blocked, true);
    assert.equal(opening.ruleCode, InterlockRuleCodes.DISCONNECTOR_UNDER_LOAD);
    assert.match(opening.reason, /por él se alimenta/);

    // Sin el interruptor de transferencia, el bypass queda sin corriente y se abre; volver a cerrarlo con la barra viva y la carga caída se bloquea
    engine.executeSwitching(tie.id, OperationalState.OPEN, model);
    assert.equal(engine.executeSwitching(bypass.id, OperationalState.OPEN, model).success, true);
    engine.executeSwitching(tie.id, OperationalState.CLOSED, model);
    assert.match(engine.executeSwitching(bypass.id, OperationalState.CLOSED, model).reason, /tomaría la carga/);

    // Con los enclavamientos fuera se ejecuta, y queda como alarma
    engine.setInterlockingEnabled(false);
    assert.equal(engine.executeSwitching(bypass.id, OperationalState.CLOSED, model).isOverride, true);
    assert.match(soe.getEvents({ severity: EventSeverity.ALARM })[0].message, /PELIGRO DE ARCO.*tomó la corriente/);
  });

  test('en doble barra un circuito cambia de barra sin corte, pero solo con el acoplador cerrado', () => {
    const engine = new InterlockingEngine(null, null);
    const model = new NetworkModel(null);
    const supplied = () => TopologyValidator.analyze(model).suppliedLoads.map(l => l.id);
    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.DOUBLE_BUS_SINGLE_BREAKER);
    const loads = supplied().length;

    // Acoplador abierto: cerrar el segundo selector uniría las barras con un seccionador
    engine.executeSwitching('CB-TIE', OperationalState.OPEN, model);
    assert.equal(engine.canOperate('DS-OUT1-B2', OperationalState.CLOSED, model).allowed, false);

    engine.executeSwitching('CB-TIE', OperationalState.CLOSED, model);
    assert.equal(engine.canOperate('DS-OUT1-B1', OperationalState.OPEN, model).allowed, false, 'Es el único camino del circuito');
    assert.equal(engine.executeSwitching('DS-OUT1-B2', OperationalState.CLOSED, model).success, true);
    assert.equal(engine.executeSwitching('DS-OUT1-B1', OperationalState.OPEN, model).success, true);
    assert.equal(supplied().length, loads, 'El circuito no perdió alimentación');

    // En el anillo el camino paralelo pasa por su propio interruptor: primero se abre ese
    const ring = new NetworkModel(null);
    loadTopologyPreset(ring, TOPOLOGY_PRESET_KEYS.RING_BUS);
    for (const ds of ring.getAllComponents().filter(c => c.type === 'DISCONNECTOR' && c.operationalState === OperationalState.CLOSED && engine.findSeriesBreakers(c, ring).length > 0)) {
      assert.equal(engine.canOperate(ds.id, OperationalState.OPEN, ring).allowed, false, ds.name);
    }
  });

  test('en la triple barra, la Barra 1 y el interruptor de un circuito salen a mantenimiento sin cortar la carga', () => {
    const maneuver = (steps) => {
      const engine = new InterlockingEngine(null, null);
      const model = new NetworkModel(null);
      loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.DOUBLE_BUS_TRANSFER);
      for (const [id, state] of steps) {
        const res = engine.executeSwitching(id, state, model);
        assert.equal(res.success, true, `${id}: ${res.reason}`);
        assert.equal(TopologyValidator.analyze(model).unsuppliedLoads.length, 0, `${id} cortó carga`);
      }
      return model;
    };
    const { OPEN, CLOSED } = OperationalState;

    // Pasar todo a la Barra 2: con el acoplador cerrado se cambian los selectores en paralelo, y la Barra 1 queda muerta y aislada
    const toBus2 = ['SRC', 'OUT1'].flatMap(b => [[`DS-${b}-B2`, CLOSED], [`DS-${b}-B1`, OPEN]]);
    const busOut = maneuver([...toBus2, ['CB-TIE', OPEN], ['DS-TIE-B1', OPEN]]);
    assert.equal(aislamiento(busOut, 'BB-1').aislado, true);

    // Mantener el interruptor de una salida: todo a la Barra 1, el acoplador pasa a energizar la de transferencia y la salida se va por ella
    const breakerOut = maneuver([
      ['DS-OUT2-B1', CLOSED], ['DS-OUT2-B2', OPEN], ['CB-TIE', OPEN], ['DS-TIE-B2', OPEN], ['DS-TIE-T', CLOSED], ['CB-TIE', CLOSED],
      ['DS-OUT1-BYP', CLOSED], ['CB-OUT1', OPEN], ['DS-OUT1-B1', OPEN], ['DS-OUT1-L', OPEN]
    ]);
    assert.equal(aislamiento(breakerOut, 'CB-OUT1').aislado, true, 'Sin ningún borne vivo y con corte a la vista a los dos lados');
  });

  test('en el anillo, en interruptor y medio y en la H se aísla un interruptor ya abierto, sin tocar el de al lado', () => {
    // Antes se miraba cualquier interruptor cercano: con el propio abierto, el cerrado del paño vecino bloqueaba sus seccionadores
    const cases = [
      [TOPOLOGY_PRESET_KEYS.RING_BUS, 'CB-RING-1', ['DS-1A', 'DS-1B']],
      [TOPOLOGY_PRESET_KEYS.BREAKER_AND_A_HALF, 'CB-MID', ['DS-MID-A', 'DS-MID-B']],
      [TOPOLOGY_PRESET_KEYS.H_SCHEME_BRIDGE, 'CB-BRIDGE', ['DS-BR1', 'DS-BR2']]
    ];
    for (const [key, breaker, disconnectors] of cases) {
      const engine = new InterlockingEngine(null, null);
      const model = new NetworkModel(null);
      loadTopologyPreset(model, key);
      for (const id of disconnectors) assert.equal(engine.canOperate(id, OperationalState.OPEN, model).allowed, false, `${id}: su interruptor sigue cerrado`);
      engine.executeSwitching(breaker, OperationalState.OPEN, model);
      for (const id of disconnectors) assert.equal(engine.executeSwitching(id, OperationalState.OPEN, model).success, true, `${key}: ${id}`);
      assert.equal(aislamiento(model, breaker).aislado, true);
    }
  });

  test('un seccionador no une ni separa dos partes con fuente propia, ni energiza un transformador en vacío', () => {
    const { OPEN, CLOSED } = OperationalState;
    const engine = new InterlockingEngine(null, null);
    const model = new NetworkModel(null);
    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.RING_BUS_6CB);
    assert.match(engine.canOperate('DS-SRC2-L', OPEN, model).reason, /separaría dos partes que tienen cada una su propia fuente/);

    const ring = new NetworkModel(null);
    loadTopologyPreset(ring, TOPOLOGY_PRESET_KEYS.RING_BUS);
    ring.removeComponent('LD-1');
    assert.match(engine.canOperate('DS-OUT1-T', OPEN, ring).reason, /dejaría sin tensión 'Trafo 1/);
    for (const id of ['CB-RING-2', 'CB-RING-3']) engine.executeSwitching(id, OPEN, ring);
    assert.equal(engine.executeSwitching('DS-OUT1-T', OPEN, ring).success, true, 'Con el nodo sin tensión sí se abre');
    assert.equal(engine.executeSwitching('CB-RING-2', CLOSED, ring).success, true);
    assert.match(engine.canOperate('DS-OUT1-T', CLOSED, ring).reason, /energizaría 'Trafo 1/);
  });

  test('una cuchilla de tierra se cierra solo sobre un tramo muerto y aislado, y con ella cerrada nada le da tensión', () => {
    const { OPEN, CLOSED, OUT_OF_SERVICE } = OperationalState;
    const soe = new SequenceOfEvents(new EventBus());
    const engine = new InterlockingEngine(null, soe);
    const model = new NetworkModel(null);
    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.SINGLE_BUS);
    const attempt = (id, state) => engine.executeSwitching(id, state, model);

    const live = attempt('ES-OUT3', CLOSED);
    assert.equal(live.ruleCode, InterlockRuleCodes.EARTH_INTERLOCK);
    assert.match(live.reason, /tiene tensión/);
    attempt('CB-OUT3', OPEN);
    assert.match(attempt('ES-OUT3', CLOSED).reason, /esté cerrado.*Primero el corte a la vista/, 'Sin tensión, pero todavía sin corte a la vista');
    attempt('DS-OUT3-L', OPEN);
    assert.equal(attempt('ES-OUT3', CLOSED).success, true);
    assert.match(attempt('DS-OUT3-L', CLOSED).reason, /unido a tierra/);
    attempt('ES-OUT3', OPEN);
    assert.equal(attempt('DS-OUT3-L', CLOSED).success, true);

    // En una celda el corte lo da extraer el interruptor
    const cells = new NetworkModel(null);
    loadTopologyPreset(cells, TOPOLOGY_PRESET_KEYS.DUAL_RADIAL);
    engine.executeSwitching('CB-LD1', OPEN, cells);
    assert.match(engine.canOperate('ES-LD1', CLOSED, cells).reason, /extraído/);
    engine.executeSwitching('CB-LD1', OUT_OF_SERVICE, cells);
    assert.equal(engine.executeSwitching('ES-LD1', CLOSED, cells).success, true);

    // En bypass se cierra igual, y queda como alarma y como error de la red
    const forced = new NetworkModel(null);
    loadTopologyPreset(forced, TOPOLOGY_PRESET_KEYS.SINGLE_BUS);
    engine.setInterlockingEnabled(false);
    assert.equal(engine.executeSwitching('ES-SRC', CLOSED, forced).isOverride, true);
    assert.match(soe.getEvents({ severity: EventSeverity.ALARM })[0].message, /CORTOCIRCUITO A TIERRA/);
    assert.ok(forced.lastTopologyAnalysis.errors.some(e => e.type === 'EARTHED_LIVE'));
  });

  test('el punto frontera de un anillo es un seccionador bajo carga y se opera con tensión', () => {
    const engine = new InterlockingEngine(null, null);
    const model = new NetworkModel(null);
    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.OPEN_RING_DISTRIBUTION);
    engine.executeSwitching('CB-RET', OperationalState.OPEN, model);
    assert.equal(engine.executeSwitching('DS-OPEN', OperationalState.CLOSED, model).success, true, 'Recupera la carga del tramo sin retorno');
    assert.equal(engine.executeSwitching('DS-OPEN', OperationalState.OPEN, model).success, true);
  });

  test('consignar un seccionador ya abierto no mueve sus contactos; consignar uno cerrado equivale a abrirlo', () => {
    const engine = new InterlockingEngine(null, null);
    const model = new NetworkModel(null);
    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.SINGLE_BUS);
    const closed = engine.canOperate('DS-OUT1', OperationalState.OUT_OF_SERVICE, model);
    assert.equal(closed.allowed, false);
    assert.match(closed.reason, /la apertura/);
    model.getComponent('DS-OUT1').operationalState = OperationalState.OPEN;
    assert.equal(engine.canOperate('DS-OUT1', OperationalState.OUT_OF_SERVICE, model).allowed, true);
  });

  test('en ninguna topología, con enclavamientos activos, un seccionador común toma o corta carga', () => {
    let seed = 5;
    const random = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
    for (const key of Object.values(TOPOLOGY_PRESET_KEYS)) {
      const model = new NetworkModel(null);
      const engine = new InterlockingEngine(null, null);
      loadTopologyPreset(model, key);
      const initial = JSON.stringify(model.toJSON());
      const supplied = () => TopologyValidator.analyze(model).suppliedLoads.map(l => l.id).sort().join();
      for (let run = 0; run < 15; run++) {
        model.fromJSON(JSON.parse(initial));
        for (let step = 0; step < 25; step++) {
          const switches = model.getAllComponents().filter(c => c.type === 'CIRCUIT_BREAKER' || c.type === 'DISCONNECTOR');
          if (switches.length === 0) break;
          const comp = switches[random(switches.length)];
          const before = supplied();
          const res = engine.toggleComponent(comp.id, model);
          if (res.success && comp.type === 'DISCONNECTOR' && !comp.properties.loadBreak) assert.equal(supplied(), before, `${key}: ${comp.name}`);
        }
      }
    }
  });

  test('debe bloquear el cierre de un equipo consignado bajo LOTO (OUT_OF_SERVICE)', () => {
    const eventBus = new EventBus();
    const soe = new SequenceOfEvents(eventBus);
    const engine = new InterlockingEngine(eventBus, soe);
    const model = new NetworkModel(eventBus);

    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.SINGLE_BUS);

    // Poner equipo en mantenimiento LOTO
    model.updateComponent('CB-OUT1', { operationalState: OperationalState.OUT_OF_SERVICE });

    const check = engine.canOperate('CB-OUT1', OperationalState.CLOSED, model);
    assert.equal(check.allowed, false);
    assert.equal(check.ruleCode, InterlockRuleCodes.LOTO_LOCKOUT);

    const res = engine.executeSwitching('CB-OUT1', OperationalState.CLOSED, model);
    assert.equal(res.blocked, true);
    assert.equal(model.getComponent('CB-OUT1').operationalState, OperationalState.OUT_OF_SERVICE);
  });

  test('debe registrar y exportar correctamente la secuencia cronológica SOE a CSV', () => {
    const eventBus = new EventBus();
    const soe = new SequenceOfEvents(eventBus);
    const engine = new InterlockingEngine(eventBus, soe);
    const model = new NetworkModel(eventBus);

    loadTopologyPreset(model, TOPOLOGY_PRESET_KEYS.SINGLE_BUS);

    engine.executeSwitching('CB-OUT1', OperationalState.OPEN, model);
    engine.executeSwitching('DS-OUT1', OperationalState.OPEN, model);

    const csv = soe.exportToCSV();
    assert.ok(csv.includes('CB-OUT1'));
    assert.ok(csv.includes('DS-OUT1'));
    assert.ok(csv.includes('Hora,ID Equipo,Nombre Equipo'));
  });
});
