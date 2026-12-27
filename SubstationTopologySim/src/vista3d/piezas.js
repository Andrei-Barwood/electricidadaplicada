/**
 * Piezas - SubstationTopologySim
 * Los equipos del patio, armados con el kit de visor3d.js. Aquí solo se dibuja: el estado viene del modelo.
 *
 * Cada constructor devuelve:
 *   grupo      objeto con origen en el centro del equipo, sobre el suelo
 *   alto       altura del equipo, para el letrero y la selección
 *   conductoras  piezas que toman el color de la tensión (opcional)
 *   tapas      lo que se quita para ver por dentro; dentro, lo que solo se ve así (opcional)
 *   mando      caja que se toca para operar: { x: [a, b], y: [a, b], z: [a, b] } (opcional)
 *   poner      ({ cerrado, consignado }, seguir) mueve las partes; seguir(objeto, clave, meta, ritmo) anima (opcional)
 *   gira       (dt, vivo) => true si sigue girando: ventiladores y aspas (opcional)
 */
/* global THREE, Visor3D */

import { ComponentType } from '../model/components.js';
import { ALTURA, FASE, FASES, escalaDe, potenciaDe, punta, tensionEn, tipoDeFuente } from './disposicion.js';

export function crearTaller() {
  const K = Visor3D.utiles(), { M, mat, grupo, malla } = K, V = K.V;
  const X = {
    hormigon: mat('#9aa0ae', 0, 0.95), acero: mat('#8791a5', 0.35, 0.5), aluminio: mat('#d3dae5', 0.55, 0.35), porcelana: mat('#8a5a44', 0, 0.32), azul: mat('#485199', 0.05, 0.5),
    estanque: mat('#6f7fa8', 0.15, 0.5), aleta: mat('#8492b6', 0.2, 0.5), cobre: mat('#c8743c', 0.6, 0.35), negro: mat('#262636', 0, 0.6), blanco: mat('#EAEEF4', 0, 0.55), rojo: mat('#ED4329', 0, 0.45), oro: mat('#CEB143', 0, 0.45),
    panel: mat('#22305f', 0.35, 0.22), grava: mat('#7c8292', 0, 1), vidrio: mat('#A5E1FA', 0, 0.15, { transparent: true, opacity: 0.22, depthWrite: false })
  };

  /* ---------- Geometría en lotes: cada equipo son pocas piezas grandes, una por material ---------- */

  // Los materiales sin nada especial comparten uno por clase y llevan el color en la geometría: menos llamadas de dibujo
  const CLASES = [mat('#ffffff', 0.45, 0.42), mat('#ffffff', 0, 0.42), mat('#ffffff', 0, 0.85)]; CLASES.forEach((m) => { m.vertexColors = true; });
  const APARTE = [X.vidrio, X.panel], claseDe = (m) => (APARTE.includes(m) ? m : CLASES[m.metalness >= 0.3 ? 0 : m.roughness < 0.8 ? 1 : 2]);

  function fundir(lista) {
    let nv = 0, ni = 0;
    lista.forEach((g) => { nv += g.attributes.position.count; ni += g.index.count; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, i = 0;
    lista.forEach((g) => {
      pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3);
      for (let k = 0; k < g.attributes.position.count; k++) col.set(g.tinte, (v + k) * 3);
      for (let k = 0; k < g.index.count; k++) idx[i + k] = g.index.array[k] + v;
      v += g.attributes.position.count; i += g.index.count; g.dispose();
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    return g;
  }
  const ARRIBA = V(0, 1, 0);
  class Lote {
    constructor() { this.por = new Map(); }
    pon(m, g) { const c = claseDe(m); g.tinte = [m.color.r, m.color.g, m.color.b]; if (!this.por.has(c)) this.por.set(c, []); this.por.get(c).push(g); return this; }
    caja(m, [x0, x1], [y0, y1], [z0, z1]) { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.applyMatrix4(new THREE.Matrix4().setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); return this.pon(m, g); }
    // Cilindro o cono entre dos puntos
    entre(m, p, q, r, r2 = r, lados = 10) {
      const a = V(...p), b = V(...q), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r, d.length(), lados), o = new THREE.Mesh(g);
      o.quaternion.setFromUnitVectors(ARRIBA, d.clone().normalize()); o.position.copy(a).add(b).multiplyScalar(0.5); o.updateMatrix(); g.applyMatrix4(o.matrix); return this.pon(m, g);
    }
    // Cadena de campanas de porcelana
    aislador(p, q, r) {
      const largo = Math.hypot(...p.map((v, i) => q[i] - v)), n = Math.max(3, Math.round(largo / 0.24)), en = (t) => p.map((v, i) => v + (q[i] - v) * t); this.entre(X.porcelana, p, q, r * 0.55, r * 0.55, 8);
      for (let i = 0; i < n; i++) this.entre(X.porcelana, en((i + 0.2) / n), en((i + 0.75) / n), r, r * 0.58, 12); return this;
    }
    geometrias() { return [...this.por].map(([m, l]) => [m, fundir(l)]); }
  }
  // Dos equipos iguales comparten su geometría
  const guardadas = new Map();
  const armar = (clave, f) => { if (!guardadas.has(clave)) { const l = new Lote(); f(l); guardadas.set(clave, l.geometrias()); } return grupo(...guardadas.get(clave).map(([m, g]) => malla(g, m))); };

  /* ---------- Letreros impresos y partes comunes ---------- */

  const placaIO = [['I', '#ED4329'], ['O', '#3E9B4F']].map(([t, c]) => K.rotulo(0.62, 0.5, (di, g) => { g.fillStyle = c; g.fillRect(0, 0, 0.62, 0.5); g.fillStyle = '#ffffff'; di(t, 0.31, 0.26, 0.4, 700); }));
  const tarjeta = K.rotulo(0.5, 0.62, (di, g) => { g.fillStyle = '#CEB143'; g.fillRect(0, 0, 0.5, 0.62); g.fillStyle = '#1c1c28'; di('NO', 0.25, 0.2, 0.17, 700); di('OPERAR', 0.25, 0.42, 0.105, 700); });
  const copia = (o, x, y, z) => { const q = new THREE.Mesh(o.geometry, o.material); q.position.set(x, y, z); return q; };
  const pata = (l, x, z, y) => { l.caja(X.hormigon, [x - 0.38, x + 0.38], [0, 0.22], [z - 0.38, z + 0.38]); l.caja(X.acero, [x - 0.11, x + 0.11], [0.22, y], [z - 0.11, z + 0.11]); };
  // Señal I/O, candado y tarjeta de un mando
  function senal(g, x, y, z) {
    const [i, o] = placaIO.map((p) => copia(p, x, y, z)), candado = grupo(malla(new THREE.BoxGeometry(0.24, 0.2, 0.1), X.rojo, x + 0.44, y - 0.62, z + 0.03), copia(tarjeta, x, y - 0.72, z + 0.02)); candado.visible = false; g.add(i, o, candado);
    return ({ cerrado, consignado }) => { i.visible = cerrado; o.visible = !cerrado; candado.visible = consignado; };
  }

  /* ---------- Equipos ---------- */

  function barra(comp, lugar) {
    const w = lugar.w, y = ALTURA.barra, clave = `barra|${w.toFixed(1)}|${lugar.soportes.map((x) => (x - lugar.x).toFixed(1))}`;
    const fijo = armar(clave, (l) => lugar.soportes.forEach((sx) => {
      const x = sx - lugar.x; [-1.75, 1.75].forEach((z) => pata(l, x, z, 4.5)); l.caja(X.acero, [x - 0.14, x + 0.14], [4.5, 4.75], [-1.95, 1.95]);
      l.entre(X.acero, [x, 0.6, -1.75], [x, 4.3, 1.75], 0.045, 0.045, 6); l.entre(X.acero, [x, 0.6, 1.75], [x, 4.3, -1.75], 0.045, 0.045, 6); FASES.forEach((f) => l.aislador([x, 4.75, f * FASE], [x, y - 0.2, f * FASE], 0.23));
    }));
    const tubos = new Lote(); FASES.forEach((f) => { tubos.entre(M.acero, [-w / 2, y, f * FASE], [w / 2, y, f * FASE], 0.21, 0.21, 12); }); const [[, g]] = tubos.geometrias(), tubo = malla(g, X.aluminio);
    const remate = armar(`${clave}|remate`, (l) => FASES.forEach((f) => [-1, 1].forEach((s) => l.entre(X.aluminio, [s * w / 2, y, f * FASE], [s * (w / 2 + 0.12), y, f * FASE], 0.28, 0.24, 12))));
    return { grupo: grupo(fijo, tubo, remate), alto: y + 0.4, conductoras: [tubo], propias: [g] };
  }

  function interruptor(comp) {
    const k = escalaDe(comp.properties.voltageLevel), H = ALTURA.largo * k, B = 1.2 * k, r = 0.25 * k, c = `|${k}`;
    const g = grupo(armar(`cb${c}`, (l) => {
      [-1.6, 1.6].forEach((x) => pata(l, x, 0, B)); l.caja(X.acero, [-2, 2], [B, B + 0.2], [-0.32, 0.32]);
      FASES.forEach((f) => { const x = f * FASE; l.aislador([x, B + 0.2, 0], [x, H - 0.26, 0], r); l.caja(X.aluminio, [x - 0.24, x + 0.24], [H - 0.26, H + 0.26], [-0.32, 0.32]); [-1, 1].forEach((s) => l.entre(X.aluminio, [x, H, s * 1.82], [x, H, s * 2.12], r * 0.9)); });
      l.caja(X.azul, [-0.66, 0.66], [0.3, 1.86], [0.5, 1.12]); l.caja(X.negro, [-0.5, 0.5], [0.42, 0.5], [1.12, 1.14]); l.entre(X.acero, [0, 1.86, 0.7], [0, B + 0.05, 0.2], 0.09);
    }));
    const tapas = armar(`cb-camara${c}`, (l) => FASES.forEach((f) => [-1, 1].forEach((s) => l.aislador([f * FASE, H, s * 0.32], [f * FASE, H, s * 1.82], r * 0.86))));
    const fijos = armar(`cb-fijos${c}`, (l) => FASES.forEach((f) => { const x = f * FASE; [-1, 1].forEach((s) => l.entre(X.vidrio, [x, H, s * 0.32], [x, H, s * 1.82], r * 0.8, r * 0.8, 14)); l.entre(X.cobre, [x, H, 1.82], [x, H, 1.15], 0.1); l.entre(X.cobre, [x, H, -1.82], [x, H, -0.4], 0.12); }));
    const movil = armar(`cb-movil${c}`, (l) => FASES.forEach((f) => l.entre(X.oro, [f * FASE, H, -0.6], [f * FASE, H, 1.18], 0.065)));
    const palanca = armar('cb-palanca', (l) => { l.entre(X.negro, [0, 0, 0], [0.1, 0, 0], 0.09); l.entre(X.rojo, [0.08, 0, 0], [0.08, 0.5, 0], 0.045); }); palanca.position.set(0.66, 1.2, 0.82);
    g.add(tapas, fijos, movil, palanca); const avisa = senal(g, 0, 1.5, 1.13);
    return { grupo: g, alto: H + 0.5, tapas: [tapas], dentro: [fijos, movil], mando: { x: [-0.8, 0.95], y: [0.2, 2], z: [0.35, 1.45] },
      poner(e, seguir) { avisa(e); seguir(movil.position, 'z', e.cerrado ? 0 : -0.95, 22); seguir(palanca.rotation, 'x', e.cerrado ? 0.5 : 2.3, 16); } };
  }

  function seccionador(comp) {
    const k = escalaDe(comp.properties.voltageLevel), H = ALTURA.largo * k, B = 1.15 * k, r = 0.2 * k, c = `|${k}`;
    const g = grupo(armar(`ds${c}`, (l) => {
      [-1.5, 1.5].forEach((z) => { [-1.7, 1.7].forEach((x) => pata(l, x, z, B)); l.caja(X.acero, [-1.95, 1.95], [B, B + 0.18], [z - 0.16, z + 0.16]); });
      FASES.forEach((f) => { const x = f * FASE; [-1.5, 1.5].forEach((z) => l.aislador([x, B + 0.18, z], [x, H - 0.18, z], r)); l.caja(X.aluminio, [x - 0.15, x + 0.15], [H - 0.18, H + 0.12], [-1.68, -1.32]); l.caja(X.cobre, [x - 0.17, x - 0.07], [H - 0.18, H + 0.24], [1.32, 1.68]); l.caja(X.cobre, [x + 0.07, x + 0.17], [H - 0.18, H + 0.24], [1.32, 1.68]); [-1, 1].forEach((s) => l.entre(X.aluminio, [x, H, s * 1.6], [x, H, s * 2.12], 0.09)); });
      l.caja(X.azul, [1.18, 1.98], [0.55, 1.5], [1.66, 2.14]); l.entre(X.acero, [1.7, 1.5, 1.6], [1.7, B + 0.1, 1.5], 0.05);
    }));
    const cuchillas = armar(`ds-cuchilla${c}`, (l) => FASES.forEach((f) => { l.entre(X.oro, [f * FASE, 0, 0], [f * FASE, 0, 3.12], 0.085, 0.07); l.entre(X.aluminio, [f * FASE - 0.16, 0, 0], [f * FASE + 0.16, 0, 0], 0.13); })); cuchillas.position.set(0, H + 0.04, -1.5);
    const manivela = armar('ds-manivela', (l) => { l.entre(X.negro, [0, 0, 0], [0, 0, 0.12], 0.08); l.entre(X.acero, [0, 0, 0.1], [0, 0.42, 0.1], 0.04); l.entre(X.rojo, [0, 0.42, 0.1], [0, 0.42, 0.36], 0.05); }); manivela.position.set(1.02, 1.05, 2.0);
    g.add(cuchillas, manivela); const avisa = senal(g, 1.58, 1.08, 2.15);
    return { grupo: g, alto: H + 0.6, mando: { x: [0.8, 2.1], y: [0.35, 1.7], z: [1.55, 2.5] }, cuchillas,
      poner(e, seguir) { avisa(e); seguir(cuchillas.rotation, 'x', e.cerrado ? 0 : -1.4, 3.4); seguir(manivela.rotation, 'z', e.cerrado ? 0 : -Math.PI * 4, 3.4); } };
  }

  function transformador(comp) {
    const s = potenciaDe(comp.properties.ratedPower), alta = tensionEn(comp, comp.terminals[0].id) >= tensionEn(comp, comp.terminals[1].id) ? -1 : 1;
    const g = grupo(armar('tr', (l) => {
      l.caja(X.grava, [-2.9, 2.9], [0, 0.06], [-2.6, 2.6]); [[[-3, 3], [-2.75, -2.55]], [[-3, 3], [2.55, 2.75]], [[-3, -2.8], [-2.75, 2.75]], [[2.8, 3], [-2.75, 2.75]]].forEach(([x, z]) => l.caja(X.hormigon, x, [0, 0.3], z)); [-0.95, 0.95].forEach((x) => l.caja(X.acero, [x - 0.07, x + 0.07], [0.06, 0.2], [-2.5, 2.5])); [-0.95, 0.95].forEach((x) => [-0.9, 0.9].forEach((z) => l.entre(X.negro, [x - 0.12, 0.38, z], [x + 0.12, 0.38, z], 0.2, 0.2, 14)));
      l.caja(X.estanque, [-1.85, 1.85], [3.2, 3.38], [-1.45, 1.45]); l.entre(X.estanque, [-1.45, 4.35, 0], [1.45, 4.35, 0], 0.4, 0.4, 18); [-1, 1].forEach((x) => l.entre(X.acero, [x, 3.38, 0], [x, 4.0, 0], 0.08)); l.entre(X.acero, [1.3, 4.0, 0], [1.3, 3.4, 0.5], 0.07);
      [-1, 1].forEach((q) => { for (let i = 0; i < 7; i++) { const z = -1.2 + i * 0.4; l.caja(X.aleta, q > 0 ? [1.98, 2.62] : [-2.62, -1.98], [0.75, 2.95], [z - 0.06, z + 0.06]); } [0.95, 2.75].forEach((y) => l.entre(X.aleta, [q * 1.7, y, 0], [q * 2.1, y, 0], 0.1)); }); l.caja(X.azul, [0.75, 1.6], [0.75, 2.2], [1.36, 1.72]);
    }), armar(`tr-bushing|${alta}`, (l) => FASES.forEach((f) => { l.aislador([f * 1.2, 3.38, alta * 1.05], [f * 1.2, 5.5, alta * 1.05], 0.21); l.entre(X.aluminio, [f * 1.2, 5.5, alta * 1.05], [f * 1.2, 5.75, alta * 1.05], 0.1); l.aislador([f * 0.95, 3.38, -alta * 1.05], [f * 0.95, 4.52, -alta * 1.05], 0.16); l.entre(X.aluminio, [f * 0.95, 4.52, -alta * 1.05], [f * 0.95, 4.75, -alta * 1.05], 0.08); })));
    const tapas = armar('tr-estanque', (l) => l.caja(X.estanque, [-1.7, 1.7], [0.5, 3.2], [-1.35, 1.35]));
    const dentro = armar('tr-nucleo', (l) => { l.caja(X.vidrio, [-1.7, 1.7], [0.5, 3.2], [-1.35, 1.35]); [[0.75, 1.05], [2.65, 2.95]].forEach((y) => l.caja(X.negro, [-1.5, 1.5], y, [-0.3, 0.3])); FASES.forEach((f) => { l.entre(X.negro, [f * 1.05, 1.05, 0], [f * 1.05, 2.65, 0], 0.24, 0.24, 14); l.entre(X.cobre, [f * 1.05, 1.15, 0], [f * 1.05, 2.55, 0], 0.46, 0.46, 20); }); });
    const aspas = [-1, 1].flatMap((q) => [-0.6, 0.6].map((z) => { const v = armar('tr-aspa', (l) => { l.entre(X.negro, [-0.05, 0, 0], [0.05, 0, 0], 0.09); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; l.entre(X.blanco, [0, 0, 0], [0, Math.cos(a) * 0.46, Math.sin(a) * 0.46], 0.05, 0.12, 5); } }); v.position.set(q * 2.72, 1.85, z); return v; }));
    const placa = K.rotulo(1.5, 0.74, (di, c) => { c.fillStyle = '#EAEEF4'; c.fillRect(0, 0, 1.5, 0.74); c.fillStyle = '#303030'; const n = (v) => Number(v).toLocaleString('es-CL', { maximumFractionDigits: 1 }); di(`${n(comp.properties.ratedPower || 60)} MVA`, 0.75, 0.24, 0.27, 700); di(`${n(comp.properties.voltageLevel || 220)} / ${n(comp.properties.secondaryVoltage || 66)} kV`, 0.75, 0.53, 0.19, 600); }); placa.position.set(-0.6, 2.35, 1.37);
    g.add(tapas, dentro, placa, ...aspas); g.scale.setScalar(s);
    return { grupo: g, alto: 6 * s, tapas: [tapas], dentro: [dentro], gira: (dt, vivo) => { if (vivo) aspas.forEach((v) => { v.rotation.x += dt * 9; }); return vivo; } };
  }

  // Caseta con sus tres bushings: por ahí sale lo que genera un campo solar, un aerogenerador o un grupo
  const caseta = (l) => { l.caja(X.hormigon, [-1.3, 1.3], [0, 0.16], [1.1, 2.7]); l.caja(X.blanco, [-1.1, 1.1], [0.16, 1.75], [1.25, 2.55]); l.caja(X.azul, [-1.18, 1.18], [1.75, 1.87], [1.17, 2.63]); l.caja(X.aleta, [-0.8, 0.1], [0.3, 1.5], [2.55, 2.58]); FASES.forEach((f) => l.aislador([f * 0.6, 1.87, 1.9], [f * 0.6, 2.42, 1.9], 0.13)); };
  function fuente(comp) {
    const tipo = tipoDeFuente(comp);
    if (tipo === 'solar') return { alto: 3, grupo: armar('solar', (l) => {
      caseta(l); [-2.2, -0.35].forEach((z) => { const a = 0.5, dy = Math.sin(a), dz = Math.cos(a), en = (u, v, h = 0) => [u, 1.05 - v * dy + h * dz, z + v * dz + h * dy], losa = (m, u0, u1, v0, v1, h0, h1) => { const g = new THREE.BoxGeometry(u1 - u0, h1 - h0, v1 - v0), o = new THREE.Mesh(g); o.rotation.x = a; o.position.set(...en((u0 + u1) / 2, (v0 + v1) / 2, (h0 + h1) / 2)); o.updateMatrix(); g.applyMatrix4(o.matrix); l.pon(m, g); };
        losa(X.aluminio, -2.35, 2.35, -0.86, 0.86, -0.06, 0); for (let i = 0; i < 5; i++) [-0.42, 0.42].forEach((v) => losa(X.panel, -2.3 + i * 0.93, -1.42 + i * 0.93, v - 0.4, v + 0.4, 0, 0.03)); [-1.6, 1.6].forEach((x) => l.entre(X.acero, [x, 0, z], [x, 1.02, z], 0.07)); });
    }) };
    if (tipo === 'eolica') {
      const g = grupo(armar('eolica', (l) => { caseta(l); l.entre(X.hormigon, [0, 0, -1.4], [0, 0.3, -1.4], 0.95, 0.85, 20); l.entre(X.blanco, [0, 0.3, -1.4], [0, 9.4, -1.4], 0.36, 0.2, 18); l.caja(X.blanco, [-0.32, 0.32], [9.3, 9.9], [-2.2, -0.75]); })), aspas = armar('eolica-aspas', (l) => { l.entre(X.blanco, [0, 0, -0.1], [0, 0, 0.32], 0.26, 0.12, 16); for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; l.entre(X.blanco, [0, 0, 0], [Math.sin(a) * 0.9, Math.cos(a) * 0.9, 0], 0.08, 0.17, 7); l.entre(X.blanco, [Math.sin(a) * 0.9, Math.cos(a) * 0.9, 0], [Math.sin(a) * 3.4, Math.cos(a) * 3.4, 0], 0.17, 0.035, 7); } }); aspas.position.set(0, 9.6, -0.6); g.add(aspas);
      return { grupo: g, alto: 10.4, gira: (dt, vivo) => { if (vivo) aspas.rotation.z -= dt * 1.5; return vivo; } };
    }
    if (tipo === 'diesel') return { alto: 3.2, grupo: armar('diesel', (l) => { caseta(l); l.caja(X.hormigon, [-2.4, 2.4], [0, 0.2], [-2.7, 0.8]); l.caja(X.azul, [-2.2, 2.2], [0.2, 2.6], [-2.5, 0.6]); for (let i = 0; i < 9; i++) l.caja(X.negro, [-1.9 + i * 0.22, -1.8 + i * 0.22], [0.7, 2.1], [0.6, 0.63]); l.caja(X.aleta, [0.6, 1.8], [0.4, 2.3], [0.6, 0.64]); l.entre(X.acero, [1.6, 2.6, -1.6], [1.6, 3.5, -1.6], 0.13); l.entre(X.acero, [1.6, 3.5, -1.6], [1.85, 3.75, -1.6], 0.13); }) };
    const u = punta(comp, 1), g = grupo(armar('torre', (l) => {
      const z = -2, pie = 0.95, tope = 0.32, h = 8.6, en = (sx, sz, y) => { const m = pie + ((tope - pie) * y) / h; return [sx * m, y, z + sz * m]; }, esquinas = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      esquinas.forEach(([a, b], i) => { const [c, d] = esquinas[(i + 1) % 4]; l.caja(X.hormigon, [a * pie - 0.28, a * pie + 0.28], [0, 0.25], [z + b * pie - 0.28, z + b * pie + 0.28]); l.entre(X.acero, en(a, b, 0.2), en(a, b, h), 0.075, 0.06, 6); for (let k = 0; k < 6; k++) { const y0 = 0.3 + k * 1.38, y1 = y0 + 1.38; l.entre(X.acero, en(a, b, y0), en(c, d, y1), 0.035, 0.035, 5); l.entre(X.acero, en(c, d, y0), en(a, b, y1), 0.035, 0.035, 5); } });
      l.caja(X.acero, [-2.2, 2.2], [6.85, 7.05], [u.z - 0.12, u.z + 0.12]); [-0.4, 0.4].forEach((x) => l.entre(X.acero, [x, 6.95, u.z], [x, 7.3, z], 0.06, 0.06, 6)); [-2.1, 2.1].forEach((x) => l.entre(X.acero, [x, 6.95, u.z], [x * 0.18, 8.4, z], 0.05, 0.05, 6)); FASES.forEach((f) => l.aislador([f * u.ancho, 6.85, u.z], [f * u.ancho, u.y + 0.12, u.z], 0.17));
    })), linea = armar('torre-linea', (l) => FASES.forEach((f) => { const p = [f * u.ancho, u.y, u.z], n = 8, q = (t) => [p[0] * (1 + t * 0.25), p[1] + 2.6 * t * t + 0.9 * t * (t - 1) * 1.4, p[2] - t * 9]; for (let i = 0; i < n; i++) l.entre(X.aluminio, q(i / n), q((i + 1) / n), 0.09, 0.09, 6); })); g.add(linea);
    return { grupo: g, alto: 8.8, conductoras: linea.children };
  }

  function alimentador(comp) {
    const k = escalaDe(comp.properties.voltageLevel), u = punta(comp, -1), g = grupo(armar(`ld|${k}`, (l) => {
      [-1.7, 1.7].forEach((x) => pata(l, x, u.z, 1)); l.caja(X.acero, [-1.95, 1.95], [1, 1.18], [u.z - 0.16, u.z + 0.16]); FASES.forEach((f) => { l.aislador([f * FASE, 1.18, u.z], [f * FASE, u.y - 0.1, u.z], 0.17 * k); l.entre(X.aluminio, [f * FASE, u.y - 0.1, u.z], [f * FASE, u.y + 0.1, u.z], 0.1); });
      [-2.1, 2.1].forEach((x) => { l.caja(X.hormigon, [x - 0.4, x + 0.4], [0, 0.25], [0.2, 1]); l.entre(X.acero, [x, 0.25, 0.6], [x, 6.2, 0.6], 0.17, 0.12, 8); l.entre(X.acero, [x, 0.4, 1.9], [x, 5.6, 0.7], 0.07, 0.07, 6); }); l.caja(X.acero, [-2.3, 2.3], [5.95, 6.2], [0.46, 0.74]); FASES.forEach((f) => l.aislador([f * FASE, 5.95, 0.6], [f * FASE, 5.35, 1.35], 0.15));
    })), linea = armar(`ld-linea|${k}`, (l) => FASES.forEach((f) => { const x = f * FASE, tramo = (p, q) => l.entre(X.aluminio, p, q, 0.09, 0.09, 6); tramo([x, u.y, u.z], [x, 4.3, -0.4]); tramo([x, 4.3, -0.4], [x, 5.3, 1.35]); const n = 6, q = (t) => [x * (1 + t * 0.2), 5.3 + 0.5 * t - 1.3 * t * (1 - t) * 2, 1.35 + t * 7]; for (let i = 0; i < n; i++) tramo(q(i / n), q((i + 1) / n)); })); g.add(linea);
    return { grupo: g, alto: 6.4, conductoras: linea.children };
  }

  const PIEZAS = { [ComponentType.BUSBAR]: barra, [ComponentType.CIRCUIT_BREAKER]: interruptor, [ComponentType.DISCONNECTOR]: seccionador, [ComponentType.TRANSFORMER]: transformador, [ComponentType.SOURCE]: fuente, [ComponentType.FEEDER_LOAD]: alimentador };
  return { K, X, Lote, PIEZAS, construir: (comp, lugar) => PIEZAS[comp.type](comp, lugar) };
}

/** Lo que obliga a rehacer una pieza. Si no cambia, se reutiliza. */
export function firmaDe(comp, lugar) {
  const p = comp.properties || {};
  return [comp.type, p.voltageLevel, p.secondaryVoltage, p.ratedPower, comp.type === ComponentType.SOURCE && tipoDeFuente(comp), lugar.barra && [lugar.w.toFixed(1), ...lugar.soportes.map((x) => (x - lugar.x).toFixed(1))]].join('|');
}
