/**
 * Pruebas unitarias - Patio a escala
 * Las distancias en aire de las 18 topologías. Va aparte de las láminas porque trazar a escala es lo que más demora: así corren a la vez.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { NetworkModel } from '../src/model/network-model.js';
import { TOPOLOGY_PRESET_KEYS, loadTopologyPreset } from '../src/model/topology-presets.js';
import { acercamientos, patioReal } from '../src/model/patio-real.js';

describe('Patio a escala', () => {
  it('debe guardar las distancias de seguridad en todos los patios', () => {
    for (const clave of Object.values(TOPOLOGY_PRESET_KEYS)) {
      const m = new NetworkModel(); loadTopologyPreset(m, clave);
      const p = patioReal(m), cerca = acercamientos(p);
      assert.deepEqual(cerca, [], `${clave}: conductores demasiado cerca`);
      assert.equal([...p.equipos.values()].length, m.getAllComponents().length, `${clave}: equipos`);
    }
  });
});
