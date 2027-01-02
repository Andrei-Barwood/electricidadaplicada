/**
 * ProyectoA1 - SubstationTopologySim
 * El diseño completo de la subestación en láminas A1: unilineal, planta, cortes, fundaciones, malla de tierra, conexiones trifilares y tablas.
 * Las plantas y cortes van en metros, a escala. Es un anteproyecto académico: las medidas salen de la clase de tensión (patio-real.js).
 */

import { ComponentType, OperationalState, TYPE_NAMES, isPassThrough } from './components.js';
import { enSerie, tramo } from './nodos.js';
import { orientar, separar, trazarRamas, tramos } from './recorrido.js';
import { CLASES, FASES, alturasDe, capaDe, claseDe, patioReal, tensionEn, tipoDeFuente } from './patio-real.js';
import { cuerposDe, proyectar } from './cuerpos.js';
import { disponer } from '../vista3d/disposicion.js';

const T = ComponentType, CERRADO = OperationalState.CLOSED;
export const numero = (v, d = 1) => Number(v).toLocaleString('es-CL', { maximumFractionDigits: d });
const fijo = (v, d = 2) => Number(v).toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
const COLORES = [[500, '#B3261E'], [220, '#D35400'], [110, '#9A7D0A'], [66, '#1E8449'], [23, '#117A8B'], [0, '#2E5AAC']];
export const colorDe = (kv) => COLORES.find(([desde]) => kv >= desde)[1];
const ESTADOS = { [CERRADO]: 'Cerrado', [OperationalState.OPEN]: 'Abierto', [OperationalState.OUT_OF_SERVICE]: 'En mantenimiento' };
/** Números de aparato de la IEEE C37.2: 52 interruptor, 89 seccionador, 57 puesta a tierra. */
const SIGLAS = { [T.CIRCUIT_BREAKER]: '52-', [T.DISCONNECTOR]: '89-', [T.TRANSFORMER]: 'TR-', [T.BUSBAR]: 'B-', [T.FEEDER_LOAD]: 'S-', [T.SOURCE]: 'G-', [T.CURRENT_TRANSFORMER]: 'TC-', [T.VOLTAGE_TRANSFORMER]: 'TP-', [T.SURGE_ARRESTER]: 'PR-', [T.EARTH_SWITCH]: '57-' };
const PREFIJOS = { [T.CIRCUIT_BREAKER]: 'INTERRUPTOR', [T.DISCONNECTOR]: 'SECCIONADOR', [T.TRANSFORMER]: 'TRANSFORMADOR', [T.BUSBAR]: 'BARRA', [T.FEEDER_LOAD]: 'SALIDA', [T.SOURCE]: 'LLEGADA', [T.CURRENT_TRANSFORMER]: 'TC', [T.VOLTAGE_TRANSFORMER]: 'TP', [T.SURGE_ARRESTER]: 'PARARRAYOS', [T.EARTH_SWITCH]: 'CUCHILLA_TIERRA' };
const NOMBRES = { ...TYPE_NAMES, [T.DISCONNECTOR]: 'Seccionador tripolar', [T.FEEDER_LOAD]: 'Salida', [T.SOURCE]: 'Llegada' };
const R10 = [630, 800, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300], TC = [50, 75, 100, 150, 200, 300, 400, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 4000, 5000];

export const CAPAS = {
  FUNDACIONES: ['#7A7A7A', 0.25, 'TRAZOS'], ESTRUCTURAS: ['#5A5A5A', 0.25], AISLADORES: ['#8A5A44', 0.18], EQ_BARRAS: ['#000000', 0.5], EQ_INTERRUPTORES: ['#B3261E', 0.35], EQ_SECCIONADORES: ['#2E5AAC', 0.35], EQ_TRANSFORMADORES: ['#485199', 0.35], EQ_MEDIDA: ['#117A8B', 0.25], EQ_PARARRAYOS: ['#9A7D0A', 0.25], EQ_LINEAS: ['#5A5A5A', 0.35],
  CERCO: ['#000000', 0.35], CAMINOS: ['#9AA3B5', 0.25], CONSTRUCCION: ['#000000', 0.35], EJES: ['#B3261E', 0.18, 'EJE'], TERRENO: ['#785A00', 0.5], DISTANCIAS: ['#B3261E', 0.18, 'TRAZOS'], MALLA: ['#1E8449', 0.35], ELECTRODOS: ['#1E8449', 0.5], PUESTAS: ['#1E8449', 0.25, 'TRAZOS'], FASE_R: ['#6D78DB', 0.35], FASE_S: ['#000000', 0.35], FASE_T: ['#ED4329', 0.35]
};

/* ---------- Ficha de cada equipo ---------- */

/** Sigla, corriente nominal y transformador de corriente de cada equipo, en el orden en que aparecen en el plano. */
export function fichasDe(networkModel) {
  const comps = networkModel.getAllComponents(), orden = [...comps].sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x), cuenta = {}, fichas = new Map(), vecinos = new Map(comps.map((c) => [c.id, []]));
  networkModel.getAllConnections().forEach((r) => { vecinos.get(r.fromComponentId)?.push([r.toComponentId, r.fromTerminalId, r.toTerminalId]); vecinos.get(r.toComponentId)?.push([r.fromComponentId, r.toTerminalId, r.fromTerminalId]); });
  const total = comps.filter((c) => c.type === T.FEEDER_LOAD).reduce((s, c) => s + (c.properties?.ratedPower || 20), 0) || 50;
  // La potencia de un paño es la de lo que alimenta en serie; en una barra o un nodo compartido, la de toda la subestación
  const potencia = (c) => {
    const vistos = new Set([c.id]), cola = [c], halla = []; let nodo = false;
    while (cola.length) { const q = cola.shift(); const porTerminal = {}; vecinos.get(q.id).forEach(([id, t]) => { (porTerminal[t] = porTerminal[t] || []).push(id); }); if (Object.values(porTerminal).some((l) => l.length > 1)) nodo = true; vecinos.get(q.id).forEach(([id]) => { if (vistos.has(id)) return; vistos.add(id); const v = networkModel.getComponent(id); if (v.type === T.FEEDER_LOAD) halla.push((v.properties?.ratedPower || 20) / 0.95); else if (v.type === T.TRANSFORMER) halla.push(v.properties?.ratedPower || 60); else if (v.type === T.CIRCUIT_BREAKER || v.type === T.DISCONNECTOR || isPassThrough(v.type)) cola.push(v); }); }
    return halla.length && !nodo ? Math.max(...halla) : total / 0.95;
  };
  orden.forEach((c) => {
    cuenta[c.type] = (cuenta[c.type] || 0) + 1; const kv = tensionEn(c), clase = claseDe(kv), i = (s, v) => (s * 1000) / (Math.sqrt(3) * v), S = c.type === T.TRANSFORMER ? c.properties?.ratedPower || 60 : c.type === T.FEEDER_LOAD ? (c.properties?.ratedPower || 20) / 0.95 : c.type === T.BUSBAR || c.type === T.SOURCE ? total / 0.95 : potencia(c), I = i(S, kv);
    fichas.set(c.id, { sigla: `${SIGLAS[c.type] || 'E-'}${cuenta[c.type]}`, nombre: c.name || c.id, kv, clase, S, I, In: R10.find((v) => v >= Math.max(1.2 * I, kv >= 60 ? 1250 : 630)) || 6300, tc: TC.find((v) => v >= 1.2 * I) || 5000, trafo: c.type === T.TRANSFORMER ? c.terminals.map((t) => tensionEn(c, t.id)) : null });
  });
  return fichas;
}
/** Un banco de reactivos se mide en MVAr: no es consumo. */
const potenciaTexto = (c) => `${numero(c.properties?.ratedPower || 20)} ${c.properties?.reactive ? 'MVAr' : 'MW'}`;
const caracteristica = (c, f) => {
  const k = f.clase; switch (c.type) {
    case T.CIRCUIT_BREAKER: return `${numero(k.um)} kV, ${numero(f.In)} A, ${numero(k.ka)} kA, BIL ${k.bil} kV${c.properties?.withdrawable ? '. Extraíble' : ''}`; case T.DISCONNECTOR: return `${numero(k.um)} kV, ${numero(f.In)} A, ${numero(k.ka)} kA, apertura vertical`;
    case T.TRANSFORMER: return `${numero(c.properties?.ratedPower || 60)} MVA, ${f.trafo.map((v) => numero(v)).join('/')} kV, ${f.trafo.map((v) => `${numero((1000 * (c.properties?.ratedPower || 60)) / (Math.sqrt(3) * v), 0)} A`).join(' y ')}`;
    case T.BUSBAR: return `Tubo de aluminio Ø${k.tubo} mm, ${numero(f.In)} A, ${numero(k.ka)} kA`; case T.FEEDER_LOAD: return `${potenciaTexto(c)}, ${numero(f.I, 0)} A`;
    case T.CURRENT_TRANSFORMER: return `${numero(k.um)} kV, ${f.tc}/5 A, 5P20 para protección y 0,2S para medida`; case T.VOLTAGE_TRANSFORMER: return `${numero(k.um)} kV, ${numero(f.kv)}/√3 kV a 110/√3 V, 3P para protección y 0,2 para medida`;
    case T.SURGE_ARRESTER: return `Óxido de zinc, Uc ${numero(f.kv >= 60 ? Math.ceil(k.um / Math.sqrt(3)) : k.um)} kV, 10 kA`; case T.EARTH_SWITCH: return `${numero(k.um)} kV, ${numero(k.ka)} kA, enclavada con su seccionador`;
    default: return `${numero(f.kv)} kV${tipoDeFuente(c) === 'torre' ? '. Pórtico' : '. Centro de transformación'}`;
  }
};

/* ---------- 1. Diagrama unilineal ---------- */

/** Unilineal con sus siglas, valores nominales, medida, pararrayos y tierras. Usa las coordenadas del editor y dibuja solo lo que está montado. */
export function dibujarUnilineal(original, fichas, L) {
  const modelo = orientar(original), alturas = separar(modelo.getAllComponents()), ramas = trazarRamas(modelo, alturas), linea = (a, b, c, d) => L.linea(a, b, c, d), verticales = ramas.flatMap((r) => tramos(r.puntos)).filter((t) => t.v);
  ramas.forEach(({ conn, a, b, puntos }) => { L.capa = capaDe(tensionEn(modelo.getComponent(conn.fromComponentId), conn.fromTerminalId)); L.traza(puntos); [[a, puntos[0]], [b, puntos[puntos.length - 1]]].forEach(([t, [x, y]]) => { if (!t.lado) L.disco(x, y, 2.6); }); });
  modelo.getAllComponents().forEach((c) => {
    const f = fichas.get(c.id), { width: w, height: h } = c.dimensions, x = c.position.x, y = alturas.get(c.id), cx = x + w / 2, cy = y + h / 2, cerrado = c.operationalState === CERRADO, estado = cerrado ? '' : ESTADOS[c.operationalState]; L.capa = capaDe(f.kv);
    const notas = (dx, l) => l.filter(Boolean).forEach((t, i, q) => L.nota(t, cx + dx, cy + (i - (q.length - 1) / 2) * 9.5, i ? 6.8 : 9)), tierra = (px, py) => [3.5, 2.2, 1].forEach((r, i) => linea(px - r, py + i * 1.6, px + r, py + i * 1.6));
    if (c.type === T.BUSBAR) { L.capa = 'BARRAS'; linea(x, cy, x + w, cy); const t = `${f.sigla}  ${f.nombre}${/kV/i.test(f.nombre) ? '' : `, ${numero(f.kv)} kV`}, ${numero(f.In)} A, ${numero(f.clase.ka)} kA`, largo = t.length * 4.6, libre = (x0) => !verticales.some((v) => v.en > x0 - 4 && v.en < x0 + largo && v.de < cy - 2 && v.a > cy - 14), lugares = Array.from({ length: 14 }, (_, i) => x + 2 + (i * Math.max(0, w - largo)) / 13); L.nota(t, lugares.find(libre) ?? x + 2, cy - 7, 8); }
    else if (c.type === T.CIRCUIT_BREAKER) { // el símbolo del anexo 18.5: dos contactos y el arco del disparo
      linea(cx, y, cx, cy - 13); linea(cx, cy + 13, cx, y + h); L.elipse(cx, cy - 11, 4, 4); L.elipse(cx, cy + 11, 4, 4); if (cerrado) { L.curva([cx, cy - 9], [cx + 9, cy - 5], [cx + 9, cy + 5], [cx, cy + 9]); linea(cx + 4.5, cy - 2.4, cx + 9.5, cy - 2.4); linea(cx + 4.5, cy + 2.4, cx + 9.5, cy + 2.4); } else L.curva([cx, cy + 9], [cx + 15, cy + 5], [cx + 17, cy - 3], [cx + 13, cy - 9]);
      if (c.properties?.withdrawable) [[y + 3, -1], [y + h - 3, 1]].forEach(([q, k]) => { linea(cx - 4, q - k * 3, cx, q); linea(cx, q, cx + 4, q - k * 3); }); // las dos mordazas de un interruptor extraíble
      notas(16, [f.sigla, `${numero(f.In)} A, ${numero(f.clase.ka)} kA`, c.properties?.withdrawable ? 'Extraíble' : '', estado]);
    } else if (isPassThrough(c.type)) { // en la línea el TC; los demás cuelgan de ella hacia la tierra
      linea(cx, y, cx, y + h); const px = cx - 16, rama = () => { linea(cx, cy, px, cy); L.disco(cx, cy, 1.4); };
      if (c.type === T.CURRENT_TRANSFORMER) L.elipse(cx, cy, 9, 9); else if (c.type === T.VOLTAGE_TRANSFORMER) { linea(cx, cy, px + 5, cy); L.disco(cx, cy, 1.4); L.elipse(px, cy, 9, 9); L.elipse(px - 6, cy, 9, 9); }
      else if (c.type === T.SURGE_ARRESTER) { rama(); linea(px, cy, px, cy + 2); L.caja(px, cy + 6, 5, 8); linea(px, cy + 10, px, cy + 12); tierra(px, cy + 12); } else { linea(cx, cy, px, cy); L.disco(cx, cy, 1.4); linea(px, cy, px, cy + 1); if (cerrado) linea(px, cy + 1, px, cy + 9); else linea(px + 6, cy + 3, px, cy + 9); linea(px, cy + 9, px, cy + 12); tierra(px, cy + 12); }
      notas(c.type === T.CURRENT_TRANSFORMER ? 12 : 9, [f.sigla, c.type === T.CURRENT_TRANSFORMER ? `${f.tc}/5 A` : '', c.type === T.EARTH_SWITCH && cerrado ? 'Cerrada' : '']);
    } else if (c.type === T.DISCONNECTOR) { linea(cx, y, cx, cy - 11); linea(cx, cy + 9, cx, y + h); L.elipse(cx, cy + 11, 4, 4); linea(cx - 4, cy - 11, cx + 4, cy - 11); if (cerrado) linea(cx, cy + 9, cx, cy - 11); else linea(cx, cy + 9, cx + 11, cy - 8); notas(13, [f.sigla, `${numero(f.In)} A`, estado]); }
    else if (c.type === T.TRANSFORMER) { L.elipse(cx, cy - 9, 27, 27); linea(cx, y, cx, cy - 22.5); L.capa = capaDe(f.trafo[1]); L.elipse(cx, cy + 9, 27, 27); linea(cx, cy + 22.5, cx, y + h); notas(20, [f.sigla, `${numero(c.properties?.ratedPower || 60)} MVA`, `${f.trafo.map((v) => numero(v)).join('/')} kV`, estado]); }
    else if (c.type === T.FEEDER_LOAD) { linea(cx, y, cx, cy + 8); linea(cx - 5, cy + 8, cx + 5, cy + 8); linea(cx - 5, cy + 8, cx, cy + 20); linea(cx + 5, cy + 8, cx, cy + 20); if (c.terminals.length > 1) linea(cx, cy + 20, cx, y + h); notas(11, [`${f.sigla}  ${f.nombre}`, `${potenciaTexto(c)}, ${numero(f.I, 0)} A`, estado]); }
    else { const s = c.terminals[0]?.relY === 0 ? -1 : 1; L.elipse(cx, cy - s * 4, 27, 27); L.curva([cx - 8, cy - s * 4], [cx - 3, cy - s * 4 - 11], [cx + 3, cy - s * 4 + 11], [cx + 8, cy - s * 4]); linea(cx, cy + s * 9.5, cx, s > 0 ? y + h : y); notas(19, [`${f.sigla}  ${f.nombre}`, `${numero(f.kv)} kV, 50 Hz`, estado]); }
  });
}
const simbolo = (f) => ({ dibujo: (L) => { L.capa = 'SIMBOLOS'; f(L); } });
const simbologia = (niveles) => ({
  titulo: 'Simbología', alto: 9.5, cols: [['Símbolo', 24], ['Designación', 76], ['Características', 104]], filas: [
    [simbolo((L) => { L.linea(0, -4.5, 0, -3.2); L.elipse(0, -2.7, 1, 1); L.elipse(0, 2.7, 1, 1); L.linea(0, 3.2, 0, 4.5); L.curva([0, -2.2], [2.2, -1.2], [2.2, 1.2], [0, 2.2]); L.linea(1, -0.6, 2.4, -0.6); L.linea(1, 0.6, 2.4, 0.6); }), '52, interruptor de potencia', 'Abre y cierra con carga y despeja cortocircuitos'],
    [simbolo((L) => { L.linea(0, -4.5, 0, 4.5); L.linea(-1.4, -2.7, 1.4, -2.7); L.elipse(0, 2.7, 1, 1); }), '89, seccionador', 'Corte visible, sin carga. Mando manual enclavado'], [simbolo((L) => { L.linea(0, -4.5, 0, 4.5); L.elipse(0, 0, 3, 3); }), 'TC, transformador de corriente', 'Secundario de 5 A, protección y medida'],
    [simbolo((L) => { L.linea(5, -4.5, 5, 4.5); L.linea(5, 0, 1.5, 0); L.elipse(0, 0, 3, 3); L.elipse(-2, 0, 3, 3); }), 'TP, transformador de potencial', 'Secundario de 110/√3 V, medida, sincronismo y protección'],
    [simbolo((L) => { L.linea(3, -4.5, 3, 4.5); L.linea(3, -2, -1, -2); L.linea(1, -0.6, -1, 1.6); L.linea(-1, 1.6, -1, 2.6); L.linea(-2.5, 2.6, 0.5, 2.6); L.linea(-1.8, 3.2, -0.2, 3.2); }), '57, cuchilla de puesta a tierra', 'Une la línea a la malla. Enclavada con el seccionador'],
    [simbolo((L) => { L.elipse(0, -1.7, 5, 5); L.elipse(0, 1.7, 5, 5); }), 'TR, transformador de potencia', 'Dos devanados'], [simbolo((L) => { L.linea(0, -4.5, 0, -2.5); L.caja(0, 0, 2.2, 5); L.linea(0, 2.5, 0, 3.4); L.linea(-1.5, 3.4, 1.5, 3.4); L.linea(-0.8, 4, 0.8, 4); }), 'Pararrayos', 'Óxido de zinc, a tierra'],
    [simbolo((L) => { L.elipse(0, 0, 6, 6); L.curva([-2, 0], [-0.8, -2.8], [0.8, 2.8], [2, 0]); }), 'G, llegada o generación', 'Red de 50 Hz'], [simbolo((L) => { L.linea(0, -4.5, 0, 0); L.contorno([[-1.4, 0], [1.4, 0], [0, 3.6]]); }), 'S, salida o alimentador', 'Con su potencia'],
    ...niveles.map((kv) => [{ dibujo: (L) => { L.capa = capaDe(kv); L.linea(-9, 0, 9, 0); } }, `Conductor de ${numero(kv)} kV`, `Um ${numero(claseDe(kv).um)} kV, BIL ${claseDe(kv).bil} kV`])
  ]
});

/* ---------- 2. Planta ---------- */

const datosDe = (e, f) => ({ SIGLA: f.sigla, NOMBRE: f.nombre, TENSION: `${f.trafo ? f.trafo.map((v) => numero(v)).join('/') : numero(f.kv)} kV`, CARACTERISTICA: caracteristica(e.comp, f), ESTADO: ESTADOS[e.comp.operationalState] });
const bloqueDe = (e, vista) => [PREFIJOS[e.comp.type], vista, ...(e.barra ? [e.id] : [String(e.kv).replace('.', '_'), e.med.s ? `${numero(e.comp.properties?.ratedPower || 60)}MVA_${e.terminales[1].kv}` : '', e.comp.type === T.SOURCE ? tipoDeFuente(e.comp) : '', (e.giro || e.terminales[0].lado > 0 ? 'B' : 'A') + (e.eje === 'x' ? 'X' : ''), e.comp.operationalState === CERRADO ? '' : 'ABIERTO'])].filter(Boolean).join('_').toUpperCase();
const enPlanta = (L, p, fichas, { capas = null, vista = 'PLANTA' } = {}) => p.equipos.forEach((e) => L.bloque(bloqueDe(e, vista), e.x, e.z, datosDe(e, fichas.get(e.id)), (l) => proyectar(l, cuerposDe(e), 'planta', capas)));

function recinto(L, p, { sala = true } = {}) {
  const { cerco: c, via, porton } = p, xs = []; L.capa = 'CERCO'; const x0 = porton.x, x1 = porton.x + porton.w; L.traza([[x0, c.z1], [c.x0, c.z1], [c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [x1, c.z1]]);
  const poste = (x, z) => L.elipse(x, z, 0.3, 0.3); for (let x = c.x0; x <= c.x1; x += 3) { poste(x, c.z0); if (x < x0 || x > x1) poste(x, c.z1); } for (let z = c.z0 + 3; z < c.z1; z += 3) { poste(c.x0, z); poste(c.x1, z); } L.linea(x0, c.z1, x0, c.z1 - porton.w / 2); L.linea(x1, c.z1, x1, c.z1 - porton.w / 2); L.curva([x0, c.z1 - porton.w / 2], [x0 + porton.w * 0.28, c.z1 - porton.w / 2], [x0 + porton.w / 2, c.z1 - porton.w * 0.28], [x0 + porton.w / 2, c.z1]); L.curva([x1, c.z1 - porton.w / 2], [x1 - porton.w * 0.28, c.z1 - porton.w / 2], [x0 + porton.w / 2, c.z1 - porton.w * 0.28], [x0 + porton.w / 2, c.z1]);
  L.capa = 'CAMINOS'; L.contorno([[via.x0, via.z0], [via.x1, via.z0], [via.x1, via.z1], [via.x0, via.z1]]); L.letra('Camino interior, 5 m', (via.x0 + via.x1) / 2 + 6, (via.z0 + via.z1) / 2, 2.5, 'c'); L.letra('Portón, 6 m', porton.x + porton.w / 2, c.z1 + 2.2, 2.2, 'c');
  if (sala) { const s = p.sala; L.capa = 'CONSTRUCCION'; [0, 0.2].forEach((d) => L.contorno([[s.x0 + d, s.z0 + d], [s.x1 - d, s.z0 + d], [s.x1 - d, s.z1 - d], [s.x0 + d, s.z1 - d]])); L.letra('Sala de', (s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2 - 0.3, 2.2, 'c'); L.letra('control', (s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2 + 1.1, 2.2, 'c'); } return xs;
}
const conductoresEn = (L, p) => p.ramas.forEach((r) => { L.capa = capaDe(r.kv); r.fases.forEach((f) => L.traza(f.map((q) => [q[0], q[2]]).filter((q, i, l) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 1e-3))); });

/** Columnas del patio, de izquierda a derecha, con sus equipos. */
function columnas(p) { const l = []; [...p.equipos.values()].filter((e) => !e.barra).sort((a, b) => a.x - b.x).forEach((e) => { const u = l[l.length - 1]; if (u && Math.abs(u.x - e.x) < 0.05) u.l.push(e); else l.push({ x: e.x, l: [e] }); }); l.forEach((c, i) => { c.n = i + 1; c.l.sort((a, b) => a.z - b.z); }); return l; }
const filasDe = (p) => [...new Set([...p.equipos.values()].map((e) => Math.round(e.z * 100) / 100))].sort((a, b) => a - b);

function dibujarPlanta(L, p, fichas, cortes) {
  const c = p.cerco, col = columnas(p), filas = filasDe(p), k = Math.max(c.x1 - c.x0, (c.z1 - c.z0) * 1.6) / 380; // k: metros que ocupa un milímetro, aproximado
  recinto(L, p); conductoresEn(L, p); enPlanta(L, p, fichas);
  // El nombre completo va donde cabe; si no, basta la sigla, que está en la tabla de equipos
  const rotulo = (e, f) => { const t = `${f.sigla}  ${f.nombre}`, ancho = t.length * 1.75 * k; return [...p.equipos.values()].some((o) => o !== e && !o.barra && Math.abs(o.z - e.z) < 3 && o.x > e.x && o.x - o.w / 2 < e.x + ancho) ? f.sigla : t; };
  p.equipos.forEach((e) => { const f = fichas.get(e.id); if (e.barra) L.letra(`${f.sigla}  ${f.nombre}`, e.x + e.w / 2 + 0.6 * k, e.z - 1.1 * k, 2.5, 'i'); else if ([T.FEEDER_LOAD, T.SOURCE].includes(e.comp.type)) { const s = e.eje === 'x' ? -1 : e.terminales[0].lado || 1; L.letra(rotulo(e, f), e.x + k, e.z - s * (e.d / 2 + (s > 0 ? 1.6 : 4) * k), 2.5, 'i'); } else L.letra(f.sigla, e.x + e.w / 2 + 0.6 * k, e.z - 1.1 * k, 2.5, 'i'); });
  // Ejes: columnas numeradas y filas con letra, acotados desde el cerco
  L.capa = 'EJES'; const zt = c.z0 - 13 * k, xt = c.x0 - 13 * k; col.forEach((q) => { L.linea(q.x, zt + 2.5 * k, q.x, c.z1 - 9); L.globo(q.n, q.x, zt, 3, 'EJES'); });
  const letra = (i) => (i > 25 ? 'A' : '') + String.fromCharCode(65 + (i % 26)), ejesZ = filas.filter((z, i) => !i || z - filas[i - 1] > 5.6 * k); ejesZ.forEach((z, i) => { L.linea(xt + 2.5 * k, z, p.limites.x1 + 2, z); L.globo(letra(i), xt, z, 3, 'EJES'); });
  const xs = [c.x0, ...col.map((q) => q.x), c.x1]; xs.slice(1).forEach((x, i) => { if (x - xs[i] > 0.5) L.cota(xs[i], c.z0, x, c.z0, 5); }); L.cota(c.x0, c.z0, c.x1, c.z0, 12); const zs = [c.z0, ...ejesZ, c.z1]; zs.slice(1).forEach((z, i) => { if (z - zs[i] > 0.5) L.cota(c.x0, z, c.x0, zs[i], 5); }); L.cota(c.x0, c.z1, c.x0, c.z0, 12);
  // Marcas de corte
  cortes.forEach((q) => { L.capa = 'SIMBOLOS'; [[c.z0 - 2.2 * k, -1], [c.z1 + 3.4 * k, 1]].forEach(([z, s]) => { L.linea(q.x + q.dx * k, z, q.x + q.dx * k, z - s * 3 * k); L.lleno([[q.x + q.dx * k, z], [q.x + (q.dx + 2) * k, z - 0.7 * k], [q.x + (q.dx + 2) * k, z + 0.7 * k]]); L.letra(q.letra, q.x + (q.dx + 2.8) * k, z + 1.1 * k, 3.5, 'i'); }); });
}

/* ---------- 3. Cortes ---------- */

/** Los paños que muestran algo distinto: hasta tres, empezando por el que tiene más equipos. */
function elegirCortes(p) {
  const vistos = new Set(), l = columnas(p).map((c) => ({ ...c, firma: c.l.map((e) => `${e.comp.type}${e.kv}`).join('|') })).sort((a, b) => b.l.length - a.l.length || a.x - b.x).filter((c) => { if (vistos.has(c.firma)) return false; vistos.add(c.firma); return true; }).slice(0, 3).sort((a, b) => a.x - b.x);
  return l.map((c, i) => ({ ...c, letra: 'ABC'[i], dx: 0 }));
}
function nivel(L, x, y, t, s = 1) { L.capa = 'DISTANCIAS'; L.linea(x, y, x + s * 3, y); L.letra(t, x + s * 3.4, y + 0.25, 2.2, s > 0 ? 'i' : 'd'); }
function dibujarCorte(L, p, fichas, q, y0) {
  const c = p.cerco, D = { ...L }, bajo = (l) => new Proxy(l, { get: (o, k) => (typeof o[k] !== 'function' ? o[k] : (...a) => { const s = [...a]; if (['caja', 'elipse', 'disco'].includes(k)) s[1] += y0; else if (k === 'linea' || k === 'cota') { s[1] += y0; s[3] += y0; } else if (k === 'letra') s[2] += y0; else if (k === 'traza' || k === 'contorno' || k === 'lleno') s[0] = s[0].map(([x, y]) => [x, y + y0]); else if (k === 'bloque') s[2] += y0; return o[k](...s); }), set: (o, k, v) => { o[k] = v; return true; } }), l = bajo(L); void D;
  const cruza = [...p.equipos.values()].filter((e) => e.barra && q.x > e.x - e.w / 2 && q.x < e.x + e.w / 2), todos = [...q.l, ...cruza], alto = Math.max(...todos.map((e) => alturasDe(e.kv).barra));
  l.capa = 'TERRENO'; l.linea(c.z0 - 2, 0, c.z1 + 2, 0); l.capa = 'CERCO'; [c.z0, c.z1].forEach((z) => { l.caja(z, -1.25, 0.1, 2.5); l.linea(z, -2.5, z + (z === c.z0 ? -0.35 : 0.35), -2.85); });
  todos.forEach((e) => { const f = fichas.get(e.id), cuerpos = e.barra ? cuerposDe({ ...e, marcos: [e.marcos.reduce((a, b) => (Math.abs(b - q.x) < Math.abs(a - q.x) ? b : a))] }) : cuerposDe(e); l.bloque(bloqueDe(e, 'CORTE'), e.z, 0, datosDe(e, f), (b) => proyectar(b, cuerpos, 'corte')); const h = Math.max(...cuerpos.map((u) => (u.p ? Math.max(u.p[1], u.q[1]) + u.r : u.y[1]))); l.letra(f.sigla, e.z, -h - 0.9, 2.8, 'c'); });
  p.ramas.filter((r) => q.l.some((e) => r.a.comp === e.id || r.b.comp === e.id)).forEach((r) => { l.capa = capaDe(r.kv); let u = []; const suelta = () => { if (u.length > 1) l.traza(u); u = []; }; r.fases[1].forEach((s, i, t) => { const dentro = Math.abs(s[0] - q.x) < 0.6; if (dentro) u.push([s[2], -s[1]]); else { if (u.length && i) { l.traza([u[u.length - 1], u[u.length - 1]].slice(0, 1).concat([[s[2], -s[1]]])); } suelta(); } void t; }); suelta(); });
  const h = alturasDe(Math.max(...todos.map((e) => e.kv))), z1 = c.z1 + 2.5; [[h.largo, `Equipos, ${fijo(h.largo)} m`], [h.ancho, `Cruces, ${fijo(h.ancho)} m`], ...(cruza.length ? [[h.barra, `Barras, ${fijo(h.barra)} m`]] : []), [h.libre, `Mínimo a parte viva, ${fijo(h.libre)} m`]].sort((a, b) => a[0] - b[0]).reduce((antes, [y, t]) => { const v = Math.max(y, antes + 1.1); l.capa = 'DISTANCIAS'; l.linea(c.z0 + 0.5, -y, c.z1 - 0.5, -y); l.traza([[c.z1 - 0.5, -y], [z1, -v]]); l.letra(t, z1 + 0.4, -v + 0.3, 2.2, 'i'); return v; }, 0);
  const zs = [c.z0, ...todos.map((e) => e.z).sort((a, b) => a - b), c.z1]; zs.slice(1).forEach((z, i) => { if (z - zs[i] > 0.4) l.cota(zs[i], 1.4, z, 1.4, -5); }); l.cota(c.z0, 1.4, c.z1, 1.4, -13);
  L.letra(`CORTE ${q.letra}-${q.letra}, eje ${q.n}`, (c.z0 + c.z1) / 2, y0 - alto - 4.6, 4, 'c');
}
function dibujarFrente(L, p, fichas, e, y0) {
  const h = alturasDe(e.kv), x0 = e.x - e.w / 2, x1 = e.x + e.w / 2, f = fichas.get(e.id); L.capa = 'TERRENO'; L.linea(x0 - 4, y0, x1 + 4, y0); const cuerpos = cuerposDe(e); L.bloque(bloqueDe(e, 'FRENTE'), e.x, y0, datosDe(e, f), (b) => proyectar(b, cuerpos, 'frente'));
  p.ramas.forEach((r) => [[r.a, 0], [r.b, -1]].forEach(([t, i]) => { if (t.comp !== e.id) return; L.capa = capaDe(r.kv); r.fases.forEach((q) => { const [s, u] = i ? [q[q.length - 1], q[q.length - 2]] : [q[0], q[1]]; L.linea(s[0], y0 - s[1], u[0], y0 - u[1]); L.elipse(s[0], y0 - s[1], 0.24, 0.24); }); }));
  e.marcos.slice(1).forEach((x, i) => L.cota(e.marcos[i], y0 + 1.2, x, y0 + 1.2, -5)); L.cota(x0, y0 + 1.2, x1, y0 + 1.2, -13); L.cota(x1 + 2, y0, x1 + 2, y0 - h.barra, -6); L.letra(`VISTA FRONTAL DE ${f.sigla}, ${f.nombre}`, e.x, y0 - h.barra - 3, 4, 'c');
}

/* ---------- 4. Fundaciones, malla y conexiones ---------- */

function dibujarFundaciones(L, p, fichas) { const c = p.cerco, k = Math.max(c.x1 - c.x0, (c.z1 - c.z0) * 1.2) / 380; recinto(L, p); enPlanta(L, p, fichas, { capas: ['FUNDACIONES'], vista: 'FUNDACION' }); L.capa = 'SIMBOLOS'; p.equipos.forEach((e) => { L.linea(e.x - 0.8 * k, e.z, e.x + 0.8 * k, e.z); L.linea(e.x, e.z - 0.8 * k, e.x, e.z + 0.8 * k); L.letra(fichas.get(e.id).sigla, e.x + k, e.z - 0.6 * k, 2.2, 'i'); }); L.capa = 'EJES'; L.linea(c.x0, c.z1, c.x0 + 12 * k, c.z1); L.linea(c.x0, c.z1, c.x0, c.z1 - 12 * k); L.disco(c.x0, c.z1, 0.8 * k); L.letra('Origen (0,00; 0,00)', c.x0, c.z1 + 4.4 * k, 2.5, 'i'); L.cota(c.x0, c.z0, c.x1, c.z0, 8); L.cota(c.x0, c.z1, c.x0, c.z0, 8); }
function tablasFundacion(p, fichas) {
  const c = p.cerco, coord = (x, z) => [fijo(x - c.x0), fijo(c.z1 - z)], tipos = new Map(); p.equipos.forEach((e) => cuerposDe(e).filter((q) => q.capa === 'FUNDACIONES').forEach((q) => { const [a, b, h] = [q.x[1] - q.x[0], q.z[1] - q.z[0], -q.y[0]].map((v) => Math.round(v * 20) / 20), k = [a, b, h].join('|'); if (!tipos.has(k)) tipos.set(k, { a, b, h, n: 0 }); tipos.get(k).n += 1; }));
  return [{ titulo: 'Tipos de fundación', cols: [['Tipo', 18], ['Planta (m)', 52], ['Profundidad (m)', 44, true], ['Cantidad', 34, true], ['Hormigón (m³)', 56, true]], filas: [...tipos.values()].map((t, i) => [`F${i + 1}`, `${fijo(t.a)} x ${fijo(t.b)}`, fijo(t.h), t.n, fijo(t.a * t.b * (t.h + 0.15) * t.n, 1)]) },
    { titulo: 'Replanteo de ejes de equipos', letra: 2.2, cols: [['Sigla', 22], ['Equipo', 110], ['X (m)', 36, true], ['Y (m)', 36, true]], filas: [...p.equipos.values()].sort((a, b) => a.z - b.z || a.x - b.x).map((e) => [fichas.get(e.id).sigla, fichas.get(e.id).nombre, ...coord(e.x, e.z)]) }];
}
function dibujarMalla(L, p, fichas) {
  const m = p.malla, k = Math.max(m.x1 - m.x0, (m.z1 - m.z0) * 1.2) / 380, cerca = (l, v) => l.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)); recinto(L, p, { sala: true }); L.capa = 'MALLA'; m.xs.forEach((x) => L.linea(x, m.z0, x, m.z1)); m.zs.forEach((z) => L.linea(m.x0, z, m.x1, z)); L.capa = 'ELECTRODOS'; m.barras.forEach(([x, z]) => { L.disco(x, z, 0.9 * k); L.elipse(x, z, 3 * k, 3 * k); });
  p.equipos.forEach((e) => { L.capa = 'EQUIPOS'; L.caja(e.x, e.z, e.w, e.d); L.letra(fichas.get(e.id).sigla, e.x, e.z + 0.8 * k, 2.2, 'c'); L.capa = 'PUESTAS'; (e.barra ? e.marcos : [e.x - e.w / 2, e.x + e.w / 2]).forEach((x) => { const z = e.barra ? e.z : e.z - e.d / 2, zx = cerca(m.zs, z), xx = cerca(m.xs, x); if (Math.abs(zx - z) <= Math.abs(xx - x)) L.linea(x, z, x, zx); else L.linea(x, z, xx, z); }); });
  L.cota(m.xs[0], m.z0, m.xs[1], m.z0, 6); L.cota(m.x0, m.z0, m.x1, m.z0, 13); L.cota(m.x0, m.zs[1], m.x0, m.z0, 6); L.cota(m.x0, m.z1, m.x0, m.z0, 13);
}
const tablaMalla = (m) => ({ titulo: 'Malla de puesta a tierra', cols: [['Dato', 104], ['Valor', 100]], filas: [
  ['Conductor de la malla', 'Cobre desnudo de 120 mm², unión por termofusión'], ['Profundidad', `${fijo(m.h)} m`], ['Retícula', `${fijo(m.xs[1] - m.xs[0])} x ${fijo(m.zs[1] - m.zs[0])} m`], ['Área', `${numero(m.A, 0)} m²`], ['Barras verticales', `${m.barras.length} de cobre, Ø16 mm x 3 m`], ['Largo total enterrado', `${numero(m.largo, 0)} m`], ['Resistividad supuesta', `${numero(m.rho)} Ω·m. Se mide en terreno por Schlumberger o Wenner`], ['Resistencia calculada, Sverak', `${fijo(m.R)} Ω`],
  ['Capa superficial', `Grava de ${numero(m.espesor * 100)} cm y ${numero(m.grava)} Ω·m. Cs = ${fijo(m.Cs)}`], ['Tensión de paso tolerable', `${numero(m.paso, 0)} V, para 50 kg y ${numero(m.tiempo)} s`], ['Tensión de contacto tolerable', `${numero(m.contacto, 0)} V, para 50 kg y ${numero(m.tiempo)} s`], ['Conexión', 'Cada estructura, estanque, mando y el cerco van a la malla. En el cerco, cada 6 m'], ['Referencia', 'IEEE Std 80. Falta verificar la elevación de potencial con la corriente de falla del punto'],
] });

/** Trifilar: cada equipo con sus tres polos, los bornes con su número y los tres conductores de cada rama. */
function dibujarConexiones(L, networkModel, fichas) {
  const d = disponer(networkModel), CAPA = ['FASE_R', 'FASE_S', 'FASE_T'], polo = 1.2;
  d.ramas.forEach((r) => { r.fases.forEach((f, k) => { L.capa = CAPA[k]; const l = f.slice(r.a.lado ? 1 : 0, r.b.lado ? -1 : undefined); L.traza((l.length > 1 ? l : f).map((q) => [q[0], q[2]]).filter((q, j, t) => !j || Math.hypot(q[0] - t[j - 1][0], q[1] - t[j - 1][1]) > 1e-3)); }); const f = r.fases[1], j = f.slice(1).reduce((m, q, n) => { const largo = Math.hypot(q[0] - f[n][0], q[2] - f[n][2]); return largo > m[0] ? [largo, n] : m; }, [0, 0])[1], x = (f[j][0] + f[j + 1][0]) / 2, z = (f[j][2] + f[j + 1][2]) / 2; const alto = Math.abs(f[j + 1][0] - f[j][0]) < 0.6; L.globo(networkModel.getAllConnections().findIndex((c) => c.id === r.id) + 1, x + (alto ? 2 : 0), z - (alto ? 0 : 2), 2.4); });
  d.equipos.forEach((e) => {
    const c = networkModel.getComponent(e.id), f = fichas.get(e.id), linea = (...a) => L.linea(...a);
    if (e.barra) { [-1, 0, 1].forEach((k) => { L.capa = CAPA[k + 1]; linea(e.x - e.w / 2, e.z + k * polo, e.x + e.w / 2, e.z + k * polo); L.letra('RST'[k + 1], e.x - e.w / 2 - 0.6, e.z + k * polo + 0.3, 2.2, 'd'); }); L.letra(`${f.sigla}  ${f.nombre}`, e.x - e.w / 2, e.z - 2.2, 2.6, 'i'); d.ramas.forEach((r) => [[r.a, 0], [r.b, -1]].forEach(([t, i]) => { if (t.comp !== e.id) return; r.fases.forEach((q, k) => { const u = i ? q[q.length - 1] : q[0]; L.capa = CAPA[k]; L.disco(u[0], u[2], 0.2); }); })); return; }
    L.capa = 'EQUIPOS'; L.caja(e.x, e.z, 2 * polo + 1.9, e.d - 0.6); const lados = e.terminales, cerrado = c.operationalState === CERRADO;
    if (isPassThrough(c.type)) {
      [-1, 0, 1].forEach((k) => { const x = e.x + k * polo; L.capa = CAPA[k + 1]; linea(x, e.z - e.d / 2, x, e.z + e.d / 2); lados.forEach((t, i) => { L.elipse(x, e.z + t.lado * (e.d / 2 - 0.45), 0.3, 0.3); L.letra(c.type === T.CURRENT_TRANSFORMER ? `P${i + 1}` : 'RST'[k + 1], x + 0.22, e.z + t.lado * (e.d / 2 - 0.45) + 0.1, 1.8, 'i'); });
        L.capa = 'SIMBOLOS'; if (c.type === T.CURRENT_TRANSFORMER) L.elipse(x, e.z, 0.8, 0.8); else { linea(x, e.z, x - 0.45, e.z); if (c.type === T.VOLTAGE_TRANSFORMER) { L.elipse(x - 0.45, e.z + 0.2, 0.4, 0.4); L.elipse(x - 0.45, e.z + 0.45, 0.4, 0.4); } else if (c.type === T.SURGE_ARRESTER) L.caja(x - 0.45, e.z + 0.35, 0.24, 0.6); else if (cerrado) linea(x - 0.45, e.z, x - 0.45, e.z + 0.65); else linea(x - 0.15, e.z + 0.2, x - 0.45, e.z + 0.65); } });
      L.letra(f.sigla, e.x + polo + 1.2, e.z + 0.1, 2.6, 'i'); return;
    }
    [-1, 0, 1].forEach((k) => {
      const x = e.x + k * polo, n = 2 * (k + 1) + 1; L.capa = CAPA[k + 1]; lados.forEach((t, i) => { const z = e.z + t.lado * (e.d / 2 - 0.65), borde = e.z + t.lado * 1.1; linea(x, e.z + (t.lado * e.d) / 2, x, borde); L.elipse(x, z, 0.3, 0.3); L.letra(c.type === T.TRANSFORMER ? `${i ? 'x' : 'H'}${k + 2}` : lados.length > 1 ? String(n + i) : 'RST'[k + 1], x + 0.22, z + 0.1, 1.8, 'i'); });
      L.capa = 'SIMBOLOS'; if (c.type === T.CIRCUIT_BREAKER) { L.caja(x, e.z, 0.9, 2.2); if (cerrado) { linea(x - 0.35, e.z - 0.35, x + 0.35, e.z + 0.35); linea(x - 0.35, e.z + 0.35, x + 0.35, e.z - 0.35); } else linea(x - 0.35, e.z, x + 0.35, e.z); } else if (c.type === T.DISCONNECTOR) { linea(x - 0.3, e.z - 1.1, x + 0.3, e.z - 1.1); if (cerrado) linea(x, e.z + 1.1, x, e.z - 1.1); else linea(x, e.z + 1.1, x + 0.6, e.z - 0.8); } else if (c.type === T.TRANSFORMER) { L.elipse(x, e.z - 0.55, 1.1, 1.1); L.elipse(x, e.z + 0.55, 1.1, 1.1); } else { const s = lados[0].lado; linea(x, e.z + s * 1.1, x, e.z); if (c.type === T.SOURCE) L.elipse(x, e.z - s * 0.45, 0.9, 0.9); else L.contorno([[x - 0.35, e.z], [x + 0.35, e.z], [x, e.z - s * 0.9]]); }
    }); if (c.type === T.CIRCUIT_BREAKER || c.type === T.DISCONNECTOR) { L.capa = 'DISTANCIAS'; linea(e.x - polo - 0.3, e.z, e.x + polo + 0.3, e.z); }
    L.letra(f.sigla, e.x + polo + 1.2, e.z + 0.1, 2.6, 'i'); if (!cerrado) L.letra(ESTADOS[c.operationalState], e.x + polo + 1.2, e.z + 1.3, 2, 'i');
  });
}

/* ---------- 5. Tablas ---------- */

const PROTECCIONES = { transformador: '87T diferencial, 50/51 y 50N/51N sobrecorriente, 49 imagen térmica, 63 Buchholz', linea: '21 distancia, 67/67N direccional, 79 reconexión, 25 sincronismo', alimentador: '50/51 y 50N/51N sobrecorriente, 79 reconexión, 81 baja frecuencia', barra: '87B diferencial de barra, 50BF falla de interruptor', enlace: '50/51 sobrecorriente, 25 sincronismo, 50BF falla de interruptor' };
function tablaProtecciones(networkModel, fichas, interlocking) {
  const comps = networkModel.getAllComponents(), vecinos = (c) => networkModel.getAllConnections().flatMap((r) => (r.fromComponentId === c.id ? [r.toComponentId] : r.toComponentId === c.id ? [r.fromComponentId] : [])).map((id) => networkModel.getComponent(id));
  const sirve = (c) => { const vistos = new Set([c.id]), cola = [c], l = []; while (cola.length) vecinos(cola.shift()).forEach((v) => { if (vistos.has(v.id)) return; vistos.add(v.id); if (v.type === T.DISCONNECTOR || isPassThrough(v.type)) cola.push(v); else if (v.type !== T.CIRCUIT_BREAKER) l.push(v); }); return l; };
  const tcDe = (c) => { const t = enSerie(networkModel, c).find((v) => v.type === T.CURRENT_TRANSFORMER); return t ? `${fichas.get(t.id).sigla}, ${fichas.get(t.id).tc}/5 A` : 'Falta su TC'; };
  const filas = comps.filter((c) => c.type === T.CIRCUIT_BREAKER).map((c) => { const l = sirve(c), tr = l.find((v) => v.type === T.TRANSFORMER), g = l.find((v) => v.type === T.SOURCE), s = l.find((v) => v.type === T.FEEDER_LOAD), clase = tr ? 'transformador' : g ? 'linea' : s ? 'alimentador' : 'enlace', f = fichas.get(c.id); return [f.sigla, f.nombre, tr || g || s ? fichas.get((tr || g || s).id).nombre : 'Enlace entre barras o paños', tcDe(c), PROTECCIONES[clase]]; });
  comps.filter((c) => c.type === T.BUSBAR).forEach((c) => { const f = fichas.get(c.id); filas.push([f.sigla, f.nombre, 'Todos los paños de la barra', 'Los de cada paño', PROTECCIONES.barra]); }); void interlocking;
  return { titulo: 'Protecciones por paño, con los números de la IEEE C37.2', letra: 2.2, cols: [['Sigla', 20], ['Aparato', 82], ['Protege', 82], ['TC', 34], ['Funciones propuestas', 174]], filas };
}
function tablaEnclavamientos(networkModel, fichas, interlocking) {
  const l = networkModel.getAllComponents().filter((c) => c.type === T.DISCONNECTOR || c.type === T.EARTH_SWITCH); if (!interlocking || !l.length) return null;
  return { titulo: 'Enclavamientos, según IEC 62271-102', letra: 2.2, cols: [['Sigla', 20], ['Aparato', 100], ['Se opera solo con', 150], ['Secuencia para sacar de servicio', 122]], filas: l.map((c) => {
    if (c.type === T.EARTH_SWITCH) { const q = tramo(networkModel, c).bordes.filter((v) => [T.DISCONNECTOR, T.CIRCUIT_BREAKER].includes(v.type)).map((v) => `${fichas.get(v.id).sigla} ${v.type === T.DISCONNECTOR ? 'abierto' : 'extraído'}`), g = fichas.get(c.id); return [g.sigla, g.nombre, `Tramo sin tensión${q.length ? ` y ${q.join(', ')}` : ''}`, 'Comprobar que no hay tensión y cerrarla. Se abre antes de volver a energizar']; }
    const f = fichas.get(c.id), cb = interlocking.findSeriesBreakers(c, networkModel).map((q) => fichas.get(q.id).sigla), otro = interlocking.findTwinSelector(c, networkModel); if (c.properties?.loadBreak) return [f.sigla, f.nombre, 'Seccionador bajo carga (IEC 62271-103): con tensión y con carga', `Abrir ${f.sigla}, bloquear y poner tarjeta`];
    return [f.sigla, f.nombre, cb.length ? `${cb.join(', ')} ${cb.length > 1 ? 'abiertos' : 'abierto'}${otro ? `; o con el acoplador y ${fichas.get(otro.id).sigla} cerrados` : ''}` : 'Sin interruptor en serie: solo si no toma ni corta carga', cb.length ? `Abrir ${cb.join(', ')}, abrir ${f.sigla}, bloquear y poner tarjeta` : `Dejarlo sin corriente, abrir ${f.sigla}, bloquear y poner tarjeta`]; }) };
}
const tablaEquipos = (networkModel, fichas) => ({ titulo: 'Equipos', letra: 2.2, cols: [['Sigla', 20], ['Nombre', 92], ['Equipo', 58], ['Tensión', 34], ['Características', 150], ['Estado', 38]], filas: [...networkModel.getAllComponents()].sort((a, b) => fichas.get(a.id).sigla.localeCompare(fichas.get(b.id).sigla, 'es', { numeric: true })).map((c) => { const f = fichas.get(c.id); return [f.sigla, f.nombre, NOMBRES[c.type] || c.type, `${f.trafo ? f.trafo.map((v) => numero(v)).join('/') : numero(f.kv)} kV`, caracteristica(c, f), ESTADOS[c.operationalState]]; }) });
const tablaCriterios = (niveles) => ({ titulo: 'Criterios de diseño adoptados', letra: 2.2, cols: [['Tensión nominal', 34], ['Um (kV)', 26, true], ['BIL (kV)', 26, true], ['Mínima en aire, N (m)', 46, true], ['Entre fases (m)', 38, true], ['A parte viva, N + 2,25 (m)', 52, true], ['Equipos (m)', 32, true], ['Cruces (m)', 32, true], ['Barras (m)', 32, true], ['Al cerco, N + 1,5 (m)', 44, true], ['Icc (kA)', 30, true]], filas: [...niveles.map((kv) => { const c = claseDe(kv), h = alturasDe(kv); return [`${numero(kv)} kV`, numero(c.um), numero(c.bil), fijo(c.n), fijo(c.fase), fijo(h.libre), fijo(h.largo), fijo(h.ancho), fijo(h.barra), fijo(h.cerco), numero(c.ka)]; }), { ancha: 'Distancias mínimas en aire según la IEC 61936-1. La separación entre fases, las alturas y el nivel de cortocircuito son valores habituales adoptados para el ejercicio: en un proyecto salen del estudio de cortocircuito, los esfuerzos electrodinámicos y la altitud.' }, { ancha: 'Las subestaciones de transporte y distribución se rigen por el D.S. N°109 de 2017 y sus pliegos RPTD, no por el RIC (RIC N°18, punto 5.9). Aquí se usa el formato de láminas del RIC N°18 para que todo el sitio entregue lo mismo.' }] });

/** Comparación del conexionado con la topología de partida. Un borne es equipo y terminal; cada rama son tres fases. */
export function conexionado(Conexionado, networkModel, plantilla, fichas) {
  const mat = (modelo, r) => { const c = modelo.getComponent(r.fromComponentId); return c ? `${numero(tensionEn(c, r.fromTerminalId))} kV, 3 fases` : ''; }, borne = (r, k) => (k ? `${r.toComponentId}|${r.toTerminalId}` : `${r.fromComponentId}|${r.fromTerminalId}`), l = (modelo) => modelo.getAllConnections().map((r) => ({ a: borne(r, 0), b: borne(r, 1), papel: 'RST', mat: mat(modelo, r) })), base = plantilla || networkModel;
  const internos = [networkModel, base].flatMap((m) => m.getAllComponents().filter((c) => c.type === T.BUSBAR).flatMap((c) => c.terminals.slice(1).map((t) => [`${c.id}|${c.terminals[0].id}`, `${c.id}|${t.id}`]))), r = Conexionado.comparar({ plan: l(base), real: l(networkModel), internos }), ajenas = plantilla ? fichasDe(plantilla) : fichas;
  const nombre = (id) => { const [c, t] = id.split('|'), f = fichas.get(c) || ajenas.get(c), comp = networkModel.getComponent(c) || base.getComponent(c), i = comp ? comp.terminals.findIndex((q) => q.id === t) : -1; return [f ? `${f.sigla}  ${f.nombre}` : c, !comp ? t : comp.type === T.BUSBAR ? `Punto ${i + 1}` : comp.type === T.TRANSFORMER ? (i ? 'x1, x2, x3' : 'H1, H2, H3') : comp.terminals.length > 1 ? (i ? '2, 4, 6' : '1, 3, 5') : 'R, S, T']; };
  return { r, op: { borne: nombre, papel: () => 'R, S, T' } };
}

/** Las hojas del proyecto, para Laminas.componer. */
export function hojasProyecto(networkModel, { fichas, plantilla, Conexionado = globalThis.Conexionado, interlocking = null, tablas = [] } = {}) {
  const p = patioReal(networkModel), cortes = elegirCortes(p), barras = [...p.equipos.values()].filter((e) => e.barra).sort((a, b) => b.w - a.w), niveles = [...new Set(networkModel.getAllComponents().flatMap((c) => c.terminals.map((t) => tensionEn(c, t.id))))].sort((a, b) => b - a), x = Conexionado ? conexionado(Conexionado, networkModel, plantilla, fichas) : null;
  const ALTOS = cortes.map((q) => Math.max(...[...q.l, ...barras].map((e) => alturasDe(e.kv).barra)) + 16);
  const hojas = [
    { nombre: 'Diagrama unilineal', sub: 'De la llegada a la última salida, con valores nominales, medida, pararrayos y tierras', dibujar: (L) => dibujarUnilineal(networkModel, fichas, L), tablas: [simbologia(niveles)] },
    { nombre: 'Planta general', sub: 'Disposición de equipos, ejes, cerco y conductores. Medidas en metros', todo: true, escala: 'auto', escalas: [50, 100, 200, 250, 300, 400, 500, 1000], aire: 4, dibujar: (L) => dibujarPlanta(L, p, fichas, cortes) },
    { nombre: 'Cortes de paños', sub: 'Alturas de equipos, cruces y barras. Medidas en metros', todo: true, escala: 'auto', escalas: [50, 100, 200, 250, 300, 400, 500, 1000], aire: 14, dibujar: (L) => cortes.reduce((y, q, i) => { dibujarCorte(L, p, fichas, q, y + ALTOS[i]); return y + ALTOS[i]; }, 0) },
    ...(barras.length ? [{ nombre: 'Vista frontal de barras', sub: 'Marcos, vanos y bajadas. Medidas en metros', todo: true, escala: 'auto', escalas: [50, 100, 200, 250, 300, 400, 500, 1000], aire: 14, dibujar: (L) => barras.slice(0, 4).reduce((y, e) => { const h = alturasDe(e.kv).barra + 15; dibujarFrente(L, p, fichas, e, y + h); return y + h; }, 0) }] : []),
    { nombre: 'Fundaciones y replanteo', sub: 'Coordenadas desde la esquina inferior izquierda del cerco', escala: 'auto', escalas: [50, 100, 200, 250, 300, 400, 500, 1000], aire: 12, dibujar: (L) => dibujarFundaciones(L, p, fichas), tablas: tablasFundacion(p, fichas) },
    { nombre: 'Malla de puesta a tierra', sub: 'Retícula, barras y puesta a tierra de cada estructura', escala: 'auto', escalas: [50, 100, 200, 250, 300, 400, 500, 1000], aire: 18, dibujar: (L) => dibujarMalla(L, p, fichas), tablas: [tablaMalla(p.malla)] },
    { nombre: 'Diagrama de conexiones', sub: 'Trifilar, con los bornes de cada polo. El número de cada rama es el de la tabla de conexionado', todo: true, mm: 9, aire: 4, dibujar: (L) => dibujarConexiones(L, networkModel, fichas) },
    ...(x ? [{ nombre: 'Tabla de conexionado', sub: 'Lo conectado en el simulador, comparado con la topología de partida', flujo: [Conexionado.tabla(x.r, x.op)] }] : []),
    { nombre: 'Equipos, protecciones y enclavamientos', flujo: [tablaEquipos(networkModel, fichas), tablaProtecciones(networkModel, fichas, interlocking), tablaEnclavamientos(networkModel, fichas, interlocking), tablaCriterios(niveles), ...tablas].filter(Boolean) },
  ];
  const planilla = [...(x ? [Conexionado.hoja(x.r, x.op)] : []), { nombre: 'Equipos', ...tablaEquipos(networkModel, fichas) }, { nombre: 'Protecciones', ...tablaProtecciones(networkModel, fichas, interlocking) }, { nombre: 'Replanteo', ...tablasFundacion(p, fichas)[1] }];
  return { hojas, planilla, patio: p };
}
export { CLASES, capaDe };
