/**
 * Patio - SubstationTopologySim
 * La vista 3D del simulador: el unifilar acostado en el suelo, con sus equipos en tres fases. Se usa igual que el tablero 3D de los demás
 * simuladores. Aquí no hay lógica eléctrica: lee el modelo y sus eventos, y las maniobras pasan por el motor de enclavamientos.
 */
/* global THREE, Visor3D */

import { ComponentType, OperationalState } from '../model/components.js';
import { ReliabilityEngine } from '../model/reliability-engine.js';
import { ALTURA, FASE, FASES, PX, conCorriente, disponer, disponerParte, lugarLibre, tensionEn } from './disposicion.js';
import { crearObra } from './obra.js';
import { crearTaller, firmaDe } from './piezas.js';

const GRADO = Math.PI / 180;
const MANIOBRA = [ComponentType.CIRCUIT_BREAKER, ComponentType.DISCONNECTOR, ComponentType.EARTH_SWITCH];
const NOMBRE_TIPO = { [ComponentType.BUSBAR]: 'barra', [ComponentType.CIRCUIT_BREAKER]: 'interruptor', [ComponentType.DISCONNECTOR]: 'seccionador', [ComponentType.TRANSFORMER]: 'transformador', [ComponentType.SOURCE]: 'fuente', [ComponentType.FEEDER_LOAD]: 'alimentador', [ComponentType.CURRENT_TRANSFORMER]: 'transformador de corriente', [ComponentType.VOLTAGE_TRANSFORMER]: 'transformador de potencial', [ComponentType.SURGE_ARRESTER]: 'pararrayos', [ComponentType.EARTH_SWITCH]: 'cuchilla de tierra' };
/** Qué letrero gana si dos se enciman. */
const PRIORIDAD = { [ComponentType.BUSBAR]: 5, [ComponentType.TRANSFORMER]: 4, [ComponentType.FEEDER_LOAD]: 3, [ComponentType.SOURCE]: 3, [ComponentType.CIRCUIT_BREAKER]: 2, [ComponentType.DISCONNECTOR]: 1, [ComponentType.CURRENT_TRANSFORMER]: 0.6, [ComponentType.VOLTAGE_TRANSFORMER]: 0.6, [ComponentType.SURGE_ARRESTER]: 0.6, [ComponentType.EARTH_SWITCH]: 0.8 };
/** Los mismos cortes de tensión que usa el plano 2D. */
const BANDAS = [[500, '500kv'], [220, '220kv'], [110, '110kv'], [66, '66kv'], [23, '23kv'], [0, '13kv']];
const numero = (v) => Number(v).toLocaleString('es-CL', { maximumFractionDigits: 1 });

/** ¿Se puede? Si la carpeta se sirve sola no están las bibliotecas del sitio, y sin WebGL no hay nada que mostrar. */
export const hay3D = () => typeof THREE !== 'undefined' && typeof Visor3D !== 'undefined';

export function crearPatio({ contenedor, boton, networkModel, stateStore, eventBus, selectionManager, svgEditor, interlockingEngine }) {
  const { clamp } = Visor3D, quieto = matchMedia('(prefers-reduced-motion: reduce)'), tactil = matchMedia('(pointer: coarse)');
  const renderer = new THREE.WebGLRenderer({ antialias: true }); // sin WebGL lanza un error, y quien llama se queda con el plano 2D
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const caja = document.createElement('div');
  caja.className = 'tablero3d patio3d';
  caja.hidden = true;
  caja.innerHTML = `
    <div class="t3-lienzo" role="application" tabindex="0" aria-roledescription="patio en 3D"></div>
    <div class="t3-rotulos" aria-hidden="true"></div>
    <p class="t3-aviso" role="status" hidden></p>
    <ul class="patio-leyenda" aria-label="Color de los conductores"></ul>
    <div class="t3-mandos">
      <div class="t3-grupo" role="group" aria-label="Qué hace el arrastre en el fondo">
        <button type="button" data-modo="girar">Girar</button><button type="button" data-modo="mover">Mover</button>
      </div>
      <div class="t3-grupo" role="group" aria-label="Acercamiento">
        <button type="button" data-zoom="-1" aria-label="Alejar">−</button><button type="button" data-zoom="0">Centrar</button><button type="button" data-zoom="1" aria-label="Acercar">+</button>
      </div>
      <button type="button" class="t3-tapas" data-tapas aria-pressed="false">Sin tapas</button>
      <button type="button" class="t3-tapas" data-criticos aria-pressed="false">Equipos críticos</button>
      <button type="button" class="t3-tapas patio-maniobra" data-maniobra hidden></button>
    </div>`;
  contenedor.append(caja);
  const $ = (s) => caja.querySelector(s), lienzo = $('.t3-lienzo'), capa = $('.t3-rotulos'), aviso = $('.t3-aviso'), leyenda = $('.patio-leyenda'), bManiobra = $('[data-maniobra]');
  lienzo.append(renderer.domElement);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 2, 900), taller = crearTaller(), { K, X } = taller;
  Visor3D.estudio(renderer, scene);
  const sol = new THREE.DirectionalLight('#ffffff', 2);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0008; sol.shadow.normalBias = 0.05;
  const gSuelo = new THREE.Group(), gEquipos = new THREE.Group(), gRamas = new THREE.Group(), gMarcas = new THREE.Group();
  scene.add(sol, sol.target, gSuelo, gEquipos, gRamas, gMarcas);

  let activa = false, sucio = true, visible = true, asentar = true, sinTapas = false, criticos = null, simulado = null, patio = disponer({ getAllComponents: () => [], getAllConnections: () => [], getComponent: () => undefined });
  const equipos = new Map(), ramas = new Map(), reloj = { value: 0 };
  const analisis = () => networkModel.lastTopologyAnalysis || { energizedComponentIds: new Set(), energizedConnectionIds: new Set(), energizedTerminalIds: new Set(), unsuppliedLoads: [] };

  /* ---------- Conductores: color por tensión y corriente que avanza ---------- */

  const banda = (kv) => BANDAS.find(([v]) => kv >= v)[1], css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), esDia = () => document.documentElement.getAttribute('data-theme') === 'day';
  const materiales = new Map();
  function material(kv, modo) { // modo: '' sin tensión, '+' o '-' según hacia dónde va la corriente, '=' con tensión y sin pulso
    const clave = modo ? `${banda(kv)}${modo}` : 'muerto';
    if (materiales.has(clave)) return materiales.get(clave);
    const m = new THREE.MeshStandardMaterial({ color: modo ? css(`--voltage-${banda(kv)}`) : esDia() ? '#8887A0' : '#8391a8', metalness: 0.1, roughness: 0.45 });
    if (modo) { m.emissive = new THREE.Color(m.color); m.emissiveIntensity = esDia() ? 0.05 : 0.32; }
    if (modo === '+' || modo === '-') {
      m.defines = { USE_UV: '' };
      m.onBeforeCompile = (s) => {
        s.uniforms.reloj = reloj;
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float reloj;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float onda = fract(${modo}vUv.x - reloj); float brillo = smoothstep(0.72, 0.95, onda) * (1.0 - smoothstep(0.95, 1.0, onda));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), brillo * ${esDia() ? '0.55' : '0.8'}); totalEmissiveRadiance += vec3(brillo * ${esDia() ? '0.3' : '0.6'});`);
      };
      m.customProgramCacheKey = () => `rama${modo}${esDia()}`;
    }
    materiales.set(clave, m); return m;
  }

  // Tubo por puntos, con las esquinas redondeadas. Pocos anillos: solo donde dobla
  function suavizar(l, r = 0.55) {
    const p = l.map((q) => V(...q)), s = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1].clone().sub(p[i]), b = p[i + 1].clone().sub(p[i]), da = Math.min(r, a.length() / 2), db = Math.min(r, b.length() / 2); a.setLength(da).add(p[i]); b.setLength(db).add(p[i]);
      for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; s.push(V(0, 0, 0).addScaledVector(a, u * u).addScaledVector(p[i], 2 * u * t).addScaledVector(b, t * t)); }
    }
    s.push(p[p.length - 1]); return s.filter((q, i) => !i || q.distanceTo(s[i - 1]) > 1e-3);
  }
  function tubos(fases, r) {
    const pos = [], nor = [], uv = [], idx = [], n = 7;
    fases.forEach((f) => {
      const p = suavizar(f); let largo = 0, lado = V(0, 1, 0);
      const base = pos.length / 3;
      p.forEach((q, i) => {
        const t = p[Math.min(i + 1, p.length - 1)].clone().sub(p[Math.max(i - 1, 0)]).normalize(); if (i) largo += q.distanceTo(p[i - 1]);
        lado.addScaledVector(t, -lado.dot(t)); if (lado.length() < 1e-3) lado = Math.abs(t.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0).addScaledVector(t, -t.y); lado.normalize(); const otro = t.clone().cross(lado);
        for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, d = lado.clone().multiplyScalar(Math.cos(a)).addScaledVector(otro, Math.sin(a)); pos.push(q.x + d.x * r, q.y + d.y * r, q.z + d.z * r); nor.push(d.x, d.y, d.z); uv.push(largo / 5, k / n); }
        if (i) for (let k = 0; k < n; k++) { const c = base + i * (n + 1) + k, e = c - n - 1; idx.push(e, c, e + 1, c, c + 1, e + 1); }
      });
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); return g;
  }

  /* ---------- Suelo ---------- */

  const grava = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = 1000; // 1000 = RepeatWrapping
    // Azar con semilla: el patio se ve igual cada vez
    const pintar = (dia) => { let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = dia ? '#cfd5e0' : '#2c2e3d'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = azar(); g.fillStyle = dia ? `rgba(${v > 0.5 ? '255,255,255' : '110,118,140'},${0.1 + azar() * 0.25})` : `rgba(${v > 0.5 ? '160,168,190' : '10,10,18'},${0.06 + azar() * 0.2})`; g.beginPath(); g.arc(azar() * 256, azar() * 256, 0.6 + azar() * 1.5, 0, 7); g.fill(); } t.needsUpdate = true; };
    return { t, pintar };
  })();
  const mSuelo = K.mat('#ffffff', 0, 1, { map: grava.t }), mCerco = K.mat('#ADBAD1', 0.4, 0.5), mMalla = K.mat('#c8743c', 0.3, 0.7);
  function hacerSuelo() {
    gSuelo.children.slice().forEach((o) => { gSuelo.remove(o); o.geometry.dispose(); });
    const { x0, x1, z0, z1 } = patio.limites, m = 7, [a, b, c, d] = [x0 - m, x1 + m, z0 - m, z1 + m], w = b - a, h = d - c, piso = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mSuelo);
    piso.rotation.x = -Math.PI / 2; piso.position.set((a + b) / 2, 0, (c + d) / 2); piso.receiveShadow = true; const uv = piso.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 16, (uv.getY(i) * h) / 16); gSuelo.add(piso);
    // Malla de tierra insinuada, y el cerco
    const l = new taller.Lote(), red = new taller.Lote(), paso = 8; for (let x = a + paso / 2; x < b; x += paso) red.caja(mMalla, [x - 0.035, x + 0.035], [0.01, 0.03], [c + 1, d - 1]); for (let z = c + paso / 2; z < d; z += paso) red.caja(mMalla, [a + 1, b - 1], [0.01, 0.03], [z - 0.035, z + 0.035]);
    const n = Math.round(w / 6), k = Math.round(h / 6), poste = (x, z) => l.entre(mCerco, [x, 0, z], [x, 1.7, z], 0.07, 0.07, 6); for (let i = 0; i <= n; i++) { poste(a + (w * i) / n, c); if (Math.abs(a + (w * i) / n - (a + b) / 2) > 4) poste(a + (w * i) / n, d); } for (let i = 1; i < k; i++) { poste(a, c + (h * i) / k); poste(b, c + (h * i) / k); }
    [0.6, 1.15, 1.62].forEach((y) => { const t = (p, q) => l.entre(mCerco, p, q, 0.025, 0.025, 5); t([a, y, c], [b, y, c]); t([a, y, c], [a, y, d]); t([b, y, c], [b, y, d]); t([a, y, d], [(a + b) / 2 - 4, y, d]); t([(a + b) / 2 + 4, y, d], [b, y, d]); });
    [l, red].forEach((q) => q.geometrias().forEach(([mt, g]) => { const o = new THREE.Mesh(g, mt); o.receiveShadow = true; o.userData.malla = q === red; gSuelo.add(o); })); verMalla();
    const r = Math.hypot(w, h) / 2 + 2; Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 4 }); sol.shadow.camera.updateProjectionMatrix();
    sol.target.position.set((a + b) / 2, 0, (c + d) / 2); sol.position.set((a + b) / 2 - r * 0.55, r * 1.35, (c + d) / 2 + r * 0.75);
  }

  /* ---------- Montaje guiado: el patio se arma sobre una topología completa ---------- */

  const obra = crearObra(taller); scene.add(obra.grupo); let guia = null;
  const verMalla = () => gSuelo.children.forEach((o) => { if (o.userData.malla) o.visible = !guia || guia.malla; });
  const letreroSigue = document.createElement('span'); letreroSigue.className = 'siguiente'; letreroSigue.hidden = true; capa.append(letreroSigue);
  /**
   * Cada pieza queda en el lugar que tendrá con todo puesto, y nada se edita: solo se toca.
   * @param {{ plantilla: Object, tocar: Function, seguir: Function, margen: () => { der: number } }|null} g tocar({ id, siguiente, mando }); margen() dice cuántos píxeles tapa la tarjeta del paso a la derecha
   */
  function guiar(g) {
    guia = g && { ...g, base: disponer(g.plantilla), fantasmas: [], toca: null, foco: [], notas: {}, malla: false, operando: false }; caja.classList.toggle('guiado', Boolean(guia)); if (desde) cancelar(); sobreId = null;
    if (guia) obra.armar(guia.plantilla, guia.base); else obra.quitar(); mSigue.visible = false; letreroSigue.hidden = true; pista = guia ? '' : PISTA; tocada = false; asentar = true; verMalla(); rehacer(); decir('');
  }
  /**
   * Lo que muestra un paso: la pieza que sigue o el equipo que hay que operar, en qué parte del patio mirar y qué decir de cada uno.
   * @param {{ fantasmas?: Array<string>, titulo?: string, toca?: string|null, foco?: Array<string>, notas?: Object<string, [string, string]>, malla?: boolean, operando?: boolean }} q
   */
  function paso({ fantasmas = [], titulo = '', toca = null, foco = [], notas = {}, malla = true, operando = false }) {
    if (!guia) return; const otro = foco.join() !== guia.foco.join(); Object.assign(guia, { fantasmas, titulo, toca, foco, notas, malla, operando }); obra.mostrar(guia.plantilla, guia.base, fantasmas); obra.cimentar(malla); verMalla(); letreroSigue.textContent = titulo; letreroSigue.ancho = 0;
    if (activa) { if (otro || !tocada) centrar(); else asomar(fantasmas[0] || toca); } if (!sucio) { pintar(); sombra(); }
  }
  /** Si lo que toca quedó fuera de la vista o bajo la tarjeta, la cámara se corre lo justo. */
  function asomar(id) {
    const e = id && guia.base.equipos.get(id); if (!e) return; const { r, u, f } = ejes(ira.yaw, ira.pitch), o = V(e.barra ? clamp(ira.x, e.x - e.w / 2, e.x + e.w / 2) : e.x, 2, e.z).sub(V(ira.x, ira.y, ira.z)), s = Math.max(4, ira.d - o.dot(f)) * tan, der = tapa(), x = o.dot(r) / s / camera.aspect + der, y = o.dot(u) / s;
    if (Math.abs(x) < 0.82 * (1 - der) && Math.abs(y) < 0.74) return; const corre = der * ira.d * tan * camera.aspect; if (!e.barra) ira.x = e.x; ira.z = e.z; ira.x += r.x * corre; ira.z += r.z * corre; limitar(); pedirCuadro();
  }
  /** Parte del ancho que tapa la tarjeta, de 0 a 1. */
  const tapa = () => (guia ? clamp(guia.margen().der / W, 0, 0.6) : 0);
  function fantasmaEn(x, y) { if (!guia || !obra.fantasmas.size) return null; apuntar(x, y); const l = rayo.intersectObjects([...obra.fantasmas.values()].map((f) => f.cuerpo), false)[0]; return l ? [...obra.fantasmas.values()].find((f) => f.cuerpo === l.object).id : null; }

  /* ---------- Armar el patio desde el modelo ---------- */

  const sombra = () => { renderer.shadowMap.needsUpdate = true; pedirCuadro(); };
  function soltarPieza(q) { gEquipos.remove(q.grupo); (q.pieza.propias || []).forEach((g) => g.dispose()); q.letrero.remove(); }
  function reconstruir() {
    sucio = false; const antes = patio.limites; patio = guia ? disponerParte(guia.base, networkModel) : disponer(networkModel); let cola = 0;
    for (const [id, q] of equipos) { const c = networkModel.getComponent(id), e = patio.equipos.get(id); if (!c || !e || firmaDe(c, e) !== q.firma) { soltarPieza(q); equipos.delete(id); } }
    for (const [id, e] of patio.equipos) {
      const comp = networkModel.getComponent(id); let q = equipos.get(id);
      if (!q) {
        const pieza = taller.construir(comp, e), letrero = document.createElement('span'); capa.append(letrero); q = { id, pieza, firma: firmaDe(comp, e), grupo: K.grupo(pieza.grupo), letrero, nuevo: true, golpe: 0, cae: guia && !asentar && !quieto.matches ? 1 + 0.35 * cola++ : 0 };
        const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(e.w, pieza.alto, comp.type === ComponentType.BUSBAR ? FASE * 2 + 0.6 : e.d), X.vidrio); cuerpo.visible = false; // solo para apuntar
        cuerpo.position.y = comp.type === ComponentType.BUSBAR ? pieza.alto - 0.6 : pieza.alto / 2; if (comp.type === ComponentType.BUSBAR) cuerpo.scale.y = 1.2 / pieza.alto; q.cuerpo = cuerpo; q.grupo.add(cuerpo); gEquipos.add(q.grupo); equipos.set(id, q); vestir(q);
      }
      q.comp = comp; q.e = e; q.grupo.position.set(e.x, 0, e.z);
    }
    // Mientras se monta, las que ya estaban no cambian: se dejan
    ramas.forEach((r, id) => { if (guia && patio.ramas.some((q) => q.id === id && q.fases === r.fases)) return; gRamas.remove(r.o); r.o.geometry.dispose(); ramas.delete(id); });
    for (const r of patio.ramas) { if (ramas.has(r.id)) continue; const o = new THREE.Mesh(tubos(r.fases, [r.a, r.b].every((t) => networkModel.getComponent(t.comp).properties.enclosure === 'GIS') ? 0.3 : 0.15), material(r.kv, '')); o.castShadow = true; gRamas.add(o); ramas.set(r.id, { ...r, o, muestra: r.fases[1].slice(1).flatMap((q, i) => { const p = r.fases[1][i], n = Math.max(1, Math.ceil(Math.hypot(...q.map((v, k) => v - p[k])))); return Array.from({ length: n + 1 }, (_, k) => p.map((v, j) => v + ((q[j] - v) * k) / n)); }) }); }
    if (Object.keys(antes).some((k) => Math.abs(antes[k] - patio.limites[k]) > 0.01) || !gSuelo.children.length) hacerSuelo();
    if (criticos) buscarCriticos(); pintar(); describir(); sombra();
  }
  function vestir(q) { (q.pieza.tapas || []).forEach((o) => { o.visible = !sinTapas; }); (q.pieza.dentro || []).forEach((o) => { o.visible = sinTapas; }); }

  // Lo que cambia con cada maniobra: colores, sentido de la corriente y letreros
  let hayPulsos = false;
  function pintar() {
    const a = analisis(), corre = conCorriente(networkModel, a), orden = new Map([...a.energizedTerminalIds].map((id, i) => [id, i])); hayPulsos = false; // las fuentes se recorren primero: el orden dice hacia dónde va
    ramas.forEach((r) => { const vivo = a.energizedConnectionIds.has(r.id) && orden.has(r.a.id) && orden.has(r.b.id); if (corre.has(r.id)) hayPulsos = true; r.o.material = material(r.kv, !vivo ? '' : !corre.has(r.id) ? '=' : orden.get(r.a.id) <= orden.get(r.b.id) ? '+' : '-'); });
    equipos.forEach((q) => { q.vivo = a.energizedComponentIds.has(q.id) && q.comp.operationalState !== OperationalState.OUT_OF_SERVICE; const kv = tensionEn(q.comp, q.comp.terminals[0]?.id), m = material(kv, q.vivo ? '=' : ''); (q.pieza.conductoras || []).forEach((o) => { o.material = m; }); rotular(q); });
    const niveles = [...new Set(patio.ramas.map((r) => r.kv).concat([...equipos.values()].filter((q) => q.comp.type === ComponentType.BUSBAR).map((q) => tensionEn(q.comp))))].sort((p, q) => q - p);
    leyenda.innerHTML = niveles.map((kv) => `<li><i style="background:var(--voltage-${banda(kv)})"></i>${numero(kv)} kV</li>`).join('') + (niveles.length ? '<li><i class="muerto"></i>Sin tensión</li>' : '');
    marcar(); fijos = null; pedirCuadro();
  }
  function estadoDe(q) {
    const c = q.comp, fuera = c.operationalState === OperationalState.OUT_OF_SERVICE; if (guia && guia.notas[q.id]) return guia.notas[q.id]; if (guia && !guia.operando) return ['', '']; // sin terminar de montar, todo está abierto y sin tensión
    if (simulado === q.id) return ['Falla simulada', 'malo']; if (fuera) return [c.properties.withdrawable ? 'Extraído' : 'En mantenimiento', 'ojo']; if (criticos && criticos.has(q.id)) return [`Sin él se pierden ${numero(criticos.get(q.id))} MW`, 'malo'];
    if (c.type === ComponentType.FEEDER_LOAD) return q.vivo ? [`${numero(c.properties.ratedPower || 20)} ${c.properties.reactive ? 'MVAr' : 'MW'}`, ''] : ['Sin servicio', 'malo'];
    if (c.type === ComponentType.EARTH_SWITCH) return c.operationalState === OperationalState.CLOSED ? ['A tierra', 'ojo'] : ['', '']; // abierta es su estado de siempre
    if (MANIOBRA.includes(c.type) && c.operationalState === OperationalState.OPEN) return ['Abierto', 'bien']; if (!q.vivo) return ['Sin tensión', 'gris']; return ['', ''];
  }
  function rotular(q) { const [t, k] = estadoDe(q); q.letrero.replaceChildren(); const n = document.createElement('b'); n.textContent = q.comp.name || q.id; q.letrero.append(n); if (t) { const s = document.createElement('em'); s.className = k; s.textContent = t; q.letrero.append(s); } q.ancho = 0; q.avisa = k === 'malo' || k === 'ojo'; }

  /* ---------- Marcas: selección, terminales y equipos críticos ---------- */

  const marcaMat = (c, o = 0.9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, toneMapped: false, depthWrite: false });
  const mElige = marcaMat('#0ED1FF'), mMalo = marcaMat('#ED4329', 0.8), mBloquea = marcaMat('#E3CA75'), mFoco = marcaMat('#0ED1FF', 0.35);
  // Marco en el suelo alrededor de un equipo
  const marco = (m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m), g = K.grupo(...[0, 1, 2, 3].map(() => new THREE.Mesh(o.geometry, m))); g.visible = false; gMarcas.add(g); return g; };
  function rodear(g, q, y = 0.05) { const w = q.e.w + 0.7, d = (q.e.barra ? FASE * 2 + 1.6 : q.e.d) + 0.7, t = 0.16; g.position.set(q.grupo.position.x, y, q.grupo.position.z); [[0, d / 2, w + t, t], [0, -d / 2, w + t, t], [w / 2, 0, t, d], [-w / 2, 0, t, d]].forEach(([x, z, a, b], i) => { g.children[i].position.set(x, 0, z); g.children[i].scale.set(a, 0.06, b); }); g.visible = true; }
  const mElegido = marco(mElige), mSigue = marco(mElige), mSobre = marco(mFoco), mTraba = marco(mBloquea), mCriticos = [];
  const bola = (c) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthTest: false, toneMapped: false })); o.renderOrder = 9; o.visible = false; scene.add(o); return o; };
  const bDesde = bola('#E3CA75'), bHasta = bola('#0ED1FF');
  function marcar() {
    const id = selectionManager.getSelectedId(), q = id && equipos.get(id); mElegido.visible = false; if (q) rodear(mElegido, q);
    const sigue = guia && ((obra.fantasmas.size === 1 && [...obra.fantasmas.values()][0]) || equipos.get(guia.toca)); mSigue.visible = false; if (sigue && guia.notas[sigue.id]?.[1] !== 'malo') rodear(mSigue, sigue, 0.07); // lo que falló ya lleva su marco rojo
    const r = ramas.get(svgEditor.connectionManager.selectedConnectionId); if (r) r.o.material = mElige;
    const malos = [...equipos.values()].filter((e) => simulado === e.id || (criticos && criticos.has(e.id)) || (guia && guia.notas[e.id]?.[1] === 'malo')); while (mCriticos.length < malos.length) mCriticos.push(marco(mMalo)); mCriticos.forEach((g, i) => { g.visible = false; if (malos[i]) rodear(g, malos[i], 0.04); });
    const puede = q && !guia && MANIOBRA.includes(q.comp.type); bManiobra.hidden = !puede; if (puede) bManiobra.textContent = q.comp.operationalState === OperationalState.CLOSED ? 'Abrir' : 'Cerrar';
  }

  /* ---------- Cámara ---------- */

  const cam = { x: 30, y: 0, z: 20, d: 120, yaw: -24, pitch: 34 }, ira = { ...cam };
  let W = 1, H = 1, modo = tactil.matches ? 'mover' : 'girar', tocada = false;
  const tan = Math.tan((camera.fov / 2) * GRADO);
  function ejes(yaw, pitch) { const y = yaw * GRADO, p = pitch * GRADO; return { r: V(Math.cos(y), 0, -Math.sin(y)), u: V(-Math.sin(y) * Math.sin(p), Math.cos(p), -Math.cos(y) * Math.sin(p)), f: V(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)) }; } // derecha, arriba y hacia la cámara
  // Distancia y centro que dejan todos los equipos a la vista, ajustados a lo que de verdad ocupan en pantalla
  function encuadre(yaw, pitch, alto = 1) {
    // En el montaje guiado se encuadra la parte que importa, esté puesta o no. De una barra larga, solo el tramo de ese paño
    const cajas = guia ? (guia.foco.length ? guia.foco : [...guia.base.equipos.keys()]).map((id) => ({ ...guia.base.equipos.get(id), alto: obra.alto(id) })) : [...equipos.values()].map((q) => ({ ...q.e, alto: q.pieza.alto })), finos = cajas.filter((e) => !e.barra); if (guia && guia.foco.length && finos.length) { const a = Math.min(...finos.map((e) => e.x - e.w / 2)) - 3, b = Math.max(...finos.map((e) => e.x + e.w / 2)) + 3; cajas.forEach((e) => { if (!e.barra) return; const i = clamp(a, e.x - e.w / 2, e.x + e.w / 2), j = clamp(b, e.x - e.w / 2, e.x + e.w / 2); Object.assign(e, { x: (i + j) / 2, w: j - i }); }); }
    if (guia && !guia.foco.length) { const { x0, x1, z0, z1 } = guia.base.limites; cajas.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0 + 14, d: z1 - z0 + 14, alto: 0.7 }); } // el patio completo, con su cerco
    const { r, u, f } = ejes(yaw, pitch), der = tapa(), puntos = cajas.flatMap((e) => [-1, 1].flatMap((i) => [-1, 1].flatMap((k) => [0, e.alto + 1].map((y) => V(e.x + (i * e.w) / 2, y, e.z + (k * e.d) / 2))))); let d = 90; if (!puntos.length) return { d, c: V(30, 0, 20) };
    const medio = (k) => (Math.min(...puntos.map((p) => p[k])) + Math.max(...puntos.map((p) => p[k]))) / 2, c = V(medio('x'), 0, medio('z'));
    for (let n = 0; n < 8; n++) {
      let [a, b, g, h] = [1e9, -1e9, 1e9, -1e9]; puntos.forEach((p) => { const o = p.clone().sub(c), s = Math.max(4, d - o.dot(f)) * tan, px = o.dot(r) / s / camera.aspect, py = o.dot(u) / s; a = Math.min(a, px); b = Math.max(b, px); g = Math.min(g, py); h = Math.max(h, py); });
      // Abajo van los mandos y arriba la pista: el centro queda un poco más alto que la mitad
      c.addScaledVector(r, ((a + b) / 2 + der) * d * tan * camera.aspect).addScaledVector(u, ((g + h) / 2 - 0.03) * d * tan); d = Math.max(guia ? 42 : 24, d * Math.max((b - a) / (1.86 * (1 - der)), ((h - g) * alto) / 1.52));
    }
    return { d, c };
  }
  function centrar() { // en una pantalla angosta no cabe todo a buen tamaño: se parte más cerca y se recorre con el dedo
    tocada = false; const angosto = W < 520, yaw = angosto ? -14 : -16, pitch = angosto ? 48 : 40, { d, c } = encuadre(yaw, pitch), k = angosto && !guia ? 0.72 : 1, { f } = ejes(yaw, pitch), t = c.y / f.y;
    Object.assign(ira, { x: c.x - f.x * t, y: 0, z: c.z - f.z * t, yaw, pitch, d: (d + t) * k }); if (asentar) Object.assign(cam, ira); pedirCuadro();
  }
  function limitar() { const { x0, x1, z0, z1 } = patio.limites; ira.d = clamp(ira.d, 11, Math.max(60, Math.hypot(x1 - x0, z1 - z0) * 2.8)); ira.pitch = clamp(ira.pitch, 7, 86); ira.x = clamp(ira.x, x0 - 6, x1 + 6); ira.z = clamp(ira.z, z0 - 6, z1 + 6); }
  function desplazar(dx, dy) { const f = (cam.d * tan * 2) / H, y = ira.yaw * GRADO, fondo = 1 / Math.max(0.3, Math.sin(ira.pitch * GRADO)); ira.x -= (Math.cos(y) * dx + Math.sin(y) * dy * fondo) * f; ira.z -= (-Math.sin(y) * dx + Math.cos(y) * dy * fondo) * f; }
  function acercar(k, px = W / 2, py = H / 2) { const antes = enSuelo(px, py); ira.d /= k; limitar(); tocada = true; if (antes) { const t = 1 - 1 / k; ira.x += (antes.x - ira.x) * t; ira.z += (antes.z - ira.z) * t; } limitar(); pedirCuadro(); }
  /** Lleva la cámara a un equipo sin perder el conjunto. */
  function mostrar(id, cerca = 46) { const q = equipos.get(id); if (!q) return; Object.assign(ira, { x: q.grupo.position.x, z: q.grupo.position.z, d: Math.min(ira.d, cerca) }); tocada = true; limitar(); pedirCuadro(); }

  function medir() {
    if (!activa) return; W = lienzo.clientWidth; H = lienzo.clientHeight; if (!W || !H) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 640 ? 1.75 : 2)); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); fijos = null; if (!tocada) centrar(); sombra();
  }

  /* ---------- Cuadro ---------- */

  let pendiente = false, previo = 0, avisoHasta = 0, cayendo = false, seguido = false;
  const pedirCuadro = () => { if (!pendiente && activa) { pendiente = true; requestAnimationFrame(cuadro); } }, tmp = V(0, 0, 0);
  const proyectar = (x, y, z) => { tmp.set(x, y, z).project(camera); return [((tmp.x + 1) / 2) * W, ((1 - tmp.y) / 2) * H, tmp.z]; };
  function cuadro(ahora) {
    pendiente = false; if (!activa) return; if (sucio) { reconstruir(); if (!tocada) centrar(); }
    // El tiempo que de verdad pasó: en un equipo lento los movimientos duran lo mismo. Al partir de quieto no hay cuadro anterior con que medir
    const dt = seguido ? Math.min(0.25, (ahora - previo) / 1000) : 0.016; previo = ahora; seguido = false; let vivo = false, muevePieza = false; const calma = quieto.matches;
    const seguir = (o, k, meta, ritmo) => { const d = meta - o[k]; if (calma || asentar || Math.abs(d) < 0.002) { if (o[k] !== meta) muevePieza = true; o[k] = meta; return; } o[k] += d * (1 - Math.exp(-dt * ritmo)); vivo = muevePieza = true; };
    equipos.forEach((q) => {
      const quietoYa = asentar; if (q.nuevo) asentar = true; if (q.pieza.poner) q.pieza.poner({ cerrado: q.comp.operationalState === OperationalState.CLOSED, consignado: q.comp.operationalState === OperationalState.OUT_OF_SERVICE }, seguir); if (q.nuevo) { q.nuevo = false; asentar = quietoYa; muevePieza = true; }
      if (q.pieza.gira && !calma && q.pieza.gira(dt, q.vivo && q.comp.operationalState === OperationalState.CLOSED)) vivo = true;
      if (q.cae > 0) { q.cae = Math.max(0, q.cae - dt * 2.6); q.grupo.visible = q.cae <= 1; q.grupo.position.y = q.cae <= 1 ? q.cae * q.cae * 6 : 0; vivo = muevePieza = true; } // una pieza que se acaba de poner baja a su lugar
      if (q.golpe > 0) { q.golpe = Math.max(0, q.golpe - dt); q.pieza.grupo.position.x = calma ? 0 : Math.sin(q.golpe * 55) * 0.16 * q.golpe; vivo = true; }
    });
    // Un conductor aparece cuando sus dos equipos ya están en su lugar
    const caen = guia && [...equipos.values()].some((q) => q.cae > 0); if (caen || cayendo) { ramas.forEach((r) => { r.o.visible = [r.a.comp, r.b.comp].every((id) => !(equipos.get(id)?.cae > 0)); }); cayendo = caen; muevePieza = true; }
    asentar = false; if (muevePieza) renderer.shadowMap.needsUpdate = true;
    if (hayPulsos && !calma) { reloj.value = (reloj.value + dt * 0.5) % 1000; vivo = true; } if (arcos(dt)) vivo = true;
    Object.keys(cam).forEach((k) => { const d = ira[k] - cam[k]; if (calma || Math.abs(d) < 0.003) cam[k] = ira[k]; else { cam[k] += d * (1 - Math.exp(-dt * 12)); vivo = true; } });
    const { f } = ejes(cam.yaw, cam.pitch); camera.position.set(cam.x + f.x * cam.d, cam.y + f.y * cam.d, cam.z + f.z * cam.d); camera.lookAt(cam.x, cam.y, cam.z); camera.updateMatrixWorld();
    if (avisoHasta && ahora > avisoHasta) { avisoHasta = 0; mTraba.visible = false; decir(''); } else if (avisoHasta) vivo = true;
    poneLetreros(); renderer.render(scene, camera); if (vivo && visible) { seguido = true; pedirCuadro(); }
  }
  // Lo que flota sobre el patio también ocupa lugar: un letrero debajo no se leería
  let fijos = null;
  function tapados() {
    if (!fijos) { const o = lienzo.getBoundingClientRect(); fijos = [aviso, leyenda, contenedor.querySelector('.canvas-floating-controls'), contenedor.querySelector('.guia-tarjeta'), ...caja.querySelectorAll('.t3-mandos > *')].filter((e) => e && e.offsetWidth).map((e) => { const r = e.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]; }); }
    return [...fijos];
  }
  // Primero los importantes. El que se encima con uno ya puesto no se muestra
  function poneLetreros() {
    const elegido = selectionManager.getSelectedId(), puestos = tapados(), cerca = cam.d < 62 && (!guia || guia.operando);
    const f = guia && guia.titulo && obra.fantasmas.get(guia.fantasmas[0]); letreroSigue.hidden = true; if (f) { // la pieza que sigue se nombra siempre
      const p = f.grupo.position, [x, y, z] = proyectar(f.e.barra ? clamp(cam.x, p.x - f.e.w / 2 + 2.5, p.x + f.e.w / 2 - 2.5) : p.x, f.pieza.alto + 0.5, p.z); if (!letreroSigue.ancho) { letreroSigue.hidden = false; letreroSigue.ancho = letreroSigue.offsetWidth; letreroSigue.altoL = letreroSigue.offsetHeight; }
      const a = letreroSigue.ancho / 2, px = clamp(x, a + 6, Math.max(a + 6, W - a - 6)); letreroSigue.hidden = z >= 1 || y < letreroSigue.altoL || y > H; if (!letreroSigue.hidden) { letreroSigue.style.transform = `translate(${px.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; puestos.push([px - a - 3, y - letreroSigue.altoL - 2, px + a + 3, y + 2]); }
    }
    [...equipos.values()].map((q) => ({ q, v: (guia && q.id === guia.toca ? 200 : 0) + (q.id === elegido || q.id === sobreId ? 100 : 0) + (q.avisa ? 50 : 0) + PRIORIDAD[q.comp.type] })).sort((a, b) => b.v - a.v).forEach(({ q, v }) => {
      const p = q.grupo.position, en = (x) => proyectar(x, q.pieza.alto + 0.5, p.z); let [px, py, pz] = en(q.e.barra ? p.x - q.e.w / 2 + 2.5 : p.x), si; if (q.e.barra && (px < 0 || px > W)) [px, py, pz] = en(clamp(cam.x, p.x - q.e.w / 2 + 2.5, p.x + q.e.w / 2 - 2.5)); // la barra se nombra donde se vea
      si = pz < 1 && px > 0 && px < W && py > 6 && py < H + 10 && (v > 2.5 || cerca);
      if (si) { if (!q.ancho) { q.letrero.hidden = false; q.ancho = q.letrero.offsetWidth; q.altoL = q.letrero.offsetHeight; } if (q.ancho < W - 12) px = clamp(px, q.ancho / 2 + 6, W - q.ancho / 2 - 6); const r = [px - q.ancho / 2 - 3, py - q.altoL - 2, px + q.ancho / 2 + 3, py + 2]; si = !puestos.some((s) => r[0] < s[2] && r[2] > s[0] && r[1] < s[3] && r[3] > s[1]); if (si) puestos.push(r); }
      q.letrero.hidden = !si; q.letrero.classList.toggle('elegido', q.id === elegido); q.letrero.classList.toggle('siguiente', Boolean(guia) && q.id === guia.toca); if (si) q.letrero.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -100%)`;
    });
  }

  /* ---------- Avisos ---------- */

  const PISTA = tactil.matches ? 'Toca un equipo para ver sus datos, o su mando para operarlo.' : 'Arrastra para girar. Haz clic en un equipo o en su mando.';
  let pista = PISTA;
  function decir(t, segundos = 0, clase = '') { if (!t && avisoHasta) return; aviso.textContent = t || pista; aviso.hidden = !aviso.textContent; aviso.className = `t3-aviso ${clase}`; fijos = null; if (segundos) { avisoHasta = performance.now() + segundos * 1000; pedirCuadro(); } }
  const nombre = (id) => networkModel.getComponent(id)?.name || id;
  const ficha = (c) => { const [t] = estadoDe(equipos.get(c.id) || { comp: c, id: c.id, vivo: false }), e = MANIOBRA.includes(c.type) ? (c.operationalState === OperationalState.CLOSED ? 'cerrado' : c.operationalState === OperationalState.OPEN ? 'abierto' : 'en mantenimiento') : t.toLowerCase(); return [`${c.name}, ${NOMBRE_TIPO[c.type]}`, c.type === ComponentType.TRANSFORMER ? `${numero(c.properties.voltageLevel)}/${numero(c.properties.secondaryVoltage || 66)} kV` : `${numero(c.properties.voltageLevel)} kV`, e, analisis().energizedComponentIds.has(c.id) ? 'con tensión' : 'sin tensión'].filter((x, i, l) => x && l.indexOf(x) === i).join(', '); };
  function describir() { lienzo.setAttribute('aria-label', guia ? `Patio en 3D con ${equipos.size} equipos puestos. Con las flechas pasas de un equipo a otro, y con Enter haces el paso que sigue.` : `Patio en 3D con ${equipos.size} equipos. Con las flechas pasas de un equipo a otro, con Enter operas interruptores y seccionadores, y con Suprimir borras.`); }

  /* ---------- Arco eléctrico ---------- */

  let arco = null;
  function encenderArco(q) {
    if (arco) apagarArco(); const m = new THREE.MeshBasicMaterial({ color: '#d9f4ff', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false }); arco = { q, t: 2.2, o: FASES.map(() => { const o = new THREE.Mesh(new THREE.BufferGeometry(), m); o.frustumCulled = false; scene.add(o); return o; }), m }; pedirCuadro();
  }
  function apagarArco() { arco.o.forEach((o) => { scene.remove(o); o.geometry.dispose(); }); arco.m.dispose(); arco = null; }
  function arcos(dt) { // de la punta de cada cuchilla a su contacto, mientras se levanta
    if (!arco) return false; arco.t -= dt; if (arco.t <= 0 || !equipos.has(arco.q.id)) { apagarArco(); return false; } const c = arco.q.pieza.cuchillas, base = arco.q.grupo.position, a = -c.rotation.x;
    arco.o.forEach((o, i) => { const x = base.x + FASES[i] * FASE, p = [x, c.position.y + Math.sin(a) * 3.1, base.z - 1.5 + Math.cos(a) * 3.1], q = [x, c.position.y + 0.1, base.z + 1.5], n = 7; o.geometry.dispose(); o.geometry = tubos([Array.from({ length: n + 1 }, (_, k) => { const t = k / n, s = k && k < n ? 0.34 : 0; return p.map((v, j) => v + (q[j] - v) * t + (Math.random() - 0.5) * s + (j === 1 ? Math.sin(t * Math.PI) * 0.5 : 0)); })], quieto.matches ? 0.09 : 0.05 + Math.random() * 0.08); });
    return true;
  }

  /* ---------- Puntería ---------- */

  const rayo = new THREE.Raycaster(), plano = new THREE.Plane(V(0, 1, 0), 0), apuntar = (x, y) => rayo.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), camera);
  function enSuelo(x, y, alto = 0) { apuntar(x, y); plano.constant = -alto; const p = V(0, 0, 0); return rayo.ray.intersectPlane(plano, p) ? p : null; }
  function terminalEn(x, y, radio) { let mejor = null, d = radio; equipos.forEach((q) => q.e.terminales.forEach((t) => { const [px, py, pz] = proyectar(...puntoDe(q, t)), k = Math.hypot(px - x, py - y); if (pz < 1 && k < d) { d = k; mejor = { q, t }; } })); return mejor; }
  const puntoDe = (q, t) => (t.barra ? [q.grupo.position.x - q.e.x + t.x, ALTURA.barra, q.grupo.position.z] : [q.grupo.position.x, t.punta.y, q.grupo.position.z + t.punta.z]);
  function equipoEn(x, y) { apuntar(x, y); const l = rayo.intersectObjects([...equipos.values()].map((q) => q.cuerpo), false)[0]; if (!l) return null; const q = [...equipos.values()].find((e) => e.cuerpo === l.object); return { q, p: l.point }; }
  function mandoEn(q, x, y) { // la caja del mando, proyectada. Lo que queda detrás de la cámara no se toca
    const m = q.pieza.mando; if (!m) return false; const p = q.grupo.position; let [a, b, c, d] = [1e9, 1e9, -1e9, -1e9]; for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) { const [px, py, pz] = proyectar(p.x + m.x[i], m.y[j], p.z + m.z[k]); if (pz > 1) return false; a = Math.min(a, px); b = Math.min(b, py); c = Math.max(c, px); d = Math.max(d, py); }
    // De lejos el mando es un punto: ahí un toque solo selecciona, y se opera con el botón Abrir o Cerrar
    if (d - b < 11) return false; const aire = tactil.matches ? 8 : 2; return x > a - aire && x < c + aire && y > b - aire && y < d + aire;
  }
  const mandoCerca = (x, y) => { let mejor = null, d = 1e9; equipos.forEach((q) => { if (q.pieza.mando && mandoEn(q, x, y)) { const p = q.grupo.position, [, , z] = proyectar(p.x, 1, p.z); if (z < d) { d = z; mejor = q; } } }); return mejor; };
  function ramaEn(x, y) { let mejor = null, d = tactil.matches ? 18 : 9; ramas.forEach((r) => r.muestra.forEach((p) => { const [px, py, pz] = proyectar(...p), k = Math.hypot(px - x, py - y); if (pz < 1 && k < d) { d = k; mejor = r; } })); return mejor; }

  /* ---------- Manos ---------- */

  const dedos = new Map(), lugar = (e) => { const r = lienzo.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, radio = (e) => { const u = (0.75 * H) / (2 * cam.d * tan); return e.pointerType === 'touch' ? clamp(u, 15, 26) : clamp(u, 6, 14); }; // según lo que mide el terminal en pantalla
  let gesto = null, desde = null, sobre = null, sobreId = null; const enMano = new THREE.Mesh(new THREE.BufferGeometry(), marcaMat('#E3CA75', 0.9)); enMano.visible = false; enMano.frustumCulled = false; scene.add(enMano);
  const rotuloDe = ({ q, t }) => `${q.comp.name}, ${t.barra ? 'barra' : t.nombre.toLowerCase()}`;
  function cancelar() { desde = sobre = null; bDesde.visible = bHasta.visible = enMano.visible = false; decir(''); pedirCuadro(); }
  function apuntarCable(p) { const a = puntoDe(desde.q, desde.t), b = sobre ? puntoDe(sobre.q, sobre.t) : p && [p.x, p.y, p.z]; bDesde.visible = true; bDesde.position.set(...a); bHasta.visible = Boolean(sobre); if (sobre) bHasta.position.set(...b); enMano.visible = Boolean(b); if (b) { enMano.geometry.dispose(); const n = 10, alto = 1.5 + Math.hypot(b[0] - a[0], b[2] - a[2]) * 0.12; enMano.geometry = tubos([Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return a.map((v, j) => v + (b[j] - v) * t + (j === 1 ? Math.sin(t * Math.PI) * alto : 0)); })], 0.1); } pedirCuadro(); }
  function unir(a, b) {
    // En una barra se usa el terminal libre más cercano: toda ella es un solo nodo
    const libre = ({ q, t }) => { if (!t.barra) return t.id; const usados = new Set(networkModel.getAllConnections().flatMap((c) => [c.fromTerminalId, c.toTerminalId])); return ([...q.e.terminales].sort((m, n) => Math.abs(m.x - t.x) - Math.abs(n.x - t.x)).find((m) => !usados.has(m.id)) || t).id; };
    if (a.q === b.q) { decir('Elige un terminal de otro equipo.', 3); return; }
    try { networkModel.addConnection({ fromComponentId: a.q.id, fromTerminalId: libre(a), toComponentId: b.q.id, toTerminalId: libre(b) }); decir(`${a.q.comp.name} quedó unido con ${b.q.comp.name}.`, 3); } catch (e) { decir('Esos dos terminales ya están unidos.', 4); }
  }
  function elegir(id) { svgEditor.connectionManager.selectConnection(null); if (id) selectionManager.select(id); else selectionManager.clearSelection(); if (!sucio) pintar(); }
  function operar(id) { elegir(id); interlockingEngine.toggleComponent(id, networkModel); }

  function bajar(e) {
    if (e.button > 2) return; const [x, y] = lugar(e); dedos.set(e.pointerId, [x, y]); lienzo.setPointerCapture(e.pointerId); lienzo.focus({ preventScroll: true });
    if (dedos.size === 2) { if (gesto && gesto.tipo === 'equipo' && gesto.movido) reconstruir(); if (desde) cancelar(); const [p, q] = [...dedos.values()]; gesto = { tipo: 'dos', d: Math.hypot(p[0] - q[0], p[1] - q[1]), c: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], a: Math.atan2(q[1] - p[1], q[0] - p[0]) }; return; }
    if (dedos.size > 2) return; if (e.button) { gesto = { tipo: 'fondo', x, y, modo: 'mover', movido: true }; return; }
    if (guia) { const f = fantasmaEn(x, y), m = f ? null : mandoCerca(x, y), q = m || (f ? null : equipoEn(x, y)?.q); gesto = { tipo: 'fondo', x, y, modo, toca: f ? { id: f, siguiente: true } : q ? { id: q.id, mando: Boolean(m) } : null }; return; } // arrastrar siempre mueve la cámara
    const t = terminalEn(x, y, radio(e)), m = t ? null : mandoCerca(x, y), q = m ? { q: m } : equipoEn(x, y);
    if (t) { if (desde && !(desde.q === t.q && desde.t === t.t)) { const a = desde; cancelar(); unir(a, t); gesto = { tipo: 'nada' }; return; } gesto = { tipo: 'cable', x, y, armado: Boolean(desde) }; desde = t; sobre = null; decir(`${rotuloDe(t)}. Elige el otro terminal para unirlos.`); apuntarCable(null); return; }
    if (q) { const p = enSuelo(x, y); gesto = { tipo: 'equipo', q: q.q, mando: Boolean(m), x, y, agarre: p && [p.x - q.q.grupo.position.x, p.z - q.q.grupo.position.z] }; return; }
    gesto = { tipo: 'fondo', x, y, modo };
  }
  function mover(e) {
    const [x, y] = lugar(e); if (dedos.has(e.pointerId)) dedos.set(e.pointerId, [x, y]); if (!gesto) { if (e.pointerType !== 'touch') flotar(x, y, e); return; }
    const lejos = Math.hypot(x - gesto.x, y - gesto.y) > (e.pointerType === 'touch' ? 10 : 5);
    if (gesto.tipo === 'dos') { const [p, q] = [...dedos.values()]; if (!q) return; const d = Math.hypot(p[0] - q[0], p[1] - q[1]), c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], a = Math.atan2(q[1] - p[1], q[0] - p[0]); desplazar(c[0] - gesto.c[0], c[1] - gesto.c[1]); let g = a - gesto.a; if (g > Math.PI) g -= 2 * Math.PI; if (g < -Math.PI) g += 2 * Math.PI; ira.yaw += g / GRADO; acercar(d / Math.max(1, gesto.d), c[0], c[1]); Object.assign(cam, ira); Object.assign(gesto, { d, c, a }); return; }
    if (gesto.tipo === 'cable') { if (!gesto.arrastra && !lejos) return; gesto.arrastra = true; const t = terminalEn(x, y, radio(e) * 1.4); sobre = t && t.q !== desde.q ? t : null; decir(sobre ? `${rotuloDe(desde)} → ${rotuloDe(sobre)}` : `${rotuloDe(desde)}. Elige el otro terminal.`); apuntarCable(enSuelo(x, y, 2.5)); return; }
    if (gesto.tipo === 'equipo') {
      if (!gesto.agarre || (!gesto.movido && !lejos)) return; if (!gesto.movido) { gesto.movido = true; elegir(gesto.q.id); gesto.parte = { x: gesto.q.grupo.position.x, z: gesto.q.grupo.position.z }; }
      const p = enSuelo(x, y), { q } = gesto; if (!p) return; const paso = stateStore.grid.snap ? (stateStore.grid.size || 20) / PX : 0.1, aj = (v) => Math.round(v / paso) * paso; gesto.dx = aj(p.x - gesto.agarre[0] - gesto.parte.x); gesto.dz = aj(p.z - gesto.agarre[1] - gesto.parte.z); q.grupo.position.x = gesto.parte.x + gesto.dx; q.grupo.position.z = gesto.parte.z + gesto.dz; lienzo.style.cursor = 'grabbing';
      ramas.forEach((r) => { if (r.a.comp === q.id || r.b.comp === q.id) r.o.visible = false; }); marcar(); sombra(); return;
    }
    if (gesto.tipo !== 'fondo' || (!gesto.movido && !lejos)) return; gesto.movido = true; tocada = true; const dx = x - gesto.x, dy = y - gesto.y; gesto.x = x; gesto.y = y; if (gesto.modo === 'girar') { ira.yaw -= dx * 0.28; ira.pitch += dy * 0.25; } else desplazar(dx, dy); limitar(); pedirCuadro();
  }
  function subir(e) {
    if (!dedos.delete(e.pointerId)) return; const g = gesto; if (dedos.size) { if (g && g.tipo === 'dos') gesto = { tipo: 'nada' }; return; } gesto = null; if (!g) return; const cortado = e.type === 'pointercancel', [x, y] = lugar(e);
    if (g.tipo === 'cable') { if (g.arrastra) { const a = desde, b = sobre; cancelar(); if (b && !cortado) unir(a, b); } else if (g.armado) cancelar(); else if (!cortado) { elegir(desde.q.id); } }
    else if (g.tipo === 'equipo') { if (g.movido) { const c = networkModel.getComponent(g.q.id); if (!cortado && (g.dx || g.dz)) networkModel.updateComponent(g.q.id, { position: lugarLibre(networkModel, c, Math.round(c.position.x + g.dx * PX), Math.round(c.position.y + g.dz * PX)) }); sucio = true; } else if (!cortado) { if (desde) cancelar(); if (g.mando) operar(g.q.id); else elegir(g.q.id); } }
    else if (g.tipo === 'fondo' && guia) { if (!g.movido && !cortado) guia.tocar(g.toca || {}); }
    else if (g.tipo === 'fondo' && !g.movido && !cortado) { if (desde) cancelar(); else { const r = ramaEn(x, y); if (r) { selectionManager.clearSelection(); svgEditor.connectionManager.selectConnection(r.id); } else elegir(null); } }
    lienzo.style.cursor = ''; pedirCuadro();
  }
  // Con el ratón: qué hay debajo y qué haría un toque
  function flotar(x, y, e) {
    if (guia) { const f = fantasmaEn(x, y), m = f ? null : mandoCerca(x, y), q = m || (f ? null : equipoEn(x, y)?.q), antes = sobreId; sobreId = q ? q.id : null; mSobre.visible = false; if (q && q.id !== selectionManager.getSelectedId()) rodear(mSobre, q); lienzo.style.cursor = f || q ? 'pointer' : ''; if (antes !== sobreId) pedirCuadro(); return; }
    const t = terminalEn(x, y, radio(e)); if (desde) { sobre = t && t.q !== desde.q ? t : null; decir(sobre ? `${rotuloDe(desde)} → ${rotuloDe(sobre)}` : `${rotuloDe(desde)}. Elige el otro terminal.`); apuntarCable(enSuelo(x, y, 2.5)); lienzo.style.cursor = 'crosshair'; return; }
    const m = t ? null : mandoCerca(x, y), q = m || (t ? t.q : equipoEn(x, y)?.q), r = q ? null : ramaEn(x, y), antes = sobreId; bHasta.visible = Boolean(t); if (t) bHasta.position.set(...puntoDe(t.q, t.t));
    sobreId = q ? q.id : null; mSobre.visible = false; if (q && q.id !== selectionManager.getSelectedId()) rodear(mSobre, q);
    decir(t ? `${rotuloDe(t)}. Arrastra hasta otro terminal para unirlos.` : m ? `${m.comp.name}: ${m.comp.operationalState === OperationalState.CLOSED ? 'abrir' : 'cerrar'}` : q ? q.comp.name : r ? `${nombre(r.a.comp)} con ${nombre(r.b.comp)}, ${numero(r.kv)} kV` : ''); lienzo.style.cursor = t ? 'crosshair' : m || r ? 'pointer' : q ? 'move' : ''; if (antes !== sobreId || t) pedirCuadro();
  }

  lienzo.addEventListener('pointerdown', bajar); lienzo.addEventListener('pointermove', mover); lienzo.addEventListener('pointerup', subir); lienzo.addEventListener('pointercancel', subir);
  lienzo.addEventListener('pointerleave', () => { if (gesto) return; sobreId = null; mSobre.visible = bHasta.visible = false; if (!desde) decir(''); pedirCuadro(); }); lienzo.addEventListener('contextmenu', (e) => e.preventDefault());
  lienzo.addEventListener('wheel', (e) => { e.preventDefault(); acercar(Math.exp(-clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.006 : 0.0016)), ...lugar(e)); }, { passive: false });

  /* ---------- Teclado ---------- */

  lienzo.addEventListener('keydown', (e) => {
    const l = [...equipos.values()].sort((a, b) => a.e.z - b.e.z || a.e.x - b.e.x), i = l.findIndex((q) => q.id === selectionManager.getSelectedId()), paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (paso && l.length) { e.preventDefault(); const q = l[i < 0 ? (paso > 0 ? 0 : l.length - 1) : (i + paso + l.length) % l.length]; elegir(q.id); mostrar(q.id, 90); decir(ficha(q.comp), 6); }
    else if ((e.key === 'Enter' || e.key === ' ') && guia) { e.preventDefault(); e.stopPropagation(); guia.seguir(); }
    else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) { e.preventDefault(); e.stopPropagation(); if (MANIOBRA.includes(l[i].comp.type)) operar(l[i].id); else decir(ficha(l[i].comp), 6); }
    else if (e.key === '+' || e.key === '=') acercar(1.3); else if (e.key === '-') acercar(1 / 1.3); else if (e.key === '0') centrar(); else if (e.key === 'Escape') { avisoHasta = 0; cancelar(); }
  });

  /* ---------- Mandos ---------- */

  const marcarModo = () => caja.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
  caja.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => { modo = b.dataset.modo; marcarModo(); }));
  caja.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => (b.dataset.zoom === '0' ? centrar() : acercar(b.dataset.zoom === '1' ? 1.35 : 1 / 1.35))));
  $('[data-tapas]').addEventListener('click', (e) => { sinTapas = !sinTapas; e.currentTarget.setAttribute('aria-pressed', String(sinTapas)); equipos.forEach(vestir); sombra(); });
  bManiobra.addEventListener('click', () => { const id = selectionManager.getSelectedId(); if (id) operar(id); }); marcarModo();
  function buscarCriticos() { const r = ReliabilityEngine.analyzeN1Contingencies(networkModel); criticos = new Map(r.contingencies.filter((c) => c.lostPowerMW > 0).map((c) => [c.assetId, c.lostPowerMW])); }
  $('[data-criticos]').addEventListener('click', (e) => {
    if (criticos) criticos = null; else buscarCriticos(); e.currentTarget.setAttribute('aria-pressed', String(Boolean(criticos))); pintar();
    const caidas = analisis().unsuppliedLoads.length;
    if (criticos) decir(caidas ? 'Ya hay carga sin servicio: repón esa parte de la red antes de revisar qué pasa si falla otro equipo.' : criticos.size ? `${criticos.size} ${criticos.size === 1 ? 'equipo deja' : 'equipos dejan'} carga sin servicio si ${criticos.size === 1 ? 'falla' : 'fallan'} solos.`.replace('falla solos', 'falla solo') : 'Ninguna falla simple deja carga sin servicio: cumple N-1.', 8);
  });

  /* ---------- Lo que avisa el modelo ---------- */

  const rehacer = () => { sucio = true; pedirCuadro(); };
  ['model:component-added', 'model:component-removed', 'model:component-moved', 'model:connection-added', 'model:connection-removed', 'model:loaded', 'model:cleared'].forEach((n) => eventBus.on(n, rehacer));
  eventBus.on('model:component-updated', ({ changes }) => { if (changes?.properties || changes?.name !== undefined) rehacer(); else if (!sucio && activa) pintar(); });
  eventBus.on('topology:updated', () => { if (sucio || !activa) return; if (criticos) buscarCriticos(); pintar(); });
  eventBus.on('preset:loaded', () => { simulado = null; tocada = false; asentar = true; if (desde) cancelar(); rehacer(); });
  eventBus.on('selection:changed', () => { if (!sucio && activa) pintar(); });
  eventBus.on('connection:selected', () => { if (!sucio && activa) pintar(); });
  eventBus.on('interlocking:blocked', ({ component, ruleCode }) => {
    const q = equipos.get(component.id); if (!q || !activa) return; q.golpe = 0.7; const cb = interlockingEngine.findSeriesBreakers(component, networkModel).find((c) => c.operationalState === OperationalState.CLOSED), t = component.type === ComponentType.DISCONNECTOR && cb && equipos.get(cb.id);
    if (t) rodear(mTraba, t, 0.06); decir(t ? `Bloqueado: un seccionador no corta corriente. Abre primero «${cb.name}».` : ruleCode && ruleCode.includes('LOTO') ? 'Está en mantenimiento, con candado y tarjeta. Retira el bloqueo en el inspector antes de cerrarlo.' : 'El enclavamiento impide esta maniobra.', 9, 'bloqueo'); pedirCuadro();
  });
  eventBus.on('interlocking:operated', ({ component, newState, isOverride }) => {
    if (!activa) return; const q = equipos.get(component.id), corto = component.type === ComponentType.DISCONNECTOR && isOverride;
    if (corto && q && q.pieza.cuchillas) { encenderArco(q); decir(`Arco eléctrico: «${component.name}» se operó con carga. Con el enclavamiento activo esto no pasa: primero abre el interruptor.`, 9, 'bloqueo'); }
    else decir(`${component.name}: ${newState === OperationalState.CLOSED ? 'cerrado' : 'abierto'}.`, 3);
  });
  eventBus.on('reliability:fault-simulated', ({ assetId }) => {
    simulado = assetId; if (!activa) return; pintar(); if (!assetId) { decir('Falla repuesta: todo vuelve a su estado.', 4); return; }
    const f = equipos.get(assetId), [px, py] = f ? proyectar(f.grupo.position.x, 2, f.grupo.position.z) : [0, 0]; if (px < 40 || px > W - 40 || py < 40 || py > H - 80) mostrar(assetId, 90); // si ya se ve, no se mueve la cámara
    const l = analisis().unsuppliedLoads; decir(l.length ? `Falla de «${nombre(assetId)}»: ${l.length === 1 ? 'queda' : 'quedan'} sin servicio ${l.map((c) => c.name).join(', ')}.` : `Falla de «${nombre(assetId)}»: ninguna carga se queda sin servicio.`, 10, l.length ? 'bloqueo' : '');
  });

  /* ---------- Tema y tamaño ---------- */

  function tenir() {
    const dia = esDia(); materiales.forEach((m) => m.dispose()); materiales.clear(); grava.pintar(dia); mCerco.color.set(dia ? '#8f9bb3' : '#69738c'); mMalla.color.set(dia ? '#c79a7c' : '#6b4a3a');
    obra.tenir(dia); if (gSuelo.children.length) hacerSuelo(); scene.background = new THREE.Color(dia ? '#EAEEF4' : '#1c1c28'); scene.environmentIntensity = dia ? 0.85 : 0.55; sol.intensity = dia ? 2.3 : 1.7; if (!sucio) pintar(); pedirCuadro();
  }
  new MutationObserver(tenir).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); tenir();
  new ResizeObserver(medir).observe(lienzo); new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) pedirCuadro(); }).observe(lienzo);
  if (document.fonts) document.fonts.ready.then(() => { K.impresos.forEach((f) => f()); equipos.forEach((q) => { q.ancho = 0; }); pedirCuadro(); });

  /* ---------- Cambio de vista ---------- */

  function cambiar(a3d, guardar) {
    activa = a3d; contenedor.classList.toggle('en-3d', a3d); caja.hidden = !a3d; boton.textContent = a3d ? 'Ver plano 2D' : 'Ver en 3D';
    if (a3d) { sucio = asentar = true; decir(''); medir(); pedirCuadro(); } else { if (desde) cancelar(); svgEditor.zoomToFit(); }
    if (guardar) try { localStorage.setItem('ea-vista', a3d ? '3d' : '2d'); } catch (e) { /* sin almacenamiento */ }
  }
  boton.hidden = false; boton.addEventListener('click', () => cambiar(!activa, true));
  let guardada = null; try { guardada = localStorage.getItem('ea-vista'); } catch (e) { /* sin almacenamiento */ } cambiar(guardada !== '2d', false);

  return {
    get activa() { return activa; }, caja, centrar, mostrar, cambiar, guiar, paso,
    /** Punto del plano bajo una coordenada de pantalla, para soltar un equipo de la biblioteca. */
    enPlano(clientX, clientY) { const r = lienzo.getBoundingClientRect(), p = enSuelo(clientX - r.left, clientY - r.top); return p ? patio.enPlano(p.x, p.z) : null; },
    /** Punto del plano que se está mirando. */
    centro: () => patio.enPlano(ira.x, ira.z),
    // Para pruebas: si la cámara ya llegó, dónde se ve cada cosa en la página, y cuánto cuesta dibujarla
    quieta: () => !sucio && Object.keys(cam).every((k) => cam[k] === ira[k]),
    donde(id, que = 'cuerpo') { const q = equipos.get(id), r = lienzo.getBoundingClientRect(), p = q.grupo.position, m = q.pieza.mando, [x, y] = que === 'mando' ? proyectar(p.x + (m.x[0] + m.x[1]) / 2, (m.y[0] + m.y[1]) / 2, p.z + m.z[1]) : que === 'cuerpo' ? proyectar(p.x, q.e.barra ? ALTURA.barra : 1.2, p.z + (q.e.barra ? 0 : 0.6)) : proyectar(...puntoDe(q, q.e.terminales.find((t) => t.id === que))); return [r.left + x, r.top + y]; },
    fantasma(id) { const f = obra.fantasmas.get(id), r = lienzo.getBoundingClientRect(), [x, y] = proyectar(f.grupo.position.x, 1.2, f.grupo.position.z); return [r.left + x, r.top + y]; },
    rama(id) { const r = ramas.get(id), b = lienzo.getBoundingClientRect(), [x, y] = proyectar(...r.muestra[Math.floor(r.muestra.length / 2)]); return [b.left + x, b.top + y]; },
    datos: () => { if (sucio && activa) reconstruir(); return { equipos: equipos.size, ramas: ramas.size, llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, vivas: [...ramas.values()].filter((r) => r.o.material !== materiales.get('muerto')).length, letreros: [...equipos.values()].filter((q) => !q.letrero.hidden).length, fantasmas: [...obra.fantasmas.keys()], cimentado: obra.cimentado }; }
  };
}
