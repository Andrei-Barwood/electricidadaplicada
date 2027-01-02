/**
 * Papeles - SubstationTopologySim
 * Qué hace cada equipo en su paño, qué pasa si falta y qué punto lo pide. Los textos van por papel y no por equipo: el mismo seccionador dice
 * otra cosa si separa una barra, una línea o un nodo. Los puntos del RPTD se citan leyendo el pliego vigente en el sitio de la SEC.
 */

import { ComponentType as T } from '../model/components.js';

const CORTE = 'RPTD N°10, 5.1.4: corte visible', CELDA = 'RPTD N°10, 5.6.2', INTERRUPTOR = 'RPTD N°10, 5.9.2', MEDIDA = 'RPTD N°10, 5.9.4', RAYOS = 'RPTD N°10, 5.9.5 a';
/** t: título; n: cómo se nombra al ubicarlo; para: su función; falta: qué pasa sin él; norma: dónde está escrito. Sin «falta», la pieza no se puede omitir. */
const papel = (t, n, para, falta = null, norma = null) => ({ t, n, para, falta, norma });

export const PAPELES = Object.freeze({
  /* ---------- Barras y nodos ---------- */
  barra: papel('Barra', 'la barra', 'Es el punto común de los paños: todo lo que se conecta a ella queda a la misma tensión. Son tres tubos de aluminio sobre aisladores, uno por fase.'),
  'barra-transferencia': papel('Barra de transferencia', 'la barra de transferencia', 'Da otro camino a un paño mientras su interruptor está en mantenimiento. El resto del tiempo no tiene tensión.'),
  'barra-gis': papel('Barra encapsulada', 'la barra', 'Cada fase va dentro de un tubo con gas SF6, que aísla mucho más que el aire. Por eso todo cabe en una fracción del terreno.', null, 'RPTD N°10, 5.6.1'),
  'barra-ct': papel('Barra del centro', 'la barra', 'A ella llegan los dos tramos del bucle y el transformador de este centro.'),
  'barra-a': papel('Barra A', 'la barra A', 'Es el primero de dos sistemas completos. Cada uno puede con toda la carga.'),
  'barra-b': papel('Barra B', 'la barra B', 'El segundo sistema no comparte nada con el primero: ni barra, ni red, ni generador. Una falla no pasa de uno al otro.'),
  nodo: papel('Nodo del anillo', 'el nodo', 'Un anillo no tiene barras: cada circuito llega a un tramo corto entre dos interruptores. Si ese tramo falla, se pierde solo su circuito.'),
  'nodo-calle': papel('Nodo de la calle', 'el nodo', 'Aquí se conecta un circuito, entre dos interruptores. Como lo alimentan los dos, cualquiera puede faltar.'),
  'nodo-doble': papel('Nodo del circuito', 'el nodo', 'Junta los dos interruptores de un mismo circuito. Cada uno va a una barra distinta.'),
  'nodo-puente': papel('Nodo', 'el nodo', 'Une una línea, su transformador y el puente hacia el otro lado.'),

  /* ---------- Seccionadores ---------- */
  'secc-barra': papel('Seccionador de barra', 'el seccionador de barra', 'Separa el paño de la barra con un corte que se ve desde el suelo. No corta corriente: se abre después del interruptor, nunca antes.', 'Para trabajar en el interruptor hay que dejar la barra completa sin tensión.', CORTE),
  'secc-linea': papel('Seccionador de línea', 'el seccionador de línea', 'Separa el patio de la línea, que puede tener tensión desde el otro extremo aunque aquí esté todo abierto.', 'El patio queda conectado a una línea que puede estar viva, y nadie puede trabajar en este paño.', CORTE),
  'secc-salida': papel('Seccionador de salida', 'el seccionador de salida', 'Cuando el circuito pasa por la barra de transferencia, deja el interruptor sin tensión por este lado.', 'El interruptor abierto queda con un borne vivo, y nadie lo puede intervenir.', CORTE),
  'secc-transferencia': papel('Seccionador de transferencia', 'el seccionador de transferencia', 'Une el circuito con la barra de transferencia. Está siempre abierto, salvo cuando el interruptor de este paño sale a mantenimiento.', 'Este circuito no se puede transferir: para mantener su interruptor hay que cortarlo.'),
  'secc-acoplador': papel('Seccionador del enlace', 'el seccionador del enlace', 'El interruptor de enlace tiene tensión por sus dos lados. Este lo separa de uno de ellos.', 'Para trabajar en el interruptor de enlace hay que apagar todo lo que está a este lado.', CORTE),
  'secc-anillo': papel('Seccionador del interruptor', 'el seccionador', 'Cada interruptor del anillo lleva uno a cada lado. Así sale a mantenimiento y todo sigue alimentado por el otro camino.', 'El interruptor no se puede separar de su nodo: para trabajar en él hay que cortar el circuito que llega ahí.', CORTE),
  'secc-calle': papel('Seccionador del interruptor', 'el seccionador', 'Cada interruptor de la calle lleva uno a cada lado. Así sale a mantenimiento sin que ningún circuito lo note.', 'El interruptor no se puede separar: para trabajar en él hay que apagar lo que está a este lado.', CORTE),
  'secc-nodo': papel('Seccionador del nodo', 'el seccionador del nodo', 'Separa el interruptor del circuito, que sigue vivo por el interruptor de la otra barra.', 'El interruptor abierto queda con un borne vivo por el otro camino, y nadie lo puede intervenir.', CORTE),
  'secc-circuito': papel('Seccionador del circuito', 'el seccionador del circuito', 'Retira el transformador y deja volver a cerrar los interruptores que lo rodean.', 'Mientras el transformador esté fuera, esos interruptores tienen que quedar abiertos, y se pierde el respaldo.', CORTE),
  'selector-1': papel('Selector de la barra 1', 'el selector de la barra 1', 'Conecta el circuito a la barra 1. Con el acoplador cerrado, este y su par lo cambian de barra sin cortarlo.', 'El circuito queda amarrado a la barra 2: cuando haya que mantenerla, se corta.'),
  'selector-2': papel('Selector de la barra 2', 'el selector de la barra 2', 'Conecta el circuito a la barra 2. Solo uno de los dos selectores queda cerrado; los dos a la vez, únicamente durante el cambio.', 'El circuito queda amarrado a la barra 1: cuando haya que mantenerla, se corta.'),
  'secc-bucle': papel('Seccionador bajo carga', 'el seccionador bajo carga', 'Este sí corta la corriente de carga, porque tiene cámara de corte. Va uno en cada punta del cable, para separar solo el tramo que falló.', 'Cuando falle el cable no habrá cómo separarlo de este centro, que se queda sin servicio hasta repararlo.', 'IEC 62271-103'),
  frontera: papel('Punto frontera, normalmente abierto', 'el punto frontera', 'Deja el bucle abierto, con cada centro alimentado desde su lado. Se cierra cuando falla un tramo, para entrar por el otro.', 'El bucle queda cerrado: las dos subestaciones se unen por este cable, y una falla abre a las dos.', 'IEC 62271-103'),

  /* ---------- Interruptores de alta tensión ---------- */
  interruptor: papel('Interruptor', 'el interruptor', 'Es el único que corta con carga y que despeja un cortocircuito. El relé le da la orden y abre en unas decenas de milisegundos.', 'Nada en este paño puede tomar ni cortar la carga.', INTERRUPTOR),
  acoplador: papel('Interruptor acoplador', 'el acoplador', 'Une las dos barras. Cerrado, las deja a la misma tensión, y un circuito pasa de una a la otra sin cortarse.', 'Las dos barras quedan unidas siempre, y la falla de una se lleva a la otra.', INTERRUPTOR),
  'acoplador-transferencia': papel('Interruptor acoplador', 'el acoplador', 'Energiza la barra de transferencia y reemplaza al interruptor que sale a mantenimiento. Uno solo sirve para todos los paños.', 'La barra de transferencia queda unida a la principal por puros seccionadores: si falla, se lleva todo.', INTERRUPTOR),
  'acoplador-doble': papel('Interruptor acoplador', 'el acoplador', 'Hace dos oficios: une las barras 1 y 2, o energiza la de transferencia. Los dos a la vez, no.', 'Las barras quedan unidas siempre por puros seccionadores, y la falla de una se lleva a las demás.', INTERRUPTOR),
  'int-seccion': papel('Interruptor de sección', 'el interruptor de sección', 'Parte la barra en dos. Si falla una mitad, abre, y la otra sigue en servicio.', 'Una falla en cualquier punto apaga la subestación completa: vuelve a ser una barra simple.', INTERRUPTOR),
  'int-anillo': papel('Interruptor del anillo', 'el interruptor', 'Cada circuito queda entre dos interruptores, y cada interruptor sirve a dos circuitos. Hay tantos interruptores como circuitos.', 'Dos nodos quedan unidos: la falla de un circuito se lleva al del lado.', INTERRUPTOR),
  'int-calle': papel('Interruptor de barra', 'el interruptor', 'Une la calle con una de las barras. Si la barra falla, abre, y los circuitos siguen por la otra.', 'Una falla en esta barra se lleva también el circuito de este nodo.', INTERRUPTOR),
  'int-central': papel('Interruptor central', 'el interruptor central', 'Lo comparten los dos circuitos de la calle. De ahí el nombre: tres interruptores para dos circuitos, uno y medio para cada uno.', 'Los dos circuitos quedan en un mismo nodo, y la falla de uno se lleva al otro.', INTERRUPTOR),
  'int-doble': papel('Interruptor del circuito', 'el interruptor', 'Cada circuito tiene dos interruptores propios, uno a cada barra. Ninguno se comparte.', 'El circuito y la barra quedan unidos: la falla de uno se lleva al otro.', INTERRUPTOR),
  'int-puente': papel('Interruptor de puente', 'el interruptor de puente', 'Une los dos lados. Si se pierde una línea, la otra alimenta los dos transformadores.', 'Los dos lados quedan unidos siempre: una falla en uno se lleva al otro.', INTERRUPTOR),
  'int-inyeccion': papel('Interruptor de inyección', 'el interruptor', 'Conecta el parque a la red, que tiene tensión siempre, aunque el parque esté detenido.', 'Una falla en el transformador elevador la alimenta la red, y nadie la corta en esta subestación.', INTERRUPTOR),

  /* ---------- Celdas de media tensión ---------- */
  'celda-llegada': papel('Celda de llegada', 'la celda', 'El interruptor va en un carro. Al extraerlo queda separado por los dos lados, y por eso estas celdas no llevan seccionador.', 'La barra queda unida a la red sin nada que la corte.', CELDA),
  'celda-salida': papel('Celda del circuito', 'la celda', 'Despeja solo su circuito y deja el resto en servicio. Para trabajar en el interruptor, se extrae sobre su carro.', 'Una falla en este circuito apaga la barra completa.', CELDA),
  'celda-elevador': papel('Celda del elevador', 'la celda', 'Separa la barra colectora del transformador elevador.', 'Una falla en el transformador la alimentan los generadores, y hay que apagarlos a todos.', CELDA),
  'celda-trafo': papel('Celda del transformador', 'la celda', 'Separa el transformador de la barra de 23 kV. Hace falta porque la otra mitad de la planta puede devolver corriente por ahí.', 'Una falla en el transformador la alimenta también la otra línea, a través del enlace, y se apaga toda la planta.', CELDA),
  'celda-enlace': papel('Celda de enlace', 'la celda de enlace', 'Une las dos barras de 23 kV. Si falta un transformador, el otro alimenta las dos. Si falla una barra, las separa.', 'Las dos barras quedan unidas siempre, y la falla de una se lleva a la otra.', CELDA),
  'celda-camino': papel('Celda del camino', 'la celda', 'Lleva uno de los dos caminos hasta la sala. Si la sala falla por este lado, abre solo este.', 'Una falla en la sala apaga este sistema completo.', CELDA),
  'celda-generador': papel('Celda del generador', 'la celda del generador', 'Conecta el grupo cuando falta la red. Mientras tanto queda abierta, para no dar tensión a un generador detenido.', 'El generador queda unido a la barra: detenido recibe tensión de la red, y si falla la apaga.', CELDA),
  'celda-statcom': papel('Celda del STATCOM', 'la celda', 'El banco de reactivos necesita su propio interruptor. Así su falla no detiene el parque.', 'Una falla en el STATCOM apaga la barra y detiene el parque.', 'RPTD N°10, 5.12.2 a, para bancos de condensadores'),
  'enlace-ats': papel('Enlace automático, normalmente abierto', 'el enlace', 'Separa las dos semibarras, cada una con su red. Si una red se corta, su llegada abre y este enlace cierra, sin que nadie lo opere.', 'Las dos redes quedan unidas por aquí, y una falla en una abre a las dos.', CELDA),
  'proteccion-ct': papel('Protección del transformador', 'la protección', 'Despeja una falla del transformador sin abrir el bucle.', 'Una falla en este transformador deja sin servicio todo el alimentador.', CELDA),

  /* ---------- Lo que mide, protege y aterriza ---------- */
  tc: papel('Transformador de corriente (TC)', 'el TC', 'Baja la corriente a 1 o 5 A para los relés y la medida: es lo que le avisa a la protección que hay una falla. Su secundario nunca se deja abierto.', 'La protección queda ciega. Ante un cortocircuito este interruptor no abre, y despeja otro más atrás.', MEDIDA),
  tp: papel('Transformador de potencial (TP)', 'el TP', 'Baja la tensión a un valor que se puede medir. Sirve a la medida, al sincronismo y a la protección de la línea.', 'Se cierra a ciegas: no hay cómo saber si la línea tiene tensión, ni si los dos lados están en fase.', MEDIDA),
  'pararrayos-linea': papel('Pararrayos', 'el pararrayos', 'Manda a tierra la sobretensión de un rayo antes de que entre al patio.', 'La onda entra completa y salta por el aislador más débil.', RAYOS),
  'pararrayos-trafo': papel('Pararrayos del transformador', 'el pararrayos', 'Va lo más cerca posible del transformador, que es lo que protege. La sobretensión se va por él y no por los devanados.', 'La sobretensión la recibe el devanado. Es el equipo más caro del patio, y reponerlo toma meses.', RAYOS),
  cuchilla: papel('Cuchilla de puesta a tierra', 'la cuchilla de tierra', 'Une este tramo a la malla cuando hay gente trabajando en él. Está enclavada: no se cierra mientras pueda llegarle tensión.', 'Hay que llevar tierras portátiles y colocarlas a mano, sobre un conductor que puede tener tensión inducida.', 'RPTD N°10, 5.9.3 e, y N°15, 9.1.5 e'),

  /* ---------- Puntas ---------- */
  transformador: papel('Transformador de poder', 'el transformador', 'Cambia la tensión. Va sobre un foso que recibe su aceite si el estanque se rompe.', null, 'RPTD N°10, 5.8.3 d'),
  llegada: papel('Línea de llegada', 'la línea', 'Trae la energía desde otra subestación. Mientras montas está abierta en el otro extremo: el patio no tiene tensión.'),
  'llegada-cable': papel('Llegada por cable', 'el cable', 'La energía llega bajo tierra y sube por tres mufas. Mientras montas está abierto en el otro extremo.'),
  salida: papel('Salida', 'la salida', 'El consumo que alimenta este circuito.'),
  inyeccion: papel('Salida a la red', 'la red', 'Por aquí se entrega la energía del parque.'),
  'campo-solar': papel('Campo solar', 'el campo solar', 'Los inversores de este campo entregan su energía por un solo cable.'),
  aerogeneradores: papel('Aerogeneradores', 'los aerogeneradores', 'Varias turbinas en cadena entregan su energía por un solo circuito.'),
  statcom: papel('STATCOM', 'el STATCOM', 'Entrega o absorbe reactivos en milisegundos. Sostiene la tensión y ayuda al parque a seguir conectado durante una falla de la red.'),
  generador: papel('Grupo electrógeno', 'el generador', 'Parte cuando falta la red y alimenta este sistema completo. Ahora está detenido.', null, 'RPTD N°10, 5.2.2'),
  'carga-doble': papel('Sala de servidores', 'la sala', 'Cada servidor tiene dos fuentes, una por lado. Adentro no se juntan: si falta una, sigue con la otra.')
});

/** Un seccionador dentro de gas no muestra su corte: la norma acepta un indicador enclavado en su lugar. */
const EN_GAS = { para: ' Va dentro del gas, así que el corte no se ve: lo muestra un indicador unido al eje.', norma: 'RPTD N°10, 5.1.4: en GIS, indicador enclavado' };

/**
 * Lo que dice la guía de una pieza.
 * @param {{ rol: string }} paso
 * @param {Object} comp
 * @param {Object|null} previo El equipo del que cuelga
 */
export function fichaDe({ rol }, comp, previo = null) {
  const p = { ...PAPELES[rol] };
  if (comp.type === T.DISCONNECTOR && comp.properties.enclosure === 'GIS') { p.para += EN_GAS.para; p.norma = EN_GAS.norma; }
  if (rol === 'salida' && previo?.type === T.TRANSFORMER) p.para = 'Resume lo que hay después del transformador. En la realidad es otro patio, con sus propios interruptores.';
  else if (rol === 'salida' && comp.properties.voltageLevel > 36) { p.t = 'Línea de salida'; p.para = 'Sigue hacia otra subestación. Como la de llegada, puede tener tensión desde el otro extremo.'; }
  return p;
}

/** Lo que se hace antes de dar tensión por primera vez. */
export const AVISO_SEC = Object.freeze({ t: 'Antes de energizar', para: 'La puesta en servicio se comunica a la SEC con al menos 15 días de anticipación, con una descripción de las obras y de sus equipos principales.', norma: 'RPTD N°16, 4.1' });
/** Los pasos para entregarle un equipo a quien va a trabajar en él: cortar, bloquear, señalizar, verificar y poner a tierra. */
export const ENTREGA = Object.freeze({ consigna: 'RPTD N°15, 9.1.5 b y c: bloquear y señalizar', tierra: 'RPTD N°15, 9.1.5 d y e: verificar y poner a tierra' });

/** Lo primero que se hace en la obra, antes de cualquier equipo. */
export const TERRENO = Object.freeze({
  t: 'Malla de tierra y fundaciones',
  para: 'La malla va primero, porque después queda debajo de todo. A ella se unen las estructuras y los equipos, y limita la diferencia de tensión que una persona puede tocar o pisar durante una falla.',
  detalle: 'Con las fundaciones hechas se ve dónde va cada equipo.',
  norma: 'RPTD N°06, 6.1 a 6.3, y N°10, 5.17'
});
