/**
 * Obra - SubstationTopologySim
 * Lo que se ve en el patio mientras se monta: las fundaciones, y translúcida en su lugar, la pieza que sigue. Las dos salen de las mismas piezas
 * del patio, así que cada poste cae justo sobre la suya.
 */
/* global THREE */

import { ComponentType } from '../model/components.js';
import { FASE } from './disposicion.js';

export function crearObra(taller) {
  const { K, X } = taller, grupo = new THREE.Group(), gFantasmas = new THREE.Group(), fantasmas = new Map(), altos = new Map();
  // Un pelo más atrás que la base de la pieza: cuando ella llega, la cubre
  const mLosa = K.mat('#a4abba', 0, 0.95, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }), mFantasma = K.mat('#485199', 0, 0.6, { transparent: true, opacity: 0.45, depthWrite: false });
  let losas = null; grupo.add(gFantasmas);

  /** Solo el hormigón de cada pieza, junto en una sola malla. */
  function fundaciones(plantilla, base) {
    const { r, g, b } = X.hormigon.color, esHormigon = (c, j) => Math.abs(c.getX(j) - r) + Math.abs(c.getY(j) - g) + Math.abs(c.getZ(j) - b) < 2e-3, pos = [], nor = [], v = new THREE.Vector3();
    for (const [id, e] of base.equipos) {
      const pieza = taller.construir(plantilla.getComponent(id), e); altos.set(id, pieza.alto); pieza.grupo.position.set(e.x, 0, e.z); pieza.grupo.updateMatrixWorld(true);
      pieza.grupo.traverse((o) => {
        const c = o.geometry && o.geometry.attributes.color; if (!c) return; const { position, normal } = o.geometry.attributes, i = o.geometry.index.array;
        for (let k = 0; k < i.length; k += 3) { const t = [i[k], i[k + 1], i[k + 2]]; if (!t.every((j) => esHormigon(c, j))) continue; t.forEach((j) => { v.fromBufferAttribute(position, j).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(normal, j).transformDirection(o.matrixWorld); nor.push(v.x, v.y, v.z); }); }
      });
      (pieza.propias || []).forEach((q) => q.dispose());
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); q.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); return q;
  }

  function quitarFantasma(id) { const f = fantasmas.get(id); gFantasmas.remove(f.grupo); (f.pieza.propias || []).forEach((g) => g.dispose()); f.cuerpo.geometry.dispose(); fantasmas.delete(id); }

  return {
    grupo, fantasmas,
    /** Prepara el terreno de una topología. */
    armar(plantilla, base) { this.quitar(); losas = new THREE.Mesh(fundaciones(plantilla, base), mLosa); losas.receiveShadow = true; losas.visible = false; grupo.add(losas); },
    quitar() { [...fantasmas.keys()].forEach(quitarFantasma); altos.clear(); if (losas) { grupo.remove(losas); losas.geometry.dispose(); losas = null; } },
    cimentar(si) { if (losas) losas.visible = si; },
    get cimentado() { return Boolean(losas && losas.visible); },
    alto: (id) => altos.get(id) || 5,
    /** Las piezas que se muestran translúcidas: la que sigue, o el paño completo si es una repetición. */
    mostrar(plantilla, base, ids) {
      [...fantasmas.keys()].filter((id) => !ids.includes(id)).forEach(quitarFantasma);
      for (const id of ids) {
        if (fantasmas.has(id)) continue; const comp = plantilla.getComponent(id), e = base.equipos.get(id), pieza = taller.construir(comp, e), barra = comp.type === ComponentType.BUSBAR;
        pieza.poner?.({ cerrado: false, consignado: false }, (o, k, meta) => { o[k] = meta; }); (pieza.dentro || []).forEach((o) => { o.visible = false; });
        pieza.grupo.traverse((o) => { if (o.isMesh) { o.material = mFantasma; o.castShadow = o.receiveShadow = false; } });
        const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(e.w, pieza.alto, barra ? FASE * 2 + 0.6 : e.d), X.vidrio); cuerpo.visible = false; cuerpo.position.y = pieza.alto / 2;
        const g = K.grupo(pieza.grupo, cuerpo); g.position.set(e.x, 0, e.z); gFantasmas.add(g); fantasmas.set(id, { id, comp, e, pieza, grupo: g, cuerpo });
      }
    },
    tenir(dia) { mFantasma.color.set(dia ? '#485199' : '#0ED1FF'); mFantasma.emissive.set(dia ? '#485199' : '#0ED1FF'); mFantasma.emissiveIntensity = dia ? 0.35 : 0.2; mLosa.color.set(dia ? '#a4abba' : '#6d7486'); }
  };
}
