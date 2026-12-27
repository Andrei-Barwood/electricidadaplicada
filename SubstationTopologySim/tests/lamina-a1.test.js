/**
 * Pruebas unitarias - Proyecto A1 de una subestación
 * Las 18 topologías salen completas: unilineal, planta y cortes a escala, malla, trifilar y conexionado, sin tocar el modelo.
 */

import { createRequire } from 'node:module';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { NetworkModel } from '../src/model/network-model.js';
import { TOPOLOGY_PRESET_KEYS, TOPOLOGY_PRESETS_METADATA, loadTopologyPreset } from '../src/model/topology-presets.js';
import { acercamientos, patioReal } from '../src/model/patio-real.js';
import { laminaA1 } from '../src/model/lamina-a1.js';
import { fichasDe } from '../src/model/proyecto-a1.js';
import { InterlockingEngine } from '../src/model/interlocking-engine.js';
import { orientar, rama, seMontan, separar, trazarRamas } from '../src/model/recorrido.js';

const Conexionado = createRequire(import.meta.url)('../../conexionado.js');
// Un lápiz que anota todo lo que se le pide, con la capa del momento
const lapiz = () => {
  const z = [];
  return new Proxy({ z, capa: '' }, {
    get: (o, k) => (k in o ? o[k] : (...a) => { z.push([k, o.capa, ...a]); if (k === 'bloque' && typeof a[4] === 'function') a[4](lapiz()); })
  });
};
const datos = (m) => { const { timestamp, ...resto } = m.toJSON(); return JSON.stringify(resto); };

describe('Proyecto A1 de una subestación', () => {
  const HOJAS = [/^Diagrama unilineal/, /^Planta/, /^Corte/, /^Vista/, /^Fundaciones/, /^Malla/, /^Diagrama de conexiones/, /^Tabla de conexionado/, /^Equipos/];
  it('debe dar el proyecto completo de las 18 topologías sin cambiar el modelo', () => {
    for (const clave of Object.values(TOPOLOGY_PRESET_KEYS)) {
      const m = new NetworkModel(), plantilla = new NetworkModel(); loadTopologyPreset(m, clave); loadTopologyPreset(plantilla, clave);
      const antes = datos(m), p = laminaA1(m, { clave, plantilla, Conexionado, interlocking: new InterlockingEngine(), meta: TOPOLOGY_PRESETS_METADATA[clave], fecha: '01-01-2027' });
      const nombres = p.hojas.map((h) => h.nombre);
      const barras = m.getAllComponents().some((c) => c.type === 'BUSBAR'); // un anillo no tiene barras que mirar de frente
      for (const r of HOJAS) if (barras || !r.test('Vista')) assert.ok(nombres.some((n) => r.test(n)), `${clave}: falta la lámina ${r} en ${nombres.join(', ')}`);
      const L = lapiz(); p.hojas[0].dibujar(L);
      const letras = L.z.filter(([t]) => ['letra', 'nota', 'texto'].includes(t)).map(([, , t]) => String(t)).join('\n');
      // En el unilineal va la sigla de cada equipo; su nombre completo, en las tablas
      const tablas = JSON.stringify(p.hojas.flatMap((h) => [...(h.tablas || []), ...(h.flujo || [])]).map((t) => t.filas)), fichas = fichasDe(m);
      for (const c of m.getAllComponents()) { const { sigla, nombre } = fichas.get(c.id); assert.ok(letras.includes(sigla), `${clave}: falta ${sigla} en el unilineal`); assert.ok(tablas.includes(sigla) && tablas.includes(nombre), `${clave}: falta ${nombre} en las tablas`); }
      for (const h of p.hojas) {
        const D = lapiz(); if (h.dibujar) h.dibujar(D);
        for (const [t, , ...a] of D.z) assert.ok(!a.flat(3).some((v) => typeof v === 'number' && !Number.isFinite(v)), `${clave}, ${h.nombre}: ${t} ${a}`);
        for (const t of [...(h.tablas || []), ...(h.flujo || [])]) for (const f of t.filas) assert.ok(f.ancha || (f.length === t.cols.length && f.every((v) => !/undefined|NaN|null/.test(v))), `${clave}: ${t.titulo}, ${f}`);
      }
      assert.equal(datos(m), antes, `${clave}: el modelo cambió`);
      assert.ok(p.planilla[0].filas.length && p.planilla[0].filas.every((f) => f.includes('Coincide')), `${clave}: recién cargada, todo coincide`);
    }
  });

  it('debe decir qué conexión falta y cuál sobra respecto de la topología', () => {
    const clave = Object.values(TOPOLOGY_PRESET_KEYS)[0], m = new NetworkModel(), plantilla = new NetworkModel(); loadTopologyPreset(m, clave); loadTopologyPreset(plantilla, clave);
    m.removeConnection(m.getAllConnections()[0].id);
    const f = laminaA1(m, { clave, plantilla, Conexionado }).planilla[0].filas;
    assert.equal(f.filter((x) => x.includes('Falta')).length, 1);
  });

  it('debe guardar las distancias de seguridad en todos los patios', () => {
    for (const clave of Object.values(TOPOLOGY_PRESET_KEYS)) {
      const m = new NetworkModel(); loadTopologyPreset(m, clave);
      const p = patioReal(m), cerca = acercamientos(p);
      assert.deepEqual(cerca, [], `${clave}: conductores demasiado cerca`);
      assert.equal([...p.equipos.values()].length, m.getAllComponents().length, `${clave}: equipos`);
    }
  });

  it('debe separar los equipos encimados y conservar su orden', () => {
    for (const clave of Object.values(TOPOLOGY_PRESET_KEYS)) {
      const m = new NetworkModel(); loadTopologyPreset(m, clave);
      const l = m.getAllComponents(), y = separar(l), choca = (a, b) => a.position.x < b.position.x + b.dimensions.width && b.position.x < a.position.x + a.dimensions.width && y.get(a.id) < y.get(b.id) + b.dimensions.height && y.get(b.id) < y.get(a.id) + a.dimensions.height;
      l.forEach((a, i) => l.slice(i + 1).forEach((b) => assert.ok(!choca(a, b), `${clave}: ${a.name} toca ${b.name}`)));
    }
  });

  it('no debe montar una rama sobre otra que sale de otro terminal: parecerían unidas', () => {
    for (const clave of Object.values(TOPOLOGY_PRESET_KEYS)) {
      const m = new NetworkModel(); loadTopologyPreset(m, clave);
      const l = trazarRamas(orientar(m)), comparten = (p, q) => [p.a.id, p.b.id].some((id) => id === q.a.id || id === q.b.id);
      l.forEach((p, i) => l.slice(i + 1).forEach((q) => assert.ok(comparten(p, q) || !seMontan(p.puntos, q.puntos), `${clave}: ${p.a.id}-${p.b.id} sobre ${q.a.id}-${q.b.id}`)));
    }
  });

  it('debe entrar a cada equipo por su terminal, sin cruzarlo', () => {
    // De la salida de un interruptor (abajo) a la entrada de un trafo que está más arriba
    const l = rama({ x: 300, y: 400, lado: 1 }, { x: 100, y: 350, lado: -1 });
    assert.ok(l[1][1] > 400 && l[l.length - 2][1] < 350);
    l.slice(1).forEach(([x, y], i) => assert.ok(x === l[i][0] || y === l[i][1], 'debe ser ortogonal'));
    // Dos equipos muy juntos se unen derecho, y si la fuente entra por abajo, la rama rodea el interruptor
    assert.equal(rama({ x: 50, y: 0, lado: 1 }, { x: 50, y: 10, lado: -1 }).length, 2);
    assert.ok(rama({ x: 50, y: 0, lado: 1 }, { x: 50, y: 100, lado: 1 }).some(([x]) => x > 90));
    assert.deepEqual(rama({ x: 200, y: 90, lado: 0, desde: 0, hasta: 400 }, { x: 120, y: 150, lado: -1 }), [[120, 90], [120, 150]], 'a la barra se baja derecho');
    assert.deepEqual(rama({ x: 50, y: 0, lado: 1 }, { x: 50, y: 100, lado: -1 }), [[50, 0], [50, 100]]);
  });

  it('debe girar en el dibujo el interruptor que tiene sus vecinos al otro lado, sin tocar el modelo', () => {
    const m = new NetworkModel(); loadTopologyPreset(m, 'RING_BUS_6CB');
    const antes = datos(m), girado = orientar(m).getComponent('CB-R6');
    assert.equal(girado.terminals[0].relY, 1); assert.equal(m.getComponent('CB-R6').terminals[0].relY, 0); assert.equal(datos(m), antes);
  });

  it('debe avisar si el plano está vacío', () => assert.ok(laminaA1(new NetworkModel()).falta));
});
