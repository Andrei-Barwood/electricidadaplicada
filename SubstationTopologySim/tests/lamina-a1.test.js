/**
 * Pruebas unitarias - Lámina A1 del unifilar
 * Las 18 topologías se dibujan completas, sin equipos encimados y sin tocar el modelo.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { NetworkModel } from '../src/model/network-model.js';
import { TOPOLOGY_PRESET_KEYS, TOPOLOGY_PRESETS_METADATA, loadTopologyPreset } from '../src/model/topology-presets.js';
import { laminaA1 } from '../src/model/lamina-a1.js';
import { orientar, rama, seMontan, separar, trazarRamas } from '../src/model/recorrido.js';

const lapiz = () => {
  const z = [], c = (tipo) => (...a) => z.push([tipo, L.capa, ...a]);
  const L = { z, capa: '', linea: c('linea'), caja: c('caja'), elipse: c('elipse'), curva: c('curva'), traza: c('traza'), nota: c('nota') };
  return L;
};
const datos = (m) => { const { timestamp, ...resto } = m.toJSON(); return JSON.stringify(resto); };

describe('Lámina A1 del unifilar', () => {
  it('debe dibujar todos los equipos y ramas de las 18 topologías sin cambiar el modelo', () => {
    for (const clave of Object.values(TOPOLOGY_PRESET_KEYS)) {
      const m = new NetworkModel(); loadTopologyPreset(m, clave);
      const antes = datos(m), p = laminaA1(m, { clave, meta: TOPOLOGY_PRESETS_METADATA[clave], fecha: '01-01-2027' }), L = lapiz();
      p.hojas[0].dibujar(L);

      assert.equal(datos(m), antes, `${clave}: el modelo cambió`);
      assert.equal(L.z.filter(([t]) => t === 'traza').length, m.getAllConnections().length, `${clave}: ramas`);
      for (const c of m.getAllComponents()) assert.ok(L.z.some(([t, , texto]) => t === 'nota' && texto.startsWith(c.name)), `${clave}: falta ${c.name}`);
      for (const [, capa] of L.z.filter(([t]) => t !== 'nota')) assert.ok(p.capas[capa], `${clave}: capa ${capa} sin definir`);
      for (const t of p.hojas[0].tablas) {
        assert.equal(t.cols.reduce((s, [, w]) => s + w, 0), 204, `${clave}: ancho de ${t.titulo}`);
        for (const f of t.filas) assert.ok(f.length === t.cols.length && f.every((v) => !/undefined|NaN|null/.test(v)), `${clave}: ${t.titulo}, ${f}`);
      }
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
