/**
 * Pruebas del montaje guiado: las 18 topologías de la malla de tierra a la maniobra final, lo que pasa al dejar fuera una pieza, y que volver atrás
 * o retomar dé siempre el mismo estado. Todo pasa por los enclavamientos de verdad.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { ComponentType } from '../src/model/components.js';
import { NetworkModel } from '../src/model/network-model.js';
import { InterlockingEngine } from '../src/model/interlocking-engine.js';
import { TopologyValidator } from '../src/model/topology-validator.js';
import { TOPOLOGY_PRESETS_METADATA } from '../src/model/topology-presets.js';
import { Montaje } from '../src/guia/montaje.js';
import { MANIOBRAS, RUTA } from '../src/guia/maniobras.js';
import { PAPELES, TERRENO } from '../src/guia/papeles.js';

const guia = (clave, datos = {}) => { const g = new Montaje({ clave, networkModel: new NetworkModel(), interlocking: new InterlockingEngine(null, null), datos }); g.mostrar(); return g; };
const estado = (m) => Object.fromEntries(m.getAllComponents().map((c) => [c.id, c.operationalState]));
const ramas = (m) => m.getAllConnections().map((r) => [r.fromTerminalId, r.toTerminalId].sort().join('–')).sort();


test('Hay una guía para cada una de las 18 topologías', () => {
  assert.deepEqual([...RUTA].sort(), Object.keys(TOPOLOGY_PRESETS_METADATA).sort());
  for (const [clave, m] of Object.entries(MANIOBRAS)) for (const k of ['idea', 'titulo', 'intro', 'cierre']) assert.ok(m[k]?.length > 10, `${clave}: falta ${k}`);
});

test('Cada papel dice para qué sirve, todos se usan y ninguno falta', () => {
  const usados = new Set(RUTA.flatMap((k) => [...guia(k).rol.values()]));
  assert.deepEqual([...usados].sort(), Object.keys(PAPELES).sort());
  for (const [rol, p] of Object.entries({ ...PAPELES, terreno: TERRENO })) { for (const t of [p.para, p.falta].filter(Boolean)) { assert.match(t, /^[A-ZÁÉÍÓÚ].*\.$/s, `${rol}: «${t}»`); assert.ok(t.length < 260, `${rol}: muy largo`); } if (p.norma) assert.match(p.norma, /RPTD N°\d+, \d|IEC \d/, rol); }
});

for (const clave of RUTA) test(`${clave}: se monta pieza por pieza, se pone en servicio y termina su maniobra`, () => {
  const g = guia(clave), puestas = new Set();
  assert.equal(g.networkModel.components.size, 0, 'parte con el terreno vacío');
  while (g.paso.tipo !== 'opera') {
    const q = g.paso; if (q.tipo === 'equipo') { const f = g.ficha(q.id); assert.ok(f.t && f.para, q.id); assert.doesNotMatch(f.ubica, /\bde el |undefined/, q.id); if (f.comp.type !== ComponentType.BUSBAR) assert.ok(f.ubica, `${q.id}: no dice dónde va`); puestas.add(q.id); }
    assert.ok(g.hacer().ok);
    // Durante el montaje no hay tensión en ninguna parte, y nada queda colgando sin que la pieza siguiente lo tome
    assert.equal(TopologyValidator.analyze(g.networkModel).energizedComponentIds.size, 0);
  }
  assert.equal(puestas.size, g.plantilla.components.size); assert.deepEqual(ramas(g.networkModel), ramas(g.plantilla), 'quedan todas las ramas');
  while (g.paso.tipo === 'opera') { const q = g.paso, r = g.hacer(); assert.ok(r.ok, `${q.id}: ${r.razon}`); assert.match(q.texto, /\.$/); assert.equal(TopologyValidator.analyze(g.networkModel).errors.length, 0); }
  assert.deepEqual(estado(g.networkModel), estado(g.plantilla), 'la puesta en servicio llega al estado normal de la plantilla');
  assert.equal(TopologyValidator.analyze(g.networkModel).unsuppliedLoads.length, 0);
  while (!g.terminado) { const q = g.paso, r = g.hacer(); assert.ok(r.ok, `${q.accion} ${q.id}: ${r.razon}`); }
  const fin = g.comprobar(); assert.ok(fin.ok, fin.motivos.join(' ')); assert.deepEqual(fin.sinServicio.map((c) => c.id).sort(), [...(g.guion.sinServicio || [])].sort(), 'se pierde justo lo que la guía dice');
});

test('Los parques toman la tensión de la red antes de entregar', () => {
  for (const [clave, campo, barra] of [['SOLAR_PV_COLLECTOR', 'PV-1', 'BB-COL'], ['WIND_FARM_EVACUATION', 'WTG-1', 'BB-WIND']]) {
    const g = guia(clave), pasos = g.pasos.filter((q) => q.tipo === 'opera').map((q) => q.id); assert.equal(pasos[0], 'LD-GRID'); g.irA(g.pasos.findIndex((q) => q.tipo === 'opera' && q.id === campo));
    const a = TopologyValidator.analyze(g.networkModel); assert.ok(a.energizedComponentIds.has(barra), 'la barra ya tiene tensión'); assert.ok(a.unsuppliedLoads.some((c) => c.id === 'LD-GRID'), 'y todavía no se entrega nada');
    g.hacer(); assert.ok(TopologyValidator.analyze(g.networkModel).suppliedLoads.some((c) => c.id === 'LD-GRID'));
  }
});

test('Deshacer, saltar y retomar dan el mismo estado que llegar paso a paso', () => {
  for (const clave of ['MAIN_TRANSFER', 'BREAKER_AND_A_HALF', 'GIS_COMPACT', 'SOLAR_PV_COLLECTOR']) {
    const g = guia(clave, { omitidas: ['ES-SRC', 'ES-IN', 'ES-SRC1', 'ES-PV1'] }); while (!g.terminado) {
      if (!g.hacer().ok) g.saltar(); if (g.n % 7) continue; const otra = guia(clave, JSON.parse(JSON.stringify(g.datos())));
      assert.deepEqual(estado(otra.networkModel), estado(g.networkModel), `${clave}, paso ${g.n}`); assert.deepEqual(ramas(otra.networkModel), ramas(g.networkModel));
    }
    const antes = estado(g.networkModel), n = g.n; g.deshacer(); g.deshacer(); while (!g.terminado) if (!g.hacer().ok) g.saltar(); assert.equal(g.n, n); assert.deepEqual(estado(g.networkModel), antes);
  }
});

test('Un avance guardado que ya no calza no rompe nada', () => {
  for (const datos of [{ n: 9999 }, { n: -4 }, { n: 'x' }, { omitidas: ['NO-EXISTE', 'BB-1', 'TR-1'] }, { n: 3.7, omitidas: null }]) { const g = guia('SINGLE_BUS', datos); assert.ok(g.paso); assert.equal(g.omitidas.size, 0); }
});
