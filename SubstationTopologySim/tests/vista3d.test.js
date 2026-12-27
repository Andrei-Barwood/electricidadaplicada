/**
 * Pruebas unitarias - Patio 3D
 * La disposición de las 18 topologías: cada equipo en su lugar, cada rama con sus tres conductores y ninguno tocando lo que no debe.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { NetworkModel } from '../src/model/network-model.js';
import { TOPOLOGY_PRESET_KEYS, loadTopologyPreset } from '../src/model/topology-presets.js';
import { OperationalState, createComponent } from '../src/model/components.js';
import { ALTURA, FASE, conCorriente, disponer, escalaDe, lugarLibre, tipoDeFuente } from '../src/vista3d/disposicion.js';

const cada = (f) => { for (const clave of Object.values(TOPOLOGY_PRESET_KEYS)) { const m = new NetworkModel(); loadTopologyPreset(m, clave); f(m, disponer(m), clave); } };
const distancia = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));
/** Menor distancia entre dos segmentos en 3D. */
function cerca([p, p2], [q, q2]) {
  const resta = (a, b) => a.map((v, i) => v - b[i]), por = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), entre = (v) => Math.min(1, Math.max(0, v));
  const u = resta(p2, p), v = resta(q2, q), w = resta(p, q), a = por(u, u), e = por(v, v), f = por(v, w), c = por(u, w), b = por(u, v), d = a * e - b * b;
  let s = d > 1e-9 ? entre((b * f - c * e) / d) : 0, t = e > 1e-9 ? (b * s + f) / e : 0;
  if (t < 0) { t = 0; s = entre(-c / (a || 1)); } else if (t > 1) { t = 1; s = entre((b - c) / (a || 1)); }
  return distancia(p.map((x, i) => x + u[i] * s), q.map((x, i) => x + v[i] * t));
}

describe('Patio 3D: disposición', () => {
  it('debe parar todos los equipos sin que se toquen', () => cada((m, p, clave) => {
    const l = [...p.equipos.values()];
    assert.equal(l.length, m.getAllComponents().length, clave);
    l.forEach((a, i) => l.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 1e-6 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2 - 1e-6, `${clave}: ${a.id} toca ${b.id}`)));
  }));

  it('debe llevar tres conductores de un terminal al otro en cada rama', () => cada((m, p, clave) => {
    assert.equal(p.ramas.length, m.getAllConnections().length, clave);
    for (const r of p.ramas) {
      assert.equal(r.fases.length, 3);
      for (const [t, final] of [[r.a, false], [r.b, true]]) {
        const e = p.equipos.get(t.comp), q = e.terminales.find((x) => x.id === t.id);
        r.fases.forEach((f, i) => {
          const [x, y, z] = final ? f[f.length - 1] : f[0];
          assert.ok(f.every((v) => v.every(Number.isFinite)), `${clave} ${r.id}`);
          assert.ok(Math.abs(y - q.punta.y) < 1e-6 && x > e.x - e.w / 2 - 0.01 && x < e.x + e.w / 2 + 0.01, `${clave} ${r.id}: la fase ${i + 1} no llega a ${t.id}`);
          assert.ok(Math.abs(z - (q.barra ? e.z + (i - 1) * FASE : e.z + q.punta.z)) < 1e-6, `${clave} ${r.id}: la fase ${i + 1} llega a otra parte de ${t.id}`);
        });
      }
    }
  }));

  it('no debe juntar conductores de fases distintas ni de ramas que no comparten terminal', () => cada((m, p, clave) => {
    const seg = (f) => f.slice(1).map((q, i) => [f[i], q]), ramas = p.ramas.map((r) => ({ r, f: r.fases.map(seg) }));
    for (const { r, f } of ramas) for (const [i, j] of [[0, 1], [1, 2], [0, 2]]) for (const a of f[i]) for (const b of f[j]) assert.ok(cerca(a, b) > 0.3, `${clave} ${r.id}: las fases ${i + 1} y ${j + 1} se juntan`);
    ramas.forEach(({ r, f }, i) => ramas.slice(i + 1).forEach(({ r: s, f: g }) => {
      if ([r.a.id, r.b.id].some((id) => id === s.a.id || id === s.b.id)) return;
      for (const a of f.flat()) for (const b of g.flat()) assert.ok(cerca(a, b) > 0.3, `${clave}: ${r.id} toca ${s.id}`);
    }));
  }));

  it('debe sostener cada barra con al menos dos marcos, sin atravesar conductores', () => cada((m, p, clave) => {
    for (const e of p.equipos.values()) if (e.barra) {
      assert.ok(e.soportes.length >= 2, `${clave}: ${e.id} tiene ${e.soportes.length} soportes`);
      for (const r of p.ramas) for (const f of r.fases) f.slice(1).forEach((q, i) => { const o = f[i]; if (Math.abs(q[2] - o[2]) < 0.5 || Math.max(q[1], o[1]) > 5) return; if (Math.min(q[2], o[2]) < e.z + 1.7 && Math.max(q[2], o[2]) > e.z - 1.7) for (const x of e.soportes) assert.ok(Math.abs(x - q[0]) > 0.3, `${clave}: ${r.id} atraviesa un marco de ${e.id}`); });
    }
  }));

  it('debe pasar bajo las barras ajenas y sobre los demás conductores', () => assert.ok(ALTURA.largo + 0.8 < ALTURA.ancho && ALTURA.ancho + 1.5 < ALTURA.barra));

  it('debe reconocer la clase de cada fuente y agrandar con la tensión', () => {
    const f = (name) => tipoDeFuente(createComponent('SOURCE', { id: 'X', name }));
    assert.deepEqual(['Inversores Campo Solar 1', 'Circuito Aerogeneradores 2', 'Grupos Diésel Respaldo', 'Red 220 kV'].map(f), ['solar', 'eolica', 'diesel', 'torre']);
    assert.ok(escalaDe(0.4) < escalaDe(66) && escalaDe(66) < escalaDe(220) && escalaDe(220) < escalaDe(500));
  });

  it('debe mover la corriente solo por donde hay consumo', () => {
    const m = new NetworkModel(); loadTopologyPreset(m, 'SINGLE_BUS');
    assert.equal(conCorriente(m, m.recalculateTopology()).size, m.getAllConnections().length);
    const cb = m.getAllComponents().filter((c) => c.type === 'CIRCUIT_BREAKER')[1]; m.updateComponent(cb.id, { operationalState: OperationalState.OPEN });
    const a = m.lastTopologyAnalysis, corre = conCorriente(m, a), hacia = m.getConnectionsForComponent(cb.id).filter((r) => a.energizedConnectionIds.has(r.id));
    assert.ok(hacia.length > 0 && hacia.every((r) => !corre.has(r.id)), 'la rama que llega a un interruptor abierto tiene tensión, pero no corriente');
    assert.ok(corre.size > 0 && [...corre].every((id) => a.energizedConnectionIds.has(id)));
    m.getAllComponents().filter((c) => c.type === 'CIRCUIT_BREAKER').forEach((c) => m.updateComponent(c.id, { operationalState: OperationalState.OPEN })); assert.equal(conCorriente(m, m.lastTopologyAnalysis).size, 0);
  });

  it('debe encontrar un lugar libre para un equipo nuevo, sin mover a los demás', () => cada((m, p, clave) => {
    for (const vecino of m.getAllComponents()) {
      const c = m.createFreeComponent('CIRCUIT_BREAKER'); c.position = lugarLibre(m, c, vecino.position.x, vecino.position.y);
      const antes = new Map([...p.equipos.values()].map((e) => [e.id, e.z])); m.components.set(c.id, c);
      for (const e of disponer(m).equipos.values()) if (antes.has(e.id)) assert.equal(e.z, antes.get(e.id), `${clave}: ${e.id} se corrió`);
      m.components.delete(c.id);
    }
  }));

  it('debe volver del patio al plano', () => cada((m, p, clave) => {
    for (const c of m.getAllComponents()) if (c.type !== 'BUSBAR') { const e = p.equipos.get(c.id), q = p.enPlano(e.x, e.y / 10 + 0.01); assert.ok(Math.abs(q.x - c.position.x - c.dimensions.width / 2) < 1 && Math.abs(q.y - c.position.y) < 45, `${clave}: ${c.id}`); }
  }));

  it('debe disponer un plano vacío sin fallar', () => assert.equal(disponer(new NetworkModel()).ramas.length, 0));
});
