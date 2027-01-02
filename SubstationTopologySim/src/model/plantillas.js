/**
 * Plantillas - SubstationTopologySim
 * Las 18 topologías, paño por paño y en el orden en que se montan. Reglas que cumplen todas, y que vigila tests/fichas.test.js:
 *  - Cada interruptor se puede aislar con un corte a la vista hacia cada lado del que le llegue tensión (RPTD N°10, 5.1.4). En alta lo da un
 *    seccionador. En media, la propia celda: el interruptor se extrae (RPTD N°10, 5.6.2).
 *  - Una falla en una barra, un transformador o una salida la despejan interruptores de la misma subestación.
 *  - Cada interruptor tiene su transformador de corriente: sin él, su protección no se entera.
 *  - Toda línea que llega al patio trae cuchilla de tierra, TP y pararrayos. Todo transformador de poder, pararrayos en su lado de alta.
 * Lo que hay después de un transformador se resume como una sola carga: en la realidad es otro patio, con sus propios interruptores.
 */

import { ComponentType, OperationalState } from './components.js';
import { AIRE, Plano } from './plano.js';

const T = ComponentType, ABIERTO = { operationalState: OperationalState.OPEN };

/* ---------- Equipos. Cada uno con su papel en el paño: de ahí salen los textos de la guía ---------- */

const ds = (id, name, rol, o = {}) => ({ type: T.DISCONNECTOR, id, name, rol, ...o });
const cb = (id, name, rol = 'interruptor', o = {}) => ({ type: T.CIRCUIT_BREAKER, id, name, rol, ...o });
const tc = (s, n) => ({ type: T.CURRENT_TRANSFORMER, id: `TC-${s}`, name: `TC ${n}`, rol: 'tc' });
const tp = (s, n) => ({ type: T.VOLTAGE_TRANSFORMER, id: `TP-${s}`, name: `TP ${n}`, rol: 'tp' });
const pr = (s, n, rol = 'pararrayos-linea') => ({ type: T.SURGE_ARRESTER, id: `PR-${s}`, name: `Pararrayos ${n}`, rol });
const es = (s, n) => ({ type: T.EARTH_SWITCH, id: `ES-${s}`, name: `Tierra ${n}`, rol: 'cuchilla' });
const red = (id, name, mw, rol = 'llegada', o = {}) => ({ type: T.SOURCE, id, name, rol, ...o, properties: { ratedPower: mw } });
const carga = (id, name, mw, rol = 'salida', o = {}) => ({ type: T.FEEDER_LOAD, id, name, rol, ...o, properties: { ratedPower: mw, ...o.properties } });
const trafo = (id, name, kv, mva) => ({ type: T.TRANSFORMER, id, name, rol: 'transformador', kv, properties: { ratedPower: mva } });

/** Lo que va entre el patio y una línea: corte a la vista, tierra, medida y pararrayos. */
const puntaLinea = (s, n, fin) => [ds(`DS-${s}-L`, `Secc. ${n}`, 'secc-linea'), es(s, n), tp(s, n), pr(s, n), fin];
/** Lo que va entre el patio y un transformador. */
const puntaTrafo = (s, n, ...fin) => [pr(s, n, 'pararrayos-trafo'), ...fin];
/** Paño de una barra: su seccionador, el interruptor y el TC que lo manda. */
const cabeza = (s, n, { interruptor = 'interruptor', barra = `DS-${s}` } = {}) => [ds(barra, `Secc. barra ${n}`, 'secc-barra'), cb(`CB-${s}`, `Interruptor ${n}`, interruptor), tc(s, n)];

/**
 * Un enlace que une dos barras por debajo: baja de una, pasa por el interruptor y sube a la otra.
 * @param {Array<Object>} izq Equipos de la primera columna, de la barra hacia abajo
 * @param {Array<Object>} der Los de la segunda
 */
function enlace(p, [x1, b1, izq], [x2, b2, der]) {
  p.columna(x1, b1, izq).columna(x2, b2, der); const ult = (l) => `${l[l.length - 1].id}-t2`; return p.une(ult(izq), ult(der));
}
/** Dos selectores que llegan al mismo interruptor, cada uno desde su barra. El de la barra 1 queda en línea con el paño y el otro entra de lado. */
function selectores(p, x, s, n, [b1, b2], { sube = false, elegida = 1, baja = 44, ids = [`DS-${s}-B1`, `DS-${s}-B2`] } = {}) {
  const otra = (i) => (elegida === i ? {} : ABIERTO);
  p.columna(x, b1, [ds(ids[0], `Selector B1 ${n}`, 'selector-1', { ...otra(1), labelSide: 'left', labelDy: -8 })], { sube }).columna(x + 92, b2, [ds(ids[1], `Selector B2 ${n}`, 'selector-2', { ...otra(2), labelDy: 10 })], { sube });
  // Los dos quedan a la misma altura, pasada la barra más lejana
  const a = p.equipos.get(ids[0]), b = p.equipos.get(ids[1]), y = sube ? Math.min(a.position.y, b.position.y) : Math.max(a.position.y, b.position.y); a.position.y = b.position.y = y;
  const t = sube ? 't1' : 't2', c = sube ? 't2' : 't1'; p.une(`${ids[0]}-${t}`, `CB-${s}-${c}`).une(`${ids[1]}-${t}`, `CB-${s}-${c}`); return sube ? y - baja : y + 50 + baja;
}

/* ---------- Transmisión ---------- */

function barraSimple() {
  const p = new Plano({ kv: 220 });
  p.etapa('barra', 'Barra').barra('BB-1', 'Barra principal 220 kV', 0, 60, 800);
  p.etapa('llegada', 'Llegada de línea').columna(140, 'BB-1', [...cabeza('SRC', 'llegada'), ...puntaLinea('SRC', 'llegada', red('SRC-1', 'Red interconectada 220 kV', 250))], { sube: true });
  p.etapa('trafo-1', 'Salida al trafo 1').columna(300, 'BB-1', [...cabeza('OUT1', 'trafo 1'), ...puntaTrafo('OUT1', 'trafo 1', trafo('TR-1', 'Trafo 1 (220/66 kV)', [220, 66], 60), carga('LD-1', 'Carga industrial 66 kV', 45))]);
  p.etapa('trafo-2', 'Salida al trafo 2', { igual: 'trafo-1' }).columna(500, 'BB-1', [...cabeza('OUT2', 'trafo 2'), ...puntaTrafo('OUT2', 'trafo 2', trafo('TR-2', 'Trafo 2 (220/23 kV)', [220, 23], 40), carga('LD-2', 'Carga urbana 23 kV', 30))]);
  p.etapa('linea-3', 'Salida a la línea 3', { igual: 'llegada' }).columna(700, 'BB-1', [...cabeza('OUT3', 'línea 3'), ...puntaLinea('OUT3', 'línea 3', carga('LD-3', 'Línea de enlace 220 kV', 70))]);
  return p.listo();
}

/** Paño con barra de transferencia: al otro lado de ella, el seccionador de transferencia llega al mismo nodo que el de salida. */
function panoTransferencia(p, x, s, n, principal, transferencia, punta, { salida = `DS-${s}-L`, by = `DS-BYPASS-${s}`, desde = principal, y = null, antes = null } = {}) {
  const arriba = antes || [...cabeza(s, n)];
  p.columna(x, desde, [...arriba, ds(salida, `Secc. ${n}`, 'secc-salida')], { y }); const yt = p.barras.get(transferencia).y;
  p.columna(x + 92, transferencia, [ds(by, `Secc. transf. ${n}`, 'secc-transferencia', ABIERTO)]);
  p.columna(x, null, punta, { y: yt + 56 + 50 + 40 }).une(`${salida}-t2`, `${punta[0].id}-t1`).une(`${by}-t2`, `${punta[0].id}-t1`); return p;
}

function principalTransferencia() {
  const p = new Plano({ kv: 220 }), paño = [...cabeza('X', 'x'), ds('X', 'x', 'x')], yt = p.fondo(0, paño);
  p.etapa('barras', 'Barras').barra('BB-MAIN', 'Barra principal 220 kV', 0, 60, 1000).barra('BB-TRANSF', 'Barra de transferencia 220 kV', yt, 60, 1000, { rol: 'barra-transferencia' });
  const [, tierra, medida, rayos, fin] = puntaLinea('IN', 'llegada', red('SRC-1', 'Red 220 kV', 200));
  p.etapa('llegada', 'Llegada de línea'); panoTransferencia(p, 140, 'IN', 'llegada', 'BB-MAIN', 'BB-TRANSF', [tierra, medida, rayos, fin], { by: 'DS-BYPASS-IN' });
  p.etapa('acoplador', 'Acoplador de transferencia').columna(400, 'BB-MAIN', [ds('DS-TIE-M', 'Secc. a principal', 'secc-acoplador'), cb('CB-TIE', 'Interruptor acoplador', 'acoplador-transferencia', ABIERTO), tc('TIE', 'acoplador'), ds('DS-TIE-T', 'Secc. a transferencia', 'secc-acoplador')], { hasta: 'BB-TRANSF' });
  p.etapa('salida-1', 'Salida 1'); panoTransferencia(p, 600, 'OUT1', 'salida 1', 'BB-MAIN', 'BB-TRANSF', puntaTrafo('OUT1', 'trafo 1', trafo('TR-1', 'Trafo 1 (220/66 kV)', [220, 66], 60), carga('LD-1', 'Carga industrial 66 kV', 45)), { by: 'DS-BYPASS1' });
  p.etapa('salida-2', 'Salida 2', { igual: 'salida-1' }); panoTransferencia(p, 860, 'OUT2', 'salida 2', 'BB-MAIN', 'BB-TRANSF', puntaTrafo('OUT2', 'trafo 2', trafo('TR-2', 'Trafo 2 (220/23 kV)', [220, 23], 45), carga('LD-2', 'Carga urbana 23 kV', 35)), { by: 'DS-BYPASS2' });
  return p.listo();
}

function barraSeccionada() {
  const p = new Plano({ kv: 220 });
  p.etapa('barras', 'Las dos secciones').barra('BB-SEC-1', 'Barra, sección 1 (220 kV)', 0, 60, 520).barra('BB-SEC-2', 'Barra, sección 2 (220 kV)', 0, 590, 1050);
  p.etapa('seccion', 'Interruptor de sección'); enlace(p, [470, 'BB-SEC-1', [ds('DS-SEC-A', 'Secc. de la sección 1', 'secc-acoplador'), cb('CB-SEC', 'Interruptor de sección', 'int-seccion')]], [640, 'BB-SEC-2', [ds('DS-SEC-B', 'Secc. de la sección 2', 'secc-acoplador'), tc('SEC', 'sección')]]);
  p.etapa('llegada-1', 'Llegada 1').columna(140, 'BB-SEC-1', [...cabeza('SRC1', 'llegada 1'), ...puntaLinea('SRC1', 'llegada 1', red('SRC-1', 'Red 1 (220 kV)', 150))], { sube: true });
  p.etapa('salida-1', 'Salida 1').columna(290, 'BB-SEC-1', [...cabeza('OUT1', 'trafo 1'), ...puntaTrafo('OUT1', 'trafo 1', trafo('TR-1', 'Trafo 1 (220/66 kV)', [220, 66], 50), carga('LD-1', 'Alimentador 1 (66 kV)', 35))]);
  p.etapa('salida-2', 'Salida 2', { igual: 'salida-1' }).columna(820, 'BB-SEC-2', [...cabeza('OUT2', 'trafo 2'), ...puntaTrafo('OUT2', 'trafo 2', trafo('TR-2', 'Trafo 2 (220/23 kV)', [220, 23], 50), carga('LD-2', 'Alimentador 2 (23 kV)', 40))]);
  p.etapa('llegada-2', 'Llegada 2', { igual: 'llegada-1' }).columna(970, 'BB-SEC-2', [...cabeza('SRC2', 'llegada 2'), ...puntaLinea('SRC2', 'llegada 2', red('SRC-2', 'Red 2 (220 kV)', 100))], { sube: true });
  return p.listo();
}

/** Acoplador de dos barras paralelas: baja de cada una por su columna y se cierra por debajo. */
const acoplador = (p, x, [b1, b2]) => enlace(p, [x - 50, b1, [ds('DS-TIE-1', 'Secc. acoplador B1', 'secc-acoplador'), cb('CB-TIE', 'Interruptor acoplador', 'acoplador')]], [x + 50, b2, [ds('DS-TIE-2', 'Secc. acoplador B2', 'secc-acoplador'), tc('TIE', 'acoplador')]]);

function dobleBarra() {
  const p = new Plano({ kv: 220 }), B = ['BB-1', 'BB-2'];
  p.etapa('barras', 'Las dos barras').barra('BB-1', 'Barra 1 (220 kV)', 0, 60, 900).barra('BB-2', 'Barra 2 (220 kV)', 104, 60, 900);
  p.etapa('acoplador', 'Acoplador de barras'); acoplador(p, 180, B);
  p.etapa('llegada', 'Llegada de línea'); let y = selectores(p, 330, 'SRC', 'llegada', B, { sube: true });
  p.columna(330, null, [...cabeza('SRC', 'llegada').slice(1), ...puntaLinea('SRC', 'llegada', red('SRC-1', 'Red 220 kV', 200))], { sube: true, y });
  p.etapa('trafo-1', 'Salida al trafo 1'); y = selectores(p, 520, 'OUT1', 'trafo 1', B);
  p.columna(520, null, [...cabeza('OUT1', 'trafo 1').slice(1), ...puntaTrafo('OUT1', 'trafo 1', trafo('TR-1', 'Trafo 1 (220/66 kV)', [220, 66], 60), carga('LD-1', 'Carga red 66 kV', 45))], { y });
  p.etapa('trafo-2', 'Salida al trafo 2', { igual: 'trafo-1' }); y = selectores(p, 740, 'OUT2', 'trafo 2', B, { elegida: 2 });
  p.columna(740, null, [...cabeza('OUT2', 'trafo 2').slice(1), ...puntaTrafo('OUT2', 'trafo 2', trafo('TR-2', 'Trafo 2 (220/23 kV)', [220, 23], 45), carga('LD-2', 'Carga red 23 kV', 35))], { y });
  return p.listo();
}

function dobleBarraTransferencia() {
  const p = new Plano({ kv: 220 }), B = ['BB-1', 'BB-2'], yt = 104 + 56 + 50 + 44 + 50 + AIRE + 30 + AIRE + 50 + 56;
  p.etapa('barras', 'Las tres barras').barra('BB-1', 'Barra 1 (220 kV)', 0, 60, 1120).barra('BB-2', 'Barra 2 (220 kV)', 104, 60, 1120).barra('BB-T', 'Barra de transferencia (220 kV)', yt, 60, 1120, { rol: 'barra-transferencia' });
  // Un solo interruptor hace los dos oficios: acopla las barras 1 y 2, o energiza la de transferencia
  p.etapa('acoplador', 'Acoplador y transferencia').columna(140, 'BB-1', [{ tras: 'BB-2' }, ds('DS-TIE-B1', 'Secc. acoplador B1', 'secc-acoplador'), { hueco: 44 - AIRE }, cb('CB-TIE', 'Interruptor acoplador', 'acoplador-doble'), tc('TIE', 'acoplador'), ds('DS-TIE-T', 'Secc. a transferencia', 'secc-acoplador', ABIERTO)], { hasta: 'BB-T' });
  const y2 = p.arriba('DS-TIE-T'); p.columna(232, 'BB-2', [ds('DS-TIE-B2', 'Secc. acoplador B2', 'secc-acoplador')]); p.equipos.get('DS-TIE-B2').position.y = y2 - 50 - AIRE - 14; p.une('DS-TIE-B2-t2', 'DS-TIE-T-t1');
  const paño = (x, s, n, by, punta, elegida = 1) => { const y = selectores(p, x, s, n, B, { elegida }); panoTransferencia(p, x, s, n, null, 'BB-T', punta, { by, desde: null, y, antes: cabeza(s, n).slice(1) }); };
  const [, tierra, medida, rayos, fin] = puntaLinea('SRC', 'llegada', red('SRC-1', 'Red 220 kV', 200)), linea = puntaLinea('OUT2', 'línea 2', carga('LD-2', 'Línea 2 (220 kV)', 60)).slice(1);
  p.etapa('llegada', 'Llegada de línea'); paño(390, 'SRC', 'llegada', 'DS-SRC-BYP', [tierra, medida, rayos, fin]);
  p.etapa('salida-1', 'Salida al trafo 1'); paño(650, 'OUT1', 'trafo 1', 'DS-OUT1-BYP', puntaTrafo('OUT1', 'trafo 1', trafo('TR-1', 'Trafo 1 (220/66 kV)', [220, 66], 60), carga('LD-1', 'Carga red 66 kV', 45)));
  p.etapa('linea-2', 'Salida a la línea 2', { igual: 'llegada' }); paño(910, 'OUT2', 'línea 2', 'DS-OUT2-BYP', linea, 2);
  return p.listo();
}

/** Un interruptor de anillo o de calle: entre dos nodos, con corte a la vista hacia cada uno. */
const tramoAnillo = (cbId, n, [a, b], rol = 'int-anillo', secc = 'secc-anillo') => [ds(a, `Secc. ${n} A`, secc), cb(cbId, `Interruptor ${n}`, rol), tc(cbId.slice(3), n), ds(b, `Secc. ${n} B`, secc)];
const circuitoLinea = (s, n, fin) => puntaLinea(s, n, fin);
const circuitoTrafo = (s, n, tr, ld) => [ds(`DS-${s}-T`, `Secc. ${n}`, 'secc-circuito'), ...puntaTrafo(s, n, tr, ld)];

/** Entre dos nodos seguidos cabe completo el circuito que cuelga del de arriba. */
const ENTRE_NODOS = 440;

function anillo4() {
  const p = new Plano({ kv: 220 }), F = ENTRE_NODOS, nodo = { rol: 'nodo', nodo: true }, a = 300, b = 660;
  p.etapa('nodos', 'Los cuatro nodos').barra('ND-N', 'Nodo norte', 0, 60, 710, nodo).barra('ND-W', 'Nodo oeste', F, 210, 350, { ...nodo }).barra('ND-E', 'Nodo este', F, 610, 950, nodo).barra('ND-S', 'Nodo sur', 2 * F, 250, 1100, nodo);
  p.etapa('anillo-1', 'Interruptor 1 del anillo').columna(a, 'ND-N', tramoAnillo('CB-RING-1', 'anillo 1', ['DS-1A', 'DS-1B']), { hasta: 'ND-W' });
  p.etapa('anillo-2', 'Interruptor 2', { igual: 'anillo-1' }).columna(b, 'ND-N', tramoAnillo('CB-RING-2', 'anillo 2', ['DS-2A', 'DS-2B']), { hasta: 'ND-E' });
  p.etapa('anillo-3', 'Interruptor 3', { igual: 'anillo-1' }).columna(b, 'ND-E', tramoAnillo('CB-RING-3', 'anillo 3', ['DS-3A', 'DS-3B']), { hasta: 'ND-S' });
  p.etapa('anillo-4', 'Interruptor 4', { igual: 'anillo-1' }).columna(a, 'ND-W', tramoAnillo('CB-RING-4', 'anillo 4', ['DS-4B', 'DS-4A']), { hasta: 'ND-S' });
  p.etapa('llegada', 'Llegada, al nodo norte').columna(110, 'ND-N', circuitoLinea('SRC', 'llegada', red('SRC-1', 'Red 220 kV', 200)));
  p.etapa('trafo-1', 'Trafo 1, al nodo este').columna(890, 'ND-E', circuitoTrafo('OUT1', 'trafo 1', trafo('TR-1', 'Trafo 1 (220/66 kV)', [220, 66], 60), carga('LD-1', 'Carga este 66 kV', 45)));
  p.etapa('trafo-2', 'Trafo 2, al nodo sur', { igual: 'trafo-1' }).columna(1040, 'ND-S', circuitoTrafo('OUT2', 'trafo 2', trafo('TR-2', 'Trafo 2 (220/23 kV)', [220, 23], 45), carga('LD-2', 'Carga sur 23 kV', 35, 'salida')));
  p.etapa('linea-3', 'Línea 3, al nodo oeste', { igual: 'llegada' }).columna(250, 'ND-W', circuitoLinea('OUT3', 'línea 3', carga('LD-3', 'Línea oeste 220 kV', 60)));
  return p.listo();
}

function anillo6() {
  const p = new Plano({ kv: 220 }), F = ENTRE_NODOS, nodo = { rol: 'nodo', nodo: true }, a = 380, b = 740, lado = (x, de, cbId, n, d, a2) => p.columna(x, de, tramoAnillo(cbId, n, d), { hasta: a2 });
  p.etapa('nodos', 'Los seis nodos').barra('ND-N', 'Nodo norte', 0, 60, 790, nodo).barra('ND-E1', 'Nodo noreste', F, 690, 1030, nodo).barra('ND-E2', 'Nodo sureste', 2 * F, 690, 1030, nodo).barra('ND-S', 'Nodo sur', 3 * F, 330, 1180, nodo).barra('ND-W2', 'Nodo suroeste', 2 * F, 60, 430, nodo).barra('ND-W1', 'Nodo noroeste', F, 210, 430, nodo);
  p.etapa('anillo-1', 'Interruptor 1 del anillo'); lado(b, 'ND-N', 'CB-R1', 'anillo 1', ['DS-R1A', 'DS-R1B'], 'ND-E1');
  [[2, b, 'ND-E1', 'ND-E2'], [3, b, 'ND-E2', 'ND-S'], [4, a, 'ND-W2', 'ND-S'], [5, a, 'ND-W1', 'ND-W2'], [6, a, 'ND-N', 'ND-W1']].forEach(([i, x, de, hasta]) => { p.etapa(`anillo-${i}`, `Interruptor ${i}`, { igual: 'anillo-1' }); lado(x, de, `CB-R${i}`, `anillo ${i}`, [`DS-R${i}A`, `DS-R${i}B`], hasta); });
  p.etapa('linea-1', 'Línea 1, al nodo norte').columna(110, 'ND-N', circuitoLinea('SRC1', 'línea 1', red('SRC-1', 'Línea 1 (220 kV)', 200)));
  p.etapa('linea-2', 'Línea 2, al nodo sur', { igual: 'linea-1' }).columna(1120, 'ND-S', circuitoLinea('SRC2', 'línea 2', red('SRC-2', 'Línea 2 (220 kV)', 200)), { sube: true });
  p.etapa('trafo-1', 'Trafo 1, al nodo noreste').columna(970, 'ND-E1', circuitoTrafo('OUT1', 'trafo 1', trafo('TR-1', 'Trafo 1 (220/66 kV)', [220, 66], 75), carga('LD-1', 'Carga red 66 kV', 55)));
  p.etapa('trafo-2', 'Trafo 2, al nodo suroeste', { igual: 'trafo-1' }).columna(110, 'ND-W2', circuitoTrafo('OUT2', 'trafo 2', trafo('TR-2', 'Trafo 2 (220/23 kV)', [220, 23], 50), carga('LD-2', 'Carga red 23 kV', 40)));
  p.etapa('linea-3', 'Línea 3, al nodo sureste', { igual: 'linea-1' }).columna(970, 'ND-E2', circuitoLinea('OUT3', 'línea 3', carga('LD-3', 'Línea 3 (220 kV)', 60)));
  p.etapa('linea-4', 'Línea 4, al nodo noroeste', { igual: 'linea-1' }).columna(260, 'ND-W1', circuitoLinea('OUT4', 'línea 4', carga('LD-4', 'Línea 4 (220 kV)', 60)));
  return p.listo();
}

function interruptorYMedio() {
  const p = new Plano({ kv: 220 }), F = p.fondo(0, tramoAnillo('CB-X', 'x', ['a', 'b'])), nodo = { rol: 'nodo-calle', nodo: true }, a = 380, b = 740, calle = (x, de, cbId, n, d, hasta, rol) => p.columna(x, de, tramoAnillo(cbId, n, d, rol, 'secc-calle'), { hasta });
  p.etapa('barras', 'Las dos barras').barra('BB-1', 'Barra 1 (220 kV)', 0, 320, 800).barra('BB-2', 'Barra 2 (220 kV)', 3 * F, 320, 800);
  p.etapa('calle-1', 'Calle 1: tres interruptores').barra('ND-1A', 'Nodo línea 1', F, 60, 430, nodo).barra('ND-1B', 'Nodo trafo 1', 2 * F, 210, 430, nodo);
  calle(a, 'BB-1', 'CB-1', 'superior C1', ['DS-1A', 'DS-1B'], 'ND-1A', 'int-calle'); calle(a, 'ND-1A', 'CB-MID', 'central C1', ['DS-MID-A', 'DS-MID-B'], 'ND-1B', 'int-central'); calle(a, 'ND-1B', 'CB-2', 'inferior C1', ['DS-2A', 'DS-2B'], 'BB-2', 'int-calle');
  p.etapa('calle-2', 'Calle 2', { igual: 'calle-1' }).barra('ND-2A', 'Nodo línea 2', F, 690, 1180, nodo).barra('ND-2B', 'Nodo trafo 2', 2 * F, 690, 1030, nodo);
  calle(b, 'BB-1', 'CB-3', 'superior C2', ['DS-3A', 'DS-3B'], 'ND-2A', 'int-calle'); calle(b, 'ND-2A', 'CB-MID2', 'central C2', ['DS-MID2-A', 'DS-MID2-B'], 'ND-2B', 'int-central'); calle(b, 'ND-2B', 'CB-4', 'inferior C2', ['DS-4A', 'DS-4B'], 'BB-2', 'int-calle');
  p.etapa('llegada', 'Línea 1, a la calle 1').columna(110, 'ND-1A', circuitoLinea('SRC', 'línea 1', red('SRC-1', 'Red 220 kV', 250)));
  p.etapa('trafo-1', 'Trafo 1, a la calle 1').columna(260, 'ND-1B', circuitoTrafo('OUT1', 'trafo 1', trafo('TR-1', 'Trafo 1 (220/66 kV)', [220, 66], 75), carga('LD-1', 'Carga trafo 1 (66 kV)', 50)));
  p.etapa('linea-2', 'Línea 2, a la calle 2', { igual: 'llegada' }).columna(1120, 'ND-2A', circuitoLinea('OUT2', 'línea 2', carga('LD-2', 'Línea 2 (220 kV)', 80)));
  p.etapa('trafo-2', 'Trafo 2, a la calle 2', { igual: 'trafo-1' }).columna(970, 'ND-2B', circuitoTrafo('OUT3', 'trafo 2', trafo('TR-2', 'Trafo 2 (220/23 kV)', [220, 23], 50), carga('LD-3', 'Carga trafo 2 (23 kV)', 40)));
  return p.listo();
}

function dobleInterruptor() {
  const p = new Plano({ kv: 220 }), F = p.fondo(0, tramoAnillo('CB-X', 'x', ['a', 'b'])), nodo = { rol: 'nodo-doble', nodo: true };
  const par = (x, i, n, nd) => { p.barra(nd, `Nodo ${n}`, F, x - 50, x + 210, nodo); p.columna(x, 'BB-1', [ds(`DS-${i}A`, `Secc. barra 1 ${n}`, 'secc-barra'), cb(`CB-${i}A`, `Interruptor B1 ${n}`, 'int-doble'), tc(`${i}A`, `B1 ${n}`), ds(`DS-${i}A-N`, `Secc. nodo B1 ${n}`, 'secc-nodo')], { hasta: nd }); p.columna(x, nd, [ds(`DS-${i}B-N`, `Secc. nodo B2 ${n}`, 'secc-nodo'), tc(`${i}B`, `B2 ${n}`), cb(`CB-${i}B`, `Interruptor B2 ${n}`, 'int-doble'), ds(`DS-${i}B`, `Secc. barra 2 ${n}`, 'secc-barra')], { hasta: 'BB-2' }); };
  p.etapa('barras', 'Las dos barras').barra('BB-1', 'Barra 1 (220 kV)', 0, 60, 1180).barra('BB-2', 'Barra 2 (220 kV)', 2 * F, 60, 1180);
  p.etapa('doble-1', 'Los dos interruptores de la llegada'); par(130, 1, 'llegada', 'ND-1'); p.etapa('llegada', 'Llegada de línea').columna(280, 'ND-1', circuitoLinea('SRC', 'llegada', red('SRC-1', 'Red 220 kV', 250)), { sube: true });
  p.etapa('doble-2', 'Los dos interruptores del trafo 1', { igual: 'doble-1' }); par(510, 2, 'trafo 1', 'ND-2'); const trafos = (s, n, tr, ld) => { const [a, b, c, d] = circuitoTrafo(s, n, tr, ld); return [a, b, { tras: 'BB-2' }, c, d]; };
  p.etapa('trafo-1', 'Salida al trafo 1').columna(660, 'ND-2', trafos('OUT1', 'trafo 1', trafo('TR-1', 'Trafo 1 (220/66 kV)', [220, 66], 75), carga('LD-1', 'Carga red 66 kV', 50)));
  p.etapa('doble-3', 'Los dos interruptores del trafo 2', { igual: 'doble-1' }); par(890, 3, 'trafo 2', 'ND-3');
  p.etapa('trafo-2', 'Salida al trafo 2', { igual: 'trafo-1' }).columna(1040, 'ND-3', trafos('OUT2', 'trafo 2', trafo('TR-2', 'Trafo 2 (220/23 kV)', [220, 23], 50), carga('LD-2', 'Carga red 23 kV', 40)));
  return p.listo();
}

/* ---------- Distribución y compactas ---------- */

function puenteH() {
  const p = new Plano({ kv: 66 }), nodo = { rol: 'nodo-puente', nodo: true };
  p.etapa('nodos', 'Los dos nodos').barra('ND-1', 'Nodo 1 (66 kV)', 0, 60, 430, nodo).barra('ND-2', 'Nodo 2 (66 kV)', 0, 500, 870, nodo);
  p.etapa('linea-1', 'Línea 1').columna(130, 'ND-1', [...cabeza('L1', 'línea 1'), ...puntaLinea('L1', 'línea 1', red('SRC-L1', 'Línea 1 (66 kV)', 60))], { sube: true });
  p.etapa('linea-2', 'Línea 2', { igual: 'linea-1' }).columna(800, 'ND-2', [...cabeza('L2', 'línea 2'), ...puntaLinea('L2', 'línea 2', red('SRC-L2', 'Línea 2 (66 kV)', 60))], { sube: true });
  p.etapa('puente', 'El puente'); enlace(p, [380, 'ND-1', [ds('DS-BR1', 'Secc. puente 1', 'secc-acoplador'), cb('CB-BRIDGE', 'Interruptor de puente', 'int-puente')]], [550, 'ND-2', [ds('DS-BR2', 'Secc. puente 2', 'secc-acoplador'), tc('BRIDGE', 'puente')]]);
  p.etapa('trafo-1', 'Trafo 1').columna(210, 'ND-1', circuitoTrafo('T1', 'trafo 1', trafo('TR-1', 'Trafo 1 (66/23 kV)', [66, 23], 30), carga('LD-1', 'Sector A (23 kV)', 22)));
  p.etapa('trafo-2', 'Trafo 2', { igual: 'trafo-1' }).columna(720, 'ND-2', circuitoTrafo('T2', 'trafo 2', trafo('TR-2', 'Trafo 2 (66/23 kV)', [66, 23], 30), carga('LD-2', 'Sector B (23 kV)', 22)));
  return p.listo();
}

function puenteLinea() {
  const p = new Plano({ kv: 66 }), nodo = { rol: 'nodo-puente', nodo: true };
  p.etapa('nodos', 'Los dos nodos').barra('ND-1', 'Nodo 1 (66 kV)', 0, 60, 430, nodo).barra('ND-2', 'Nodo 2 (66 kV)', 0, 500, 870, nodo);
  p.etapa('linea-1', 'Línea 1').columna(130, 'ND-1', circuitoLinea('L1', 'línea 1', red('SRC-1', 'Línea 1 (66 kV)', 60)), { sube: true });
  p.etapa('linea-2', 'Línea 2', { igual: 'linea-1' }).columna(800, 'ND-2', circuitoLinea('L2', 'línea 2', red('SRC-2', 'Línea 2 (66 kV)', 60)), { sube: true });
  p.etapa('puente', 'El puente de líneas'); enlace(p, [380, 'ND-1', [ds('DS-TIE-A', 'Secc. puente 1', 'secc-acoplador'), cb('CB-LINE-TIE', 'Interruptor de puente', 'int-puente')]], [550, 'ND-2', [ds('DS-TIE-B', 'Secc. puente 2', 'secc-acoplador'), tc('LINE-TIE', 'puente')]]);
  p.etapa('trafo-1', 'Trafo 1, con su interruptor').columna(210, 'ND-1', [...cabeza('T1', 'trafo 1'), ...puntaTrafo('T1', 'trafo 1', trafo('TR-1', 'Trafo 1 (66/23 kV)', [66, 23], 30), carga('LD-1', 'Alimentador 1 (23 kV)', 22))]);
  p.etapa('trafo-2', 'Trafo 2, con su interruptor', { igual: 'trafo-1' }).columna(720, 'ND-2', [...cabeza('T2', 'trafo 2'), ...puntaTrafo('T2', 'trafo 2', trafo('TR-2', 'Trafo 2 (66/23 kV)', [66, 23], 30), carga('LD-2', 'Alimentador 2 (23 kV)', 22))]);
  return p.listo();
}

/** Celdas de media tensión. El interruptor se extrae: no hay seccionadores. */
const celdaLlegada = (s, n, fin) => [cb(`CB-${s}`, `Celda ${n}`, 'celda-llegada'), tc(s, n), tp(s, n), pr(s, n), fin];
const celdaSalida = (s, n, fin) => [cb(`CB-${s}`, `Celda ${n}`, 'celda-salida'), tc(s, n), es(s, n), fin];

function dobleRadial() {
  const p = new Plano({ kv: 23 });
  p.etapa('barras', 'Las dos semibarras').barra('BB-1', 'Semibarra 1 (23 kV)', 0, 60, 430).barra('BB-2', 'Semibarra 2 (23 kV)', 0, 500, 870);
  p.etapa('llegada-1', 'Llegada 1').columna(130, 'BB-1', celdaLlegada('SRC1', 'llegada 1', red('SRC-1', 'Alimentador principal 1', 20)), { sube: true });
  p.etapa('salida-1', 'Salida al hospital').columna(210, 'BB-1', celdaSalida('LD1', 'hospital', carga('LD-1', 'Hospital (23 kV)', 8)));
  p.etapa('llegada-2', 'Llegada 2', { igual: 'llegada-1' }).columna(800, 'BB-2', celdaLlegada('SRC2', 'llegada 2', red('SRC-2', 'Alimentador principal 2', 20)), { sube: true });
  p.etapa('salida-2', 'Salida urbana', { igual: 'salida-1' }).columna(720, 'BB-2', celdaSalida('LD2', 'urbana', carga('LD-2', 'Carga urbana (23 kV)', 10)));
  p.etapa('ats', 'Enlace con transferencia automática'); enlace(p, [380, 'BB-1', [cb('CB-ATS', 'Enlace automático (N.A.)', 'enlace-ats', ABIERTO)]], [550, 'BB-2', [tc('ATS', 'enlace')]]);
  return p.listo();
}

function bucleAbierto() {
  const p = new Plano({ kv: 23 }), lbs = (id, name, rol, o = {}) => ds(id, name, rol, { properties: { loadBreak: true }, ...o }), ct = (x, i, mw) => p.columna(x, `BB-CT${i}`, [cb(`CB-T${i}`, `Protección CT ${i}`, 'proteccion-ct'), tc(`T${i}`, `CT ${i}`), trafo(`TR-${i}`, `CT ${i} (23/0.4 kV)`, [23, 0.4], 2), carga(`LD-${i}`, `Consumo BT ${i}`, 1.5)]);
  const cabecera = (x, i, s, n, secc, fuente) => p.columna(x, `BB-CT${i}`, [lbs(secc, `Secc. bajo carga a ${n}`, 'secc-bucle'), tc(s, n), cb(`CB-${s}`, `Celda ${n}`, 'celda-llegada'), fuente], { sube: true });
  p.etapa('ct-1', 'Centro de transformación 1').barra('BB-CT1', 'Barra CT 1 (23 kV)', 0, 60, 430, { rol: 'barra-ct' }); ct(210, 1);
  p.etapa('cabecera', 'Alimentador desde la cabecera'); cabecera(130, 1, 'MAIN', 'cabecera', 'DS-CT1-A', red('SRC-1', 'Subestación cabecera', 10));
  p.etapa('ct-2', 'Centro de transformación 2', { igual: 'ct-1' }).barra('BB-CT2', 'Barra CT 2 (23 kV)', 0, 500, 870, { rol: 'barra-ct' }); ct(720, 2);
  p.etapa('retorno', 'Alimentador de retorno', { igual: 'cabecera' }); cabecera(800, 2, 'RET', 'retorno', 'DS-CT2-B', red('SRC-2', 'Subestación retorno', 10));
  p.etapa('frontera', 'Cable entre los dos centros'); enlace(p, [380, 'BB-CT1', [lbs('DS-CT1-B', 'Secc. bajo carga a CT 2', 'secc-bucle')]], [550, 'BB-CT2', [lbs('DS-OPEN', 'Punto frontera (N.A.)', 'frontera', ABIERTO)]]);
  return p.listo();
}

function gis() {
  const p = new Plano({ kv: 110, gis: true }), B = ['BB-GIS-1', 'BB-GIS-2'];
  p.etapa('barras', 'Las dos barras encapsuladas').barra('BB-GIS-1', 'Barra GIS 1 (110 kV)', 0, 60, 1130, { rol: 'barra-gis' }).barra('BB-GIS-2', 'Barra GIS 2 (110 kV)', 104, 60, 1130, { rol: 'barra-gis' });
  p.etapa('acoplador', 'Acoplador de barras'); acoplador(p, 180, B);
  const cable = (x, i, elegida) => { const s = `SRC${i}`, n = `cable ${i}`, y = selectores(p, x, s, n, B, { sube: true, elegida }); p.columna(x, null, [...cabeza(s, n).slice(1), ds(`DS-${s}-L`, `Secc. ${n}`, 'secc-linea'), es(s, n), tp(s, n), red(`SRC-${i}`, `Cable subterráneo ${i} (110 kV)`, 80, 'llegada-cable')], { sube: true, y }); };
  const salida = (x, i, elegida, ld, mw) => { const s = `OUT${i}`, n = `trafo ${i}`, y = selectores(p, x, s, n, B, { elegida }); p.columna(x, null, [...cabeza(s, n).slice(1), es(s, n), trafo(`TR-${i}`, `Trafo ${i} (110/23 kV)`, [110, 23], 60), carga(`LD-${i}`, ld, mw)], { y }); };
  p.etapa('cable-1', 'Llegada del cable 1'); cable(330, 1, 1); p.etapa('trafo-1', 'Salida al trafo 1'); salida(530, 1, 1, 'Centro (23 kV)', 40);
  p.etapa('cable-2', 'Llegada del cable 2', { igual: 'cable-1' }); cable(740, 2, 2); p.etapa('trafo-2', 'Salida al trafo 2', { igual: 'trafo-1' }); salida(940, 2, 2, 'Sector norte (23 kV)', 40);
  return p.listo();
}

/* ---------- Generación e industria ---------- */

/** Lado de alta de un parque: lo que va entre el transformador elevador y la red, que tiene tensión aunque el parque esté detenido. */
const evacuacion = (s, kv, name, mw) => [pr('GSU', 'elevador', 'pararrayos-trafo'), cb(`CB-${s}`, 'Interruptor de inyección', 'int-inyeccion'), tc(s, 'inyección'), ...puntaLinea(s, 'línea de evacuación', carga('LD-GRID', name, mw, 'inyeccion', { properties: { grid: true } }))];

function colectoraSolar() {
  const p = new Plano({ kv: 23 });
  p.etapa('barra', 'Barra colectora').barra('BB-COL', 'Barra colectora (23 kV)', 0, 60, 620);
  p.etapa('campo-1', 'Campo solar 1').columna(130, 'BB-COL', celdaSalida('PV1', 'campo 1', red('PV-1', 'Campo solar 1', 12, 'campo-solar')), { sube: true });
  p.etapa('campo-2', 'Campo solar 2', { igual: 'campo-1' }).columna(340, 'BB-COL', celdaSalida('PV2', 'campo 2', red('PV-2', 'Campo solar 2', 12, 'campo-solar')), { sube: true });
  p.etapa('campo-3', 'Campo solar 3', { igual: 'campo-1' }).columna(550, 'BB-COL', celdaSalida('PV3', 'campo 3', red('PV-3', 'Campo solar 3', 12, 'campo-solar')), { sube: true });
  p.etapa('elevador', 'Transformador elevador').columna(340, 'BB-COL', [cb('CB-GSU', 'Celda del elevador', 'celda-elevador'), tc('GSU', 'elevador'), trafo('TR-GSU', 'Trafo elevador (23/110 kV)', [23, 110], 40), ...evacuacion('GRID', 110, 'Red 110 kV', 35)]);
  return p.listo();
}

function parqueEolico() {
  const p = new Plano({ kv: 33 });
  p.etapa('barra', 'Barra colectora').barra('BB-WIND', 'Barra colectora (33 kV)', 0, 60, 620);
  p.etapa('circuito-1', 'Circuito de aerogeneradores 1').columna(130, 'BB-WIND', celdaSalida('W1', 'circuito 1', red('WTG-1', 'Aerogeneradores, circuito 1', 45, 'aerogeneradores')), { sube: true });
  p.etapa('circuito-2', 'Circuito de aerogeneradores 2', { igual: 'circuito-1' }).columna(340, 'BB-WIND', celdaSalida('W2', 'circuito 2', red('WTG-2', 'Aerogeneradores, circuito 2', 45, 'aerogeneradores')), { sube: true });
  p.etapa('statcom', 'Compensación reactiva').columna(550, 'BB-WIND', [cb('CB-COMP', 'Celda del STATCOM', 'celda-statcom'), tc('COMP', 'STATCOM'), es('COMP', 'STATCOM'), carga('LD-COMP', 'STATCOM (33 kV)', 15, 'statcom', { properties: { reactive: true } })], { sube: true });
  p.etapa('elevador', 'Transformador elevador').columna(340, 'BB-WIND', [cb('CB-MV', 'Celda del elevador', 'celda-elevador'), tc('MV', 'elevador'), trafo('TR-WIND', 'Trafo elevador (33/220 kV)', [33, 220], 100), ...evacuacion('HV', 220, 'Red 220 kV', 80)]);
  return p.listo();
}

function industrialPesada() {
  const p = new Plano({ kv: 23 }), grupo = (x, i, bb) => p.columna(x, bb, [cb(`CB-BT${i}`, `Celda trafo ${i}`, 'celda-trafo'), tc(`BT${i}`, `trafo ${i} MT`), trafo(`TR-${i}`, `Trafo reductor ${i} (220/23 kV)`, [220, 23], 80), pr(`T${i}`, `trafo ${i}`, 'pararrayos-trafo'), tc(`U${i}`, `línea ${i}`), cb(`CB-U${i}`, `Interruptor línea ${i}`), ...puntaLinea(`U${i}`, `línea ${i}`, red(`SRC-UTIL${i}`, `Línea ${i} (220 kV)`, 150))], { sube: true });
  p.etapa('barras', 'Las dos barras de 23 kV').barra('BB-MV1', 'Barra molienda (23 kV)', 0, 60, 430).barra('BB-MV2', 'Barra flotación (23 kV)', 0, 500, 870);
  p.etapa('grupo-1', 'Línea y trafo 1'); grupo(170, 1, 'BB-MV1'); p.etapa('grupo-2', 'Línea y trafo 2', { igual: 'grupo-1' }); grupo(760, 2, 'BB-MV2');
  p.etapa('enlace', 'Enlace entre barras'); enlace(p, [380, 'BB-MV1', [cb('CB-TIE-MV', 'Celda de enlace', 'celda-enlace')]], [550, 'BB-MV2', [tc('TIE-MV', 'enlace')]]);
  p.etapa('molino', 'Molino SAG').columna(210, 'BB-MV1', celdaSalida('SAG', 'molino SAG', carga('LD-SAG', 'Molino SAG', 35))); p.etapa('flotacion', 'Planta de flotación', { igual: 'molino' }).columna(720, 'BB-MV2', celdaSalida('FLOT', 'flotación', carga('LD-FLOT', 'Planta de flotación', 28)));
  return p.listo();
}

function centroDeDatos() {
  const p = new Plano({ kv: 23 }), sala = (id, name) => carga(id, name, 15, 'carga-doble', { dualFeed: true });
  const caminos = [cb('CB-A1', 'Celda A, sala 1', 'celda-camino'), sala('LD-IT-A', 'Sala 1, doble fuente'), cb('CB-B1', 'Celda B, sala 1', 'celda-camino')], F = p.fondo(0, caminos);
  p.etapa('sistema-a', 'Sistema A').barra('BB-DC-A', 'Barra A (23 kV)', 0, 60, 560, { rol: 'barra-a' });
  p.columna(140, 'BB-DC-A', [cb('CB-GRID-A', 'Celda red A', 'celda-llegada'), tc('GRID-A', 'red A'), tp('GRID-A', 'red A'), red('SRC-GRID-A', 'Red pública A (23 kV)', 40, 'llegada-cable')], { sube: true }).columna(330, 'BB-DC-A', [cb('CB-GEN-A', 'Celda grupo A', 'celda-generador', ABIERTO), tc('GEN-A', 'grupo A'), red('GEN-A', 'Grupo diésel A', 40, 'generador', ABIERTO)], { sube: true });
  p.etapa('sistema-b', 'Sistema B', { igual: 'sistema-a' }).barra('BB-DC-B', 'Barra B (23 kV)', F, 60, 560, { rol: 'barra-b' });
  p.columna(140, 'BB-DC-B', [cb('CB-GRID-B', 'Celda red B', 'celda-llegada'), tc('GRID-B', 'red B'), tp('GRID-B', 'red B'), red('SRC-GRID-B', 'Red pública B (23 kV)', 40, 'llegada-cable')]).columna(330, 'BB-DC-B', [cb('CB-GEN-B', 'Celda grupo B', 'celda-generador', ABIERTO), tc('GEN-B', 'grupo B'), red('GEN-B', 'Grupo diésel B', 40, 'generador', ABIERTO)]);
  p.etapa('sala-1', 'Sala de servidores 1').columna(240, 'BB-DC-A', caminos, { hasta: 'BB-DC-B' });
  p.etapa('sala-2', 'Sala de servidores 2', { igual: 'sala-1' }).columna(460, 'BB-DC-A', [cb('CB-A2', 'Celda A, sala 2', 'celda-camino'), sala('LD-IT-B', 'Sala 2, doble fuente'), cb('CB-B2', 'Celda B, sala 2', 'celda-camino')], { hasta: 'BB-DC-B' });
  return p.listo();
}

export const PLANTILLAS = Object.freeze({
  SINGLE_BUS: barraSimple, MAIN_TRANSFER: principalTransferencia, SECTIONALIZED_BUS: barraSeccionada, DOUBLE_BUS_SINGLE_BREAKER: dobleBarra, DOUBLE_BUS_TRANSFER: dobleBarraTransferencia,
  RING_BUS: anillo4, RING_BUS_6CB: anillo6, BREAKER_AND_A_HALF: interruptorYMedio, DOUBLE_BUS_DOUBLE_BREAKER: dobleInterruptor,
  H_SCHEME_BRIDGE: puenteH, LINE_BRIDGE: puenteLinea, DUAL_RADIAL: dobleRadial, OPEN_RING_DISTRIBUTION: bucleAbierto, GIS_COMPACT: gis,
  SOLAR_PV_COLLECTOR: colectoraSolar, WIND_FARM_EVACUATION: parqueEolico, HEAVY_INDUSTRIAL: industrialPesada, MISSION_CRITICAL_DATA_CENTER: centroDeDatos
});
