/**
 * Consecuencias - SubstationTopologySim
 * Qué provoca cada pieza que se dejó fuera. No es un texto fijo: se arma la red sin ella, se simula la falla o el trabajo que la necesitaba, y se
 * cuenta lo que pasó. Por eso el mismo equipo dice una cosa en una barra simple y otra en un anillo.
 */

import { ComponentType as T, OperationalState, isPassThrough } from '../model/components.js';
import { NetworkModel } from '../model/network-model.js';
import { TopologyValidator } from '../model/topology-validator.js';
import { aislamiento, despeje, enSerie, esFuenteViva, mapaDe, tramo } from '../model/nodos.js';
import { PAPELES } from './papeles.js';
import { fallar, lista, probando, sinServicio, vecinosDe } from './comun.js';

const { OPEN, CLOSED, OUT_OF_SERVICE } = OperationalState;
const PUNTAS = [T.BUSBAR, T.TRANSFORMER, T.FEEDER_LOAD, T.SOURCE], GENERAN = ['campo-solar', 'aerogeneradores', 'generador'];
const varios = (l, uno, mas) => (l.length > 1 ? mas : uno);
/** Los equipos en el orden en que se montaron, que es como se leen en el patio. */
const enOrden = (guia, l) => [...l].sort((a, b) => guia.orden.get(a.id) - guia.orden.get(b.id));

/**
 * @param {import('./montaje.js').Montaje} guia
 * @param {string} id La pieza que falta
 * @returns {{ titulo: string, texto: string, marca: string|null, nota: string, obligatoria: boolean, escena: { components: Array<Object>, connections: Array<Object> } }}
 *   marca: el equipo donde se ve; nota: lo que dice su letrero
 */
export function consecuencia(guia, id) {
  const comp = guia.equipo(id), rol = guia.rol.get(id), m = new NetworkModel(); m.load(guia.enServicio());
  const cb = guia.interruptorDe(id), base = new Set(sinServicio(m).map((c) => c.id)), x = { guia, m, id, comp, rol, cb: cb && m.getComponent(cb), caidas: () => sinServicio(m).filter((c) => !base.has(c.id)) };
  const { texto, marca = x.cb?.id || vecinosDe(guia.plantilla, id).find((c) => m.getComponent(c.id) && c.type !== T.BUSBAR)?.id || null, nota = '' } = casoDe(x);
  return { titulo: `Sin «${comp.name}»`, texto, marca, nota, obligatoria: guia.obligatoria(id), escena: { components: m.getAllComponents(), connections: m.getAllConnections() } };
}

function casoDe(x) {
  const { guia, id, comp, rol } = x, par = guia.par(id);
  if (comp.type === T.CIRCUIT_BREAKER) return { texto: `${PAPELES[rol].falta} Así no se puede poner en servicio.`, marca: vecinosDe(guia.plantilla, id).find((c) => x.m.getComponent(c.id) && c.type !== T.BUSBAR)?.id || null };
  if (par && guia.omitidas.has(par)) return { texto: 'Sin ninguno de los dos selectores, este paño no llega a ninguna barra. Así no se puede poner en servicio.' };
  if (comp.type === T.CURRENT_TRANSFORMER) return sinTC(x);
  if (comp.type === T.VOLTAGE_TRANSFORMER) return sinTP(x);
  if (comp.type === T.EARTH_SWITCH) return sinTierra(x);
  if (rol === 'pararrayos-trafo') return sinPararrayosTrafo(x);
  if (rol === 'pararrayos-linea') return sinPararrayosLinea(x);
  if (rol === 'secc-salida') return sinSalida(x);
  if (rol === 'secc-transferencia') return sinTransferencia(x);
  if (rol === 'selector-1' || rol === 'selector-2') return sinSelector(x);
  if (rol === 'secc-bucle' || rol === 'frontera') return sinBucle(x);
  if (guia.hueco(id)) return { texto: 'El acoplador no llega a la barra de transferencia, y sin él nadie la energiza. Ningún interruptor puede salir a mantenimiento sin cortar su circuito.' };
  return enSerie(guia.plantilla, comp).some((c) => c.type === T.CIRCUIT_BREAKER) ? sinCorte(x) : sinRetiro(x);
}

/* ---------- Protección y medida ---------- */

/** El interruptor no se entera de la falla. Se elige el lado donde más daño hace que no abra. */
function sinTC(x) {
  const { guia, m, cb } = x; if (!cb) return { texto: PAPELES.tc.falta }; const antes = enUso(x);
  const ciegos = guia.ciegos, sano = new Set([...ciegos].filter((q) => q !== cb.id)), ids = (l) => new Set(l.map((c) => c.id));
  const casos = ladosDe(m, cb).filter((c) => despeje(m, c.id, sano).aportan.some((q) => q.id === cb.id)).map((c) => { const con = ids(perdidasSi(m, c.id, sano)); return { c, demas: perdidasSi(m, c.id, ciegos).filter((q) => !con.has(q.id)) }; });
  const gana = (q) => q.demas.length * 10 + (q.c.type === T.BUSBAR ? 0 : 1), { c, demas } = casos.sort((a, b) => gana(b) - gana(a))[0] || {}; if (!c) return { texto: PAPELES.tc.falta };
  const { aportan, sinDespejar } = fallar(m, c.id, ciegos), generan = sinDespejar.filter((s) => GENERAN.includes(guia.rol.get(s.id))), lineas = sinDespejar.filter((s) => !generan.includes(s)), frases = [`${antes}Cortocircuito en «${c.name}». «${cb.name}» no abre: sin su TC, el relé no ve la corriente.`];
  if (aportan.length) frases.push(`La ${varios(aportan, 'despeja', 'despejan')} ${lista(enOrden(guia, aportan))}, más atrás.`);
  if (lineas.length) frases.push(aportan.length ? `Y por ${lista(lineas)} la corta recién el otro extremo.` : `En esta subestación no la corta nadie: lo hace recién el otro extremo de ${lista(lineas)}.`);
  if (generan.length) frases.push(`${lista(generan)} la ${varios(generan, 'sigue alimentando hasta que se detiene', 'siguen alimentando hasta que se detienen')}.`);
  const red = demas.some((q) => q.properties.grid);
  frases.push(red ? 'Y el parque completo deja de entregar energía.' : demas.length ? `${varios(demas, 'Se queda', 'Se quedan')} sin servicio ${lista(demas)}, que no ${varios(demas, 'tenía', 'tenían')} nada que ver.` : 'La falla dura mucho más, y el daño también.');
  return { texto: frases.join(' '), marca: c.id, nota: 'Cortocircuito' };
}

/** Un interruptor que normalmente está abierto se juzga cuando hace falta: reemplazando a otro, o alimentando desde el respaldo. */
function enUso({ guia, m, cb }) {
  if (cb.operationalState === CLOSED) return ''; const propia = enSerie(m, cb).find((c) => c.type === T.SOURCE), barra = ladosDe(m, cb).find((c) => c.type === T.BUSBAR), vivos = (c) => TopologyValidator.analyze(m).energizedComponentIds.has(c.id);
  // Si los dos lados tienen tensión, se pierde la red de uno de ellos
  if (propia || ladosDe(m, cb).every(vivos)) { const [quien] = despeje(m, barra.id).aportan, red = quien && [...enSerie(m, quien), ...tramo(m, quien).bordes].find((c) => c.type === T.SOURCE); if (quien) m.updateComponent(quien.id, { operationalState: OPEN }); if (red) m.updateComponent(red.id, { operationalState: OPEN }); }
  if (propia) m.updateComponent(propia.id, { operationalState: CLOSED }); m.updateComponent(cb.id, { operationalState: CLOSED });
  return { 'celda-generador': 'Se cortó la red, y este sistema trabaja con el grupo. ', 'enlace-ats': 'Se cortó una red, y el enlace alimenta las dos semibarras. ', 'acoplador-transferencia': 'El acoplador está reemplazando a otro interruptor. ' }[guia.rol.get(cb.id)] || '';
}

function sinTP({ guia, comp }) {
  const punta = [...tramo(guia.plantilla, comp).bordes, ...enSerie(guia.plantilla, comp)].find((c) => [T.SOURCE, T.FEEDER_LOAD].includes(c.type)), r = punta && guia.rol.get(punta.id);
  if (guia.clave === 'DUAL_RADIAL') return { texto: 'Se corta esta red y nadie se entera: la transferencia automática mira justo este TP. La semibarra queda a oscuras hasta que alguien llegue a operarla.' };
  if (guia.clave === 'MISSION_CRITICAL_DATA_CENTER') return { texto: 'Se corta esta red y nadie se entera: el grupo electrógeno parte cuando este TP avisa que no hay tensión. Este sistema se queda sin respaldo.' };
  if (r === 'inyeccion') return { texto: 'No hay con qué medir la energía que se entrega, y sin medida no se cobra. Tampoco se sabe si la línea tiene tensión antes de cerrar.' };
  if (r === 'salida') return { texto: 'Esta línea puede tener tensión desde el otro extremo, y aquí no hay cómo saberlo. Conectarla fuera de fase es un cortocircuito.' };
  const fuentes = guia.plantilla.getAllComponents().filter((c) => c.type === T.SOURCE && guia.rol.get(c.id) !== 'generador').length;
  return { texto: fuentes > 1 ? 'La subestación ya tiene tensión por otra línea. Antes de unirlas hay que saber si están en fase, y sin este TP no se puede. Si no lo están, cerrar es un cortocircuito.' : 'Vas a poner en servicio la subestación y no hay cómo saber si la línea tiene tensión, ni cuánta. Tampoco se puede medir la energía que entra.' };
}

/* ---------- Sobretensiones y tierra ---------- */

function sinPararrayosTrafo({ guia, m, id, comp, caidas }) {
  const tr = [...vecinosDe(guia.plantilla, id), ...tramo(guia.plantilla, comp).bordes].find((c) => c.type === T.TRANSFORMER); fallar(m, tr.id, guia.ciegos);
  return { texto: `Cae un rayo en la línea. La onda llega entera a «${tr.name}» y perfora su aislación.${perdidas(guia, caidas())} Un transformador de poder no se repone en días: toma meses.`, marca: tr.id, nota: 'Dañado' };
}
function sinPararrayosLinea({ guia, m, comp, caidas }) {
  const { dentro, bordes } = tramo(guia.plantilla, comp), v = [...dentro.filter((c) => c.type === T.VOLTAGE_TRANSFORMER), ...dentro, ...bordes].find((c) => m.getComponent(c.id) && c.type !== T.BUSBAR), { abren, sinDespejar } = fallar(m, v.id, guia.ciegos), lejos = sinDespejar.length ? ` ${abren.length ? 'Y por la línea la' : 'La'} corta el otro extremo.` : '';
  return { texto: `Cae un rayo en la línea y la onda entra completa al patio. Salta por «${v.name}», el aislador más débil, y queda en cortocircuito.${abren.length ? ` ${varios(abren, 'Abre', 'Abren')} ${lista(enOrden(guia, abren))}.` : ''}${lejos}${perdidas(guia, caidas())}`, marca: v.id, nota: 'Cortocircuito' };
}
function sinTierra({ guia, id, comp, m }) {
  const marca = vecinosDe(guia.plantilla, id).find((c) => m.getComponent(c.id))?.id || null, sol = [...enSerie(guia.plantilla, comp)].some((c) => guia.rol.get(c.id) === 'campo-solar');
  if (comp.properties.enclosure === 'GIS') return { texto: 'Hay que trabajar en este tramo. En una GIS el conductor va dentro del tubo, y no hay dónde colgar una tierra portátil. Sin esta cuchilla no se puede intervenir.', marca };
  if (sol) return { texto: 'Hay que reparar el cable de este campo. La celda está extraída, pero con sol los paneles le siguen dando tensión desde el otro lado. Sin cuchilla, alguien tiene que colgar tierras portátiles a mano.', marca };
  return { texto: 'Hay que trabajar en este tramo. Está cortado y separado, pero lo que corre al lado le induce tensión. Sin cuchilla, alguien tiene que colgar tierras portátiles a mano. La norma lo permite, y es la parte más peligrosa del trabajo.', marca };
}

/* ---------- Seccionadores ---------- */

/** Se quiere intervenir el interruptor, y por este lado no hay cómo separarlo. */
function sinCorte({ guia, m, comp, cb, caidas }) {
  if (!cb) return { texto: PAPELES[guia.rol.get(comp.id)].falta };
  // Se abre, se separa con lo que sí está puesto y, si al otro lado de un transformador hay una celda, se extrae
  m.updateComponent(cb.id, { operationalState: OPEN }); guia.seccionadoresDe(cb.id).filter((c) => m.getComponent(c.id)).forEach((c) => m.updateComponent(c.id, { operationalState: OPEN }));
  zonaDe(m, cb).filter((c) => c.properties.withdrawable).forEach((c) => m.updateComponent(c.id, { operationalState: OUT_OF_SERVICE }));
  const inicio = `Hay que intervenir «${cb.name}». Lo abres, y`, otro = alOtroLado(guia.plantilla, comp, cb);
  if (!aislamiento(m, cb.id).vivos.length) return { texto: otro && guia.rol.get(otro.id) === 'salida' ? `${inicio} queda unido a una línea que puede tener tensión desde el otro extremo. Nadie lo puede tocar sin pedir que la corten allá.` : `${inicio} hacia ${otro ? `«${otro.name}»` : 'un lado'} no queda un corte a la vista. Si esa parte recibe tensión, la recibe también el interruptor. Nadie puede trabajar así.`, nota: 'Sin corte a la vista' };
  const nota = 'Un borne vivo', { energizedComponentIds: vivos } = TopologyValidator.analyze(m), zona = zonaDe(m, cb).filter((c) => vivos.has(c.id) && ![T.DISCONNECTOR, T.CIRCUIT_BREAKER].includes(c.type)), lineas = zona.filter(esFuenteViva), apagar = [T.BUSBAR, T.TRANSFORMER].map((t) => zona.filter((c) => c.type === t)).find((l) => l.length) || [];
  if (lineas.length && !zona.some((c) => c.type === T.BUSBAR)) return { texto: `${inicio} sigue con tensión por un lado. Para tocarlo hay que pedir que corten ${lista(lineas)} en el otro extremo.`, nota };
  const ya = new Set(caidas().map((c) => c.id)), cargas = probando(m, () => { zona.forEach((c) => { c.operationalState = OUT_OF_SERVICE; }); return caidas().filter((c) => !ya.has(c.id)); });
  const costo = cargas.some((c) => c.properties.grid) ? ', y el parque deja de entregar energía.' : cargas.length ? `, y ${varios(cargas, 'queda', 'quedan')} sin servicio ${lista(cargas)}.` : `. ${ya.size ? 'Nadie más' : 'Nadie'} queda sin servicio, pero la subestación trabaja sin respaldo mientras tanto.`;
  return { texto: `${inicio} sigue con tensión por un lado. Para tocarlo hay que apagar ${lista(apagar)}${costo}`, nota };
}

/** El circuito llega a un nodo entre dos interruptores. Sin su seccionador no se puede retirar, y ellos no se pueden volver a cerrar. */
function sinRetiro({ guia, m, comp, rol, caidas }) {
  const fin = alOtroLado(guia.plantilla, comp, null), nodo = vecinosDe(guia.plantilla, comp.id).find((c) => c.type === T.BUSBAR), { abren } = fallar(m, fin.id, guia.ciegos), linea = rol !== 'secc-circuito', demas = caidas().filter((c) => c.id !== fin.id && !enSerie(m, c).some((q) => q.id === fin.id));
  // Si la línea era la única que traía energía no abre nadie: lo que queda es un nodo unido a una línea que puede volver a tener tensión
  if (!abren.length) return { texto: `Hay que trabajar en «${nodo.name}», y queda unido a la línea. Ella puede recibir tensión desde el otro extremo, así que nadie lo toca sin pedir que la corten allá.`, marca: nodo.id, nota: 'Sin corte a la vista' };
  return { texto: `${linea ? `Se corta «${fin.name}» y hay que repararla` : `Falla «${fin.name}»`}. ${varios(abren, 'Abre', 'Abren')} ${lista(enOrden(guia, abren))}, y sin este seccionador no se ${varios(abren, 'puede', 'pueden')} volver a cerrar: ${varios(abren, 'daría', 'darían')} tensión a ${linea ? 'quienes trabajan en la línea' : 'un equipo dañado'}. Mientras tanto se pierde ese camino.${perdidas(guia, demas)}`, marca: fin.id, nota: 'Fuera de servicio' };
}

function sinSalida({ guia, m, id, cb }) {
  if (!cb) return { texto: PAPELES['secc-salida'].falta };
  // El circuito ya pasó a la barra de transferencia: el acoplador la energiza y el interruptor quedó abierto
  const abre = (c) => c && m.getComponent(c) && m.updateComponent(c, { operationalState: OPEN }), cierra = (c) => c && m.getComponent(c) && m.updateComponent(c, { operationalState: CLOSED }), conRol = (r, e = null) => [...guia.rol].filter(([q, w]) => w === r && (!e || guia.deEtapa.get(q) === e)).map(([q]) => q);
  const tie = [...conRol('acoplador-transferencia'), ...conRol('acoplador-doble')][0]; guia.seccionadoresDe(tie).forEach((c) => (guia.normal(c) === OPEN || c.id === guia.seccionadoresDe(tie)[0].id || guia.seccionadoresDe(tie).length < 3 ? cierra(c.id) : abre(c.id))); cierra(tie);
  cierra(conRol('secc-transferencia', guia.deEtapa.get(id))[0]); abre(cb.id); guia.seccionadoresDe(cb.id).forEach((c) => abre(c.id));
  return { texto: `Sale a mantenimiento «${cb.name}», y su circuito pasa por la barra de transferencia. Pero el interruptor quedó unido a ese camino: está abierto, y aun así un borne tiene tensión. O no lo tocas, o apagas el circuito.`, nota: 'Un borne vivo' };
}
function sinTransferencia({ guia, m, cb, caidas }) {
  if (!cb) return { texto: PAPELES['secc-transferencia'].falta }; m.updateComponent(cb.id, { operationalState: OPEN });
  return { texto: `Hay que mantener «${cb.name}». Su circuito no llega a la barra de transferencia, así que la única forma es cortarlo.${perdidas(guia, caidas())}`, nota: 'Hay que cortarlo' };
}
function sinSelector({ guia, m, id, cb, caidas }) {
  const barra = vecinosDe(guia.plantilla, id).find((c) => c.type === T.BUSBAR), otra = vecinosDe(guia.plantilla, guia.par(id)).find((c) => c.type === T.BUSBAR); if (cb) m.updateComponent(cb.id, { operationalState: OPEN });
  return { texto: `Hay que mantener «${otra.name}», y los circuitos se pasan a la otra. Este no puede: no tiene cómo llegar a «${barra.name}». Se corta mientras dure el trabajo.${perdidas(guia, caidas())}`, nota: 'Hay que cortarlo' };
}
/** Distribución: el cable entre dos centros. */
function sinBucle({ guia, m, comp, rol, caidas }) {
  const tc = [...tramo(guia.plantilla, comp).dentro, ...enSerie(guia.plantilla, comp)].find((c) => c.type === T.CURRENT_TRANSFORMER);
  if (rol === 'frontera') { const cable = m.getAllComponents().find((c) => c.type === T.CURRENT_TRANSFORMER && enSerie(m, c).some((q) => guia.rol.get(q.id) === 'celda-llegada')), { abren } = fallar(m, cable.id, guia.ciegos); return { texto: `El bucle quedó cerrado. Falla el cable que llega a un centro, y la corriente le entra por los dos lados: ${varios(abren, 'abre', 'abren')} ${lista(enOrden(guia, abren))}.${perdidas(guia, caidas())}`, marca: cable.id, nota: 'Cable dañado' }; }
  if (tc && m.getComponent(tc.id)) { const { abren } = fallar(m, tc.id, guia.ciegos); return { texto: `Falla el cable, y ${varios(abren, 'abre', 'abren')} ${lista(abren)}. Aquí no hay cómo separarlo: si entras por el otro lado, alimentas la falla. Hasta que lo reparen, se queda sin servicio ${lista(caidas())}.`, marca: tc.id, nota: 'Cable dañado' }; }
  const ct = vecinosDe(guia.plantilla, comp.id).find((c) => c.type === T.BUSBAR); fallar(m, ct.id, guia.ciegos);
  return { texto: `Falla el cable que une los dos centros. No hay cómo separarlo de «${ct.name}», así que ese centro queda sin servicio hasta que lo reparen.`, marca: ct.id, nota: 'Sin servicio' };
}

/* ---------- Ayudas ---------- */

/** Lo que se quedó sin servicio, en una frase. */
function perdidas(guia, cargas) {
  if (!cargas.length) return ''; if (cargas.some((c) => c.properties.grid)) return ' El parque deja de entregar energía.';
  const todas = guia.plantilla.getAllComponents().filter((c) => c.type === T.FEEDER_LOAD); return cargas.length > 1 && cargas.length === todas.length ? ` Se apaga todo: ${lista(cargas)}.` : ` ${varios(cargas, 'Se queda', 'Se quedan')} sin servicio ${lista(cargas)}.`;
}
/** Cargas que se pierden si falla un equipo, sin tocar la red. */
const perdidasSi = (m, id, ciegos) => probando(m, () => { const { abren, sinDespejar } = despeje(m, id, ciegos); [...abren, ...sinDespejar].forEach((c) => { c.operationalState = OPEN; }); m.getComponent(id).operationalState = OUT_OF_SERVICE; return sinServicio(m); });

/** Lo primero que se encuentra desde un borne: una barra, un transformador o una punta. Pasa por lo que el conductor atraviesa y por lo que cruza diga que sí. */
function primeroDesde(m, comp, terminalId, cruza) {
  const mapa = mapaDe(m), vistos = new Set([terminalId]), cola = [terminalId];
  while (cola.length) for (const x of mapa.ramas.get(cola.shift()) || []) { if (vistos.has(x)) continue; vistos.add(x); cola.push(x); const c = mapa.dueno.get(x); if (c.id === comp.id) continue; if (PUNTAS.includes(c.type)) return c; if (isPassThrough(c.type) || cruza(c)) for (const t of c.terminals) if (!vistos.has(t.id)) { vistos.add(t.id); cola.push(t.id); } }
  return null;
}
/** Lo que hay a cada lado de un interruptor con sus seccionadores como están. */
const ladosDe = (m, cb) => cb.terminals.map((t) => primeroDesde(m, cb, t.id, (c) => c.type === T.DISCONNECTOR && c.operationalState === CLOSED)).filter(Boolean);
/** Lo que un seccionador separa de su interruptor. Sin interruptor, lo que no es el nodo. */
function alOtroLado(m, ds, cb) {
  const l = ds.terminals.map((t) => ({ c: primeroDesde(m, ds, t.id, () => false), cb: cb && llega(m, ds, t.id, cb) })); return (cb ? l.find((q) => !q.cb) : l.find((q) => q.c && !q.c.properties.node && q.c.type !== T.BUSBAR))?.c || null;
}
/** ¿Desde este borne se llega al interruptor sin pasar por otro seccionador ni por una barra? */
function llega(m, ds, terminalId, cb) { const mapa = mapaDe(m), vistos = new Set([terminalId]), cola = [terminalId]; while (cola.length) for (const x of mapa.ramas.get(cola.shift()) || []) { if (vistos.has(x)) continue; vistos.add(x); cola.push(x); const c = mapa.dueno.get(x); if (c.id === cb.id) return true; if (c.id !== ds.id && isPassThrough(c.type)) for (const t of c.terminals) if (!vistos.has(t.id)) { vistos.add(t.id); cola.push(t.id); } } return false; }
/** Lo que hay que dejar sin tensión para tocar un equipo: todo lo unido a él, hasta el primer aparato que se puede abrir. */
function zonaDe(m, comp) {
  const mapa = mapaDe(m), zona = new Map(), vistos = new Set(comp.terminals.map((t) => t.id)), cola = [...vistos];
  while (cola.length) {
    const t = cola.shift(), c = mapa.dueno.get(t), sigue = c.id !== comp.id && ![T.DISCONNECTOR, T.CIRCUIT_BREAKER].includes(c.type); if (c.id !== comp.id) zona.set(c.id, c);
    for (const q of [...(sigue ? TopologyValidator.getInternalConnectedTerminals(c, t).map((w) => w.id) : []), ...(mapa.ramas.get(t) || [])]) if (!vistos.has(q)) { vistos.add(q); cola.push(q); }
  }
  return [...zona.values()];
}
