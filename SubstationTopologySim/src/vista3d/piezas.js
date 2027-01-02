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
  const CLASES = [mat('#ffffff', 0.45, 0.42), mat('#ffffff', 0, 0.5)]; CLASES.forEach((m) => { m.vertexColors = true; });
  const APARTE = [X.vidrio, X.panel], claseDe = (m) => (APARTE.includes(m) ? m : CLASES[m.metalness >= 0.3 ? 0 : 1]);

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
    constructor(junto = false) { this.por = new Map(); this.junto = junto; } // junto: todo en un solo material, para piezas chicas que se repiten mucho
    pon(m, g) { const c = this.junto && !APARTE.includes(m) ? CLASES[1] : claseDe(m); g.tinte = [m.color.r, m.color.g, m.color.b]; if (!this.por.has(c)) this.por.set(c, []); this.por.get(c).push(g); return this; }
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
  const armar = (clave, f, junto = false) => { if (!guardadas.has(clave)) { const l = new Lote(junto); f(l); guardadas.set(clave, l.geometrias()); } return grupo(...guardadas.get(clave).map(([m, g]) => malla(g, m))); };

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
    if (comp.properties.enclosure === 'GIS') return barraGis(lugar);
    const w = lugar.w, y = ALTURA.barra, clave = `barra|${w.toFixed(1)}|${lugar.soportes.map((x) => (x - lugar.x).toFixed(1))}`;
    const fijo = armar(clave, (l) => lugar.soportes.forEach((sx) => {
      const x = sx - lugar.x; [-1.75, 1.75].forEach((z) => pata(l, x, z, 4.5)); l.caja(X.acero, [x - 0.14, x + 0.14], [4.5, 4.75], [-1.95, 1.95]);
      l.entre(X.acero, [x, 0.6, -1.75], [x, 4.3, 1.75], 0.045, 0.045, 6); l.entre(X.acero, [x, 0.6, 1.75], [x, 4.3, -1.75], 0.045, 0.045, 6); FASES.forEach((f) => l.aislador([x, 4.75, f * FASE], [x, y - 0.2, f * FASE], 0.23));
    }));
    const tubos = new Lote(); FASES.forEach((f) => { tubos.entre(M.acero, [-w / 2, y, f * FASE], [w / 2, y, f * FASE], 0.21, 0.21, 12); }); const [[, g]] = tubos.geometrias(), tubo = malla(g, X.aluminio);
    const remate = armar(`${clave}|remate`, (l) => FASES.forEach((f) => [-1, 1].forEach((s) => l.entre(X.aluminio, [s * w / 2, y, f * FASE], [s * (w / 2 + 0.12), y, f * FASE], 0.28, 0.24, 12))));
    return { grupo: grupo(fijo, tubo, remate), alto: y + 0.4, conductoras: [tubo], propias: [g] };
  }

  function barraGis(lugar) {
    const w = lugar.w, y = ALTURA.barra, clave = `gisb|${w.toFixed(1)}|${lugar.soportes.map((x) => (x - lugar.x).toFixed(1))}`, n = Math.max(2, Math.round(w / 6));
    const fijo = armar(clave, (l) => { lugar.soportes.forEach((sx) => { const x = sx - lugar.x; [-1.75, 1.75].forEach((z) => pata(l, x, z, y - 0.75)); l.caja(X.acero, [x - 0.14, x + 0.14], [y - 0.75, y - 0.5], [-1.95, 1.95]); });
      FASES.forEach((f) => { l.entre(X.blanco, [-w / 2, y, f * FASE], [w / 2, y, f * FASE], 0.42, 0.42, 16); for (let i = 0; i <= n; i++) { const x = -w / 2 + (w * i) / n; l.entre(X.aleta, [x - 0.07, y, f * FASE], [x + 0.07, y, f * FASE], 0.52, 0.52, 16); } }); }, true);
    const bandas = armar(`${clave}|bandas`, (l) => FASES.forEach((f) => { for (let i = 0; i < n; i++) { const x = -w / 2 + (w * (i + 0.5)) / n; l.entre(X.aluminio, [x - 0.18, y, f * FASE], [x + 0.18, y, f * FASE], 0.44, 0.44, 16); } }), true);
    return { grupo: grupo(fijo, bandas), alto: y + 0.6, conductoras: bandas.children };
  }

  function interruptor(comp) {
    if (comp.properties.enclosure === 'GIS') return gis(comp); if (comp.properties.withdrawable) return celda();
    const k = escalaDe(comp.properties.voltageLevel), H = ALTURA.largo * k, B = 1.2 * k, r = 0.25 * k, c = `|${k}`;
    const g = grupo(armar(`cb${c}`, (l) => {
      [-1.6, 1.6].forEach((x) => pata(l, x, 0, B)); l.caja(X.acero, [-2, 2], [B, B + 0.2], [-0.32, 0.32]);
      FASES.forEach((f) => { const x = f * FASE; l.aislador([x, B + 0.2, 0], [x, H - 0.26, 0], r); l.caja(X.aluminio, [x - 0.24, x + 0.24], [H - 0.26, H + 0.26], [-0.32, 0.32]); [-1, 1].forEach((s) => l.entre(X.aluminio, [x, H, s * 1.82], [x, H, s * 2.12], r * 0.9)); });
      l.caja(X.azul, [-0.66, 0.66], [0.3, 1.86], [0.5, 1.12]); l.caja(X.negro, [-0.5, 0.5], [0.42, 0.5], [1.12, 1.14]); l.entre(X.acero, [0, 1.86, 0.7], [0, B + 0.05, 0.2], 0.09);
    }));
    const tapas = armar(`cb-camara${c}`, (l) => FASES.forEach((f) => [-1, 1].forEach((s) => l.aislador([f * FASE, H, s * 0.32], [f * FASE, H, s * 1.82], r * 0.86))));
    const fijos = armar(`cb-fijos${c}`, (l) => FASES.forEach((f) => { const x = f * FASE; [-1, 1].forEach((s) => l.entre(X.vidrio, [x, H, s * 0.32], [x, H, s * 1.82], r * 0.8, r * 0.8, 14)); l.entre(X.cobre, [x, H, 1.82], [x, H, 1.15], 0.1); l.entre(X.cobre, [x, H, -1.82], [x, H, -0.4], 0.12); }));
    const movil = armar(`cb-movil${c}`, (l) => FASES.forEach((f) => l.entre(X.oro, [f * FASE, H, -0.6], [f * FASE, H, 1.18], 0.065)));
    const palanca = armar('cb-palanca', (l) => { l.entre(X.negro, [0, 0, 0], [0.1, 0, 0], 0.09); l.entre(X.rojo, [0.08, 0, 0], [0.08, 0.5, 0], 0.045); }, true); palanca.position.set(0.66, 1.2, 0.82);
    g.add(tapas, fijos, movil, palanca); const avisa = senal(g, 0, 1.5, 1.13);
    return { grupo: g, alto: H + 0.5, tapas: [tapas], dentro: [fijos, movil], mando: { x: [-0.8, 0.95], y: [0.2, 2], z: [0.35, 1.45] },
      poner(e, seguir) { avisa(e); seguir(movil.position, 'z', e.cerrado ? 0 : -0.95, 22); seguir(palanca.rotation, 'x', e.cerrado ? 0.5 : 2.3, 16); } };
  }

  function seccionador(comp) {
    if (comp.properties.enclosure === 'GIS') return gis(comp);
    const k = escalaDe(comp.properties.voltageLevel), H = ALTURA.largo * k, B = 1.15 * k, r = 0.2 * k, c = `|${k}`;
    const g = grupo(armar(`ds${c}`, (l) => {
      [-1.5, 1.5].forEach((z) => { [-1.7, 1.7].forEach((x) => pata(l, x, z, B)); l.caja(X.acero, [-1.95, 1.95], [B, B + 0.18], [z - 0.16, z + 0.16]); });
      FASES.forEach((f) => { const x = f * FASE; [-1.5, 1.5].forEach((z) => l.aislador([x, B + 0.18, z], [x, H - 0.18, z], r)); l.caja(X.aluminio, [x - 0.15, x + 0.15], [H - 0.18, H + 0.12], [-1.68, -1.32]); l.caja(X.cobre, [x - 0.17, x - 0.07], [H - 0.18, H + 0.24], [1.32, 1.68]); l.caja(X.cobre, [x + 0.07, x + 0.17], [H - 0.18, H + 0.24], [1.32, 1.68]); [-1, 1].forEach((s) => l.entre(X.aluminio, [x, H, s * 1.6], [x, H, s * 2.12], 0.09)); });
      l.caja(X.azul, [1.18, 1.98], [0.55, 1.5], [1.66, 2.14]); l.entre(X.acero, [1.7, 1.5, 1.6], [1.7, B + 0.1, 1.5], 0.05);
    }));
    const cuchillas = armar(`ds-cuchilla${c}`, (l) => FASES.forEach((f) => { l.entre(X.oro, [f * FASE, 0, 0], [f * FASE, 0, 3.12], 0.085, 0.07); l.entre(X.aluminio, [f * FASE - 0.16, 0, 0], [f * FASE + 0.16, 0, 0], 0.13); }), true); cuchillas.position.set(0, H + 0.04, -1.5);
    const manivela = armar('ds-manivela', (l) => { l.entre(X.negro, [0, 0, 0], [0, 0, 0.12], 0.08); l.entre(X.acero, [0, 0, 0.1], [0, 0.42, 0.1], 0.04); l.entre(X.rojo, [0, 0.42, 0.1], [0, 0.42, 0.36], 0.05); }, true); manivela.position.set(1.02, 1.05, 2.0);
    g.add(cuchillas, manivela); const avisa = senal(g, 1.58, 1.08, 2.15);
    return { grupo: g, alto: H + 0.6, mando: { x: [0.8, 2.1], y: [0.35, 1.7], z: [1.55, 2.5] }, cuchillas,
      poner(e, seguir) { avisa(e); seguir(cuchillas.rotation, 'x', e.cerrado ? 0 : -1.4, 3.4); seguir(manivela.rotation, 'z', e.cerrado ? 0 : -Math.PI * 4, 3.4); } };
  }

  /* ---------- Lo que mide, protege y aterriza: una columna por fase, y el conductor pasa por encima ---------- */

  function depaso(comp) {
    const k = escalaDe(comp.properties.voltageLevel), H = ALTURA.largo * k, B = 1.2 * k, c = `|${k}`, T = ComponentType;
    const base = (l) => { [-1.6, 1.6].forEach((x) => pata(l, x, 0, B)); l.caja(X.acero, [-1.9, 1.9], [B, B + 0.2], [-0.28, 0.28]); FASES.forEach((f) => l.entre(X.aluminio, [f * FASE, H, -1.24], [f * FASE, H, 1.24], 0.075)); };
    if (comp.type === T.CURRENT_TRANSFORMER) return { alto: H + 0.5, grupo: armar(`tc${c}`, (l) => { base(l); FASES.forEach((f) => { const x = f * FASE; l.aislador([x, B + 0.2, 0], [x, H - 0.34, 0], 0.22 * k); l.entre(X.estanque, [x, H - 0.34, 0], [x, H + 0.3, 0], 0.36 * k, 0.36 * k, 16); l.entre(X.estanque, [x, H + 0.3, 0], [x, H + 0.42, 0], 0.36 * k, 0.16 * k, 16); }); l.caja(X.azul, [1.3, 1.85], [0.55, 1.15], [0.12, 0.4]); }, true) };
    if (comp.type === T.VOLTAGE_TRANSFORMER) return { alto: H + 0.4, grupo: armar(`tp${c}`, (l) => { base(l); FASES.forEach((f) => { const x = f * FASE; l.caja(X.estanque, [x - 0.3, x + 0.3], [B + 0.2, B + 0.82], [-0.34, 0.34]); l.aislador([x, B + 0.82, 0], [x, H - 0.1, 0], 0.24 * k); l.entre(X.aluminio, [x, H - 0.1, 0], [x, H + 0.14, 0], 0.17); }); l.caja(X.azul, [1.3, 1.85], [0.55, 1.15], [0.12, 0.4]); }, true) };
    if (comp.type === T.SURGE_ARRESTER) return { alto: H + 0.4, grupo: armar(`pr${c}`, (l) => { base(l); FASES.forEach((f) => { const x = f * FASE, r = 0.42 * k, n = 12, y = H - 0.42; l.aislador([x, B + 0.34, 0], [x, H - 0.08, 0], 0.16 * k); l.caja(X.negro, [x - 0.12, x + 0.12], [B + 0.2, B + 0.34], [-0.12, 0.12]); // el anillo reparte el campo en lo alto de la columna
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2; l.entre(X.aluminio, [x + Math.cos(a) * r, y, Math.sin(a) * r], [x + Math.cos(b) * r, y, Math.sin(b) * r], 0.05, 0.05, 6); } [0, Math.PI].forEach((a) => l.entre(X.aluminio, [x + Math.cos(a) * r, y, 0], [x, H - 0.05, 0], 0.03, 0.03, 5)); l.entre(X.cobre, [x + 0.16, B + 0.3, 0], [x + 0.16, 0.05, 0], 0.03, 0.03, 5); }); }, true) };
    // Cuchilla: gira desde el pie de la columna hasta tocar el conductor. Su cable de cobre va a la malla
    const largo = H - B - 0.3, g = grupo(armar(`es${c}`, (l) => { base(l); FASES.forEach((f) => { const x = f * FASE; l.aislador([x, B + 0.2, 0], [x, H - 0.1, 0], 0.16 * k); l.caja(X.cobre, [x + 0.24, x + 0.38], [H - 0.14, H + 0.1], [-0.12, 0.12]); l.entre(X.aluminio, [x, H, 0], [x + 0.3, H, 0], 0.06); }); l.entre(X.acero, [-1.5, B + 0.3, 0], [1.9, B + 0.3, 0], 0.06); l.entre(X.cobre, [-1.5, B + 0.3, 0], [-1.5, 0.05, 0.3], 0.045); l.caja(X.azul, [1.28, 1.98], [0.5, 1.35], [0.2, 0.62]); }, true));
    const hojas = armar(`es-hoja${c}`, (l) => FASES.forEach((f) => l.entre(X.oro, [f * FASE + 0.31, 0, 0], [f * FASE + 0.31, largo, 0], 0.07, 0.055)), true); hojas.position.set(0, B + 0.3, 0); g.add(hojas); const avisa = senal(g, 1.63, 0.95, 0.63);
    return { grupo: g, alto: H + 0.4, mando: { x: [1.1, 2.15], y: [0.35, 1.5], z: [0.1, 0.9] }, poner(e, seguir) { avisa(e); seguir(hojas.rotation, 'x', e.cerrado ? 0 : -1.5, 3.4); } };
  }

  /* ---------- Celda de media tensión: el interruptor va en un carro, y afuera queda a la vista que está desconectado ---------- */

  function celda() {
    const k = escalaDe(23), H = ALTURA.largo * k, g = grupo(armar('celda', (l) => {
      l.caja(X.hormigon, [-1.95, 1.95], [0, 0.14], [-1.75, 1.75]); l.caja(X.blanco, [-1.75, 1.75], [0.14, 2.02], [-1.5, 1.28]); l.caja(X.aleta, [-1.82, 1.82], [2.02, 2.12], [-1.56, 1.36]); l.caja(X.azul, [-1.75, 1.75], [1.58, 1.98], [1.28, 1.31]); [-0.9, 0.9].forEach((x) => l.caja(X.negro, [x - 0.2, x + 0.2], [1.66, 1.9], [1.31, 1.33]));
      FASES.forEach((f) => [-1.2, 1.0].forEach((z) => { const x = f * FASE, s = Math.sign(z); l.aislador([x, 2.12, z], [x, H - 0.04, z], 0.13); l.entre(X.aluminio, [x, H, z], [x, H, s * 2.12], 0.08); }));
    }, true));
    const carro = armar('celda-carro', (l) => { l.caja(X.estanque, [-1.15, 1.15], [0.26, 1.46], [1.0, 1.36]); l.caja(X.negro, [-0.95, 0.95], [0.2, 0.3], [0.4, 1.4]); [-0.9, 0.9].forEach((x) => l.entre(X.negro, [x, 0.24, 1.2], [x + 0.1, 0.24, 1.2], 0.1, 0.1, 12)); FASES.forEach((f) => [0.55, 1.2].forEach((y) => l.entre(X.cobre, [f * 0.6, y, 0.4], [f * 0.6, y, 1.05], 0.075))); [-0.8, 0.8].forEach((x) => l.entre(X.acero, [x - 0.12, 0.95, 1.42], [x + 0.12, 0.95, 1.42], 0.04)); }, true); g.add(carro); const s = grupo(); carro.add(s); const avisa = senal(s, 0, 1.06, 1.38);
    return { grupo: g, alto: H + 0.3, mando: { x: [-1.15, 1.15], y: [0.3, 1.5], z: [1, 1.5] }, poner(e, seguir) { avisa(e); seguir(carro.position, 'z', e.consignado ? 1.9 : 0, 5); } };
  }

  /* ---------- GIS: cada fase va dentro de su tubo con gas. Lo que se ve es el tubo, que está a tierra; las bandas dicen la tensión ---------- */

  const tuboGis = (l, x, H, z0, z1, r) => { l.entre(X.blanco, [x, H, z0], [x, H, z1], r, r, 14); [z0, z1].forEach((z) => l.entre(X.aleta, [x, H, z - 0.06], [x, H, z + 0.06], r * 1.25, r * 1.25, 14)); };
  function gis(comp) {
    const k = escalaDe(comp.properties.voltageLevel), H = ALTURA.largo * k, T = comp.type, C = ComponentType, c = `${T}|${k}`, paso = T !== C.CIRCUIT_BREAKER && T !== C.DISCONNECTOR, m = paso ? 1.24 : 2.1;
    const g = grupo(armar(`gis|${c}`, (l) => {
      [-1.6, 1.6].forEach((x) => pata(l, x, 0, H - 0.62)); l.caja(X.acero, [-1.9, 1.9], [H - 0.62, H - 0.46], [-0.2, 0.2]);
      FASES.forEach((f) => { const x = f * FASE; tuboGis(l, x, H, -m, m, 0.36);
        if (T === C.CIRCUIT_BREAKER) { l.entre(X.blanco, [x, H - 0.9, 0], [x, H + 0.95, 0], 0.5, 0.5, 18); l.entre(X.aleta, [x, H + 0.95, 0], [x, H + 1.05, 0], 0.55, 0.55, 18); } else if (T === C.DISCONNECTOR) { l.entre(X.blanco, [x, H, 0], [x, H + 0.62, 0], 0.4, 0.34, 16); l.entre(X.negro, [x, H + 0.62, 0], [x, H + 0.66, 0], 0.2, 0.2, 14); }
        else if (T === C.CURRENT_TRANSFORMER) l.entre(X.estanque, [x, H, -0.5], [x, H, 0.5], 0.52, 0.52, 18); else if (T === C.VOLTAGE_TRANSFORMER) { l.entre(X.estanque, [x, H + 0.3, 0], [x, H + 1.3, 0], 0.46, 0.46, 16); l.entre(X.aleta, [x, H + 1.3, 0], [x, H + 1.38, 0], 0.5, 0.5, 16); } else { l.entre(X.blanco, [x, H, 0], [x, H + 0.5, 0], 0.26, 0.26, 14); l.entre(X.cobre, [x + 0.3, H + 0.4, 0], [x + 0.3, 0.05, 0.4], 0.035, 0.035, 5); } });
      if (T !== C.CURRENT_TRANSFORMER && T !== C.VOLTAGE_TRANSFORMER) { l.caja(X.azul, [-0.66, 0.66], [0.5, 1.9], paso ? [0.2, 0.62] : [0.5, 1.02]); l.entre(X.acero, [0, 1.9, 0.5], [0, H - 0.3, 0.1], 0.05); }
    }, true)), bandas = armar(`gis-banda|${c}`, (l) => FASES.forEach((f) => [-1, 1].forEach((s) => l.entre(X.aluminio, [f * FASE, H, s * (m - 0.32)], [f * FASE, H, s * (m - 0.12)], 0.38, 0.38, 16))), true); g.add(bandas);
    const q = { grupo: g, alto: H + (T === C.VOLTAGE_TRANSFORMER ? 1.6 : 1.2), conductoras: bandas.children }; if (T === C.CURRENT_TRANSFORMER || T === C.VOLTAGE_TRANSFORMER) return q;
    const z = paso ? 0.63 : 1.03, avisa = senal(g, 0, 1.45, z); return { ...q, mando: { x: [-0.8, 0.8], y: [0.35, 2], z: [z - 0.5, z + 0.3] }, poner: (e) => avisa(e) };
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
    if (tipo === 'cable') { const k = escalaDe(comp.properties.voltageLevel), q = punta(comp, 1); return { alto: q.y + 0.4, grupo: armar(`mufas|${k}`, (l) => {
      [-1.7, 1.7].forEach((x) => pata(l, x, q.z - 0.4, 1)); l.caja(X.acero, [-1.95, 1.95], [1, 1.18], [q.z - 0.56, q.z - 0.24]); l.caja(X.hormigon, [-2, 2], [0, 0.2], [-1.6, 0.4]); l.caja(X.acero, [-1.8, 1.8], [0.2, 0.26], [-1.4, 0.2]); // la tapa de la cámara por donde sube el cable
      FASES.forEach((f) => { const x = f * FASE; l.entre(X.negro, [x, 0.1, 0.1], [x, 1.1, q.z - 0.4], 0.11, 0.11, 8); l.aislador([x, 1.18, q.z - 0.4], [x, q.y - 0.12, q.z - 0.4], 0.2 * k); l.entre(X.aluminio, [x, q.y - 0.12, q.z - 0.4], [x, q.y, q.z - 0.4], 0.1); l.entre(X.aluminio, [x, q.y, q.z - 0.4], [x, q.y, q.z], 0.08); });
    }, true) }; }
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

  /** Sala con dos alimentaciones: cada una entra por su lado, y adentro no se juntan. */
  function sala() {
    return { alto: 3.4, grupo: armar('sala', (l) => {
      l.caja(X.hormigon, [-2.3, 2.3], [0, 0.14], [-1.75, 1.75]); l.caja(X.blanco, [-2.1, 2.1], [0.14, 2.3], [-1.55, 1.55]); l.caja(X.azul, [-2.2, 2.2], [2.3, 2.42], [-1.65, 1.65]); [-1.3, -0.45, 0.4].forEach((x) => l.caja(X.negro, [x - 0.3, x + 0.3], [1.1, 1.7], [1.55, 1.57])); l.caja(X.aleta, [1, 1.7], [0.14, 1.8], [1.55, 1.58]);
      [-1.3, 0, 1.3].forEach((x) => { l.caja(X.aleta, [x - 0.45, x + 0.45], [2.42, 2.85], [-0.55, 0.55]); l.entre(X.negro, [x, 2.85, 0], [x, 2.9, 0], 0.3, 0.3, 14); }); FASES.forEach((f) => [-1, 1].forEach((s) => { l.aislador([f * 0.6, 2.42, s * 1.3], [f * 0.6, 2.86, s * 1.3], 0.12); l.entre(X.aluminio, [f * 0.6, 2.9, s * 1.3], [f * 0.6, 2.9, s * 1.9], 0.07); }));
    }, true) };
  }

  /** Banco de reactivos: el convertidor en su contenedor y las tres bobinas. */
  function statcom(comp) {
    const k = escalaDe(comp.properties.voltageLevel), u = punta(comp, -1); return { alto: 3.4, grupo: armar(`statcom|${k}`, (l) => {
      [-1.7, 1.7].forEach((x) => pata(l, x, u.z, 1)); l.caja(X.acero, [-1.95, 1.95], [1, 1.18], [u.z - 0.16, u.z + 0.16]); FASES.forEach((f) => { l.aislador([f * FASE, 1.18, u.z], [f * FASE, u.y - 0.1, u.z], 0.17 * k); l.entre(X.aluminio, [f * FASE, u.y - 0.1, u.z], [f * FASE, u.y + 0.1, u.z], 0.1); l.entre(X.aluminio, [f * FASE, u.y, u.z], [f * FASE, 1.9, -0.3], 0.07, 0.07, 6); l.entre(X.hormigon, [f * FASE, 0, -0.1], [f * FASE, 0.5, -0.1], 0.3, 0.3, 12); l.entre(X.oro, [f * FASE, 0.5, -0.1], [f * FASE, 1.9, -0.1], 0.46, 0.46, 18); });
      l.caja(X.hormigon, [-2.2, 2.2], [0, 0.2], [0.7, 2.8]); l.caja(X.blanco, [-2.05, 2.05], [0.2, 2.1], [0.85, 2.65]); l.caja(X.azul, [-2.1, 2.1], [2.1, 2.2], [0.8, 2.7]); for (let i = 0; i < 6; i++) l.caja(X.aleta, [-1.7 + i * 0.28, -1.52 + i * 0.28], [0.6, 1.7], [2.65, 2.68]);
    }, true) };
  }

  // Las puntas miran hacia el patio: si el terminal está al otro lado, la pieza se da vuelta
  const mira = (f, lado) => (comp) => { const q = f(comp); if (comp.terminals.length === 1 && (comp.terminals[0].relY === 0 ? -1 : 1) !== lado) q.grupo.rotation.y = Math.PI; return q; };
  const PIEZAS = {
    [ComponentType.BUSBAR]: barra, [ComponentType.CIRCUIT_BREAKER]: interruptor, [ComponentType.DISCONNECTOR]: seccionador, [ComponentType.TRANSFORMER]: transformador, [ComponentType.SOURCE]: mira(fuente, 1), [ComponentType.FEEDER_LOAD]: mira((c) => (c.terminals.length > 1 ? sala() : c.properties.reactive ? statcom(c) : alimentador(c)), -1),
    ...Object.fromEntries([ComponentType.CURRENT_TRANSFORMER, ComponentType.VOLTAGE_TRANSFORMER, ComponentType.SURGE_ARRESTER, ComponentType.EARTH_SWITCH].map((t) => [t, (c) => (c.properties.enclosure === 'GIS' ? gis(c) : depaso(c))]))
  };
  return { K, X, Lote, PIEZAS, construir: (comp, lugar) => PIEZAS[comp.type](comp, lugar) };
}

/** Lo que obliga a rehacer una pieza. Si no cambia, se reutiliza. */
export function firmaDe(comp, lugar) {
  const p = comp.properties || {};
  return [comp.type, p.voltageLevel, p.secondaryVoltage, p.ratedPower, p.enclosure, p.withdrawable, p.reactive, comp.terminals.map((t) => t.relY).join(''), comp.type === ComponentType.SOURCE && tipoDeFuente(comp), lugar.barra && [lugar.w.toFixed(1), ...lugar.soportes.map((x) => (x - lugar.x).toFixed(1))]].join('|');
}
