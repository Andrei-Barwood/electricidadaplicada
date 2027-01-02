/**
 * Pruebas de lo que sostiene al montaje guiado fuera de la lógica eléctrica: la memoria del avance y el patio a medio montar.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { NetworkModel } from '../src/model/network-model.js';
import { InterlockingEngine } from '../src/model/interlocking-engine.js';
import { crearMemoria } from '../src/guia/memoria.js';
import { Montaje } from '../src/guia/montaje.js';
import { RUTA } from '../src/guia/maniobras.js';
import { disponer, disponerParte } from '../src/vista3d/disposicion.js';

const almacen = (inicial = {}) => { const d = new Map(Object.entries(inicial)); return { getItem: (k) => d.get(k) ?? null, setItem: (k, v) => d.set(k, String(v)), d }; };
const guia = (clave, omitidas = []) => new Montaje({ clave, networkModel: new NetworkModel(), interlocking: new InterlockingEngine(null, null), datos: { omitidas } });

test('La memoria recuerda dónde va cada topología, cuáles se terminaron y en qué modo se estaba', () => {
  const a = almacen(), m = crearMemoria(a); assert.equal(m.leer('RING_BUS'), null); assert.equal(m.modo, null);
  m.guardar('RING_BUS', { n: 12, omitidas: ['TC-RING-1'], terminado: false }); m.guardar('SINGLE_BUS', { n: 44, omitidas: [], terminado: true }); m.recordar('guiado', 'RING_BUS');
  const otra = crearMemoria(a); assert.deepEqual(otra.leer('RING_BUS'), { n: 12, omitidas: ['TC-RING-1'] }); assert.ok(otra.hecha('SINGLE_BUS') && !otra.hecha('RING_BUS')); assert.equal(otra.modo, 'guiado'); assert.equal(otra.ultima, 'RING_BUS');
  // Empezarla de nuevo no borra que ya se hizo una vez
  otra.guardar('SINGLE_BUS', { n: 0, omitidas: [], terminado: false }); assert.ok(crearMemoria(a).hecha('SINGLE_BUS'));
});

test('Sin almacenamiento, o con algo ajeno guardado, la guía parte igual', () => {
  const cerrado = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); } };
  for (const s of [null, cerrado, almacen({ 'ea-subestaciones': '{roto' }), almacen({ 'ea-subestaciones': '[1,2]' }), almacen({ 'ea-subestaciones': '{"guias":[],"hechas":"x","modo":"otro","ultima":4}' }), almacen({ 'ea-subestaciones': 'null' })]) {
    const m = crearMemoria(s); assert.equal(m.leer('SINGLE_BUS'), null); assert.equal(m.modo, null); assert.equal(m.ultima, null); m.guardar('SINGLE_BUS', { n: 3, omitidas: [], terminado: true }); m.recordar('libre', 'SINGLE_BUS'); assert.equal(m.leer('SINGLE_BUS').n, 3); assert.ok(m.hecha('SINGLE_BUS'));
  }
});

test('A medio montar, cada equipo está donde va a quedar y las ramas son las mismas', () => {
  for (const clave of RUTA) {
    const g = guia(clave), base = disponer(g.plantilla), ids = [...g.orden.keys()];
    for (const n of [1, Math.ceil(ids.length / 2), ids.length]) {
      const m = new NetworkModel(); m.load(g.estadoEn(n + 1)); const p = disponerParte(base, m); assert.equal(p.equipos.size, n); assert.equal(p.ramas.length, m.getAllConnections().length, `${clave}, ${n} piezas`);
      for (const [id, e] of p.equipos) assert.equal(e, base.equipos.get(id)); for (const r of p.ramas) assert.ok(base.ramas.includes(r), 'no se vuelve a trazar'); assert.deepEqual(p.limites, base.limites);
    }
  }
});

test('Donde falta una pieza el conductor pasa de largo sin mover a los demás', () => {
  for (const clave of RUTA) {
    const entera = guia(clave), base = disponer(entera.plantilla), fuera = [...entera.orden.keys()].filter((id) => entera.omisible(id)).filter((_, i) => i % 5 === 2), g = guia(clave, fuera), m = new NetworkModel(); m.load(g.enServicio());
    const p = disponerParte(base, m), nuevas = p.ramas.filter((r) => !base.ramas.includes(r)); assert.equal(p.ramas.length, m.getAllConnections().length, clave); assert.ok(nuevas.length && nuevas.every((r) => r.id.startsWith('PUENTE-')), clave);
    for (const r of nuevas) for (const fase of r.fases) { assert.ok(fase.length > 1 && fase.flat().every(Number.isFinite), `${clave} ${r.id}`); }
  }
});
