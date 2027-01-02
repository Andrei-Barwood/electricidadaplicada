/**
 * Pruebas de lo que pasa al dejar fuera una pieza en el montaje guiado: lo que se cuenta tiene que ser lo que le pasa a la red.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { ComponentType, OperationalState } from '../src/model/components.js';
import { NetworkModel } from '../src/model/network-model.js';
import { InterlockingEngine } from '../src/model/interlocking-engine.js';
import { TopologyValidator } from '../src/model/topology-validator.js';
import { aislamiento } from '../src/model/nodos.js';
import { Montaje } from '../src/guia/montaje.js';
import { RUTA } from '../src/guia/maniobras.js';

const guia = (clave, omitidas = [], n = 0) => { const g = new Montaje({ clave, networkModel: new NetworkModel(), interlocking: new InterlockingEngine(null, null), datos: { omitidas, n } }); g.mostrar(); return g; };
const escena = (x) => { const m = new NetworkModel(); m.load(x.escena); return m; };
const sinServicio = (m) => TopologyValidator.analyze(m).unsuppliedLoads.map((c) => c.id).sort();
const consecuencia = (clave, id, ...mas) => guia(clave, [id, ...mas]).consecuencia(id);
/** Llega al final saltando solo maniobras: nunca puede quedar trabado en el montaje ni en la puesta en servicio. */
function termina(g) { for (let i = 0; !g.terminado; i++) { assert.ok(i < 300, 'no avanza'); const q = g.paso; if (q.tipo === 'falta' && g.obligatoria(q.id)) { assert.equal(g.hacer().ok, false, 'sin esto no se puede seguir'); g.recuperar(q.id); continue; } const r = g.hacer(); if (!r.ok) { assert.equal(q.tipo, 'maniobra', `${g.clave} sin ${[...g.omitidas]}: se traba en ${q.tipo} ${q.id}: ${r.razon}`); g.saltar(); } } return g; }

test('Cada pieza que se puede omitir dice qué provoca, y ninguna deja sin salida', () => {
  let n = 0;
  for (const clave of RUTA) for (const id of guia(clave).orden.keys()) {
    const g = guia(clave); if (!g.omisible(id)) { assert.ok([ComponentType.BUSBAR, ComponentType.TRANSFORMER, ComponentType.SOURCE, ComponentType.FEEDER_LOAD].includes(g.equipo(id).type), `${id} debería poder omitirse`); continue; }
    const h = guia(clave, [id]), x = h.consecuencia(id), m = escena(x); n++;
    assert.match(x.texto, /^[A-ZÁÉÍÓÚ].*\.$/s, `${clave} ${id}: «${x.texto}»`); assert.doesNotMatch(x.texto, /undefined|null|NaN|«»|  |\bde el |\. ?,|\.\./, `${clave} ${id}: «${x.texto}»`); assert.ok(x.texto.length < 430, `${clave} ${id}: muy largo, ${x.texto.length}`);
    assert.ok(x.marca && m.getComponent(x.marca), `${clave} ${id}: no señala ningún equipo`); assert.equal(x.obligatoria, h.equipo(id).type === ComponentType.CIRCUIT_BREAKER);
    // Lo que el texto da por perdido es lo que se queda sin servicio en la red
    if (/Se apaga todo/.test(x.texto)) assert.equal(sinServicio(m).length, m.getAllComponents().filter((c) => c.type === ComponentType.FEEDER_LOAD).length, `${clave} ${id}`);
    termina(h);
  }
  assert.ok(n > 400, `se probaron ${n}`);
});

test('Sin el TC, la falla la despeja otro más atrás y se pierde lo que no tenía nada que ver', () => {
  const x = consecuencia('SINGLE_BUS', 'TC-OUT1'), m = escena(x); assert.equal(x.marca, 'TR-1');
  assert.equal(m.getComponent('CB-OUT1').operationalState, OperationalState.CLOSED, 'el interruptor ciego no abre'); assert.equal(m.getComponent('CB-SRC').operationalState, OperationalState.OPEN); assert.deepEqual(sinServicio(m), ['LD-1', 'LD-2', 'LD-3']);
  assert.match(x.texto, /no abre: sin su TC.*La despeja «Interruptor llegada».*«Carga urbana 23 kV» y «Línea de enlace 220 kV», que no tenían nada que ver/s);
  // En la llegada no hay nadie más atrás: la corta el otro extremo de la línea
  assert.match(consecuencia('SINGLE_BUS', 'TC-SRC').texto, /En esta subestación no la corta nadie/);
  // El acoplador de transferencia se juzga cuando está reemplazando a otro
  assert.match(consecuencia('MAIN_TRANSFER', 'TC-TIE').texto, /^El acoplador está reemplazando a otro interruptor.*«Barra de transferencia 220 kV»/s);
  // En un parque, la falla de un campo se lleva al parque completo
  assert.match(consecuencia('SOLAR_PV_COLLECTOR', 'TC-PV1').texto, /«Campo solar 1».*el parque completo deja de entregar/s);
});

test('Sin un seccionador, el interruptor abierto sigue con un borne vivo', () => {
  for (const [clave, id, cb] of [['SINGLE_BUS', 'DS-OUT1', 'CB-OUT1'], ['SINGLE_BUS', 'DS-SRC-L', 'CB-SRC'], ['MAIN_TRANSFER', 'DS-OUT1-L', 'CB-OUT1'], ['MAIN_TRANSFER', 'DS-IN-L', 'CB-IN'], ['DOUBLE_BUS_TRANSFER', 'DS-OUT1-L', 'CB-OUT1'], ['RING_BUS', 'DS-1A', 'CB-RING-1'], ['BREAKER_AND_A_HALF', 'DS-MID-B', 'CB-MID'], ['SOLAR_PV_COLLECTOR', 'DS-GRID-L', 'CB-GRID']]) {
    const x = consecuencia(clave, id), a = aislamiento(escena(x), cb); assert.equal(x.marca, cb, `${clave} ${id}`); assert.equal(a.vivos.length, 1, `${clave} ${id}: un solo lado vivo`); assert.match(x.texto, /un borne tiene tensión|sigue con tensión/);
  }
  assert.match(consecuencia('SINGLE_BUS', 'DS-OUT1').texto, /apagar «Barra principal 220 kV», y quedan sin servicio «Carga urbana 23 kV» y «Línea de enlace 220 kV»\.$/);
  assert.match(consecuencia('BREAKER_AND_A_HALF', 'DS-1A').texto, /Nadie queda sin servicio/); assert.match(consecuencia('SINGLE_BUS', 'DS-SRC-L').texto, /pedir que corten «Red interconectada 220 kV»/);
});

test('Donde iba un selector o un seccionador que va abierto queda un hueco; en lo demás el conductor pasa de largo', () => {
  const une = (g, a, b) => { const m = new NetworkModel(); m.load(g.enServicio()); return m.getAllConnections().some((r) => [r.fromComponentId, r.toComponentId].sort().join() === [a, b].sort().join()); };
  assert.ok(une(guia('SINGLE_BUS', ['DS-OUT1']), 'BB-1', 'CB-OUT1')); assert.ok(une(guia('SINGLE_BUS', ['DS-OUT1', 'CB-OUT1', 'TC-OUT1']), 'BB-1', 'PR-OUT1'), 'tres seguidas');
  const t = guia('MAIN_TRANSFER', ['DS-BYPASS1']); assert.ok(une(t, 'DS-OUT1-L', 'PR-OUT1'), 'el paño sigue entero'); assert.ok(![...t.enServicio().connections].some((r) => r.fromComponentId === 'BB-TRANS' && r.toComponentId === 'PR-OUT1'));
  // Si falta un selector, su par toma el circuito
  const d = guia('DOUBLE_BUS_SINGLE_BREAKER', ['DS-OUT1-B1']); assert.equal(d.enServicio().components.find((c) => c.id === 'DS-OUT1-B2').operationalState, OperationalState.CLOSED); assert.ok(d.pasos.some((q) => q.tipo === 'opera' && q.id === 'DS-OUT1-B2'));
  assert.ok(guia('DOUBLE_BUS_SINGLE_BREAKER', ['DS-OUT1-B1', 'DS-OUT1-B2']).obligatoria('DS-OUT1-B2'), 'pero uno de los dos tiene que estar');
});

test('La maniobra final no sale si falta la pieza que la hacía posible', () => {
  const fin = (clave, id) => termina(guia(clave, [id])).comprobar();
  assert.match(fin('MAIN_TRANSFER', 'DS-OUT1-L').motivos.join(), /«Interruptor salida 1» sigue con tensión por un lado/); assert.match(fin('MAIN_TRANSFER', 'DS-BYPASS1').motivos.join(), /sin servicio «Carga industrial 66 kV», y no tenía que pasar/);
  assert.match(fin('SINGLE_BUS', 'DS-OUT1').motivos.join(), /sigue con tensión/); assert.match(fin('H_SCHEME_BRIDGE', 'ES-L1').motivos.join(), /a mano, con equipos portátiles/);
  assert.match(fin('DOUBLE_BUS_SINGLE_BREAKER', 'DS-OUT1-B2').motivos.join(), /«Barra 1 \(220 kV\)» sigue con tensión|sin servicio/); assert.ok(fin('SINGLE_BUS', 'TP-SRC').ok, 'lo que no toca la maniobra no la arruina');
  // El guion no miente: con todo puesto, resulta
  for (const clave of RUTA) assert.ok(termina(guia(clave)).comprobar().ok, clave);
});

test('Una pieza omitida se puede volver a poner en cualquier momento, sin perder el lugar', () => {
  const normal = (g) => Object.fromEntries(g.networkModel.getAllComponents().map((c) => [c.id, c.operationalState]));
  for (const [clave, id] of [['MAIN_TRANSFER', 'DS-OUT1-L'], ['SINGLE_BUS', 'TC-OUT1'], ['DOUBLE_BUS_SINGLE_BREAKER', 'DS-OUT1-B1'], ['RING_BUS', 'DS-1A']]) for (const tipo of ['equipo', 'falta', 'opera', 'maniobra', 'fin']) {
    const g = guia(clave, [id]), llega = tipo === 'equipo' ? g.orden.get(id) + 2 : g.pasos.findIndex((q) => q.tipo === tipo) + (tipo === 'maniobra' ? 2 : 0); while (g.n < llega) { const r = g.hacer(); if (!r.ok) g.saltar(); }
    const { tipo: t, id: i } = g.paso; g.recuperar(id); if (tipo !== 'falta') assert.deepEqual([g.paso.tipo, g.paso.id], [t, i], `${clave} ${id} en ${tipo}`); assert.ok(g.puesto(id)); assert.ok(g.networkModel.getComponent(id));
    termina(g); assert.ok(g.comprobar().ok); const entera = termina(guia(clave)); assert.deepEqual(normal(g), normal(entera));
  }
});

test('Varias omisiones a la vez tampoco lo dejan sin salida', () => {
  let s = 7; const azar = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
  for (const clave of RUTA) for (let k = 0; k < 8; k++) {
    const g = guia(clave), l = [...g.orden.keys()].filter((id) => g.omisible(id)), fuera = l.filter(() => azar() < 0.05 + 0.045 * k), h = guia(clave, fuera);
    for (const id of fuera) { const x = h.consecuencia(id); assert.match(x.texto, /\.$/, `${clave} sin ${fuera}: ${id}`); assert.doesNotMatch(x.texto, /undefined|null|«»/, `${clave} sin ${fuera}: ${id}: ${x.texto}`); }
    termina(h); h.reiniciar(); assert.equal(h.networkModel.components.size, 0);
  }
});
